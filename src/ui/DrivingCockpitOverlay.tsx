import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Car,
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

interface AnalogPedalProps {
  label: string;
  sublabel: string;
  value: number; // 0..1
  onChange: (val: number) => void;
  variant: 'gas' | 'brake' | 'clutch';
  locked?: boolean;
  biteZone?: [number, number]; // e.g., [0.22, 0.78] for clutch
}

/**
 * Multi-touch proportional analog automotive pedal with Pointer Capture.
 * Slide finger vertically (bottom = light, top = 100% floor) for smooth analog modulation;
 * lifts cleanly back to 0% when finger is released (unless cruise-locked).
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
    // Bottom of pedal pad = 12% light touch, Top of pedal pad = 100% full push!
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
        {/* Proportional fill bar */}
        <div className="analog-pedal-fill" style={{ height: `${pct}%` }} />

        {/* LuK SAC Clutch Bite Zone band */}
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

        {/* Metallic automotive rubber grip ribs */}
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
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const soundEnabled = useSimulatorStore((s) => s.soundEnabled);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);

  const setControl = useSimulatorStore((s) => s.setControl);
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 760 : false
  );
  const [drawerOpen, setDrawerOpen] = useState<'none' | 'quick' | 'diag'>('none');

  // Track fullscreen & portrait state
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
        s.setControl('clutchPedalPct', 0);
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [gasHoldLocked]);

  const toggleFullscreenLandscape = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (orient?.lock) {
          try {
            await orient.lock('landscape');
          } catch {
            // Some browsers ignore lock without PWA install; fullscreen still succeeds!
          }
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen
    }
  };

  const cycleCamera = () => {
    const idx = QUICK_CAMERAS.findIndex((c) => c.id === cameraPresetId);
    const next = QUICK_CAMERAS[(idx + 1) % QUICK_CAMERAS.length];
    requestCameraPreset(next.id);
  };

  const shiftGearBy = (delta: -1 | 1) => {
    const idx = GEARS.findIndex((x) => x.g === controls.selectedGear);
    const nextIdx = Math.max(0, Math.min(GEARS.length - 1, idx + delta));
    setControl('selectedGear', GEARS[nextIdx].g);
  };

  // Analog Tachometer SVG geometry (225° sweep from -202.5° to +22.5°)
  const maxRpm = 5000;
  const rpmClamped = Math.max(0, Math.min(maxRpm, telemetry.rpm));
  const needleAngleDeg = -135 + (rpmClamped / maxRpm) * 270;
  const coolantPct = Math.max(0, Math.min(100, ((telemetry.coolantTempC - 15) / 85) * 100));

  const currentCamLabel =
    QUICK_CAMERAS.find((c) => c.id === cameraPresetId)?.label ?? 'Kamera';

  return (
    <div className="cockpit-hud">
      {/* TOP-LEFT: ANALOG TACHOMETER & COMPACT INSTRUMENT CLUSTER */}
      <div className="cockpit-cluster">
        <div className="tacho-dial-wrap">
          <svg viewBox="0 0 120 120" className="tacho-svg">
            <defs>
              <linearGradient id="tachoArc" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="68%" stopColor="#4ade80" />
                <stop offset="86%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="54" fill="rgba(7, 12, 20, 0.84)" stroke="rgba(56, 189, 248, 0.32)" strokeWidth="2" />
            {/* Scale ticks 0..5 (x1000 RPM) */}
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
            {/* Glowing Analog Needle */}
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
            <span className={`led-pill ${telemetry.ignitionState === 'glow_preheat' ? 'on-amber' : ''}`}>
              <Flame size={10} /> {telemetry.glowPlugTipTempC > 200 ? `${telemetry.glowPlugTipTempC}°` : 'Şam'}
            </span>
            <span className={`led-pill ${telemetry.chargingFaultActive ? 'on-red' : ''}`}>
              {telemetry.batteryVoltageV.toFixed(1)}V
            </span>
            <span className="led-pill">{telemetry.engineTorqueNm}Nm</span>
          </div>
        </div>
      </div>

      {/* TOP-CENTER: CONTEXTUAL LIVE STATUS (Startup / Stall / Thermal Scale / Portrait Rotate Hint) */}
      <div className="cockpit-center-banners">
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

      {/* TOP-RIGHT: 1-TAP AUTOMOTIVE ACTION STRIP (ZERO NESTED MENUS!) */}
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

        <button className="cockpit-pill-btn" onClick={() => triggerColdStartDemo()} title="20°C Soyuqdan İşə Sal & Qızma">
          <Snowflake size={14} />
          <span className="pill-lbl">20°C</span>
        </button>

        <button
          className={`cockpit-pill-btn ${thermalViewMode ? 'is-hot' : ''}`}
          onClick={() => setThermalViewMode(!thermalViewMode)}
          title="3D İstilik Rəngləri"
        >
          <Thermometer size={14} />
        </button>

        <button
          className={`cockpit-pill-btn ${showWagonBody ? 'is-on' : ''}`}
          onClick={() => setShowWagonBody(!showWagonBody)}
          title="Avensis Kuzov Göstər/Gizlət"
        >
          <Car size={14} />
        </button>

        <button
          className={`cockpit-pill-btn ${xrayMode ? 'is-on' : ''}`}
          onClick={() => setXrayMode(!xrayMode)}
          title="Şəffaf X-Ray"
        >
          <Eye size={14} />
        </button>

        <button className="cockpit-pill-btn" onClick={cycleCamera} title="Kamera Bucağını Dəyiş">
          <Camera size={14} />
          <span className="pill-lbl">{currentCamLabel}</span>
        </button>

        <button
          className={`cockpit-pill-btn ${soundEnabled ? 'is-on' : ''}`}
          onClick={() => {
            const next = !soundEnabled;
            engineAudio.setEnabled(next);
            setSoundEnabled(next);
          }}
          title="Mühərrik Səsi"
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <button
          className={`cockpit-pill-btn ${isFullscreen ? 'is-on' : ''}`}
          onClick={toggleFullscreenLandscape}
          title="Tam Ekran Landscape"
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>

        <button
          className={`cockpit-pill-btn ${drawerOpen !== 'none' ? 'is-on' : ''}`}
          onClick={() => setDrawerOpen(drawerOpen === 'none' ? 'quick' : 'none')}
          title="Sürətli Ayarlar & Diaqnostika"
        >
          <Settings size={14} />
        </button>
      </div>

      {/* BOTTOM-LEFT: ANALOG CLUTCH PEDAL + INSTANT GEAR SHIFTER */}
      <div className="cockpit-bottom-left">
        <AnalogPedal
          label="MUFTA"
          sublabel="CLUTCH"
          value={controls.clutchPedalPct}
          onChange={(v) => setControl('clutchPedalPct', v)}
          variant="clutch"
          biteZone={[0.22, 0.78]}
        />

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

      {/* BOTTOM-RIGHT: ANALOG BRAKE + ANALOG ACCELERATOR (GAS) PEDALS */}
      <div className="cockpit-bottom-right">
        <AnalogPedal
          label="ƏYLƏC"
          sublabel="BRAKE"
          value={controls.brakePedalPct}
          onChange={(v) => setControl('brakePedalPct', v)}
          variant="brake"
        />

        <div className="gas-pedal-col">
          <button
            className={`gas-lock-btn ${gasHoldLocked ? 'is-locked' : ''}`}
            onClick={() => {
              const next = !gasHoldLocked;
              setGasHoldLocked(next);
              if (!next) setControl('throttle', 0);
            }}
            title="Qazı sabit saxla (3D-ni iki əllə çevirmək üçün)"
          >
            {gasHoldLocked ? <Lock size={11} /> : <Unlock size={11} />}
            <span>{gasHoldLocked ? 'Sabit' : 'Qaz'}</span>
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

      {/* OPTIONAL SLIDE-OVER DRAWER (ONLY WHEN USER TAPS GEAR ICON!) */}
      {drawerOpen !== 'none' && (
        <div className="cockpit-drawer">
          <div className="cockpit-drawer-header">
            <div className="cockpit-drawer-tabs">
              <button
                className={drawerOpen === 'quick' ? 'active' : ''}
                onClick={() => setDrawerOpen('quick')}
              >
                <Layers size={12} /> Sürətli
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
              <div className="drawer-card">
                <div className="drawer-card-title">Ssenari Seçimi</div>
                <div className="drawer-btn-row">
                  <button
                    className={`btn-mini ${activePresetId === 'my-avensis-real-case' ? 'active-cyan' : ''}`}
                    onClick={() => applyPreset('my-avensis-real-case')}
                  >
                    My Avensis Real Case
                  </button>
                  <button
                    className={`btn-mini ${activePresetId === 'healthy-baseline' ? 'active-cyan' : ''}`}
                    onClick={() => applyPreset('healthy-baseline')}
                  >
                    Sağlam Mühərrik
                  </button>
                </div>
              </div>

              <div className="drawer-card">
                <div className="drawer-card-title">
                  <span>Parçaları Ayır (Part Spread)</span>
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
              </div>

              <div className="drawer-card">
                <div className="drawer-card-title">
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
