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

/**
 * Crisp HiDPI HTML5 Canvas oscilloscope with interactive mouse hover inspection.
 * Reads `liveSim.history` directly inside requestAnimationFrame with ZERO React re-renders.
 */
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
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 22) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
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
        ctx.beginPath();
        ctx.moveTo(0, zy);
        ctx.lineTo(w, zy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const tLine = thresholdRef.current;
      if (tLine) {
        const ty = toY(tLine.value, tLine.min, tLine.max);
        ctx.strokeStyle = tLine.color;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(0, ty);
        ctx.lineTo(w, ty);
        ctx.stroke();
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

        // Interactive hover crosshair & sample dots
        const hNorm = hoverNormRef.current;
        if (hNorm !== null) {
          const maxIdx = history.length - 1;
          const idx = Math.max(0, Math.min(maxIdx, Math.round(hNorm * 199)));
          const cx = idx * stepX;
          const pt = history[idx];

          ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, h);
          ctx.stroke();
          ctx.setLineDash([]);

          if (pt) {
            seriesRef.current.forEach((s) => {
              const py = toY(s.getValue(pt), s.min, s.max);
              ctx.fillStyle = s.color;
              ctx.beginPath();
              ctx.arc(cx, py, 3, 0, Math.PI * 2);
              ctx.fill();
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
  const fbOk = telemetry.exhaustFuelAdditionFb < 1.4;
  const fbPct = Math.min(100, Math.max(5, ((telemetry.exhaustFuelAdditionFb - 0.8) / 1.2) * 100));

  if (compact) {
    // BASIC MODE: Clean, spacious KPI telemetry cards + 2 essential scopes
    return (
      <div className="scopes-container">
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Engine Speed</span>
            <strong className="kpi-val">{telemetry.rpm} <small>RPM</small></strong>
          </div>
          <div className={`kpi-card ${telemetry.chargingFaultActive ? 'kpi-danger' : ''}`}>
            <span className="kpi-label">Battery Bus</span>
            <strong className={`kpi-val ${telemetry.chargingFaultActive ? 'text-red' : 'text-green'}`}>
              {telemetry.batteryVoltageV.toFixed(1)} <small>V</small>
            </strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Boost / MAF</span>
            <strong className="kpi-val">
              {telemetry.mapKpa.toFixed(0)} <small>kPa</small> • {telemetry.mafGs.toFixed(0)} <small>g/s</small>
            </strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Fuel Rail</span>
            <strong className="kpi-val text-green">{telemetry.actualRailPressureMpa.toFixed(0)} <small>MPa</small></strong>
          </div>
          <div className={`kpi-card ${telemetry.dpfDiffPressureKpa < -0.15 ? 'kpi-danger' : ''}`}>
            <span className="kpi-label">DPF Diff Press</span>
            <strong className={`kpi-val ${telemetry.dpfDiffPressureKpa < -0.15 ? 'text-red' : ''}`}>
              {telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}{telemetry.dpfDiffPressureKpa.toFixed(2)} <small>kPa</small>
            </strong>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">DPNR EGT (In→Out)</span>
            <strong className="kpi-val">
              {telemetry.exhaustTempB1S1C.toFixed(0)}→{telemetry.exhaustTempB1S2C.toFixed(0)} <small>°C</small>
            </strong>
          </div>
        </div>

        <CanvasScope
          title="RPM & Charging Voltage (V)"
          readout={`${telemetry.rpm} RPM | ${telemetry.batteryVoltageV.toFixed(1)}V`}
          series={[
            { label: 'RPM', color: '#38bdf8', getValue: (p) => p.rpm, min: 0, max: 4200 },
            {
              label: 'Battery V',
              color: telemetry.chargingFaultActive ? '#ff2e4c' : '#22d3ee',
              getValue: (p) => p.batteryV,
              min: 10.5,
              max: 15.0,
            },
          ]}
          thresholdLine={{ value: 13.5, min: 10.5, max: 15.0, color: '#ef4444', label: '13.5V MIN' }}
        />

        <CanvasScope
          title="DPF ΔP (kPa) & Exhaust Temps (°C)"
          readout={`ΔP ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa`}
          series={[
            {
              label: 'DPF ΔP',
              color: telemetry.dpfDiffPressureKpa < -0.15 ? '#ff2e4c' : '#38bdf8',
              getValue: (p) => p.dpfDiffKpa,
              min: -4.5,
              max: 35,
            },
            { label: 'B1S1 °C', color: '#fb923c', getValue: (p) => p.b1s1C, min: 100, max: 700 },
            { label: 'B1S2 °C', color: '#facc15', getValue: (p) => p.b1s2C, min: 100, max: 700 },
          ]}
          zeroLine={{ min: -4.5, max: 35 }}
          thresholdLine={{ value: 600, min: 100, max: 700, color: '#22c55e', label: '600°C REGEN' }}
        />

        <div className="fb-gauge-card">
          <div className="fb-header">
            <span>5th Exhaust Injector FB</span>
            <strong className={fbOk ? 'text-green' : 'text-red'}>
              {telemetry.exhaustFuelAdditionFb.toFixed(2)} ({fbOk ? 'TSB OK < 1.4' : 'CLOGGED'})
            </strong>
          </div>
          <div className="fb-bar-track">
            <div className={`fb-bar-fill ${fbOk ? 'fill-green' : 'fill-red'}`} style={{ width: `${fbPct}%` }} />
            <div className="fb-threshold-tick" style={{ left: '50%' }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scopes-container">
      <CanvasScope
        title="1. Engine Speed & Charging Bus"
        readout={`${telemetry.rpm} RPM | ${telemetry.batteryVoltageV.toFixed(1)}V`}
        series={[
          { label: 'RPM (0–4k)', color: '#38bdf8', getValue: (p) => p.rpm, min: 0, max: 4200 },
          {
            label: 'Batt V (10–15V)',
            color: telemetry.chargingFaultActive ? '#ff2e4c' : '#22d3ee',
            getValue: (p) => p.batteryV,
            min: 10.5,
            max: 15.0,
          },
        ]}
        thresholdLine={{ value: 13.5, min: 10.5, max: 15.0, color: '#ef4444', label: '13.5V MIN CHARGE' }}
      />

      <CanvasScope
        title="2. Common Rail Pressure (MPa)"
        readout={`Act ${telemetry.actualRailPressureMpa.toFixed(1)} / Tgt ${telemetry.targetRailPressureMpa.toFixed(1)} MPa`}
        series={[
          { label: 'Target MPa', color: '#94a3b8', getValue: (p) => p.targetRailMpa, min: 0, max: 180 },
          { label: 'Actual MPa', color: '#4ade80', getValue: (p) => p.actualRailMpa, min: 0, max: 180 },
        ]}
      />
      <div className="inj-trim-strip">
        <span className="mini-label">Piezo Trims (mm³/st, ±3.0):</span>
        <div className="trim-row">
          {telemetry.injectorCorrections.map((v, i) => (
            <span key={i} className={Math.abs(v) > 2.8 ? 'pill-red' : 'pill-green'}>
              #{i + 1}: {v >= 0 ? '+' : ''}{v.toFixed(1)}
            </span>
          ))}
        </div>
      </div>

      <CanvasScope
        title="3. Air / EGR / Throttle Shutter"
        readout={`MAF ${telemetry.mafGs.toFixed(1)} g/s | MAP ${telemetry.mapKpa.toFixed(0)} kPa`}
        series={[
          { label: 'MAF (g/s)', color: '#7dd3fc', getValue: (p) => p.mafGs, min: 0, max: 140 },
          { label: 'MAP (kPa)', color: '#fb923c', getValue: (p) => p.mapKpa, min: 85, max: 240 },
          { label: 'EGR Tgt %', color: '#c084fc', getValue: (p) => p.targetEgrPct, min: 0, max: 100 },
          { label: 'Throttle %', color: '#fde047', getValue: (p) => p.actualThrottlePct, min: 0, max: 100 },
        ]}
      />

      <CanvasScope
        title="4. DPF ΔP (kPa) & EGT B1S1 / B1S2"
        readout={`ΔP ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa | ${telemetry.exhaustTempB1S1C.toFixed(0)}→${telemetry.exhaustTempB1S2C.toFixed(0)}°C`}
        series={[
          {
            label: 'DPF ΔP (-4..+35)',
            color: telemetry.dpfDiffPressureKpa < -0.15 ? '#ff2e4c' : '#38bdf8',
            getValue: (p) => p.dpfDiffKpa,
            min: -4.5,
            max: 35,
          },
          { label: 'B1S1 (°C)', color: '#fb923c', getValue: (p) => p.b1s1C, min: 100, max: 700 },
          { label: 'B1S2 (°C)', color: '#facc15', getValue: (p) => p.b1s2C, min: 100, max: 700 },
        ]}
        zeroLine={{ min: -4.5, max: 35 }}
        thresholdLine={{ value: 600, min: 100, max: 700, color: '#22c55e', label: '600°C REGEN OK' }}
      />

      <div className="fb-gauge-card">
        <div className="fb-header">
          <span>5th Injector Exhaust Fuel Addition FB</span>
          <strong className={fbOk ? 'text-green' : 'text-red'}>
            {telemetry.exhaustFuelAdditionFb.toFixed(2)} ({fbOk ? 'TSB OK < 1.4' : 'CLOGGED > 1.4'})
          </strong>
        </div>
        <div className="fb-bar-track">
          <div className={`fb-bar-fill ${fbOk ? 'fill-green' : 'fill-red'}`} style={{ width: `${fbPct}%` }} />
          <div className="fb-threshold-tick" style={{ left: '50%' }} title="TSB EG-0170T-0311-EN 1.40 limit" />
        </div>
        <div className="fb-footer">
          <span>AF Lambda: {telemetry.afLambdaB1S1.toFixed(3)}</span>
          <span>DPF PM: {telemetry.dpfPmBlockStatus}</span>
          <span>SCV: {telemetry.targetScvCurrentMa} mA</span>
        </div>
      </div>
    </div>
  );
};
