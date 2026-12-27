import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  Compass,
  Eye,
  FlaskConical,
  Focus,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Power,
  RotateCw,
  Settings,
  Sliders,
  Stethoscope,
  Thermometer,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { engineAudio } from '../engine/engineAudio';
import type { GameCameraMode, GearSelection } from '../engine/types';
import { PARTS_BY_ID } from '../data/partsManifest';
import { RightPanel } from './RightPanel';
import { MyAvensisDiagnosisPanel } from './MyAvensisDiagnosisPanel';
import { DamageSystemPanel } from './DamageSystemPanel';
import { PerformanceDynoPanel } from './PerformanceDynoPanel';
import { CockpitViewsTab, CockpitDriveTab, CockpitLabTab } from './CockpitSettingsTabs';
import { OpenWorldMinimap } from './OpenWorldMinimap';

const CAM_SHORT_LABELS: Record<GameCameraMode, string> = {
  chase: 'Takib',
  chase_far: 'Uzaq',
  hood: 'Kapot',
  interior: 'Salon',
  suspension_fl: 'Asqı',
  orbit: '360°',
  preset: 'Baxış',
};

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
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const steeringLocked = useSimulatorStore((s) => s.steeringLocked);
  const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);
  const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const soundEnabled = useSimulatorStore((s) => s.soundEnabled);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const gameCameraMode = useSimulatorStore((s) => s.gameCameraMode);
  const steeringControlMode = useSimulatorStore((s) => s.steeringControlMode);

  const setControl = useSimulatorStore((s) => s.setControl);
  const setSteeringLocked = useSimulatorStore((s) => s.setSteeringLocked);
  const startEngine = useSimulatorStore((s) => s.startEngine);
  const turnIgnitionOff = useSimulatorStore((s) => s.turnIgnitionOff);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const repairAllDamage = useSimulatorStore((s) => s.repairAllDamage);
  const refuelTank = useSimulatorStore((s) => s.refuelTank);
  const toggleCruiseSet = useSimulatorStore((s) => s.toggleCruiseSet);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);
  const setIsolatedSubsystem = useSimulatorStore((s) => s.setIsolatedSubsystem);
  const setIsolateSelectedPart = useSimulatorStore((s) => s.setIsolateSelectedPart);
  const setUiMode = useSimulatorStore((s) => s.setUiMode);
  const setSoundEnabled = useSimulatorStore((s) => s.setSoundEnabled);
  const cycleGameCamera = useSimulatorStore((s) => s.cycleGameCamera);
  const teleportCar = useSimulatorStore((s) => s.teleportCar);

  const [gasHoldLocked, setGasHoldLocked] = useState(false);
  const [clutchHoldLocked, setClutchHoldLocked] = useState(false);
  const steerTrackRef = useRef<HTMLDivElement>(null);
  const steerPointerRef = useRef<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 760 : false
  );
  const [drawerOpen, setDrawerOpen] = useState<
    'none' | 'views' | 'drive' | 'lab' | 'dyno' | 'damage' | 'problem' | 'diag'
  >('none');

  const hasIsolation = isolatedSubsystem !== null || (isolateSelectedPart && selectedPartId !== null);
  const isolatedLabel =
    isolateSelectedPart && selectedPartId
      ? PARTS_BY_ID[selectedPartId]?.name.split('(')[0].trim() ?? selectedPartId
      : isolatedSubsystem
      ? isolatedSubsystem.replace('_', ' ').toUpperCase()
      : '';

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

  // Android Native Hardware Back Button -> closes open settings drawer cleanly!
  useEffect(() => {
    const onAndroidBack = (e: Event) => {
      if (drawerOpen !== 'none') {
        e.preventDefault();
        setDrawerOpen('none');
      }
    };
    window.addEventListener('androidBackButton', onAndroidBack);
    return () => window.removeEventListener('androidBackButton', onAndroidBack);
  }, [drawerOpen]);

  // Keyboard analog driving in Cockpit Mode (W/Up=Gas, S/Down=Brake, Shift=Clutch, Space=Handbrake, Q/E=Gear, V=Cam, L=Lights, H=Horn, R=Reset; A/D handled smoothly in App.tsx!)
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
      } else if (e.key === ' ') {
        e.preventDefault();
        s.setControl('handbrake', true);
      } else if (e.key === 'Shift') {
        keys.clutch = true;
        s.setControl('clutchPedalPct', 1);
      } else if (e.key === 'e' || e.key === 'E') {
        const idx = GEARS.findIndex((x) => x.g === s.controls.selectedGear);
        if (idx >= 0 && idx < GEARS.length - 1) s.setControl('selectedGear', GEARS[idx + 1].g);
      } else if (e.key === 'q' || e.key === 'Q') {
        const idx = GEARS.findIndex((x) => x.g === s.controls.selectedGear);
        if (idx > 0) s.setControl('selectedGear', GEARS[idx - 1].g);
      } else if (e.key === 'c' || e.key === 'C') {
        s.toggleCruiseSet();
      } else if (e.key === 'v' || e.key === 'V') {
        s.cycleGameCamera();
      } else if (e.key === 'l' || e.key === 'L') {
        s.setControl('headlightsOn', !s.controls.headlightsOn);
      } else if (e.key === 'r' || e.key === 'R') {
        s.resetCarUpright();
      } else if (e.key === 'h' || e.key === 'H') {
        if (!s.soundEnabled) s.setSoundEnabled(true);
        engineAudio.setHorn(true);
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
      } else if (e.key === ' ') {
        s.setControl('handbrake', false);
      } else if (e.key === 'Shift') {
        keys.clutch = false;
        if (!clutchHoldLocked) s.setControl('clutchPedalPct', 0);
      } else if (e.key === 'h' || e.key === 'H') {
        engineAudio.setHorn(false);
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      engineAudio.setHorn(false);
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
  const isOverRev = telemetry.rpm > 4750;
  const rpmClamped = Math.max(0, Math.min(5450, telemetry.rpm));
  const needleAngleDeg = -135 + (rpmClamped / maxRpm) * 270;
  const coolantPct = Math.max(0, Math.min(100, ((telemetry.coolantTempC - 15) / 85) * 100));
  const dmg = telemetry.damage;
  const activeDamageToast =
    dmg.lastEvent &&
    (dmg.engineDestroyed ||
      dmg.gearboxDestroyed ||
      dmg.clutchDestroyed ||
      telemetry.timestampSec - dmg.lastEvent.timestampSec < 5.5)
      ? dmg.lastEvent
      : null;

  return (
    <div className="cockpit-hud">
      {/* CLEAN NON-OVERLAPPING TOP ROW: LEFT CLUSTER + OPEN-WORLD MINIMAP + COMPACT RIGHT ACTIONS */}
      <div className="cockpit-top-row">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' }}>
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
                <line x1="60" y1="64" x2="60" y2="16" stroke={isOverRev ? '#ff2a2a' : telemetry.rpm > 4200 ? '#ef4444' : '#38bdf8'} strokeWidth={isOverRev ? '3.4' : '2.8'} strokeLinecap="round" />
              </g>
              <circle cx="60" cy="60" r="6" fill="#1e293b" stroke={isOverRev ? '#ef4444' : '#38bdf8'} strokeWidth="1.8" />
              <text x="60" y="84" textAnchor="middle" fontSize="14" fontWeight="900" fill={isOverRev ? '#f87171' : '#f8fafc'} fontFamily="Consolas, monospace">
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

            {/* AUTHENTIC AVENSIS T25 AMBER MULTI-INFO TRIP COMPUTER STRIP */}
            <button
              className="cluster-t25-lcd"
              onClick={() => setDrawerOpen('dyno')}
              title="Bort-kompüter, Dyno & 0-100 Ölçümü aç"
            >
              <span>
                {telemetry.trip.dfcoActive
                  ? '0.0 DFCO'
                  : telemetry.vehicleSpeedKmh >= 4
                  ? `${telemetry.trip.instantFuelL100km.toFixed(1)} L/100`
                  : `${telemetry.trip.fuelRateLh.toFixed(1)} L/h`}
              </span>
              <span>AVG {telemetry.trip.avgFuelL100km.toFixed(1)}</span>
              <span className={telemetry.trip.lowFuelWarning ? 'lcd-low-fuel' : ''}>
                ⛽{telemetry.trip.fuelTankLiters.toFixed(0)}L
              </span>
            </button>

            <div className="cluster-leds">
              <button
                className="led-pill on-cyan"
                style={{ cursor: 'pointer' }}
                onClick={() => setDrawerOpen('dyno')}
                title="Canlı Mühərrik Gücü & 0-100 Taymer"
              >
                <Zap size={9} /> {telemetry.dyno.enginePowerPs.toFixed(0)}PS
              </button>

              {(telemetry.traction.trcIntervening || telemetry.traction.wheelSlipPct > 12) && (
                <span className="led-pill on-amber led-flash">
                  SLIP {telemetry.traction.wheelSlipPct}%
                </span>
              )}

              {telemetry.traction.absIntervening && (
                <span className="led-pill on-amber led-flash">ABS</span>
              )}

              {(!telemetry.traction.trcEnabled || telemetry.traction.c1201VscTrcDisabled) && (
                <button
                  className="led-pill on-amber"
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    telemetry.traction.c1201VscTrcDisabled
                      ? setDrawerOpen('dyno')
                      : setControl('trcEnabled', !controls.trcEnabled)
                  }
                  title={telemetry.traction.c1201VscTrcDisabled ? 'C1201 mühərrik xətası VSC/TRC-ni bloklayıb' : 'TRC qoş'}
                >
                  {telemetry.traction.c1201VscTrcDisabled ? 'VSC/TRC!' : 'TRC OFF'}
                </button>
              )}

              {(telemetry.traction.cruiseActive || (telemetry.vehicleSpeedKmh >= 38 && controls.selectedGear >= 3 && !telemetry.traction.c1201VscTrcDisabled)) && (
                <button
                  className={`led-pill ${telemetry.traction.cruiseActive ? 'on-green' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={toggleCruiseSet}
                  title="Toyota Cruise Control SET / CANCEL (C)"
                >
                  <Compass size={9} />{' '}
                  {telemetry.traction.cruiseActive ? `CRUISE ${telemetry.traction.cruiseTargetKmh}` : 'SET'}
                </button>
              )}

              <span className={`led-pill ${telemetry.chargingFaultActive ? 'on-red' : ''}`}>
                {telemetry.batteryVoltageV.toFixed(1)}V
              </span>
              {dmg.overallHealth < 99 && (
                <button
                  className={`led-pill ${dmg.overallHealth < 55 || dmg.engineDestroyed || dmg.gearboxDestroyed ? 'on-red' : 'on-amber'}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setDrawerOpen('damage')}
                  title="Mexaniki zərər vəziyyəti — təmir üçün kliklə"
                >
                  <Wrench size={9} /> {dmg.overallHealth.toFixed(0)}%
                </button>
              )}
            </div>
          </div>
          </div>
          {worldMode === 'open_world' && (
            <OpenWorldMinimap onQuickTeleport={teleportCar} />
          )}
        </div>

        {/* ULTRA-CLEAN TOP-RIGHT: START/STOP, CAMERA, SOUND, FULLSCREEN & SETTINGS */}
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

          {worldMode === 'open_world' && (
            <button
              className="cockpit-pill-btn cockpit-cam-pill"
              onClick={cycleGameCamera}
              title="Sürüş Kamerasını Dəyiş (V): Takib / Uzaq / Kapot / Salon / Asqı / 360°"
            >
              <Camera size={14} />
              <span>{CAM_SHORT_LABELS[gameCameraMode]}</span>
            </button>
          )}

          <button
            className={`cockpit-pill-btn ${soundEnabled ? 'is-on' : ''}`}
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'Realistik 2AD-FHV Səsini Bağla' : 'Realistik 2AD-FHV Səsini Aç'}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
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
            onClick={() => setDrawerOpen(drawerOpen === 'none' ? 'views' : 'none')}
            title="Görünüş, Ayarlar, Testlər & ECU Diaqnostika"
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

        {hasIsolation && (
          <div className="cockpit-banner banner-isolation">
            <Focus size={12} color="#38bdf8" />
            <span>
              Tək göstərilir: <strong>{isolatedLabel}</strong>
            </span>
            <button
              className="banner-action-btn"
              onClick={() => {
                setIsolatedSubsystem(null);
                setIsolateSelectedPart(false);
              }}
            >
              Hamısını Göstər
            </button>
          </div>
        )}

        {activeDamageToast && (
          <div className={`cockpit-banner banner-damage sev-${activeDamageToast.severity}`}>
            <AlertTriangle size={13} />
            <span>
              <strong>{activeDamageToast.title}</strong> {activeDamageToast.detail}
            </span>
            <button
              className="banner-action-btn"
              onClick={() => {
                if (dmg.engineDestroyed || dmg.gearboxDestroyed || dmg.clutchDestroyed) {
                  repairAllDamage();
                } else {
                  setDrawerOpen('damage');
                }
              }}
            >
              {dmg.engineDestroyed || dmg.gearboxDestroyed || dmg.clutchDestroyed ? 'Təmir Et' : 'Bax'}
            </button>
          </div>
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
                if (telemetry.trip.fuelTankLiters <= 0.05) {
                  refuelTank(60);
                  return;
                }
                if (dmg.engineDestroyed) {
                  repairAllDamage();
                  return;
                }
                setClutchHoldLocked(false);
                setControl('selectedGear', 0);
                setControl('throttle', 0);
                setControl('clutchPedalPct', 0);
                startEngine();
              }}
            >
              {telemetry.trip.fuelTankLiters <= 0.05 ? '⛽ 60L Doldur' : dmg.engineDestroyed ? 'Təmir Et' : 'N & Start'}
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
          <button
            className={`handbrake-pill-btn ${controls.handbrake ? 'is-engaged' : ''}`}
            onClick={() => setControl('handbrake', !controls.handbrake)}
            title="Mexaniki Əl Əyləci (Space) — Yoxuşda saxlama və drift üçün"
          >
            <span>(P)</span>
            <small>{controls.handbrake ? 'ÇƏKİLİ' : 'ƏL ƏYL.'}</small>
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER: INTERACTIVE 3-SPOKE AVENSIS STEERING WHEEL & ACKERMANN TOUCH SLIDER (A/D or ←/→) */}
      <div className="cockpit-steering-dock">
        <div className="steer-top-pills">
          <button
            className={`pedal-lock-btn ${steeringLocked ? 'is-locked' : ''}`}
            onClick={() => {
              const next = !steeringLocked;
              setSteeringLocked(next);
              if (!next) setControl('steeringInput', 0);
            }}
            title="Sükan bucağını kilidlə (3D-də reyka, şarovoy və qranatı dönmüş vəziyyətdə incələmək üçün)"
          >
            {steeringLocked ? <Lock size={10} /> : <Unlock size={10} />}
            <span>{steeringLocked ? 'Sükan Kilid' : 'Kilid'}</span>
          </button>

          <button
            className={`pedal-lock-btn ${cameraPresetId === 'steering_rack' ? 'is-locked' : ''}`}
            onClick={() =>
              requestCameraPreset(cameraPresetId === 'steering_rack' ? 'full_vehicle' : 'steering_rack')
            }
            title="3D Kameranı Sükan Reykası, U-Joint və Dönmə Mexanizminə yaxınlaşdır"
          >
            <Eye size={10} />
            <span>Reyka</span>
          </button>

          {Math.abs(controls.steeringInput ?? 0) > 0.02 && (
            <button
              className="pedal-lock-btn"
              onClick={() => setControl('steeringInput', 0)}
              title="Sükanı dərhal düzəlt (0°)"
            >
              <span>0°</span>
            </button>
          )}
        </div>

        {steeringControlMode === 'buttons' ? (
          <div className="steer-btn-pad">
            <button
              className="steer-dir-btn"
              onPointerDown={(e) => {
                e.preventDefault();
                setControl('steeringInput', -0.92);
              }}
              onPointerUp={() => !steeringLocked && setControl('steeringInput', 0)}
              onPointerLeave={() => !steeringLocked && setControl('steeringInput', 0)}
              onPointerCancel={() => !steeringLocked && setControl('steeringInput', 0)}
            >
              ◀ SOL
            </button>
            <button
              className="steer-dir-btn"
              onPointerDown={(e) => {
                e.preventDefault();
                setControl('steeringInput', 0.92);
              }}
              onPointerUp={() => !steeringLocked && setControl('steeringInput', 0)}
              onPointerLeave={() => !steeringLocked && setControl('steeringInput', 0)}
              onPointerCancel={() => !steeringLocked && setControl('steeringInput', 0)}
            >
              SAĞ ▶
            </button>
          </div>
        ) : (
          <div
            ref={steerTrackRef}
            className="steer-touch-pad"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              steerPointerRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              setControl('steeringInput', Number(Math.max(-1, Math.min(1, norm)).toFixed(3)));
            }}
            onPointerMove={(e) => {
              if (steerPointerRef.current !== e.pointerId) return;
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              setControl('steeringInput', Number(Math.max(-1, Math.min(1, norm)).toFixed(3)));
            }}
            onPointerUp={(e) => {
              if (steerPointerRef.current !== e.pointerId) return;
              e.preventDefault();
              e.stopPropagation();
              steerPointerRef.current = null;
              if (!steeringLocked) {
                setControl('steeringInput', 0);
              }
            }}
            onPointerCancel={(e) => {
              if (steerPointerRef.current !== e.pointerId) return;
              steerPointerRef.current = null;
              if (!steeringLocked) {
                setControl('steeringInput', 0);
              }
            }}
          >
            <span className="steer-dir-lbl">◀ SOL</span>

            <div className="steer-wheel-center">
              <svg
                viewBox="0 0 64 64"
                className="steer-wheel-svg"
                style={{
                  transform: `rotate(${telemetry.steering?.steeringWheelDeg ?? 0}deg)`,
                }}
              >
                <circle cx="32" cy="32" r="27" fill="none" stroke="#cbd5e1" strokeWidth="5.2" />
                {/* Top 12-o'clock cyan alignment marker */}
                <line x1="32" y1="2.5" x2="32" y2="8" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
                {/* 3 Sculpted Avensis T25 Spokes + Airbag Hub */}
                <path d="M8 30 L23 28 L41 28 L56 30 L56 35 L40 36 L35 57 L29 57 L24 36 L8 35 Z" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
                <ellipse cx="32" cy="32" rx="9" ry="7.5" fill="#1e293b" stroke="#7dd3fc" strokeWidth="1.4" />
              </svg>
            </div>

            <span className="steer-dir-lbl">SAĞ ▶</span>

            {/* Sliding Thumb Position Indicator along bottom of pad */}
            <div className="steer-rail-bar">
              <div
                className="steer-rail-thumb"
                style={{
                  left: `${50 + (telemetry.steering?.steeringInput ?? 0) * 46}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="steer-telemetry-line">
          <span>
            {(telemetry.steering?.steerLeftDeg ?? 0) > 0.4
              ? `SOL ${telemetry.steering.steerLeftDeg.toFixed(0)}°/${telemetry.steering.steerRightDeg.toFixed(0)}°`
              : (telemetry.steering?.steerRightDeg ?? 0) < -0.4
              ? `SAĞ ${Math.abs(telemetry.steering.steerRightDeg).toFixed(0)}°/${Math.abs(telemetry.steering.steerLeftDeg).toFixed(0)}°`
              : 'DÜZ 0.0° (A / D)'}
          </span>
          {telemetry.steering?.turningRadiusM && (
            <span>• R={telemetry.steering.turningRadiusM.toFixed(1)}m</span>
          )}
          {Math.abs(telemetry.steering?.lateralAccelG ?? 0) >= 0.05 && (
            <span style={{ color: telemetry.steering.understeerScrub ? '#f87171' : '#fbbf24' }}>
              • {Math.abs(telemetry.steering.lateralAccelG).toFixed(2)}G
            </span>
          )}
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

      {/* SETTINGS & DIAGNOSTICS SLIDE-OVER DRAWER (ALL DESKTOP VISIBILITY, LAB & ECU TOOLS ORGANIZED CLEANLY HERE!) */}
      {drawerOpen !== 'none' && (
        <div className="cockpit-drawer">
          <div className="cockpit-drawer-header">
            <div className="cockpit-drawer-tabs">
              <button
                className={drawerOpen === 'views' ? 'active' : ''}
                onClick={() => setDrawerOpen('views')}
                title="Bütün 3D görünüş qatları, 7 sistem, 17 kamera, sökülmə və 3D kəsik"
              >
                <Layers size={11} /> Görünüş
              </button>
              <button
                className={drawerOpen === 'drive' ? 'active' : ''}
                onClick={() => setDrawerOpen('drive')}
                title="Sürüş, zaman sürəti, səs, hava, yoxuş, 6-zona istilik və masaüstü keçid"
              >
                <Sliders size={11} /> Sürüş
              </button>
              <button
                className={drawerOpen === 'lab' ? 'active' : ''}
                onClick={() => setDrawerOpen('lab')}
                title="Techstream Snapshots, RLO Şarj Testi, 4-Şüşə Piezo Obratka və TSB Lab"
              >
                <FlaskConical size={11} /> Test
              </button>
              <button
                className={drawerOpen === 'dyno' ? 'active' : ''}
                onClick={() => setDrawerOpen('dyno')}
                title="Canlı Dyno qrafiki, 0-100 taymer və bort-kompüter"
              >
                <Timer size={11} /> Dyno
              </button>
              <button
                className={drawerOpen === 'damage' ? 'active' : ''}
                onClick={() => setDrawerOpen('damage')}
                title="Mexaniki zərər və təmir paneli"
              >
                <Wrench size={11} /> Zərər{dmg.overallHealth < 99 ? ` ${dmg.overallHealth.toFixed(0)}%` : ''}
              </button>
              <button
                className={drawerOpen === 'problem' ? 'active' : ''}
                onClick={() => setDrawerOpen('problem')}
                title="Hal-hazırkı Avensis problemi və OEM parça kodları"
              >
                <Stethoscope size={11} /> Problem
              </button>
              <button
                className={drawerOpen === 'diag' ? 'active' : ''}
                onClick={() => {
                  setRightTab('oscilloscope');
                  setDrawerOpen('diag');
                }}
                title="ECU Data List, 12 Osiloskop, DTC, JSON/CSV, Manual Faults və Bələdçi"
              >
                <Activity size={11} /> ECU
              </button>
            </div>
            <button className="icon-btn" onClick={() => setDrawerOpen('none')} title="Bağla">
              <X size={14} />
            </button>
          </div>

          {drawerOpen === 'views' ? (
            <CockpitViewsTab onCloseDrawer={() => setDrawerOpen('none')} />
          ) : drawerOpen === 'drive' ? (
            <CockpitDriveTab
              onOpenProblem={() => setDrawerOpen('problem')}
              onCloseDrawer={() => setDrawerOpen('none')}
            />
          ) : drawerOpen === 'lab' ? (
            <CockpitLabTab
              onOpenNarrator={() => {
                setRightTab('narrator');
                setDrawerOpen('diag');
              }}
            />
          ) : drawerOpen === 'dyno' ? (
            <div className="cockpit-drawer-body">
              <PerformanceDynoPanel />
            </div>
          ) : drawerOpen === 'damage' ? (
            <div className="cockpit-drawer-body">
              <DamageSystemPanel onCloseDrawer={() => setDrawerOpen('none')} />
            </div>
          ) : drawerOpen === 'problem' ? (
            <div className="cockpit-drawer-body">
              <MyAvensisDiagnosisPanel onCloseDrawer={() => setDrawerOpen('none')} />
            </div>
          ) : (
            <div className="cockpit-drawer-body cockpit-drawer-diag">
              <div className="cockpit-ecu-mode-bar">
                <span>ECU Panel Rejimi:</span>
                <div className="mode-switcher">
                  <button
                    className={`mode-btn ${uiMode === 'basic' ? 'active' : ''}`}
                    onClick={() => setUiMode('basic')}
                  >
                    Sadə
                  </button>
                  <button
                    className={`mode-btn ${uiMode === 'advanced' ? 'active-pro' : ''}`}
                    onClick={() => setUiMode('advanced')}
                  >
                    Tam (Pro: JSON/CSV/Faults)
                  </button>
                </div>
              </div>
              <RightPanel />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
