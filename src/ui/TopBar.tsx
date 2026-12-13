import React from 'react';
import {
  AlertTriangle,
  Camera,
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
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { engineAudio } from '../engine/engineAudio';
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
  const stepSingleDegree = useSimulatorStore((s) => s.stepSingleDegree);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setCutawayAxis = useSimulatorStore((s) => s.setCutawayAxis);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);
  const resetHealthy = useSimulatorStore((s) => s.resetHealthy);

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
        {/* Brand + BASIC / ADVANCED Mode Switcher + Status */}
        <div className="brand-group">
          <button
            className="icon-btn"
            onClick={() => setLeftPanelCollapsed(!leftPanelCollapsed)}
            title={leftPanelCollapsed ? 'Show Controls Panel' : 'Hide Controls Panel'}
          >
            {leftPanelCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
          </button>
          <div className="brand-title">
            <span className="brand-code">2AD-FHV</span>
            <span className="brand-sub">2.2 D-CAT</span>
          </div>

          <div className="mode-switcher" role="tablist" aria-label="Interface Complexity Mode">
            <button
              className={`mode-btn ${uiMode === 'basic' ? 'active' : ''}`}
              onClick={() => setUiMode('basic')}
              title="Clean Basic Mode: Core Engine & Full Exhaust Line"
            >
              Basic
            </button>
            <button
              className={`mode-btn ${uiMode === 'advanced' ? 'active-pro' : ''}`}
              onClick={() => setUiMode('advanced')}
              title="Advanced Mode: Complete Vehicle Powertrain (Cooling, Oil, Fuel Tank, Gearbox, ECU) & Full Diagnostic Lab"
            >
              <Sliders size={11} /> Advanced
            </button>
          </div>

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

        {/* Playback Controls (Simplified in Basic, Full Crank/Stroke in Advanced) */}
        <div className="playback-group">
          <button className="ctrl-btn" onClick={() => setPaused(!paused)}>
            {paused ? <Play size={13} /> : <Pause size={13} />}
            <span>{paused ? 'Play' : 'Pause'}</span>
          </button>

          <div className="sound-group">
            <button
              className={`ctrl-btn ${soundEnabled ? 'sound-on' : ''}`}
              onClick={() => {
                const next = !soundEnabled;
                engineAudio.setEnabled(next);
                setSoundEnabled(next);
              }}
              title="Toggle 2AD-FHV Diesel Engine Sound (RPM, Piezo Clatter, VNT Turbo & Fault Audio)"
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span>{soundEnabled ? 'Sound ON' : 'Sound'}</span>
            </button>
            {soundEnabled && (
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={soundVolume}
                onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                className="vol-slider"
                title={`Engine Volume: ${Math.round(soundVolume * 100)}%`}
              />
            )}
          </div>

          {uiMode === 'advanced' && (
            <>
              <button className="icon-btn" onClick={() => stepSingleDegree(-5)} title="Step -5° Crank">
                <StepBack size={13} />
              </button>
              <button className="icon-btn" onClick={() => stepSingleDegree(5)} title="Step +5° Crank">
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
              <label className="timescale-wrap" title="Visual Time Scale">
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
            </>
          )}

          <span className="fps-pill" title="Live 3D Render Frame Rate">
            <Gauge size={11} /> {fpsEstimate} FPS
          </span>
        </div>

        {/* Camera Presets */}
        <div className="camera-group">
          <Camera size={12} className="muted-icon" />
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
              <Scissors size={12} /> Cutaway
            </button>
          )}
          <button className="icon-btn" onClick={resetHealthy} title="Reset Healthy Baseline (H)">
            <RotateCcw size={13} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
            title={rightPanelCollapsed ? 'Show Telemetry Panel' : 'Hide Telemetry Panel'}
          >
            {rightPanelCollapsed ? <PanelRightOpen size={13} /> : <PanelRightClose size={13} />}
          </button>
        </div>
      </div>

      {telemetry.chargingFaultActive && (
        <div className="charging-alert-banner">
          <AlertTriangle size={14} />
          <span>
            <strong>CRITICAL HIDDEN FAULT — CHARGING FAULT: {telemetry.batteryVoltageV.toFixed(1)}V</strong>{' '}
            (Running spec: 13.8–14.4V • No OBD DTC set! High risk of battery depletion &amp; B2799 Immobiliser dropout)
          </span>
        </div>
      )}
    </header>
  );
};
