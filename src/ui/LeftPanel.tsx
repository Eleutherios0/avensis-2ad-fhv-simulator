import React, { useState } from 'react';
import {
  Activity,
  Disc,
  Eye,
  Flame,
  FlaskConical,
  Focus,
  Layers,
  Microscope,
  Play,
  Scissors,
  Search,
  Sliders,
  Snowflake,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { CutawayAxis } from '../store/useSimulatorStore';
import type { GearSelection } from '../engine/types';
import { PARTS_MANIFEST } from '../data/partsManifest';
import type { SubsystemId } from '../data/partsManifest';

const SUBSYSTEM_ITEMS: Array<{ id: SubsystemId; label: string; color: string }> = [
  { id: 'mechanical', label: 'Mühərrik Nüvəsi & Şarj', color: '#38bdf8' },
  { id: 'intake_turbo', label: 'Hava, VNT Turbo & İnterkuler', color: '#f59e0b' },
  { id: 'fuel', label: 'HP3 Nasos, Rail & Piezo', color: '#4ade80' },
  { id: 'exhaust_dcat', label: 'EGR, NSR+DPNR, DOC & Egzoz', color: '#f87171' },
  { id: 'drivetrain_aux', label: 'EA60 Qutu & Şəffaf Təkərlər', color: '#7dd3fc' },
  { id: 'cooling', label: 'Radiator, Fan & Antifriz', color: '#2dd4bf' },
  { id: 'lubrication', label: 'Karter, Filtr & Yağ Soyuducu', color: '#facc15' },
];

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

export const LeftPanel: React.FC = () => {
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const setUiMode = useSimulatorStore((s) => s.setUiMode);
  const controls = useSimulatorStore((s) => s.controls);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const faults = useSimulatorStore((s) => s.faults);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const realCaseSnapshot = useSimulatorStore((s) => s.realCaseSnapshot);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const teardownProgress = useSimulatorStore((s) => s.teardownProgress);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const autoTeardownDir = useSimulatorStore((s) => s.autoTeardownDir);
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const cutawayOffset = useSimulatorStore((s) => s.cutawayOffset);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const steeringLocked = useSimulatorStore((s) => s.steeringLocked);
  const visibleSubsystems = useSimulatorStore((s) => s.visibleSubsystems);
  const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);

  const setControl = useSimulatorStore((s) => s.setControl);
  const setSteeringLocked = useSimulatorStore((s) => s.setSteeringLocked);
  const setFault = useSimulatorStore((s) => s.setFault);
  const turnIgnitionOff = useSimulatorStore((s) => s.turnIgnitionOff);
  const turnIgnitionOn = useSimulatorStore((s) => s.turnIgnitionOn);
  const startEngine = useSimulatorStore((s) => s.startEngine);
  const triggerColdStartDemo = useSimulatorStore((s) => s.triggerColdStartDemo);
  const setThermalViewMode = useSimulatorStore((s) => s.setThermalViewMode);
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const applyRealCaseSnapshot = useSimulatorStore((s) => s.applyRealCaseSnapshot);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const setTeardownProgress = useSimulatorStore((s) => s.setTeardownProgress);
  const setPartSpreadFactor = useSimulatorStore((s) => s.setPartSpreadFactor);
  const setAutoTeardownDir = useSimulatorStore((s) => s.setAutoTeardownDir);
  const setCutawayAxis = useSimulatorStore((s) => s.setCutawayAxis);
  const setCutawayOffset = useSimulatorStore((s) => s.setCutawayOffset);
  const setXrayMode = useSimulatorStore((s) => s.setXrayMode);
  const setShow3DBadges = useSimulatorStore((s) => s.setShow3DBadges);
  const setShowGhostWheels = useSimulatorStore((s) => s.setShowGhostWheels);
  const toggleSubsystem = useSimulatorStore((s) => s.toggleSubsystem);
  const setIsolatedSubsystem = useSimulatorStore((s) => s.setIsolatedSubsystem);
  const setAllSubsystemsVisible = useSimulatorStore((s) => s.setAllSubsystemsVisible);
  const setActiveMicroCutaway = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const goToNarratorStep = useSimulatorStore((s) => s.goToNarratorStep);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);

  const [panelTab, setPanelTab] = useState<'drive' | 'view' | 'diag'>('drive');

  const sensorZeroOk = Math.abs(faults.diffPressureSensorOffsetKpa) <= 0.15;
  const pipe1PulseOk = telemetry.pipe1PulsationStrength > 0.35;
  const step9bPass =
    controls.tsbPluggedHoseRegenTest && telemetry.exhaustTempB1S2C >= 595;
  const step9bClimbing =
    controls.tsbPluggedHoseRegenTest &&
    !step9bPass &&
    faults.dpnrClogRatio < 0.72 &&
    faults.fifthInjectorFault < 0.45;

  const altTestActive = controls.activeTestAltVoltageV !== null;
  const altTestPass =
    altTestActive && telemetry.batteryVoltageV >= (controls.activeTestAltVoltageV ?? 14.8) - 0.6;

  return (
    <aside className="side-panel left-panel">
      {/* Clean 3-Tab Switcher: eliminates endless scrolling & cluttered controls */}
      <div className="left-tab-bar">
        <button
          className={`left-tab-btn ${panelTab === 'drive' ? 'active' : ''}`}
          onClick={() => setPanelTab('drive')}
        >
          <Wrench size={12} /> Sürüş
        </button>
        <button
          className={`left-tab-btn ${panelTab === 'view' ? 'active' : ''}`}
          onClick={() => setPanelTab('view')}
        >
          <Layers size={12} /> Görünüş
        </button>
        <button
          className={`left-tab-btn ${panelTab === 'diag' ? 'active' : ''}`}
          onClick={() => setPanelTab('diag')}
        >
          <FlaskConical size={12} /> Diaqnostika
        </button>
      </div>

      {/* Flagship Real Case Quick Launch (Diaqnostika tab) */}
      {panelTab === 'diag' && (
      <div className="panel-section flagship-box">
        <button
          className={`btn-flagship ${activePresetId === 'my-avensis-real-case' ? 'is-active' : ''}`}
          onClick={() => {
            applyPreset('my-avensis-real-case');
            setRightTab('presets');
          }}
        >
          <Activity size={15} />
          <span>My Avensis Real Case (Dec 2026)</span>
        </button>
        <div className="flagship-subrow">
          <button
            className="btn-mini"
            onClick={() => {
              setRightTab('narrator');
              goToNarratorStep(0);
            }}
          >
            5-Addım Bələdçi
          </button>
          <button className="btn-mini" onClick={() => applyPreset('healthy-baseline')}>
            Sağlam Rejim
          </button>
        </div>

        {realCaseMode && (
          <div className="snapshot-strip" title="Avtomobilin 3 real Techstream rejimi">
            <button
              className={`snap-btn ${realCaseSnapshot === 'load_ffd' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('load_ffd')}
            >
              P2002 Yük (2693)
            </button>
            <button
              className={`snap-btn ${realCaseSnapshot === 'idle_p0400' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('idle_p0400')}
            >
              P0400 Idle (1000)
            </button>
            <button
              className={`snap-btn ${realCaseSnapshot === 'koeo_b2799' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('koeo_b2799')}
            >
              B2799 0-RPM
            </button>
          </div>
        )}
      </div>
      )}

      {/* Engine, Ignition Key & EA60 Gearbox / Pedal Controls (Sürüş tab) */}
      {panelTab === 'drive' && (
      <div className="panel-section">
        <div className="section-header">
          <Wrench size={13} />
          <span>Açar, Pedallar &amp; EA60 Qutu</span>
          <span className="mono-val" style={{ color: telemetry.stalled ? '#f87171' : telemetry.crankingActive ? '#fbbf24' : '#38bdf8' }}>
            {telemetry.rpm} RPM
          </span>
        </div>

        {/* Ignition Key Switch: OFF / IG-ON / START */}
        <div className="snapshot-strip" style={{ marginBottom: 6 }}>
          <button
            className={`snap-btn ${telemetry.ignitionState === 'off' ? 'active' : ''}`}
            onClick={() => turnIgnitionOff()}
            title="Mühərriki söndür və açarı bağla (OFF)"
          >
            OFF
          </button>
          <button
            className={`snap-btn ${telemetry.ignitionState === 'ig_on' ? 'active' : ''}`}
            onClick={() => turnIgnitionOn()}
            title="Alışma açıq, mühərrik sönülü (IG-ON / KOEO)"
          >
            IG-ON
          </button>
          <button
            className={`snap-btn ${telemetry.ignitionState === 'glow_preheat' || telemetry.crankingActive || telemetry.ignitionState === 'running' ? 'active' : ''}`}
            style={{
              background: telemetry.stalled
                ? 'rgba(220, 38, 38, 0.35)'
                : telemetry.ignitionState === 'glow_preheat'
                ? 'rgba(234, 88, 12, 0.42)'
                : telemetry.crankingActive
                ? 'rgba(245, 158, 11, 0.35)'
                : telemetry.ignitionState === 'running'
                ? 'rgba(22, 163, 74, 0.28)'
                : undefined,
              borderColor: telemetry.stalled
                ? '#ef4444'
                : telemetry.ignitionState === 'glow_preheat'
                ? '#fb923c'
                : telemetry.ignitionState === 'running'
                ? '#22c55e'
                : undefined,
            }}
            onClick={() => startEngine()}
            title="2-mərhələli dizel startı: 1) Şamlar 950°C → 2) Starter Bendix + Nazimçarx → Yanma"
          >
            {telemetry.ignitionState === 'glow_preheat'
              ? '1. ŞAMLAR...'
              : telemetry.crankingActive
              ? '2. STARTER...'
              : telemetry.stalled
              ? 'YENİDƏN START'
              : telemetry.ignitionState === 'running'
              ? 'İŞLƏK ✓'
              : 'START (İşə Sal)'}
          </button>
        </div>

        {/* 1-Click Cold Start & Thermal Heatmap Action Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 5, marginBottom: 7 }}>
          <button
            className="btn-mini"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              background: 'linear-gradient(135deg, rgba(14, 116, 144, 0.42), rgba(234, 88, 12, 0.38))',
              borderColor: '#38bdf8',
              color: '#f0f9ff',
              fontWeight: 700,
              padding: '6px 6px',
            }}
            onClick={() => triggerColdStartDemo()}
            title="Mühərriki 20°C soyuq hala qaytarır, kameranı Starter + Nazimçarxa yönəldir, İstilik rənglərini açır və 0-dan işə salıb qızmanı göstərir"
          >
            <Snowflake size={12} />
            <span>20°C Soyuq İşəsalma</span>
          </button>
          <button
            className="btn-mini"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              background: thermalViewMode ? 'rgba(234, 88, 12, 0.38)' : 'rgba(15, 23, 42, 0.7)',
              borderColor: thermalViewMode ? '#fb923c' : 'rgba(148, 163, 184, 0.35)',
              color: thermalViewMode ? '#ffedd5' : '#cbd5e1',
              fontWeight: 700,
              padding: '6px 6px',
            }}
            onClick={() => setThermalViewMode(!thermalViewMode)}
            title="3D FLIR İstilik Rəngləri (T): 20°C Göy → 85°C Sarı → 250°C Narıncı → 500°C+ Qırmızı"
          >
            <Thermometer size={12} />
            <span>İstilik Rəngi {thermalViewMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Live Step-by-Step Startup & Piston Drive Chain Explanation Box */}
        <div
          style={{
            background:
              telemetry.ignitionState === 'glow_preheat'
                ? 'rgba(154, 52, 18, 0.45)'
                : telemetry.crankingActive
                ? 'rgba(133, 77, 14, 0.45)'
                : 'rgba(15, 23, 42, 0.78)',
            border: `1px solid ${
              telemetry.ignitionState === 'glow_preheat'
                ? '#fb923c'
                : telemetry.crankingActive
                ? '#facc15'
                : 'rgba(56, 189, 248, 0.28)'
            }`,
            borderRadius: 6,
            padding: '6px 8px',
            marginBottom: 8,
            fontSize: 10.5,
            lineHeight: 1.38,
            color: '#e2e8f0',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#7dd3fc', letterSpacing: 0.2 }}>
              ⚙ PİSTONLARI NƏ FIRLADIB İŞƏ SALIR?
            </span>
            <button
              onClick={() => requestCameraPreset('starter_startup')}
              style={{
                background: 'rgba(56, 189, 248, 0.16)',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                color: '#bae6fd',
                borderRadius: 4,
                padding: '1px 5px',
                fontSize: 9,
                cursor: 'pointer',
              }}
              title="Kameranı Starter Bendix və Dişli Nazimçarxa yaxınlaşdır"
            >
              Starterə Bax
            </button>
          </div>
          <div style={{ color: '#fef9c3', fontWeight: 600 }}>{telemetry.startupStageLabel}</div>
        </div>

        {/* Clear Stall Alert inside Left Panel */}
        {telemetry.stalled && (
          <div
            style={{
              background: 'rgba(127, 29, 29, 0.72)',
              border: '1px solid #ef4444',
              borderRadius: 7,
              padding: '6px 8px',
              marginBottom: 8,
              fontSize: 11,
              color: '#fecaca',
              lineHeight: 1.35,
            }}
          >
            <strong>⚠ MÜHƏRRİK SÖNDÜ (STALL)</strong>
            <div>{telemetry.stallReason ?? 'Dövriyyə düşdüyü üçün mühərrik dayandı.'}</div>
          </div>
        )}

        {/* Drive Physics Mode Toggle: Real Driving (Coupled) vs Dyno/Freeze Frame Lock */}
        <div className="snapshot-strip" style={{ marginBottom: 8 }}>
          <button
            className={`snap-btn ${controls.driveMode === 'realistic' ? 'active' : ''}`}
            onClick={() => setControl('driveMode', 'realistic')}
            title="Real fizika: Qaz pedalı, mufta və ötürmə birlikdə RPM və yükü idarə edir"
          >
            Real Sürüş
          </button>
          <button
            className={`snap-btn ${controls.driveMode === 'dyno_lock' ? 'active' : ''}`}
            onClick={() => setControl('driveMode', 'dyno_lock')}
            title="Diaqnostika stendi: Techstream Freeze Frame üçün RPM və yükü ayrıca kilidlə"
          >
            Stend (Dyno)
          </button>
        </div>

        {/* Live Coupled Readout Strip (RPM + Real Calculated Load + Torque) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 4,
            marginBottom: 8,
            background: 'rgba(15, 23, 42, 0.65)',
            border: '1px solid rgba(56, 189, 248, 0.2)',
            borderRadius: 6,
            padding: '5px 6px',
            fontSize: 10.5,
            textAlign: 'center',
          }}
        >
          <div>
            <div style={{ color: '#94a3b8', fontSize: 9.5 }}>Yük (Load)</div>
            <strong className="mono-val" style={{ color: '#fbbf24' }}>{telemetry.calculatedLoadPct.toFixed(0)}%</strong>
          </div>
          <div>
            <div style={{ color: '#94a3b8', fontSize: 9.5 }}>Tork</div>
            <strong className="mono-val" style={{ color: '#4ade80' }}>{telemetry.engineTorqueNm} Nm</strong>
          </div>
          <div>
            <div style={{ color: '#94a3b8', fontSize: 9.5 }}>Sürət</div>
            <strong className="mono-val" style={{ color: '#38bdf8' }}>{telemetry.vehicleSpeedKmh.toFixed(0)} km/h</strong>
          </div>
        </div>

        {/* Show Target RPM slider ONLY in Dyno/Freeze Frame Lock mode! */}
        {controls.driveMode === 'dyno_lock' && (
          <label className="slider-row">
            <div className="slider-label">
              <span>Stend RPM (Dyno Lock)</span>
              <span className="mono-val">{controls.keyOnEngineOff ? '0 (KOEO)' : `${controls.targetRpm} RPM`}</span>
            </div>
            <input
              type="range"
              min={750}
              max={4400}
              step={25}
              disabled={controls.keyOnEngineOff}
              value={controls.targetRpm}
              onChange={(e) => setControl('targetRpm', Number(e.target.value))}
            />
          </label>
        )}

        <label className="slider-row">
          <div className="slider-label">
            <span>Qaz Pedalı (Accelerator)</span>
            <span className="mono-val">{Math.round(controls.throttle * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={controls.throttle}
            onChange={(e) => setControl('throttle', Number(e.target.value))}
          />
        </label>

        {/* EA60 Twin-Output-Shaft 6-Speed Gear Selector */}
        <div className="slider-label" style={{ marginTop: 2 }}>
          <span>EA60 6-Pilləli Qutu (Val #{telemetry.activeOutputShaft || '-'})</span>
          <span className="mono-val" style={{ color: '#38bdf8' }}>
            {controls.selectedGear === 0 ? 'Neytral (Idle)' : `Pillə ${telemetry.gearLabel}`}
          </span>
        </div>
        <div className="gear-strip" style={{ width: '100%' }}>
          {GEARS.map(({ g, lbl }) => (
            <button
              key={lbl}
              style={{ flex: 1 }}
              className={`gear-btn ${controls.selectedGear === g ? (g === -1 ? 'active-rev' : 'active') : ''}`}
              onClick={() => setControl('selectedGear', g)}
            >
              {lbl}
            </button>
          ))}
        </div>

        <label className="slider-row">
          <div className="slider-label">
            <span>Mufta Pedalı (Clutch {telemetry.clutchSlipPct > 5 ? `• Sürüşmə ${telemetry.clutchSlipPct}%` : ''})</span>
            <span className="mono-val">{Math.round(controls.clutchPedalPct * 100)}% basılı</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={controls.clutchPedalPct}
            onChange={(e) => setControl('clutchPedalPct', Number(e.target.value))}
          />
        </label>

        <div className="flagship-subrow" style={{ marginTop: -2, marginBottom: 6 }}>
          <button
            className="btn-mini"
            onClick={() => setControl('clutchPedalPct', 1)}
            title="Muftanı tam bas (ötürmə dəyişmək üçün)"
          >
            Muftanı Bas (100%)
          </button>
          <button
            className="btn-mini"
            onClick={() => setControl('clutchPedalPct', 0)}
            title="Muftanı dərhal burax (aşağı sürətdə/qazsız Stall edər!)"
          >
            Tez Burax (0%)
          </button>
        </div>

        {controls.driveMode === 'realistic' && (
          <label className="slider-row">
            <div className="slider-label">
              <span>Əyləc Pedalı (Brake)</span>
              <span className="mono-val">{Math.round(controls.brakePedalPct * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={controls.brakePedalPct}
              onChange={(e) => setControl('brakePedalPct', Number(e.target.value))}
            />
          </label>
        )}

        {/* Live Ackermann Steering, Hydraulic Rack & PAS Pressure Control Card (A/D or Slider!) */}
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.76)',
            border: '1px solid rgba(251, 191, 36, 0.35)',
            borderRadius: 6,
            padding: '6px 7px',
            marginTop: 6,
            marginBottom: 6,
            fontSize: 10,
          }}
        >
          <label className="slider-row" style={{ marginBottom: 4 }}>
            <div className="slider-label">
              <span style={{ fontWeight: 800, color: '#fde047' }}>☸ Sükan &amp; Dönmə (A / D)</span>
              <span className="mono-val" style={{ color: '#38bdf8' }}>
                {telemetry.steering?.steeringWheelDeg > 0
                  ? `SAĞ +${telemetry.steering.steeringWheelDeg.toFixed(0)}°`
                  : telemetry.steering?.steeringWheelDeg < 0
                  ? `SOL ${telemetry.steering.steeringWheelDeg.toFixed(0)}°`
                  : '0° Düz'}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.02}
              value={controls.steeringInput ?? 0}
              onChange={(e) => {
                const val = Number(e.target.value);
                setSteeringLocked(Math.abs(val) > 0.01);
                setControl('steeringInput', val);
              }}
            />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3, marginBottom: 5 }}>
            <button
              className={`snap-btn ${(controls.steeringInput ?? 0) <= -0.95 ? 'active' : ''}`}
              style={{ fontSize: 9.2, padding: '3px 2px' }}
              onClick={() => {
                setSteeringLocked(true);
                setControl('steeringInput', -1);
              }}
            >
              ◀ Tam Sol
            </button>
            <button
              className={`snap-btn ${Math.abs(controls.steeringInput ?? 0) < 0.02 ? 'active' : ''}`}
              style={{ fontSize: 9.2, padding: '3px 2px' }}
              onClick={() => {
                setSteeringLocked(false);
                setControl('steeringInput', 0);
              }}
            >
              0° Düz
            </button>
            <button
              className={`snap-btn ${(controls.steeringInput ?? 0) >= 0.95 ? 'active' : ''}`}
              style={{ fontSize: 9.2, padding: '3px 2px' }}
              onClick={() => {
                setSteeringLocked(true);
                setControl('steeringInput', 1);
              }}
            >
              Tam Sağ ▶
            </button>
            <button
              className="snap-btn"
              style={{ fontSize: 9.2, padding: '3px 2px', borderColor: '#fbbf24', color: '#fef3c7' }}
              onClick={() => requestCameraPreset('steering_rack')}
              title="Kameranı Sükan Reykası, Kardan U-Joint və Qranata yaxınlaşdır"
            >
              Reyka 3D
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.3, color: '#cbd5e1' }}>
            <span>
              Ackermann: <strong style={{ color: '#fde047' }}>{telemetry.steering?.steerLeftDeg.toFixed(1)}° / {telemetry.steering?.steerRightDeg.toFixed(1)}°</strong>
            </span>
            <span>
              Reyka: <strong>{telemetry.steering?.rackDisplacementMm.toFixed(0)}mm</strong> • PAS: <strong style={{ color: '#fb923c' }}>{telemetry.steering?.pasFluidPressureBar.toFixed(0)}bar</strong>
            </span>
          </div>
          {steeringLocked && Math.abs(controls.steeringInput ?? 0) > 0.02 && (
            <div style={{ fontSize: 9, color: '#93c5fd', marginTop: 2 }}>
              🔒 Bucaq saxlanılıb — 3D kameranı çevirib reyka, şarovoy və qranatı incələyə bilərsiniz.
            </div>
          )}
        </div>

        {/* Road Slope (Yoxuş / Eniş) & Live Suspension Weight Transfer Dashboard (Always Visible in Realistic Mode!) */}
        {controls.driveMode === 'realistic' && (
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.72)',
              border: '1px solid rgba(56, 189, 248, 0.28)',
              borderRadius: 6,
              padding: '6px 7px',
              marginTop: 6,
              marginBottom: 6,
              fontSize: 10,
            }}
          >
            <label className="slider-row" style={{ marginBottom: 4 }}>
              <div className="slider-label">
                <span style={{ fontWeight: 800, color: '#bae6fd' }}>⛰ Yol Meyli (Yoxuş / Eniş)</span>
                <span className="mono-val" style={{ color: controls.roadGradePct > 0 ? '#fb923c' : controls.roadGradePct < 0 ? '#38bdf8' : '#4ade80' }}>
                  {controls.roadGradePct > 0
                    ? `↗ +${controls.roadGradePct}%`
                    : controls.roadGradePct < 0
                    ? `↘ ${controls.roadGradePct}%`
                    : '0% Düz'}
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={18}
                step={1}
                value={controls.roadGradePct}
                onChange={(e) => setControl('roadGradePct', Number(e.target.value))}
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3, marginBottom: 6 }}>
              {[
                { v: -8, lbl: '-8% Eniş' },
                { v: 0, lbl: '0% Düz' },
                { v: 10, lbl: '+10% Yox' },
                { v: 15, lbl: '+15% Dik' },
              ].map((s) => (
                <button
                  key={s.v}
                  className={`snap-btn ${controls.roadGradePct === s.v ? 'active' : ''}`}
                  style={{ fontSize: 9.5, padding: '3px 2px' }}
                  onClick={() => {
                    setControl('roadGradePct', s.v);
                    if (s.v !== 0) requestCameraPreset('road_slope');
                  }}
                >
                  {s.lbl}
                </button>
              ))}
            </div>

            {/* Live Front/Rear Weight Distribution Bar & Suspension Travel */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, marginBottom: 3 }}>
              <span style={{ color: '#fde047', fontWeight: 700 }}>
                Ön: {telemetry.frontAxleLoadKg}kg ({telemetry.frontWeightPct.toFixed(0)}%)
              </span>
              <span style={{ color: '#7dd3fc', fontWeight: 700 }}>
                Arxa: {telemetry.rearAxleLoadKg}kg ({telemetry.rearWeightPct.toFixed(0)}%)
              </span>
            </div>
            <div style={{ display: 'flex', height: 7, borderRadius: 999, overflow: 'hidden', background: '#070b11', border: '1px solid rgba(148,163,184,0.28)', marginBottom: 5 }}>
              <div style={{ width: `${telemetry.frontWeightPct}%`, background: 'linear-gradient(90deg, #f59e0b, #fbbf24)', transition: 'width 0.15s' }} />
              <div style={{ width: `${telemetry.rearWeightPct}%`, background: 'linear-gradient(90deg, #0284c7, #38bdf8)', transition: 'width 0.15s' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              <button
                className="btn-mini"
                style={{ fontSize: 9.5, padding: '4px 4px' }}
                onClick={() => setActiveMicroCutaway('suspension_loads')}
              >
                Asqı &amp; Yük Kəsiyi
              </button>
              <button
                className="btn-mini"
                style={{ fontSize: 9.5, padding: '4px 4px' }}
                onClick={() => setActiveMicroCutaway('drivetrain_diff')}
              >
                Diferensial &amp; Aks
              </button>
            </div>
          </div>
        )}

        {/* Live 6-Zone Engine Warm-Up & Thermal Dashboard (Visible in BOTH Basic & Advanced modes!) */}
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.72)',
            border: `1px solid ${thermalViewMode ? 'rgba(251, 146, 60, 0.55)' : 'rgba(45, 212, 191, 0.25)'}`,
            borderRadius: 6,
            padding: '6px 7px',
            marginTop: 6,
            marginBottom: 8,
            fontSize: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
            <span style={{ fontWeight: 800, color: '#5eead4', fontSize: 9.5 }}>
              🌡 MÜHƏRRİKİN QIZMASI (20°C → 89°C)
            </span>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 9.5, color: '#cbd5e1' }}>
              <input
                type="checkbox"
                checked={controls.autoWarmupEnabled}
                onChange={(e) => setControl('autoWarmupEnabled', e.target.checked)}
              />
              <span>Avto-Qızma</span>
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, textAlign: 'center', marginBottom: 5 }}>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Coolant Temp</div>
              <strong className="mono-val" style={{ color: telemetry.coolantTempC < 55 ? '#38bdf8' : telemetry.coolantTempC < 82 ? '#4ade80' : '#facc15' }}>
                {telemetry.coolantTempC.toFixed(1)}°C
              </strong>
            </div>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Termostat (82°)</div>
              <strong className="mono-val" style={{ color: telemetry.thermostatOpenPct > 3 ? '#fb923c' : '#7dd3fc' }}>
                {telemetry.thermostatOpenPct > 3 ? `Açıq ${telemetry.thermostatOpenPct.toFixed(0)}%` : 'Bağlı'}
              </strong>
            </div>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Radiator</div>
              <strong className="mono-val" style={{ color: telemetry.radiatorTempC < 45 ? '#38bdf8' : '#fde047' }}>
                {telemetry.radiatorTempC.toFixed(1)}°C
              </strong>
            </div>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Karter Yağı</div>
              <strong className="mono-val" style={{ color: '#fde047' }}>{telemetry.oilTempC.toFixed(0)}°C</strong>
            </div>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Şam Ucu</div>
              <strong className="mono-val" style={{ color: telemetry.glowPlugTipTempC > 200 ? '#fb923c' : '#94a3b8' }}>
                {telemetry.glowPlugTipTempC.toFixed(0)}°C
              </strong>
            </div>
            <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 4, padding: '3px 4px' }}>
              <div style={{ color: '#94a3b8', fontSize: 8.8 }}>Egzoz B1S1</div>
              <strong className="mono-val" style={{ color: '#f87171' }}>{telemetry.exhaustTempB1S1C.toFixed(0)}°C</strong>
            </div>
          </div>
          <label className="slider-row" style={{ marginBottom: 0 }}>
            <div className="slider-label">
              <span>Başlanğıc / Əl ilə Coolant Temp</span>
              <span className="mono-val">{telemetry.coolantTempC.toFixed(0)}°C</span>
            </div>
            <input
              type="range"
              min={15}
              max={98}
              step={1}
              value={Math.round(telemetry.coolantTempC)}
              onChange={(e) => setControl('engineTempC', Number(e.target.value))}
            />
          </label>
        </div>

        <div className="toggle-grid">
          <button
            className={`toggle-btn ${showGhostWheels ? 'active-cyan' : ''}`}
            onClick={() => setShowGhostWheels(!showGhostWheels)}
          >
            <Disc size={12} /> Şəffaf Təkər
          </button>
          <button
            className={`toggle-btn ${controls.coldStartMode ? 'active-cyan' : ''}`}
            onClick={() => {
              const next = !controls.coldStartMode;
              setControl('coldStartMode', next);
              if (next) setControl('engineTempC', 22);
            }}
          >
            <Snowflake size={12} /> Soyuq Start
          </button>
          <button
            className={`toggle-btn ${controls.dpnrRegenActive ? 'active-orange' : ''}`}
            onClick={() => setControl('dpnrRegenActive', !controls.dpnrRegenActive)}
          >
            <Flame size={12} /> PM Regen (&gt;600°)
          </button>
          <button
            className={`toggle-btn ${controls.soxSulfurRegenActive ? 'active-amber' : ''}`}
            onClick={() => setControl('soxSulfurRegenActive', !controls.soxSulfurRegenActive)}
            title="NCF288E Sulfur Poison Recovery (650–700°C BaSO4 desorbsiya)"
          >
            <Flame size={12} /> SOx Regen (680°)
          </button>
        </div>
      </div>
      )}

      {/* Easy Part Separation & Subsystem Isolation ("Parçaları Rahat Ayır" — Görünüş tab) */}
      {panelTab === 'view' && (
      <div className="panel-section">
        <div className="section-header">
          <Layers size={13} />
          <span>Parçaları Ayır &amp; Tək Göstər</span>
          <span className="mono-val">{Math.round(partSpreadFactor * 100)}%</span>
        </div>

        <label className="slider-row">
          <div className="slider-label">
            <span>Bütün Parçaları Arala (Spread)</span>
            <span className="mono-val">{Math.round(partSpreadFactor * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={partSpreadFactor}
            onChange={(e) => setPartSpreadFactor(parseFloat(e.target.value))}
          />
        </label>

        <label className="slider-row">
          <div className="slider-label">
            <span>Addım-Addım Sökülmə (1→10)</span>
            <span className="mono-val">{Math.round(teardownProgress * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={teardownProgress}
            onChange={(e) => setTeardownProgress(parseFloat(e.target.value))}
          />
        </label>

        <div className="flagship-subrow">
          <button
            className={`btn-mini ${autoTeardownDir === 1 ? 'active-cyan' : ''}`}
            onClick={() => setAutoTeardownDir(autoTeardownDir === 1 ? 0 : 1)}
          >
            <Play size={11} /> Avto-Sök
          </button>
          <button
            className="btn-mini"
            onClick={() => {
              setPartSpreadFactor(0);
              setTeardownProgress(0);
              setAutoTeardownDir(0);
              setIsolatedSubsystem(null);
            }}
          >
            Tam Yığ (0%)
          </button>
        </div>

        {/* 7 Subsystems with Show/Hide Checkbox + One-Click "Tək" (Isolate) Button */}
        <div className="subsys-list" style={{ marginTop: 4 }}>
          {SUBSYSTEM_ITEMS.map((item) => {
            const isSolo = isolatedSubsystem === item.id;
            return (
              <div key={item.id} className={`subsys-row-card ${isSolo ? 'is-solo' : ''}`}>
                <label className="check-row" style={{ flex: 1, minWidth: 0 }}>
                  <input
                    type="checkbox"
                    checked={visibleSubsystems[item.id]}
                    onChange={() => toggleSubsystem(item.id)}
                  />
                  <span className="color-dot" style={{ background: item.color }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                </label>
                <button
                  className={`solo-pill ${isSolo ? 'active' : ''}`}
                  onClick={() => setIsolatedSubsystem(isSolo ? null : item.id)}
                  title="Yalnız bu sistemi parlaq göstər, qalanlarını şəffaf et"
                >
                  <Focus size={10} /> {isSolo ? 'Hamısı' : 'Tək'}
                </button>
              </div>
            );
          })}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 3 }}>
            <button className="btn-link" onClick={setAllSubsystemsVisible}>
              Hamısını Aç
            </button>
            <button
              className={`btn-mini ${xrayMode ? 'active-cyan' : ''}`}
              style={{ padding: '2px 6px', fontSize: 10 }}
              onClick={() => setXrayMode(!xrayMode)}
            >
              <Eye size={11} /> X-Ray
            </button>
            <label className="check-row" style={{ marginLeft: 'auto', fontSize: 10.5 }}>
              <input
                type="checkbox"
                checked={show3DBadges}
                onChange={(e) => setShow3DBadges(e.target.checked)}
              />
              <span>3D Adlar</span>
            </label>
          </div>
        </div>

        {/* Quick Jump to Any of the 27 Components */}
        <div style={{ marginTop: 4 }}>
          <div className="section-mini-label">
            <Search size={11} /> İstənilən Parçanı Seç ({PARTS_MANIFEST.length})
          </div>
          <select
            className="part-jump-select"
            value={selectedPartId ?? ''}
            onChange={(e) => setSelectedPartId(e.target.value || null)}
          >
            <option value="">3D parça seç...</option>
            {PARTS_MANIFEST.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.teardownOrder} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      )}

      {/* NEW: Techstream RLO Smart Charging Active Test (Diaqnostika tab) */}
      {panelTab === 'diag' && (
      <div className="panel-section tsb-box">
        <div className="section-header">
          <Zap size={13} />
          <span>Techstream RLO Şarj Testi</span>
          <span className="mono-val">{telemetry.batteryVoltageV.toFixed(2)}V</span>
        </div>
        <div className="snapshot-strip" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <button
            className={`snap-btn ${controls.activeTestAltVoltageV === null ? 'active' : ''}`}
            onClick={() => setControl('activeTestAltVoltageV', null)}
          >
            Auto RLO
          </button>
          <button
            className={`snap-btn ${controls.activeTestAltVoltageV === 12.5 ? 'active' : ''}`}
            onClick={() => {
              setControl('activeTestAltVoltageV', 12.5);
              requestCameraPreset('charging');
            }}
          >
            12.5V
          </button>
          <button
            className={`snap-btn ${controls.activeTestAltVoltageV === 13.8 ? 'active' : ''}`}
            onClick={() => {
              setControl('activeTestAltVoltageV', 13.8);
              requestCameraPreset('charging');
            }}
          >
            13.8V
          </button>
          <button
            className={`snap-btn ${controls.activeTestAltVoltageV === 14.8 ? 'active' : ''}`}
            onClick={() => {
              setControl('activeTestAltVoltageV', 14.8);
              requestCameraPreset('charging');
            }}
          >
            14.8V Test
          </button>
        </div>
        <button
          className={`tsb-btn ${controls.electricalLoadOn ? 'tsb-active' : ''}`}
          onClick={() => setControl('electricalLoadOn', !controls.electricalLoadOn)}
        >
          <span>ELS Elektrik Yükü (Uzaq İşıq + Peç HI ≥30A)</span>
          <span className="tsb-pill">{controls.electricalLoadOn ? 'ON' : 'OFF'}</span>
        </button>
        <div className="tsb-readout">
          <div>
            ALT Duty: <strong>{telemetry.alternatorDutyPct}%</strong> • B31 IB Cərəyan:{' '}
            <strong className={telemetry.batteryCurrentIbA < 0 ? 'text-red' : 'text-green'}>
              {telemetry.batteryCurrentIbA >= 0 ? '+' : ''}{telemetry.batteryCurrentIbA} A
            </strong>
          </div>
          {altTestActive ? (
            <div className={altTestPass ? 'text-green' : 'text-red'}>
              {altTestPass
                ? `✓ SAĞLAM: Generator RLO ${controls.activeTestAltVoltageV}V əmrinə dərhal cavab verir!`
                : `✗ FİZİKİ NASAZLIQ: ${controls.activeTestAltVoltageV}V əmr olunsa da ${telemetry.batteryVoltageV}V-da qalıb (kömür <4.5mm)!`}
            </div>
          ) : telemetry.smartChargingEcoMode ? (
            <div className="text-amber">
              ℹ RLO Smart Eco Rejimi ({telemetry.batteryVoltageV}V — zavod norması 12.1–15.4V, DTC yazmır).
            </div>
          ) : null}
        </div>
      </div>
      )}

      {/* NEW: 2AD-FHV Usta Diaqnostika Stendi (562 Video Arxivi: 4-Şüşə Obratka, PRD Fiş Testi, TSB EG-0096T-1011, Yeni Kəsiklər) */}
      {panelTab === 'diag' && (
      <div className="panel-section tsb-box">
        <div className="section-header">
          <Microscope size={13} />
          <span>2AD-FHV Usta Diaqnostika Stendi</span>
        </div>

        <button
          className={`tsb-btn ${controls.piezoLeakOffTestActive ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.piezoLeakOffTestActive;
            setControl('piezoLeakOffTestActive', next);
            if (next) requestCameraPreset('fuel_piezo');
          }}
        >
          <span>4-Şüşə Piezo Qayıdış ("Обратка" mL/dəq)</span>
          <span className="tsb-pill">{controls.piezoLeakOffTestActive ? 'ON' : 'TEST'}</span>
        </button>

        {controls.piezoLeakOffTestActive && (
          <div className="tsb-readout" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: '10px', color: '#94a3b8' }}>
              Norma: <strong>16–28 mL/dəq</strong> (&gt;50 mL = sızdıran piezo!)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
              {telemetry.injectorLeakOffMlMin.map((ml, idx) => {
                const bad = ml >= 48;
                const pct = Math.min(100, Math.round((ml / 110) * 100));
                return (
                  <div
                    key={idx}
                    style={{
                      background: '#0f172a',
                      border: `1px solid ${bad ? '#f87171' : '#334155'}`,
                      borderRadius: 4,
                      padding: '4px 3px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '9px', color: '#94a3b8' }}>Cyl #{idx + 1}</div>
                    <div style={{ height: 30, background: '#1e293b', borderRadius: 3, margin: '3px 4px', display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
                      <div style={{ width: '100%', height: `${pct}%`, background: bad ? '#ef4444' : '#22c55e', transition: 'height 0.25s' }} />
                    </div>
                    <div style={{ fontSize: '9.5px', fontWeight: 700, color: bad ? '#fca5a5' : '#86efac' }}>
                      {ml.toFixed(0)} mL
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button
          className={`tsb-btn ${controls.prdUnpluggedTest ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.prdUnpluggedTest;
            setControl('prdUnpluggedTest', next);
            if (next) requestCameraPreset('fuel_piezo');
          }}
        >
          <span>Rail PRD Fiş Çıxarma Testi (ydaXBdzBYcI)</span>
          <span className="tsb-pill">{controls.prdUnpluggedTest ? 'UNPLUG' : 'RUN'}</span>
        </button>

        {controls.prdUnpluggedTest && (
          <div className="tsb-readout">
            <div>
              PRD Qayıdış:{' '}
              <strong className={telemetry.prdLeakMlMin > 15 ? 'text-red' : 'text-green'}>
                {telemetry.prdLeakMlMin.toFixed(1)} mL/dəq
              </strong>{' '}
              — {telemetry.prdLeakMlMin > 15 ? '✗ Mexaniki yataq sızması!' : '✓ Yataq hermetikdir'}
            </div>
          </div>
        )}

        {((faults.fifthInjectorLeak ?? 0) > 0.2 || (faults.piezoUncodedOrDoubleWasher ?? 0) > 0.2) && (
          <button
            className="tsb-btn tsb-active-ok"
            onClick={() => {
              setFault('fifthInjectorLeak', 0);
              setFault('piezoUncodedOrDoubleWasher', 0);
            }}
          >
            <span>TSB EG-0096T-1011 &amp; 30-Simvol Piezo Kodla</span>
            <span className="tsb-pill">FIX</span>
          </button>
        )}

        <div className="snapshot-strip" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 4 }}>
          <button className="snap-btn" onClick={() => setActiveMicroCutaway('balance_shaft_timing')}>
            Balans M6 / "B" Kəsiyi
          </button>
          <button className="snap-btn" onClick={() => setActiveMicroCutaway('head_gasket_cyl2')}>
            GBC Silindr #2 Kəsiyi
          </button>
        </div>
      </div>
      )}

      {/* BASIC MODE CALLOUT */}
      {panelTab === 'diag' && uiMode === 'basic' && (
        <div className="panel-section">
          <div className="mode-promo-card">
            <div className="section-mini-label">
              <Sliders size={11} /> Tam Mühəndislik Rejimi
            </div>
            <button className="btn-primary full-width" onClick={() => setUiMode('advanced')}>
              Advanced Rejimi Aç (Bütün Alətlər)
            </button>
            <div className="promo-bullets">
              Əlavə edir: Radiator/Soyutma, Karter/Yağ, 60L Yanacaq Çəni, ECU/EDU, TSB EG-0170T Lab, 3D Kəsik (X/Y/Z), 12 Zavod Osiloskop Dalğası &amp; CSV/JSON.
            </div>
          </div>
        </div>
      )}

      {/* ADVANCED MODE FULL TOOLKIT */}
      {uiMode === 'advanced' && (
        <>
          {panelTab === 'diag' && (
          <div className="panel-section tsb-box">
            <div className="section-header">
              <FlaskConical size={13} />
              <span>TSB EG-0170T-0311-EN Lab</span>
            </div>

            <button
              className={`tsb-btn ${controls.tsbHosesDisconnected ? 'tsb-active' : ''}`}
              onClick={() => {
                const next = !controls.tsbHosesDisconnected;
                setControl('tsbHosesDisconnected', next);
                if (next) {
                  setControl('targetRpm', 1000);
                  setControl('throttle', 0.08);
                  requestCameraPreset('dpnr_diff');
                }
              }}
            >
              <span>Test 1: Şlanq Pulsasiya &amp; Sıfır</span>
              <span className="tsb-pill">{controls.tsbHosesDisconnected ? 'ON' : 'RUN'}</span>
            </button>

            {controls.tsbHosesDisconnected && (
              <div className="tsb-readout">
                <div>
                  Pipe No.1:{' '}
                  <strong className={pipe1PulseOk ? 'text-green' : 'text-red'}>
                    {pipe1PulseOk ? 'PASS (Pulsasiya var)' : 'FAIL (Hislə bağlı)'}
                  </strong>
                </div>
                <div>
                  Sensor Sıfırı:{' '}
                  <strong className={sensorZeroOk ? 'text-green' : 'text-red'}>
                    {telemetry.dpfDiffPressureKpa.toFixed(2)} kPa ({sensorZeroOk ? 'OK' : 'SÜRÜŞÜB'})
                  </strong>
                </div>
              </div>
            )}

            <button
              className={`tsb-btn ${controls.tsbPluggedHoseRegenTest ? 'tsb-active-ok' : ''}`}
              onClick={() => {
                const next = !controls.tsbPluggedHoseRegenTest;
                setControl('tsbPluggedHoseRegenTest', next);
                if (next) requestCameraPreset('dpnr_diff');
              }}
            >
              <span>Test 2: Step 9B M8-Bolt Regen</span>
              <span className="tsb-pill">{controls.tsbPluggedHoseRegenTest ? 'ON' : 'RUN'}</span>
            </button>

            {controls.tsbPluggedHoseRegenTest && (
              <div className="tsb-readout">
                <div>
                  B1S2 Temp:{' '}
                  <strong className={step9bPass ? 'text-green' : 'text-amber'}>
                    {telemetry.exhaustTempB1S2C.toFixed(1)} °C
                  </strong>
                </div>
                <div className={step9bPass ? 'text-green' : step9bClimbing ? 'text-amber' : 'text-red'}>
                  {step9bPass
                    ? '✓ PASS (>600°C): DPNR Monoliti Sağlamdır!'
                    : step9bClimbing
                    ? 'DPNR >600°C qızdırılır...'
                    : '✗ FAIL: Monolit / 5-ci injektor bağlıdır.'}
                </div>
              </div>
            )}

            <button
              className={`tsb-btn ${controls.tsbMaf3000Test ? 'tsb-active' : ''}`}
              onClick={() => {
                const next = !controls.tsbMaf3000Test;
                setControl('tsbMaf3000Test', next);
                if (next) requestCameraPreset('intake_egr');
              }}
            >
              <span>Test 3: 3,000 RPM Yüksüz MAF</span>
              <span className="tsb-pill">{controls.tsbMaf3000Test ? 'ON' : 'RUN'}</span>
            </button>

            {controls.tsbMaf3000Test && (
              <div className="tsb-readout">
                <div>
                  MAF @ {telemetry.rpm} RPM:{' '}
                  <strong
                    className={
                      telemetry.tsbMaf3000Status === 'pass'
                        ? 'text-green'
                        : telemetry.tsbMaf3000Status === 'stabilizing'
                        ? 'text-amber'
                        : 'text-red'
                    }
                  >
                    {telemetry.mafGs.toFixed(1)} g/s
                  </strong>{' '}
                  (Norma 49–60)
                </div>
              </div>
            )}
          </div>
          )}

          {/* 3D Cutaway Plane */}
          {panelTab === 'view' && (
          <div className="panel-section">
            <div className="section-header">
              <Scissors size={13} />
              <span>3D Kəsik Müstəvisi (X / Y / Z)</span>
            </div>
            <div className="axis-row">
              {(['none', 'x', 'y', 'z'] as CutawayAxis[]).map((ax) => (
                <button
                  key={ax}
                  className={`axis-btn ${cutawayAxis === ax ? 'active' : ''}`}
                  onClick={() => setCutawayAxis(ax)}
                >
                  {ax === 'none' ? 'Off' : ax.toUpperCase()}
                </button>
              ))}
              <button
                className={`axis-btn ${controls.keyOnEngineOff ? 'active' : ''}`}
                onClick={() => setControl('keyOnEngineOff', !controls.keyOnEngineOff)}
              >
                0 RPM
              </button>
            </div>
            {cutawayAxis !== 'none' && (
              <label className="slider-row">
                <div className="slider-label">
                  <span>Kəsik Yeri ({cutawayAxis.toUpperCase()})</span>
                  <span className="mono-val">{cutawayOffset.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-3.0}
                  max={4.2}
                  step={0.05}
                  value={cutawayOffset}
                  onChange={(e) => setCutawayOffset(parseFloat(e.target.value))}
                />
              </label>
            )}
          </div>
          )}

          {/* Micro-Detail Cutaways */}
          {panelTab === 'view' && (
          <div className="panel-section">
            <div className="section-header">
              <Microscope size={13} />
              <span>Mikro-Kəsik Sxemləri (5)</span>
            </div>
            <div className="micro-btn-col">
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('dpf_diff_sensor')}>
                DPF Diff Sensor &amp; Pipe No.1 (P2002)
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('egr_throttle_choke')}>
                EGR 3-Kanal Tutulması &amp; 89% Drossel
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('alternator_charging')}>
                Denso SE0 RLO Smart Şarj &amp; B2799
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('piezo_injector')}>
                Denso G2P Piezo İnjektor (IDLO)
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('vnt_turbo')}>
                IHI VNT Turbo (E-VRV Vakuum)
              </button>
            </div>
          </div>
          )}
        </>
      )}
    </aside>
  );
};
