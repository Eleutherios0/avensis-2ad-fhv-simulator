import React from 'react';
import {
  AlertTriangle,
  Camera,
  Gamepad2,
  Gauge,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sliders,
  Smartphone,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { CAMERA_PRESETS } from '../data/dimensions';
import { computeEngineKinematics } from '../engine/kinematics';

export const TopBar: React.FC = () => {
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const setUiMode = useSimulatorStore((s) => s.setUiMode);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const fpsEstimate = useSimulatorStore((s) => s.fpsEstimate);
  const paused = useSimulatorStore((s) => s.paused);
  const timeScale = useSimulatorStore((s) => s.timeScale);
  const soundEnabled = useSimulatorStore((s) => s.soundEnabled);
  const soundVolume = useSimulatorStore((s) => s.soundVolume);
  const soundPerspective = useSimulatorStore((s) => s.soundPerspective);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const gameCameraMode = useSimulatorStore((s) => s.gameCameraMode);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const leftPanelCollapsed = useSimulatorStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = useSimulatorStore((s) => s.rightPanelCollapsed);

  const setPaused = useSimulatorStore((s) => s.setPaused);
  const setLeftPanelCollapsed = useSimulatorStore((s) => s.setLeftPanelCollapsed);
  const setRightPanelCollapsed = useSimulatorStore((s) => s.setRightPanelCollapsed);
  const setTimeScale = useSimulatorStore((s) => s.setTimeScale);
  const setSoundEnabled = useSimulatorStore((s) => s.setSoundEnabled);
  const setSoundVolume = useSimulatorStore((s) => s.setSoundVolume);
  const setSoundPerspective = useSimulatorStore((s) => s.setSoundPerspective);
  const setWorldMode = useSimulatorStore((s) => s.setWorldMode);
  const cycleGameCamera = useSimulatorStore((s) => s.cycleGameCamera);
  const stepSingleDegree = useSimulatorStore((s) => s.stepSingleDegree);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setCutawayAxis = useSimulatorStore((s) => s.setCutawayAxis);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);
  const resetHealthy = useSimulatorStore((s) => s.resetHealthy);
  const setCockpitMode = useSimulatorStore((s) => s.setCockpitMode);
  const setShowPhoneModal = useSimulatorStore((s) => s.setShowPhoneModal);

  const kin = computeEngineKinematics(
    telemetry.crankAngleDeg,
    telemetry.cylinderCombustionQuality,
    [0, 0, 0, 0],
    telemetry.rpm > 100
  );

  const visibleCameras =
    uiMode === 'advanced'
      ? CAMERA_PRESETS
      : CAMERA_PRESETS.filter((p) => !p.advancedOnly);

  const statusClass =
    telemetry.statusLevel === 'healthy'
      ? 'status-healthy'
      : telemetry.statusLevel === 'charging_alert'
      ? 'status-charging'
      : 'status-fault';

  return (
    <header className="topbar">
      <div className="topbar-row">
        <div className="brand-group">
          <button
            className="icon-btn desktop-only"
            onClick={() => setLeftPanelCollapsed(!leftPanelCollapsed)}
            title={leftPanelCollapsed ? 'Sol paneli göstər' : 'Sol paneli gizlət'}
          >
            {leftPanelCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
          </button>
          <div className="brand-title">
            <span className="brand-code">2AD-FHV</span>
            <span className="brand-sub">T25 D-CAT</span>
          </div>

          <div className="mode-switcher" role="tablist" aria-label="Interface Complexity Mode">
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
              <Sliders size={11} /> Tam (Pro)
            </button>
          </div>

          <div className="mode-switcher" role="tablist" aria-label="World Mode">
            <button
              className={`mode-btn ${worldMode === 'open_world' ? 'active' : ''}`}
              onClick={() => setWorldMode('open_world')}
              title="Açıq Xəritə Sürüş & Asqı Poliqonu"
            >
              🗺️ Xəritə
            </button>
            <button
              className={`mode-btn ${worldMode === 'lab_stand' ? 'active-pro' : ''}`}
              onClick={() => setWorldMode('lab_stand')}
              title="Stend / Diaqnostika Rejimi"
            >
              🔬 Stend
            </button>
          </div>

          {worldMode === 'open_world' && (
            <button
              className="ctrl-btn"
              onClick={cycleGameCamera}
              title="Sürüş Kamerası: Takib / Uzaq / Kapot / Salon / Asqı / 360°"
            >
              <Camera size={12} />
              <span>{gameCameraMode === 'chase' ? 'Takib' : gameCameraMode === 'chase_far' ? 'Uzaq' : gameCameraMode === 'hood' ? 'Kapot' : gameCameraMode === 'interior' ? 'Salon' : gameCameraMode === 'suspension_fl' ? 'Asqı' : gameCameraMode === 'orbit' ? '360°' : 'Baxış'}</span>
            </button>
          )}

          <div className={`status-badge ${statusClass}`}>
            {telemetry.chargingFaultActive && <Zap size={12} />}
            <span>{telemetry.statusLabel}</span>
          </div>

          {telemetry.activeDtcs.length > 0 && (
            <div className="dtc-pills">
              {telemetry.activeDtcs.map((dtc) => (
                <button
                  key={dtc.code}
                  className={`dtc-pill dtc-${dtc.severity}`}
                  title={`${dtc.title}${dtc.note ? ' — ' + dtc.note : ''}`}
                  onClick={() => setRightTab('presets')}
                >
                  {dtc.code}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="playback-group">
          <button className="ctrl-btn" onClick={() => setPaused(!paused)}>
            {paused ? <Play size={13} /> : <Pause size={13} />}
            <span>{paused ? 'Başlat' : 'Saxla'}</span>
          </button>

          <div className="sound-group">
            <button
              className={`ctrl-btn ${soundEnabled ? 'sound-on' : ''}`}
              onClick={() => setSoundEnabled(!soundEnabled)}
              title="Canlı Realistik 2AD-FHV Dizel, VNT Turbo, Starter, Yol & EA60 Səsi"
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span className="hide-xs">{soundEnabled ? 'Səs ON' : 'Səs'}</span>
            </button>
            {soundEnabled && (
              <>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={soundVolume}
                  onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                  className="vol-slider desktop-only"
                />
                <button
                  className="ctrl-btn desktop-only"
                  onClick={() =>
                    setSoundPerspective(
                      soundPerspective === 'auto'
                        ? 'cabin'
                        : soundPerspective === 'cabin'
                        ? 'hood_open'
                        : 'auto'
                    )
                  }
                  title="Akustik rejim: Avto (Kuzov) / Salon / Kapot Açıq"
                >
                  <span>
                    {soundPerspective === 'auto'
                      ? 'Avto'
                      : soundPerspective === 'cabin'
                      ? 'Salon'
                      : 'Kapot'}
                  </span>
                </button>
              </>
            )}
          </div>

          {uiMode === 'advanced' && (
            <div className="desktop-only" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <button className="icon-btn" onClick={() => stepSingleDegree(-5)} title="-5° Dirsəkli Val">
                <StepBack size={13} />
              </button>
              <button className="icon-btn" onClick={() => stepSingleDegree(5)} title="+5° Dirsəkli Val">
                <StepForward size={13} />
              </button>
              <div className="crank-readout">
                <span className="crank-deg">{telemetry.crankAngleDeg.toFixed(0)}°</span>
                <div className="stroke-pills">
                  {kin.cylinders.map((c, idx) => (
                    <span key={idx} className={`stroke-pill stroke-${c.stroke.toLowerCase()}`}>
                      C{idx + 1}:{c.stroke.slice(0, 3)}
                    </span>
                  ))}
                </div>
              </div>
              <label className="timescale-wrap" title="Zaman Sürəti (Slow-Mo)">
                <span>{timeScale.toFixed(2)}x</span>
                <input
                  type="range"
                  min={0.01}
                  max={1.0}
                  step={0.01}
                  value={timeScale}
                  onChange={(e) => setTimeScale(parseFloat(e.target.value))}
                />
              </label>
            </div>
          )}

          <button
            className="ctrl-btn"
            style={{
              background: 'linear-gradient(135deg, rgba(14, 116, 144, 0.5), rgba(2, 132, 199, 0.45))',
              borderColor: '#38bdf8',
              color: '#f0f9ff',
              fontWeight: 700,
            }}
            onClick={() => setCockpitMode(true)}
            title="Tam Ekran Sürüş Kokpiti (Analog Qaz, Əyləc, Mufta pedalları & Taxometr)"
          >
            <Gamepad2 size={13} />
            <span className="hide-xs">Kokpit</span>
          </button>

          <button
            className="ctrl-btn phone-cta-btn"
            onClick={() => setShowPhoneModal(true)}
            title="Simulyatoru Telefonda Aç (Ev Wi-Fi & Tailscale 24/7)"
          >
            <Smartphone size={13} />
            <span className="hide-xs">Telefonda Aç</span>
          </button>

          <span className="fps-pill desktop-only" title="Canlı 3D FPS">
            <Gauge size={11} /> {fpsEstimate} FPS
          </span>
        </div>

        <div className="camera-group">
          <Camera size={12} className="muted-icon desktop-only" />
          {visibleCameras.map((preset) => (
            <button
              key={preset.id}
              className={`cam-btn ${cameraPresetId === preset.id ? 'active' : ''}`}
              onClick={() => requestCameraPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
          {uiMode === 'advanced' && (
            <button
              className={`cam-btn ${cutawayAxis !== 'none' ? 'active-cyan' : ''}`}
              onClick={() => setCutawayAxis(cutawayAxis === 'none' ? 'z' : 'none')}
            >
              <Scissors size={12} /> Kəsik
            </button>
          )}
          <button className="icon-btn" onClick={resetHealthy} title="Sağlam Zavod Rejiminə Qaytar (H)">
            <RotateCcw size={13} />
          </button>
          <button
            className="icon-btn desktop-only"
            onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
            title={rightPanelCollapsed ? 'Sağ paneli göstər' : 'Sağ paneli gizlət'}
          >
            {rightPanelCollapsed ? <PanelRightOpen size={13} /> : <PanelRightClose size={13} />}
          </button>
        </div>
      </div>

      {telemetry.chargingFaultActive && (
        <div className="charging-alert-banner">
          <AlertTriangle size={14} />
          <span>
            <strong>ŞARJ NASAZLIĞI: {telemetry.batteryVoltageV.toFixed(1)}V (ALT Duty {telemetry.alternatorDutyPct}%, IB {telemetry.batteryCurrentIbA}A)</strong>{' '}
            • Denso SE0 kömür (&lt;4.5mm) / OAD yoxlanmalıdır (B2799 riski!)
          </span>
        </div>
      )}
    </header>
  );
};
