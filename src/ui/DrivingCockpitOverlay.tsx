import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Car,
  Clock,
  Eye,
  Flame,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Power,
  RotateCw,
  Settings,
  Snowflake,
  Thermometer,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { engineAudio } from '../engine/engineAudio';
import type { GearSelection } from '../engine/types';
import { RightPanel } from './RightPanel';

const GEARS: Array<{ g: GearSelection; lbl: string }> = [
  { g: -1, lbl: 'R' },
  { g: 0, lbl: 'N' },
  { g: 1, lbl: '1' },
  { g: 2, lbl: '2' },
  { g: 3, lbl: '3' },
  { g: 4, lbl: '4' },
  { g: 5, lbl: '5' },
  { g: 6, lbl: '6' },
];

const QUICK_CAMERAS = [
  { id: 'overview', label: 'Ümumi' },
  { id: 'starter_startup', label: 'Starter' },
  { id: 'full_vehicle', label: 'Tam Maşın' },
  { id: 'dpnr_tsb', label: 'DPNR' },
  { id: 'egr_intake', label: 'EGR' },
  { id: 'charging_alt', label: 'Şarj/Alt' },
];

const TIME_PRESETS = [
  { val: 0.02, lbl: '0.02×' },
  { val: 0.08, lbl: '0.08×' },
  { val: 0.25, lbl: '0.25×' },
  { val: 1.0, lbl: '1.0× Real' },
];

interface AnalogPedalProps {
  label: string;
  sublabel: string;
  value: number; // 0..1
  onChange: (val: number) => void;
  variant: 'gas' | 'brake' | 'clutch';
  locked?: boolean;
  biteZone?: [number, number];
}

/**
 * Multi-touch proportional analog automotive pedal with Pointer Capture.
 * Slide finger vertically (bottom = light, top = 100% floor) for smooth analog modulation;
 * lifts cleanly back to 0% when finger is released (unless locked).
 */
const AnalogPedal: React.FC<AnalogPedalProps> = ({
  label,
  sublabel,
  value,
  onChange,
  variant,
  locked = false,
  biteZone,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const computeValueFromY = useCallback((clientY: number) => {
    const el = padRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const norm = 1 - (clientY - rect.top) / rect.height;
    return Math.max(0.05, Math.min(1, Number(norm.toFixed(2))));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPressed(true);
    onChange(computeValueFromY(e.clientY));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    onChange(computeValueFromY(e.clientY));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    activePointerRef.current = null;
    setPressed(false);
    if (!locked) {
      onChange(0);
    }
  };

  const pct = Math.round(value * 100);
  const tiltDeg = value * 18;
  const scaleY = 1 - value * 0.06;

  return (
    <div className={`analog-pedal-wrap pedal-${variant}`}>
      <div className="analog-pedal-pct">{pct}%</div>
      <div
        ref={padRef}
        className={`analog-pedal-pad ${pressed || value > 0.02 ? 'is-active' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `perspective(260px) rotateX(${tiltDeg}deg) scaleY(${scaleY})`,
        }}
      >
        <div className="analog-pedal-fill" style={{ height: `${pct}%` }} />

        {biteZone && (
          <div
            className="clutch-bite-band"
            style={{
              bottom: `${biteZone[0] * 100}%`,
              height: `${(biteZone[1] - biteZone[0]) * 100}%`,
            }}
          >
            <span>TUTMA</span>
          </div>
        )}

        <div className="pedal-ribs" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>

        <div className="analog-pedal-labels">
          <strong>{label}</strong>
          <small>{sublabel}</small>
        </div>
      </div>
    </div>
  );
};

export const DrivingCockpitOverlay: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const timeScale = useSimulatorStore((s) => s.timeScale);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const soundEnabled = useSimulatorStore((s) => s.soundEnabled);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);

  const setControl = useSimulatorStore((s) => s.setControl);
  const setTimeScale = useSimulatorStore((s) => s.setTimeScale);
  const startEngine = useSimulatorStore((s) => s.startEngine);
  const turnIgnitionOff = useSimulatorStore((s) => s.turnIgnitionOff);
  const triggerColdStartDemo = useSimulatorStore((s) => s.triggerColdStartDemo);
  const setThermalViewMode = useSimulatorStore((s) => s.setThermalViewMode);
  const setXrayMode = useSimulatorStore((s) => s.setXrayMode);
  const setShowWagonBody = useSimulatorStore((s) => s.setShowWagonBody);
  const setPartSpreadFactor = useSimulatorStore((s) => s.setPartSpreadFactor);
  const setSoundEnabled = useSimulatorStore((s) => s.setSoundEnabled);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const setCockpitMode = useSimulatorStore((s) => s.setCockpitMode);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);

  const [gasHoldLocked, setGasHoldLocked] = useState(false);
  const [clutchHoldLocked, setClutchHoldLocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 760 : false
  );
  const [drawerOpen, setDrawerOpen] = useState<'none' | 'quick' | 'diag'>('none');

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 760);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Keyboard analog driving in Cockpit Mode (W/Up = Gas, S/Down = Brake, Shift = Clutch, Q/E = Gear)
  useEffect(() => {
    const keys = { gas: false, brake: false, clutch: false };
    let rafId = 0;

    const loop = () => {
      const s = useSimulatorStore.getState();
      if (keys.gas) {
        const next = Math.min(1, s.controls.throttle + 0.045);
        if (next !== s.controls.throttle) s.setControl('throttle', Number(next.toFixed(2)));
      }
      if (keys.brake) {
        const next = Math.min(1, s.controls.brakePedalPct + 0.06);
        if (next !== s.controls.brakePedalPct) s.setControl('brakePedalPct', Number(next.toFixed(2)));
      }
      if (keys.gas || keys.brake) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0;
      }
    };

    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const s = useSimulatorStore.getState();
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        keys.gas = true;
        if (!rafId) rafId = requestAnimationFrame(loop);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        keys.brake = true;
        if (!rafId) rafId = requestAnimationFrame(loop);
      } else if (e.key === 'Shift') {
        keys.clutch = true;
        s.setControl('clutchPedalPct', 1);
      } else if (e.key === 'e' || e.key === 'E') {
        const idx = GEARS.findIndex((x) => x.g === s.controls.selectedGear);
        if (idx >= 0 && idx < GEARS.length - 1) s.setControl('selectedGear', GEARS[idx + 1].g);
      } else if (e.key === 'q' || e.key === 'Q') {
        const idx = GEARS.findIndex((x) => x.g === s.controls.selectedGear);
        if (idx > 0) s.setControl('selectedGear', GEARS[idx - 1].g);
      }
    };

    const onUp = (e: KeyboardEvent) => {
      const s = useSimulatorStore.getState();
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        keys.gas = false;
        if (!gasHoldLocked) s.setControl('throttle', 0);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        keys.brake = false;
        s.setControl('brakePedalPct', 0);
      } else if (e.key === 'Shift') {
        keys.clutch = false;
        if (!clutchHoldLocked) s.setControl('clutchPedalPct', 0);
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [gasHoldLocked, clutchHoldLocked]);

  const toggleFullscreenLandscape = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (orient?.lock) {
          try {
            await orient.lock('landscape');
          } catch {
            // Fullscreen still active even if orientation lock is unsupported
          }
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  };

  const shiftGearBy = (delta: -1 | 1) => {
    const idx = GEARS.findIndex((x) => x.g === controls.selectedGear);
    const nextIdx = Math.max(0, Math.min(GEARS.length - 1, idx + delta));
    setControl('selectedGear', GEARS[nextIdx].g);
  };

  const toggleClutchLock = () => {
    const next = !clutchHoldLocked;
    setClutchHoldLocked(next);
    if (next) {
      // One tap locks clutch fully depressed (100%) if not already held, so you can shift gears effortlessly!
      if (controls.clutchPedalPct < 0.25) {
        setControl('clutchPedalPct', 1);
      }
    } else {
      setControl('clutchPedalPct', 0);
    }
  };

  const maxRpm = 5000;
  const rpmClamped = Math.max(0, Math.min(maxRpm, telemetry.rpm));
  const needleAngleDeg = -135 + (rpmClamped / maxRpm) * 270;
  const coolantPct = Math.max(0, Math.min(100, ((telemetry.coolantTempC - 15) / 85) * 100));

  return (
    <div className="cockpit-hud">
      {/* CLEAN NON-OVERLAPPING TOP ROW: LEFT CLUSTER + ONLY 3 ESSENTIAL RIGHT BUTTONS */}
      <div className="cockpit-top-row">
        <div className="cockpit-cluster">
          <div className="tacho-dial-wrap">
            <svg viewBox="0 0 120 120" className="tacho-svg">
              <circle cx="60" cy="60" r="54" fill="rgba(7, 12, 20, 0.84)" stroke="rgba(56, 189, 248, 0.32)" strokeWidth="2" />
              {[0, 1, 2, 3, 4, 5].map((n) => {
                const deg = -135 + (n / 5) * 270;
                const rad = ((deg - 90) * Math.PI) / 180;
                const x1 = 60 + Math.cos(rad) * 41;
                const y1 = 60 + Math.sin(rad) * 41;
                const x2 = 60 + Math.cos(rad) * 49;
                const y2 = 60 + Math.sin(rad) * 49;
                const tx = 60 + Math.cos(rad) * 32;
                const ty = 60 + Math.sin(rad) * 32;
                return (
                  <g key={n}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={n >= 4 ? '#ef4444' : '#94a3b8'}
                      strokeWidth={n >= 4 ? '2.4' : '1.8'}
                    />
                    <text
                      x={tx}
                      y={ty + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill={n >= 4 ? '#f87171' : '#cbd5e1'}
                    >
                      {n}
                    </text>
                  </g>
                );
              })}
              <g transform={`rotate(${needleAngleDeg} 60 60)`}>
                <line x1="60" y1="64" x2="60" y2="16" stroke={telemetry.rpm > 4200 ? '#ef4444' : '#38bdf8'} strokeWidth="2.8" strokeLinecap="round" />
              </g>
              <circle cx="60" cy="60" r="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
              <text x="60" y="84" textAnchor="middle" fontSize="14" fontWeight="900" fill="#f8fafc" fontFamily="Consolas, monospace">
                {telemetry.rpm}
              </text>
              <text x="60" y="95" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#94a3b8">
                RPM ×1000
              </text>
            </svg>
          </div>

          <div className="cluster-digital">
            <div className="cluster-speed-row">
              <span className="cluster-speed">{telemetry.vehicleSpeedKmh.toFixed(0)}</span>
              <span className="cluster-unit">km/h</span>
              <span className={`cluster-gear-badge ${controls.selectedGear === -1 ? 'rev' : controls.selectedGear === 0 ? 'neu' : ''}`}>
                {telemetry.gearLabel}
              </span>
            </div>

            <div className="cluster-temp-row">
              <span className="cluster-lbl">ECT</span>
              <div className="cluster-temp-track">
                <div
                  className="cluster-temp-fill"
                  style={{
                    width: `${coolantPct}%`,
                    background:
                      telemetry.coolantTempC < 50
                        ? '#38bdf8'
                        : telemetry.coolantTempC < 82
                        ? '#4ade80'
                        : '#f59e0b',
                  }}
                />
              </div>
              <strong className="mono-val">{telemetry.coolantTempC.toFixed(0)}°C</strong>
            </div>

            <div className="cluster-leds">
              <span className={`led-pill ${timeScale >= 0.95 ? 'on-green' : ''}`}>
                {timeScale >= 0.95 ? '1.0× REAL' : `${timeScale.toFixed(2)}×`}
              </span>
              <span className={`led-pill ${telemetry.ignitionState === 'glow_preheat' ? 'on-amber' : ''}`}>
                <Flame size={9} /> {telemetry.glowPlugTipTempC > 200 ? `${telemetry.glowPlugTipTempC}°` : 'Şam'}
              </span>
              <span className={`led-pill ${telemetry.chargingFaultActive ? 'on-red' : ''}`}>
                {telemetry.batteryVoltageV.toFixed(1)}V
              </span>
            </div>
          </div>
        </div>

        {/* ULTRA-CLEAN TOP-RIGHT: ONLY START/STOP, FULLSCREEN & SETTINGS (ALL EXTRAS INSIDE SETTINGS!) */}
        <div className="cockpit-top-actions">
          <button
            className={`start-stop-btn ${
              telemetry.stalled
                ? 'is-stall'
                : telemetry.ignitionState === 'glow_preheat' || telemetry.crankingActive
                ? 'is-crank'
                : telemetry.ignitionState === 'running'
                ? 'is-running'
                : 'is-off'
            }`}
            onClick={() => (telemetry.ignitionState === 'running' ? turnIgnitionOff() : startEngine())}
            title="Mühərriki İşə Sal / Söndür"
          >
            <Power size={15} />
            <span>
              {telemetry.ignitionState === 'glow_preheat'
                ? 'ŞAM'
                : telemetry.crankingActive
                ? 'START'
                : telemetry.ignitionState === 'running'
                ? 'STOP'
                : 'START'}
            </span>
          </button>

          <button
            className={`cockpit-pill-btn ${isFullscreen ? 'is-on' : ''}`}
            onClick={toggleFullscreenLandscape}
            title="Tam Ekran Landscape"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          <button
            className={`cockpit-pill-btn ${drawerOpen !== 'none' ? 'is-on' : ''}`}
            onClick={() => setDrawerOpen(drawerOpen === 'none' ? 'quick' : 'none')}
            title="Ayarlar, Zaman Sürəti & Görünüş"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>

      {/* CONTEXTUAL STATUS BANNERS — STRICTLY BELOW TOP ROW, ZERO OVERLAP! */}
      <div className="cockpit-banner-stack">
        {isPortrait && !isFullscreen && (
          <button className="cockpit-banner banner-rotate" onClick={toggleFullscreenLandscape}>
            <RotateCw size={12} />
            <span>Tam Ekran Yatay (Landscape) Modu Aç</span>
          </button>
        )}

        {telemetry.stalled && (
          <div className="cockpit-banner banner-stall">
            <AlertTriangle size={13} />
            <span>
              <strong>STALL!</strong> {telemetry.stallReason}
            </span>
            <button
              className="banner-action-btn"
              onClick={() => {
                setClutchHoldLocked(false);
                setControl('selectedGear', 0);
                setControl('throttle', 0);
                setControl('clutchPedalPct', 0);
                startEngine();
              }}
            >
              N &amp; Start
            </button>
          </div>
        )}

        {(telemetry.ignitionState === 'glow_preheat' || telemetry.crankingActive) && (
          <div className="cockpit-banner banner-start">
            <Power size={12} />
            <span>{telemetry.startupStageLabel}</span>
          </div>
        )}

        {thermalViewMode && !telemetry.stalled && !telemetry.crankingActive && telemetry.ignitionState !== 'glow_preheat' && (
          <div className="cockpit-banner banner-thermal">
            <Thermometer size={12} color="#fb923c" />
            <div className="thermal-mini-bar" />
            <span>
              Blok {telemetry.coolantTempC.toFixed(0)}°C • Rad {telemetry.radiatorTempC.toFixed(0)}°C • Egzoz {telemetry.exhaustTempB1S1C.toFixed(0)}°C
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT: ANALOG CLUTCH (WITH LOCK BUTTON!) + INSTANT GEAR SHIFTER */}
      <div className="cockpit-bottom-left">
        <div className="pedal-col">
          <button
            className={`pedal-lock-btn clutch-lock ${clutchHoldLocked ? 'is-locked' : ''}`}
            onClick={toggleClutchLock}
            title="Muftanı basılı kilidlə (ötürməni rahat dəyişmək üçün)"
          >
            {clutchHoldLocked ? <Lock size={11} /> : <Unlock size={11} />}
            <span>{clutchHoldLocked ? 'Basılı' : 'Kilid'}</span>
          </button>
          <AnalogPedal
            label="MUFTA"
            sublabel="CLUTCH"
            value={controls.clutchPedalPct}
            onChange={(v) => setControl('clutchPedalPct', v)}
            variant="clutch"
            locked={clutchHoldLocked}
            biteZone={[0.22, 0.78]}
          />
        </div>

        <div className="cockpit-gearbox">
          <div className="gear-seq-row">
            <button className="gear-seq-btn" onClick={() => shiftGearBy(-1)} title="Pillə aşağı">
              −
            </button>
            <div className={`gear-seq-display ${controls.selectedGear === -1 ? 'rev' : ''}`}>
              {telemetry.gearLabel}
            </div>
            <button className="gear-seq-btn" onClick={() => shiftGearBy(1)} title="Pillə yuxarı">
              +
            </button>
          </div>
          <div className="gear-quick-grid">
            {GEARS.map(({ g, lbl }) => (
              <button
                key={lbl}
                className={`gear-mini-btn ${controls.selectedGear === g ? (g === -1 ? 'active-rev' : 'active') : ''}`}
                onClick={() => setControl('selectedGear', g)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* BOTTOM-RIGHT: ANALOG BRAKE + ANALOG ACCELERATOR (WITH LOCK BUTTON!) */}
      <div className="cockpit-bottom-right">
        <AnalogPedal
          label="ƏYLƏC"
          sublabel="BRAKE"
          value={controls.brakePedalPct}
          onChange={(v) => setControl('brakePedalPct', v)}
          variant="brake"
        />

        <div className="pedal-col">
          <button
            className={`pedal-lock-btn ${gasHoldLocked ? 'is-locked' : ''}`}
            onClick={() => {
              const next = !gasHoldLocked;
              setGasHoldLocked(next);
              if (!next) setControl('throttle', 0);
            }}
            title="Qazı sabit saxla (3D-ni iki əllə çevirmək üçün)"
          >
            {gasHoldLocked ? <Lock size={11} /> : <Unlock size={11} />}
            <span>{gasHoldLocked ? 'Sabit' : 'Kilid'}</span>
          </button>
          <AnalogPedal
            label="QAZ"
            sublabel="GAS"
            value={controls.throttle}
            onChange={(v) => setControl('throttle', v)}
            variant="gas"
            locked={gasHoldLocked}
          />
        </div>
      </div>

      {/* SETTINGS & DIAGNOSTICS SLIDE-OVER DRAWER (ALL EXTRA BUTTONS LIVE CLEANLY HERE!) */}
      {drawerOpen !== 'none' && (
        <div className="cockpit-drawer">
          <div className="cockpit-drawer-header">
            <div className="cockpit-drawer-tabs">
              <button
                className={drawerOpen === 'quick' ? 'active' : ''}
                onClick={() => setDrawerOpen('quick')}
              >
                <Layers size={12} /> Ayarlar
              </button>
              <button
                className={drawerOpen === 'diag' ? 'active' : ''}
                onClick={() => {
                  setRightTab('oscilloscope');
                  setDrawerOpen('diag');
                }}
              >
                <Activity size={12} /> Diaqnostika
              </button>
            </div>
            <button className="icon-btn" onClick={() => setDrawerOpen('none')}>
              <X size={14} />
            </button>
          </div>

          {drawerOpen === 'quick' ? (
            <div className="cockpit-drawer-body">
              {/* REAL-TIME (1.0x) vs SLOW-MOTION TIME SPEED CONTROL */}
              <div className="drawer-card">
                <div className="drawer-card-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} /> Zaman Sürəti (Real-Time / Slow-Mo)
                  </span>
                  <strong className="mono-val" style={{ color: timeScale >= 0.95 ? '#4ade80' : '#38bdf8' }}>
                    {timeScale >= 0.95 ? '1.00× REAL-TIME' : `${timeScale.toFixed(2)}×`}
                  </strong>
                </div>
                <div className="drawer-time-grid">
                  {TIME_PRESETS.map((p) => (
                    <button
                      key={p.val}
                      className={`btn-mini ${Math.abs(timeScale - p.val) < 0.015 ? 'active-cyan' : ''}`}
                      onClick={() => setTimeScale(p.val)}
                    >
                      {p.lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0.01}
                  max={1.0}
                  step={0.01}
                  value={timeScale}
                  onChange={(e) => setTimeScale(parseFloat(e.target.value))}
                />
                <div style={{ fontSize: 9.5, color: '#94a3b8' }}>
                  1.00× = Real-time (800 RPM = saniyədə 13.3 dövr) • 0.08× = Yavaş izləmə
                </div>
              </div>

              {/* VIEW & SIMULATION TOGGLES (MOVED OFF SCREEN TO KEEP VIEWPORT CLEAN!) */}
              <div className="drawer-card">
                <div className="drawer-card-title">Görünüş &amp; Nümayiş</div>
                <div className="drawer-toggle-grid">
                  <button
                    className="btn-mini"
                    onClick={() => {
                      triggerColdStartDemo();
                      setDrawerOpen('none');
                    }}
                  >
                    <Snowflake size={12} /> 20°C Soyuq Start
                  </button>
                  <button
                    className={`btn-mini ${thermalViewMode ? 'active-orange' : ''}`}
                    onClick={() => setThermalViewMode(!thermalViewMode)}
                  >
                    <Thermometer size={12} /> İstilik Rəngi
                  </button>
                  <button
                    className={`btn-mini ${showWagonBody ? 'active-cyan' : ''}`}
                    onClick={() => setShowWagonBody(!showWagonBody)}
                  >
                    <Car size={12} /> Kuzov
                  </button>
                  <button
                    className={`btn-mini ${xrayMode ? 'active-cyan' : ''}`}
                    onClick={() => setXrayMode(!xrayMode)}
                  >
                    <Eye size={12} /> Şəffaf X-Ray
                  </button>
                  <button
                    className={`btn-mini ${soundEnabled ? 'active-cyan' : ''}`}
                    onClick={() => {
                      const next = !soundEnabled;
                      engineAudio.setEnabled(next);
                      setSoundEnabled(next);
                    }}
                  >
                    {soundEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />} Mühərrik Səsi
                  </button>
                  <button
                    className={`btn-mini ${activePresetId === 'my-avensis-real-case' ? 'active-orange' : ''}`}
                    onClick={() =>
                      applyPreset(
                        activePresetId === 'my-avensis-real-case' ? 'healthy-baseline' : 'my-avensis-real-case'
                      )
                    }
                  >
                    {activePresetId === 'my-avensis-real-case' ? 'Sağlam Rejim' : 'My Avensis Case'}
                  </button>
                </div>
              </div>

              {/* CAMERA ANGLES */}
              <div className="drawer-card">
                <div className="drawer-card-title">Kamera Bucaqları</div>
                <div className="drawer-cam-grid">
                  {QUICK_CAMERAS.map((c) => (
                    <button
                      key={c.id}
                      className={`btn-mini ${cameraPresetId === c.id ? 'active-cyan' : ''}`}
                      onClick={() => requestCameraPreset(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* PART SPREAD & COOLANT TEMP */}
              <div className="drawer-card">
                <div className="drawer-card-title">
                  <span>Parçaları Ayır (Spread)</span>
                  <strong className="mono-val">{Math.round(partSpreadFactor * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={partSpreadFactor}
                  onChange={(e) => setPartSpreadFactor(parseFloat(e.target.value))}
                />

                <div className="drawer-card-title" style={{ marginTop: 4 }}>
                  <span>Coolant Temp (Antifriz)</span>
                  <strong className="mono-val">{telemetry.coolantTempC.toFixed(0)}°C</strong>
                </div>
                <input
                  type="range"
                  min={15}
                  max={98}
                  step={1}
                  value={Math.round(telemetry.coolantTempC)}
                  onChange={(e) => setControl('engineTempC', Number(e.target.value))}
                />
              </div>

              <button
                className="btn-mini full-width"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px' }}
                onClick={() => setCockpitMode(false)}
              >
                <Monitor size={13} />
                <span>Tam Masaüstü Panelinə Keç</span>
              </button>
            </div>
          ) : (
            <div className="cockpit-drawer-body cockpit-drawer-diag">
              <RightPanel />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
