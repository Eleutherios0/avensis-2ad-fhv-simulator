import React, { useEffect, useRef, useState } from 'react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import type { HistoryPoint } from '../engine/liveState';

interface ChartSeries {
  label: string;
  unit?: string;
  decimals?: number;
  color: string;
  getValue: (p: HistoryPoint) => number;
  min: number;
  max: number;
}

interface CanvasScopeProps {
  title: string;
  readout: string;
  series: ChartSeries[];
  thresholdLine?: { value: number; min: number; max: number; color: string; label: string };
  zeroLine?: { min: number; max: number };
}

type FactoryWaveformId =
  | 'w1_scv'
  | 'w2_piezo'
  | 'w3_injf'
  | 'w4_ne_g'
  | 'w5_vnt'
  | 'w6_lusl'
  | 'w7_spd'
  | 'w8_tach'
  | 'w9_alt'
  | 'w10_egrs'
  | 'w11_canh'
  | 'w12_canl';

const FACTORY_WAVEFORMS: Array<{
  id: FactoryWaveformId;
  name: string;
  pins: string;
  scale: string;
  color: string;
}> = [
  { id: 'w9_alt', name: 'W9: Smart Alternator ALT Duty', pins: 'ALT (B32-54) – E1', scale: '5 V/div • 5 ms/div', color: '#22d3ee' },
  { id: 'w2_piezo', name: 'W2: Piezo İnjektorlar #1–#4', pins: '#1..#4 (B32-50..47) – E1', scale: '5 V/div • 20 ms/div', color: '#4ade80' },
  { id: 'w3_injf', name: 'W3: EDU Püskürmə Təsdiqi (INJF)', pins: 'INJF (B32-51) – E1', scale: '2 V/div • 20 ms/div', color: '#a3e635' },
  { id: 'w1_scv', name: 'W1: HP3 Nasos SCV Siqnalı', pins: 'PCV+ (B32-42) – PCV- (B32-41)', scale: '10 V/div • 5 ms/div', color: '#34d399' },
  { id: 'w4_ne_g', name: 'W4: Dirsəkli NE (36-2) & Eksantrik G', pins: 'NE+ (B32-78) & G+ (B32-80)', scale: '5 V/div • 20 ms/div', color: '#38bdf8' },
  { id: 'w10_egrs', name: 'W10: EGR Solenoid Duty (EGRS)', pins: 'EGRS (B32-85) – EEGL', scale: '5 V/div • 5 ms/div', color: '#c084fc' },
  { id: 'w6_lusl', name: 'W6: Dizel Drossel Duty (LUSL)', pins: 'LUSL (B32-86) – E1', scale: '1 V/div • 2 ms/div', color: '#fde047' },
  { id: 'w5_vnt', name: 'W5: VNT Turbo E-VRV Vakuum PWM', pins: 'VN (B32-84) – E1', scale: '5 V/div • 1 ms/div', color: '#fb923c' },
  { id: 'w7_spd', name: 'W7: Avtomobil Sürəti (SPD)', pins: 'SPD (A12-14) – E1', scale: '5 V/div • 20 ms/div', color: '#7dd3fc' },
  { id: 'w8_tach', name: 'W8: Taxometr Çıxışı (TACH)', pins: 'TACH (A12-13) – E1', scale: '5 V/div • 20 ms/div', color: '#60a5fa' },
  { id: 'w11_canh', name: 'W11: CAN Şini Yüksək (CANH)', pins: 'CANH (A12-38) – E1', scale: '1 V/div • 10 μs/div', color: '#f472b6' },
  { id: 'w12_canl', name: 'W12: CAN Şini Aşağı (CANL)', pins: 'CANL (A12-46) – E1', scale: '1 V/div • 10 μs/div', color: '#fb7185' },
];

/**
 * Real-time 60 FPS synthesizer of the 12 official Toyota RM01N3E TI5 ECM terminal waveforms,
 * dynamically coupled to live RPM, EA60 vehicle speed, ALT duty, EGR, VNT, and SCV state.
 */
const FactoryPinWaveformCanvas: React.FC<{ waveId: FactoryWaveformId }> = ({ waveId }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const meta = FACTORY_WAVEFORMS.find((w) => w.id === waveId) ?? FACTORY_WAVEFORMS[0];

  useEffect(() => {
    let rafId = 0;
    const draw = (nowMs: number) => {
      rafId = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 320;
      const h = canvas.clientHeight || 82;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#060a10';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#142234';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 20) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const tel = liveSim.telemetry;
      const tSec = nowMs * 0.001;
      const running = tel.rpm > 100;
      const rpmFreq = Math.max(0.4, tel.rpm / 600);

      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();

      for (let px = 0; px < w; px++) {
        const u = px / w;
        const phase = u * 4 + tSec * 2.5;
        let yNorm = 0.15; // 0..1

        switch (waveId) {
          case 'w9_alt': {
            const duty = running ? tel.alternatorDutyPct / 100 : 0;
            const cyc = (u * 7 + tSec * 4) % 1;
            yNorm = running && cyc < duty ? 0.82 : 0.16;
            break;
          }
          case 'w1_scv': {
            const scvDuty = running ? Math.min(0.85, Math.max(0.18, tel.targetScvCurrentMa / 2400)) : 0;
            const cyc = (u * 8 + tSec * 5) % 1;
            yNorm = running && cyc < scvDuty ? 0.84 - cyc * 0.15 : 0.18;
            break;
          }
          case 'w2_piezo': {
            const cyc = (u * 4 * rpmFreq * 0.45 + tSec * rpmFreq * 1.4) % 1;
            const pilot = running && cyc > 0.18 && cyc < 0.22;
            const main = running && cyc > 0.26 && cyc < 0.35;
            const post = running && tel.fifthInjectorDosing && cyc > 0.44 && cyc < 0.48;
            yNorm = pilot || main || post ? (tel.piezoQuietIdleIdloActive ? 0.72 : 0.86) : 0.16;
            break;
          }
          case 'w3_injf': {
            const cyc = (u * 4 * rpmFreq * 0.45 + tSec * rpmFreq * 1.4) % 1;
            yNorm = running && cyc > 0.25 && cyc < 0.37 ? 0.8 : 0.16;
            break;
          }
          case 'w4_ne_g': {
            // 36-2 Crankshaft tooth AC sine with 2-tooth missing gap!
            const revPos = (u * 1.35 + tSec * rpmFreq * 0.55) % 1;
            const toothIdx = Math.floor(revPos * 36);
            if (!running) {
              yNorm = 0.5;
            } else if (toothIdx >= 34) {
              yNorm = 0.5;
            } else {
              yNorm = 0.5 + 0.34 * Math.sin(revPos * 36 * Math.PI * 2);
            }
            break;
          }
          case 'w5_vnt': {
            const duty = running ? tel.vntVanePct / 100 : 0.2;
            const cyc = (u * 10 + tSec * 6) % 1;
            yNorm = cyc < duty ? 0.82 : 0.16;
            break;
          }
          case 'w6_lusl': {
            const duty = Math.max(0.08, tel.actualThrottlePct / 100);
            const cyc = (u * 9 + tSec * 5) % 1;
            yNorm = cyc < duty ? 0.78 : 0.18;
            break;
          }
          case 'w7_spd': {
            const spdFreq = tel.vehicleSpeedKmh / 25;
            if (spdFreq < 0.05) {
              yNorm = 0.18;
            } else {
              const cyc = (u * 3 * spdFreq + tSec * spdFreq * 1.8) % 1;
              yNorm = cyc < 0.5 ? 0.82 : 0.18;
            }
            break;
          }
          case 'w8_tach': {
            const cyc = (u * 4 * rpmFreq * 0.5 + tSec * rpmFreq * 1.6) % 1;
            yNorm = running && cyc < 0.5 ? 0.82 : 0.18;
            break;
          }
          case 'w10_egrs': {
            const duty = running ? tel.targetEgrPct / 100 : 0;
            const cyc = (u * 8 + tSec * 4.5) % 1;
            yNorm = running && cyc < duty ? 0.82 : 0.16;
            break;
          }
          case 'w11_canh':
          case 'w12_canl': {
            const bit = Math.floor((phase * 9) % 19);
            const dominant = bit % 3 === 0 || bit === 7 || bit === 11;
            yNorm = waveId === 'w11_canh' ? (dominant ? 0.78 : 0.5) : dominant ? 0.22 : 0.5;
            break;
          }
        }

        const py = h - 8 - yNorm * (h - 16);
        if (px === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Secondary Cam G pulse overlay on W4
      if (waveId === 'w4_ne_g') {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let px = 0; px < w; px++) {
          const u = px / w;
          const revPos = (u * 1.35 + tSec * rpmFreq * 0.55) % 1;
          const camPulse = running && revPos > 0.48 && revPos < 0.52 ? 0.22 * Math.sin(((revPos - 0.48) / 0.04) * Math.PI * 2) : 0;
          const py = h - 8 - (0.2 + camPulse) * (h - 16);
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      ctx.restore();
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [waveId, meta.color]);

  return (
    <div className="scope-card" style={{ borderColor: '#1e3a5f' }}>
      <div className="scope-header">
        <span className="scope-title">{meta.pins}</span>
        <span className="scope-readout">{meta.scale}</span>
      </div>
      <canvas ref={canvasRef} width={320} height={82} className="scope-canvas" style={{ height: 82 }} />
    </div>
  );
};

const CanvasScope: React.FC<CanvasScopeProps> = ({
  title,
  readout,
  series,
  thresholdLine,
  zeroLine,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverNormRef = useRef<number | null>(null);
  const hoverDirtyRef = useRef(false);
  const [hoverText, setHoverText] = useState<string | null>(null);

  const seriesRef = useRef(series);
  seriesRef.current = series;
  const thresholdRef = useRef(thresholdLine);
  thresholdRef.current = thresholdLine;
  const zeroRef = useRef(zeroLine);
  zeroRef.current = zeroLine;

  useEffect(() => {
    let rafId = 0;
    let lastVersion = -1;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      if (liveSim.historyVersion === lastVersion && !hoverDirtyRef.current && lastVersion !== -1) {
        return;
      }
      lastVersion = liveSim.historyVersion;
      hoverDirtyRef.current = false;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || 320;
      const cssH = canvas.clientHeight || 74;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      const w = cssW;
      const h = cssH;
      const history = liveSim.history;

      ctx.fillStyle = '#080c12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#152030';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 22) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      const toY = (val: number, min: number, max: number) => {
        const norm = Math.max(0, Math.min(1, (val - min) / (max - min)));
        return h - 6 - norm * (h - 12);
      };

      const zLine = zeroRef.current;
      if (zLine) {
        const zy = toY(0, zLine.min, zLine.max);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(0, zy); ctx.lineTo(w, zy); ctx.stroke();
        ctx.setLineDash([]);
      }

      const tLine = thresholdRef.current;
      if (tLine) {
        const ty = toY(tLine.value, tLine.min, tLine.max);
        ctx.strokeStyle = tLine.color;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(w, ty); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = tLine.color;
        ctx.font = '600 9px Consolas, monospace';
        ctx.fillText(tLine.label, 4, Math.max(10, ty - 3));
      }

      if (history.length > 1) {
        const stepX = w / 199;
        seriesRef.current.forEach((s) => {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          for (let idx = 0; idx < history.length; idx++) {
            const x = idx * stepX;
            const y = toY(s.getValue(history[idx]), s.min, s.max);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });

        const hNorm = hoverNormRef.current;
        if (hNorm !== null) {
          const maxIdx = history.length - 1;
          const idx = Math.max(0, Math.min(maxIdx, Math.round(hNorm * 199)));
          const cx = idx * stepX;
          const pt = history[idx];

          ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
          ctx.setLineDash([]);

          if (pt) {
            seriesRef.current.forEach((s) => {
              const py = toY(s.getValue(pt), s.min, s.max);
              ctx.fillStyle = s.color;
              ctx.beginPath(); ctx.arc(cx, py, 3, 0, Math.PI * 2); ctx.fill();
            });
          }
        }
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    hoverNormRef.current = norm;
    hoverDirtyRef.current = true;
    const history = liveSim.history;
    if (history.length > 0) {
      const idx = Math.max(0, Math.min(history.length - 1, Math.round(norm * 199)));
      const pt = history[idx];
      if (pt) {
        const parts = seriesRef.current.map((s) => {
          const v = s.getValue(pt);
          const dec = s.decimals ?? (Math.abs(v) >= 100 ? 0 : 1);
          return `${s.label.split(' ')[0]}: ${v.toFixed(dec)}${s.unit ?? ''}`;
        });
        setHoverText(parts.join(' • '));
      }
    }
  };

  const handleMouseLeave = () => {
    hoverNormRef.current = null;
    hoverDirtyRef.current = true;
    setHoverText(null);
  };

  return (
    <div className="scope-card">
      <div className="scope-header">
        <span className="scope-title">{title}</span>
        <span className="scope-readout">{hoverText ?? readout}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={320}
        height={74}
        className="scope-canvas"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      />
      <div className="scope-legend">
        {series.map((s) => (
          <span key={s.label} className="legend-item">
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export const OscilloscopePanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const [selectedWave, setSelectedWave] = useState<FactoryWaveformId>('w9_alt');
  const fbOk = telemetry.exhaustFuelAdditionFb < 1.4;
  const fbPct = Math.min(100, Math.max(5, ((telemetry.exhaustFuelAdditionFb - 0.8) / 1.2) * 100));

  return (
    <div className="scopes-container">
      {/* Live KPI Grid (Both Basic & Advanced) */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">RPM &amp; EA60 Sürət</span>
          <strong className="kpi-val">
            {telemetry.rpm} <small>RPM</small> • [{telemetry.gearLabel}] {telemetry.vehicleSpeedKmh.toFixed(0)} <small>km/h</small>
          </strong>
        </div>
        <div className={`kpi-card ${telemetry.chargingFaultActive ? 'kpi-danger' : ''}`}>
          <span className="kpi-label">RLO Smart Şarj &amp; IB</span>
          <strong className={`kpi-val ${telemetry.chargingFaultActive ? 'text-red' : 'text-green'}`}>
            {telemetry.batteryVoltageV.toFixed(1)}<small>V</small> • {telemetry.batteryCurrentIbA >= 0 ? '+' : ''}{telemetry.batteryCurrentIbA}<small>A</small>
          </strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">MAP / MAF (Idle 2.8–5.2)</span>
          <strong className="kpi-val">
            {telemetry.mapKpa.toFixed(0)} <small>kPa</small> • {telemetry.mafGs.toFixed(1)} <small>g/s</small>
          </strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Rail &amp; IDLO Quiet</span>
          <strong className="kpi-val text-green">
            {telemetry.actualRailPressureMpa.toFixed(0)} <small>MPa</small>{' '}
            <small>{telemetry.piezoQuietIdleIdloActive ? '• IDLO' : ''}</small>
          </strong>
        </div>
      </div>

      {/* NEW: 12-Channel RM01N3E TI5 Factory ECM Pin Oscilloscope */}
      <div className="inj-trim-strip" style={{ gap: 6 }}>
        <div className="section-mini-label" style={{ marginBottom: 0 }}>
          RM01N3E Zavod ECM Pin Osiloskopu (12 Etalon Dalğa)
        </div>
        <select
          className="part-jump-select"
          value={selectedWave}
          onChange={(e) => setSelectedWave(e.target.value as FactoryWaveformId)}
        >
          {FACTORY_WAVEFORMS.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <FactoryPinWaveformCanvas waveId={selectedWave} />
      </div>

      <CanvasScope
        title="1. Dövriyyə (RPM) & Smart Şarj Gərginliyi (V)"
        readout={`${telemetry.rpm} RPM | ${telemetry.batteryVoltageV.toFixed(2)}V (ALT ${telemetry.alternatorDutyPct}%)`}
        series={[
          { label: 'RPM', color: '#38bdf8', getValue: (p) => p.rpm, min: 0, max: 4400 },
          {
            label: 'Batt V (12.1–15.4V RLO)',
            color: telemetry.chargingFaultActive ? '#ff2e4c' : '#22d3ee',
            getValue: (p) => p.batteryV,
            min: 10.5,
            max: 15.2,
          },
        ]}
        thresholdLine={{ value: 12.5, min: 10.5, max: 15.2, color: '#ef4444', label: '12.5V RLO MIN' }}
      />

      {!compact && (
        <>
          <CanvasScope
            title="2. Common Rail Təzyiqi (37–180 MPa)"
            readout={`Act ${telemetry.actualRailPressureMpa.toFixed(1)} / Tgt ${telemetry.targetRailPressureMpa.toFixed(1)} MPa`}
            series={[
              { label: 'Target MPa', color: '#94a3b8', getValue: (p) => p.targetRailMpa, min: 0, max: 185 },
              { label: 'Actual MPa', color: '#4ade80', getValue: (p) => p.actualRailMpa, min: 0, max: 185 },
            ]}
          />
          <div className="inj-trim-strip">
            <span className="mini-label">Denso G2P Piezo Balansı (mm³/st, norma ±3.0):</span>
            <div className="trim-row">
              {telemetry.injectorCorrections.map((v, i) => (
                <span key={i} className={Math.abs(v) > 2.8 ? 'pill-red' : 'pill-green'}>
                  #{i + 1}: {v >= 0 ? '+' : ''}{v.toFixed(1)}
                </span>
              ))}
            </div>
          </div>

          <CanvasScope
            title="3. Hava / EGR / Dizel Drosseli"
            readout={`MAF ${telemetry.mafGs.toFixed(1)} g/s | EGR ${telemetry.targetEgrPct.toFixed(0)}% | Thr ${telemetry.actualThrottlePct.toFixed(0)}%`}
            series={[
              { label: 'MAF (g/s)', color: '#7dd3fc', getValue: (p) => p.mafGs, min: 0, max: 140 },
              { label: 'MAP (kPa)', color: '#fb923c', getValue: (p) => p.mapKpa, min: 85, max: 240 },
              { label: 'EGR %', color: '#c084fc', getValue: (p) => p.targetEgrPct, min: 0, max: 100 },
              { label: 'Throttle %', color: '#fde047', getValue: (p) => p.actualThrottlePct, min: 0, max: 100 },
            ]}
          />
        </>
      )}

      <CanvasScope
        title="4. DPNR ΔP (kPa) & EGT B1S1 / B1S2 (°C)"
        readout={`ΔP ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa | ${telemetry.exhaustTempB1S1C.toFixed(0)}→${telemetry.exhaustTempB1S2C.toFixed(0)}°C`}
        series={[
          {
            label: 'DPNR ΔP',
            color: telemetry.dpfDiffPressureKpa < -0.15 ? '#ff2e4c' : '#38bdf8',
            getValue: (p) => p.dpfDiffKpa,
            min: -4.5,
            max: 35,
          },
          { label: 'B1S1 °C', color: '#fb923c', getValue: (p) => p.b1s1C, min: 100, max: 720 },
          { label: 'B1S2 °C', color: '#facc15', getValue: (p) => p.b1s2C, min: 100, max: 720 },
        ]}
        zeroLine={{ min: -4.5, max: 35 }}
        thresholdLine={{ value: 600, min: 100, max: 720, color: '#22c55e', label: '600°C REGEN' }}
      />

      <div className="fb-gauge-card">
        <div className="fb-header">
          <span>5-ci İnjektor FB ({telemetry.noxRichSpikeActive ? 'NOx SPIKE AKTİV' : telemetry.dpfPmBlockStatus})</span>
          <strong className={fbOk ? 'text-green' : 'text-red'}>
            {telemetry.exhaustFuelAdditionFb.toFixed(2)} ({fbOk ? 'OK < 1.4' : 'TUTULUB'})
          </strong>
        </div>
        <div className="fb-bar-track">
          <div className={`fb-bar-fill ${fbOk ? 'fill-green' : 'fill-red'}`} style={{ width: `${fbPct}%` }} />
          <div className="fb-threshold-tick" style={{ left: '50%' }} />
        </div>
        <div className="fb-footer">
          <span>Lambda: {telemetry.afLambdaB1S1.toFixed(2)}</span>
          <span>Diff Vp: {telemetry.dpfDiffSensorVoltV.toFixed(2)}V</span>
          <span>SCV: {telemetry.targetScvCurrentMa} mA</span>
        </div>
      </div>
    </div>
  );
};
