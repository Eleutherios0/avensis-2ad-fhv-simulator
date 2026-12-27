import React, { useEffect, useRef } from 'react';
import {
  CloudRain,
  Compass,
  Fuel,
  Gauge,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  Sun,
  Timer,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import type { RoadSurfaceType } from '../engine/types';

function evalStockCurveNm(rpm: number): number {
  if (rpm < 400) return 110;
  if (rpm < 800) return 110 + ((rpm - 400) / 400) * 85;
  if (rpm < 1400) return 195 + ((rpm - 800) / 600) * 110;
  if (rpm < 2000) return 305 + ((rpm - 1400) / 600) * 95;
  if (rpm < 2600) return 400;
  if (rpm < 3600) return 400 - ((rpm - 2600) / 1000) * 55;
  if (rpm < 4400) return 345 - ((rpm - 3600) / 800) * 90;
  if (rpm < 4750) return Math.max(0, 255 - ((rpm - 4400) / 350) * 255);
  return 0;
}

const LiveDynoCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 300;
      const h = canvas.clientHeight || 128;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#070c15';
      ctx.fillRect(0, 0, w, h);

      const padL = 28;
      const padR = 26;
      const padT = 12;
      const padB = 18;
      const pw = w - padL - padR;
      const ph = h - padT - padB;

      // Grid lines (RPM 800..4800, Torque 0..440 Nm, Power 0..200 PS)
      ctx.strokeStyle = '#152236';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = padT + (i / 4) * ph;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();
      }
      for (let r = 1000; r <= 4500; r += 500) {
        const x = padL + ((r - 800) / 4000) * pw;
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + ph);
        ctx.stroke();
      }

      // Redline zone (>4550 RPM)
      const redX = padL + ((4550 - 800) / 4000) * pw;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
      ctx.fillRect(redX, padT, padL + pw - redX, ph);

      const rpmToX = (rpm: number) => padL + (Math.max(0, Math.min(4000, rpm - 800)) / 4000) * pw;
      const nmToY = (nm: number) => padT + ph - (Math.max(0, Math.min(440, nm)) / 440) * ph;
      const psToY = (ps: number) => padT + ph - (Math.max(0, Math.min(200, ps)) / 200) * ph;

      // 1. Factory Torque Curve (400 Nm Cyan)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let r = 800; r <= 4800; r += 50) {
        const x = rpmToX(r);
        const y = nmToY(evalStockCurveNm(r));
        if (r === 800) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 2. Factory Power Curve (177 PS Amber-Orange)
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let r = 800; r <= 4800; r += 50) {
        const nm = evalStockCurveNm(r);
        const ps = ((nm * r) / 9549) * 1.35962;
        const x = rpmToX(r);
        const y = psToY(ps);
        if (r === 800) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 3. Live Operating Dots (Current Torque & Current PS)
      const tel = liveSim.telemetry;
      if (tel.rpm >= 600) {
        const curX = rpmToX(tel.rpm);
        const curNmY = nmToY(tel.engineTorqueNm);
        const curPsY = psToY(tel.dyno.enginePowerPs);

        ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(curX, padT);
        ctx.lineTo(curX, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);

        // Torque dot
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(curX, curNmY, 4, 0, Math.PI * 2);
        ctx.fill();

        // Power dot
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(curX, curPsY, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Axis labels
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 8.5px Consolas, monospace';
      ctx.fillText('400Nm', 2, nmToY(400) + 3);
      ctx.fillText('200', 2, nmToY(200) + 3);
      ctx.fillStyle = '#fb923c';
      ctx.fillText('177PS', w - 25, psToY(177) + 3);
      ctx.fillStyle = '#64748b';
      for (const r of [1, 2, 3, 4]) {
        ctx.fillText(`${r}k`, rpmToX(r * 1000) - 5, h - 4);
      }

      ctx.restore();
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="dyno-canvas" />;
};

export const PerformanceDynoPanel: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const setControl = useSimulatorStore((s) => s.setControl);
  const refuelTank = useSimulatorStore((s) => s.refuelTank);
  const resetPerformanceTimers = useSimulatorStore((s) => s.resetPerformanceTimers);
  const toggleCruiseSet = useSimulatorStore((s) => s.toggleCruiseSet);
  const nudgeCruiseSpeed = useSimulatorStore((s) => s.nudgeCruiseSpeed);

  const { dyno, trip, traction } = telemetry;

  const setSurface = (s: RoadSurfaceType) => setControl('roadSurface', s);

  return (
    <div className="dyno-panel-root">
      {/* 1. LIVE 2AD-FHV DYNO GRAPH (400 Nm & 177 PS) */}
      <div className="dyno-card">
        <div className="dyno-card-head">
          <span className="dyno-card-title">
            <Zap size={13} color="#fb923c" /> Canlı 2AD-FHV Dyno Stendi
          </span>
          <span className="mono-val" style={{ fontSize: 10.5, color: '#f8fafc' }}>
            <strong style={{ color: '#fb923c' }}>{dyno.enginePowerPs.toFixed(0)} PS</strong> ({dyno.enginePowerKw.toFixed(0)} kW) •{' '}
            <strong style={{ color: '#38bdf8' }}>{telemetry.engineTorqueNm} N·m</strong>
          </span>
        </div>
        <LiveDynoCanvas />
        <div className="dyno-sub-row">
          <span>Təkərə çatan güc: <strong>{dyno.wheelPowerPs.toFixed(0)} PS</strong></span>
          <span>Zavod pik: <strong>177 PS @ 3600 • 400 Nm @ 2000</strong></span>
        </div>
      </div>

      {/* 2. AUTOMATIC PERFORMANCE BOX (0-100, 80-120, 400m, 100-0m) */}
      <div className="dyno-card">
        <div className="dyno-card-head">
          <span className="dyno-card-title">
            <Timer size={13} color="#38bdf8" /> Avtomatik Drag &amp; Tormoz Ölçümü
          </span>
          <button className="my-copy-btn" onClick={resetPerformanceTimers}>
            <RotateCcw size={10} /> Sıfırla
          </button>
        </div>
        <div className="perf-grid">
          <div className="perf-box">
            <span>0–60 km/h</span>
            <strong>{dyno.zeroTo60Sec !== null ? `${dyno.zeroTo60Sec.toFixed(2)} s` : '—'}</strong>
          </div>
          <div className="perf-box highlight">
            <span>0–100 km/h (Zavod 8.6s)</span>
            <strong>{dyno.zeroTo100Sec !== null ? `${dyno.zeroTo100Sec.toFixed(2)} s` : dyno.accelRunTimerSec > 0 ? `${dyno.accelRunTimerSec.toFixed(1)}s…` : 'Hazır'}</strong>
          </div>
          <div className="perf-box">
            <span>0–160 km/h</span>
            <strong>{dyno.zeroTo160Sec !== null ? `${dyno.zeroTo160Sec.toFixed(2)} s` : '—'}</strong>
          </div>
          <div className="perf-box">
            <span>402m (1/4 Mil) Drag</span>
            <strong>
              {dyno.quarterMileSec !== null
                ? `${dyno.quarterMileSec.toFixed(2)}s @${dyno.quarterMileTrapKmh?.toFixed(0)}`
                : '—'}
            </strong>
          </div>
          <div className="perf-box">
            <span>80–120 km/h Elastiklik</span>
            <strong>{dyno.eightyTo120Sec !== null ? `${dyno.eightyTo120Sec.toFixed(2)} s` : 'Hazır'}</strong>
          </div>
          <div className="perf-box highlight-warn">
            <span>100–0 Tormoz Məsafəsi</span>
            <strong>
              {dyno.hundredToZeroMeters !== null
                ? `${dyno.hundredToZeroMeters.toFixed(1)} m (${dyno.hundredToZeroSec?.toFixed(2)}s)`
                : '100+ sür & əyləclə'}
            </strong>
          </div>
        </div>
      </div>

      {/* 3. ROAD WEATHER, TIRE GRIP, TRC/ABS (C1201) & CRUISE CONTROL */}
      <div className="dyno-card">
        <div className="dyno-card-head">
          <span className="dyno-card-title">
            <CloudRain size={13} color="#7dd3fc" /> Yol Tutuşu, TRC/ABS &amp; Cruise Control
          </span>
          <span className="mono-val" style={{ fontSize: 10, color: '#94a3b8' }}>
            μ = {traction.surfaceMu.toFixed(2)}
          </span>
        </div>

        <div className="weather-btn-grid">
          <button
            className={`btn-mini ${traction.roadSurface === 'dry' ? 'active-cyan' : ''}`}
            onClick={() => setSurface('dry')}
          >
            <Sun size={12} /> Quru Asfalt
          </button>
          <button
            className={`btn-mini ${traction.roadSurface === 'wet' ? 'active-cyan' : ''}`}
            onClick={() => setSurface('wet')}
          >
            <CloudRain size={12} /> Yağışlı
          </button>
          <button
            className={`btn-mini ${traction.roadSurface === 'snow' ? 'active-cyan' : ''}`}
            onClick={() => setSurface('snow')}
          >
            <Snowflake size={12} /> Qar / Buz
          </button>
        </div>

        <div className="trc-cruise-row">
          <button
            className={`btn-mini ${
              traction.c1201VscTrcDisabled
                ? 'active-orange'
                : traction.trcEnabled
                ? 'active-cyan'
                : ''
            }`}
            onClick={() => setControl('trcEnabled', !controls.trcEnabled)}
            disabled={traction.c1201VscTrcDisabled}
            title="Toyota TRC Patinaj Əleyhinə Sistem"
          >
            <ShieldAlert size={12} />
            <span>
              {traction.c1201VscTrcDisabled
                ? 'C1201: VSC/TRC BLOK!'
                : traction.trcEnabled
                ? 'TRC: AÇIQ'
                : 'TRC OFF (Patinaj)'}
            </span>
          </button>

          <div className="slip-readout">
            <span>Patinaj:</span>
            <strong style={{ color: traction.wheelSlipPct > 12 ? '#fb923c' : '#4ade80' }}>
              {traction.wheelSlipPct}%
            </strong>
          </div>
        </div>

        {traction.c1201VscTrcDisabled && (
          <div className="c1201-note">
            Real Avensis T25 xüsusiyyəti: Mühərrikdə DTC (məs. <code>P2002</code>) olanda{' '}
            <code>C1201</code> kodu həm <strong>VSC/TRC</strong>-ni, həm də{' '}
            <strong>Cruise Control</strong>-u avtomatik söndürür!
          </div>
        )}

        {/* TOYOTA T25 CRUISE CONTROL STALK */}
        <div className="cruise-box">
          <div className="cruise-box-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
              <Compass size={12} color={traction.cruiseActive ? '#4ade80' : '#94a3b8'} />
              Toyota Cruise Control (Klaviaturada: C)
            </span>
            <strong className="mono-val" style={{ color: traction.cruiseActive ? '#4ade80' : '#94a3b8' }}>
              {traction.cruiseActive ? `AKTİV ${traction.cruiseTargetKmh} km/h` : 'GÖZLƏMƏ (≥40 km/h, 3–6 pillə)'}
            </strong>
          </div>
          <div className="cruise-btns">
            <button className="btn-mini" onClick={() => nudgeCruiseSpeed(-5)}>
              −5 km/h
            </button>
            <button
              className={`btn-mini ${traction.cruiseActive ? 'active-cyan' : ''}`}
              onClick={toggleCruiseSet}
              disabled={traction.c1201VscTrcDisabled}
            >
              {traction.cruiseActive ? 'CANCEL (Ləğv)' : `SET (${Math.max(40, Math.round(telemetry.vehicleSpeedKmh))} km/h)`}
            </button>
            <button className="btn-mini" onClick={() => nudgeCruiseSpeed(5)}>
              +5 km/h
            </button>
          </div>
        </div>
      </div>

      {/* 4. AVENSIS T25 TRIP COMPUTER & 60L DIESEL TANK */}
      <div className="dyno-card card-amber-lcd">
        <div className="dyno-card-head">
          <span className="dyno-card-title" style={{ color: '#fde68a' }}>
            <Fuel size={13} color="#fbbf24" /> Avensis T25 Bort-Kompüter &amp; 60L Çən
          </span>
          <span className="mono-val" style={{ color: '#fbbf24', fontSize: 10.5 }}>
            {trip.fuelTankLiters.toFixed(1)} L / 60 L
          </span>
        </div>

        <div className="t25-amber-screen">
          <div>
            <span>ANLIQ SƏRF</span>
            <strong>
              {trip.dfcoActive
                ? '0.0 L/100 (DFCO)'
                : telemetry.vehicleSpeedKmh >= 4
                ? `${trip.instantFuelL100km.toFixed(1)} L/100km`
                : `${trip.fuelRateLh.toFixed(2)} L/saat`}
            </strong>
          </div>
          <div>
            <span>ORTA (AVERAGE)</span>
            <strong>{trip.avgFuelL100km.toFixed(1)} L/100km</strong>
          </div>
          <div>
            <span>İNJEKSİYA HƏCMİ</span>
            <strong>{trip.injectionVolumeMm3St.toFixed(1)} mm³/st</strong>
          </div>
          <div>
            <span>MENZİL / YÜRÜŞ</span>
            <strong>
              {trip.estimatedRangeKm} km • {trip.tripDistanceKm.toFixed(1)} km
            </strong>
          </div>
        </div>

        <div className="dmg-bar-track">
          <div
            className="dmg-bar-fill"
            style={{
              width: `${trip.fuelTankPct}%`,
              background: trip.lowFuelWarning ? '#ef4444' : '#f59e0b',
            }}
          />
        </div>

        <div className="dmg-action-row">
          <button className="btn-mini" onClick={() => refuelTank(60)}>
            <Fuel size={11} /> 60L Tam Doldur
          </button>
          <button className="btn-mini" onClick={() => refuelTank(0.08)} title="Yanacağın bitib mühərrikin sönməsini sına">
            <Gauge size={11} /> Son Damcı Testi (0.1L)
          </button>
        </div>
      </div>
    </div>
  );
};
