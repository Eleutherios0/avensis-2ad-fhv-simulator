import React from 'react';
import {
  Activity,
  Eye,
  Flame,
  FlaskConical,
  Layers,
  Microscope,
  Play,
  Scissors,
  Search,
  Sliders,
  Snowflake,
  Wrench,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { CutawayAxis } from '../store/useSimulatorStore';
import { PARTS_MANIFEST } from '../data/partsManifest';
import type { SubsystemId } from '../data/partsManifest';

const SUBSYSTEM_ITEMS: Array<{ id: SubsystemId; label: string; color: string }> = [
  { id: 'mechanical', label: 'Engine Core & Charging', color: '#38bdf8' },
  { id: 'intake_turbo', label: 'Airbox, VNT Turbo & Intercooler', color: '#f59e0b' },
  { id: 'fuel', label: 'Fuel Tank, HP3 Pump & Piezo', color: '#4ade80' },
  { id: 'exhaust_dcat', label: 'EGR, DPNR, Resonator & Muffler', color: '#f87171' },
  { id: 'cooling', label: 'Radiator, Fans, Pump & Coolant', color: '#2dd4bf' },
  { id: 'lubrication', label: 'Oil Sump, Filter & Oil Cooler', color: '#facc15' },
  { id: 'drivetrain_aux', label: '6-Spd Gearbox, ECU, A/C & Vac', color: '#94a3b8' },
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
  const autoTeardownDir = useSimulatorStore((s) => s.autoTeardownDir);
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const cutawayOffset = useSimulatorStore((s) => s.cutawayOffset);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const visibleSubsystems = useSimulatorStore((s) => s.visibleSubsystems);

  const setControl = useSimulatorStore((s) => s.setControl);
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const applyRealCaseSnapshot = useSimulatorStore((s) => s.applyRealCaseSnapshot);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const setTeardownProgress = useSimulatorStore((s) => s.setTeardownProgress);
  const setAutoTeardownDir = useSimulatorStore((s) => s.setAutoTeardownDir);
  const setCutawayAxis = useSimulatorStore((s) => s.setCutawayAxis);
  const setCutawayOffset = useSimulatorStore((s) => s.setCutawayOffset);
  const setXrayMode = useSimulatorStore((s) => s.setXrayMode);
  const setShow3DBadges = useSimulatorStore((s) => s.setShow3DBadges);
  const toggleSubsystem = useSimulatorStore((s) => s.toggleSubsystem);
  const setAllSubsystemsVisible = useSimulatorStore((s) => s.setAllSubsystemsVisible);
  const setActiveMicroCutaway = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const goToNarratorStep = useSimulatorStore((s) => s.goToNarratorStep);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);

  const sensorZeroOk = Math.abs(faults.diffPressureSensorOffsetKpa) <= 0.15;
  const pipe1PulseOk = telemetry.pipe1PulsationStrength > 0.35;
  const step9bPass =
    controls.tsbPluggedHoseRegenTest && telemetry.exhaustTempB1S2C >= 595;
  const step9bClimbing =
    controls.tsbPluggedHoseRegenTest &&
    !step9bPass &&
    faults.dpnrClogRatio < 0.72 &&
    faults.fifthInjectorFault < 0.45;

  return (
    <aside className="side-panel left-panel">
      {/* Flagship Real Case Quick Launch */}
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
            5-Step Guide
          </button>
          <button className="btn-mini" onClick={() => applyPreset('healthy-baseline')}>
            Healthy Mode
          </button>
        </div>

        {realCaseMode && (
          <div className="snapshot-strip" title="Switch between the 3 recorded real-world states from this Avensis">
            <button
              className={`snap-btn ${realCaseSnapshot === 'load_ffd' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('load_ffd')}
            >
              P2002 Load (2693)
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

      {/* Essential Engine Controls (Shown in Both Basic & Advanced) */}
      <div className="panel-section">
        <div className="section-header">
          <Wrench size={13} />
          <span>Engine Controls</span>
          <span className="mono-val">{telemetry.rpm} RPM</span>
        </div>

        <label className="slider-row">
          <div className="slider-label">
            <span>Target RPM</span>
            <span className="mono-val">{controls.keyOnEngineOff ? '0 (KOEO)' : `${controls.targetRpm} RPM`}</span>
          </div>
          <input
            type="range"
            min={750}
            max={4000}
            step={25}
            disabled={controls.keyOnEngineOff}
            value={controls.targetRpm}
            onChange={(e) => setControl('targetRpm', Number(e.target.value))}
          />
        </label>

        <label className="slider-row">
          <div className="slider-label">
            <span>Throttle / Load</span>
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

        {uiMode === 'advanced' && (
          <label className="slider-row">
            <div className="slider-label">
              <span>Coolant Temp (ECT)</span>
              <span className="mono-val">{controls.engineTempC}°C</span>
            </div>
            <input
              type="range"
              min={15}
              max={95}
              step={1}
              value={controls.engineTempC}
              onChange={(e) => setControl('engineTempC', Number(e.target.value))}
            />
          </label>
        )}

        <div className="toggle-grid">
          {uiMode === 'advanced' && (
            <>
              <button
                className={`toggle-btn ${controls.keyOnEngineOff ? 'active-amber' : ''}`}
                onClick={() => setControl('keyOnEngineOff', !controls.keyOnEngineOff)}
              >
                0 RPM (KOEO)
              </button>
              <button
                className={`toggle-btn ${controls.coldStartMode ? 'active-cyan' : ''}`}
                onClick={() => {
                  const next = !controls.coldStartMode;
                  setControl('coldStartMode', next);
                  if (next) setControl('engineTempC', 22);
                }}
              >
                <Snowflake size={12} /> Cold Start
              </button>
            </>
          )}
          <button
            className={`toggle-btn full-span ${controls.dpnrRegenActive ? 'active-orange' : ''}`}
            onClick={() => setControl('dpnrRegenActive', !controls.dpnrRegenActive)}
          >
            <Flame size={12} /> DPNR Regeneration (5th Injector)
          </button>
        </div>
      </div>

      {/* Step-by-Step Teardown (Both Basic & Advanced) */}
      <div className="panel-section">
        <div className="section-header">
          <Layers size={13} />
          <span>Exploded Teardown</span>
          <span className="mono-val">{Math.round(teardownProgress * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={teardownProgress}
          onChange={(e) => setTeardownProgress(parseFloat(e.target.value))}
          className="full-range"
        />
        <div className="flagship-subrow">
          <button
            className={`btn-mini ${autoTeardownDir === 1 ? 'active-cyan' : ''}`}
            onClick={() => setAutoTeardownDir(autoTeardownDir === 1 ? 0 : 1)}
          >
            <Play size={11} /> Disassemble
          </button>
          <button
            className={`btn-mini ${autoTeardownDir === -1 ? 'active-cyan' : ''}`}
            onClick={() => setAutoTeardownDir(autoTeardownDir === -1 ? 0 : -1)}
          >
            Reassemble
          </button>
        </div>
      </div>

      {/* BASIC MODE CLEAN CALLOUT TO SWITCH TO ADVANCED */}
      {uiMode === 'basic' && (
        <div className="panel-section">
          <div className="mode-promo-card">
            <div className="section-mini-label">
              <Sliders size={11} /> Basic Mode Active
            </div>
            <p className="helper-copy">
              Showing clean core <strong>2AD-FHV Engine</strong> from Air Snorkel &amp; Turbo to <strong>DPNR, Resonator &amp; Rear Exhaust Tailpipe</strong>.
            </p>
            <button className="btn-primary full-width" onClick={() => setUiMode('advanced')}>
              Unlock Advanced Mode (All Systems)
            </button>
            <div className="promo-bullets">
              Adds: Radiator &amp; Cooling Fans, Oil Sump &amp; Cooler, 60L Fuel Tank, 6-Speed Gearbox, ECU/EDU, Starter, A/C, Vacuum Pump, TSB Lab, Cutaways &amp; CSV Player.
            </div>
          </div>
        </div>
      )}

      {/* ADVANCED MODE FULL TOOLKIT */}
      {uiMode === 'advanced' && (
        <>
          {/* TSB EG-0170T-0311-EN Test Bench */}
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
              <span>Test 1: Hose Pulsation &amp; Zero</span>
              <span className="tsb-pill">{controls.tsbHosesDisconnected ? 'ON' : 'RUN'}</span>
            </button>

            {controls.tsbHosesDisconnected && (
              <div className="tsb-readout">
                <div>
                  Pipe No.1:{' '}
                  <strong className={pipe1PulseOk ? 'text-green' : 'text-red'}>
                    {pipe1PulseOk ? 'PASS (Pulsing)' : 'FAIL (Soot Plugged)'}
                  </strong>
                </div>
                <div>
                  Sensor Zero:{' '}
                  <strong className={sensorZeroOk ? 'text-green' : 'text-red'}>
                    {telemetry.dpfDiffPressureKpa.toFixed(2)} kPa ({sensorZeroOk ? 'OK' : 'DRIFT'})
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
                    ? '✓ PASS (>600°C): DPNR Core Healthy!'
                    : step9bClimbing
                    ? 'Heating DPNR monolith >600°C...'
                    : '✗ FAIL: Core / 5th injector blocked.'}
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
              <span>Test 3: 3,000 RPM No-Load MAF</span>
              <span className="tsb-pill">{controls.tsbMaf3000Test ? 'ON' : 'RUN'}</span>
            </button>

            {controls.tsbMaf3000Test && (
              <div className="tsb-readout">
                <div>
                  Live MAF @ {telemetry.rpm} RPM:{' '}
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
                  (Spec 49–60)
                </div>
                <div
                  className={
                    telemetry.tsbMaf3000Status === 'pass'
                      ? 'text-green'
                      : telemetry.tsbMaf3000Status === 'stabilizing'
                      ? 'text-amber'
                      : 'text-red'
                  }
                >
                  {telemetry.tsbMaf3000Status === 'stabilizing'
                    ? 'Stabilizing at 3,000 RPM no-load...'
                    : telemetry.tsbMaf3000Status === 'pass'
                    ? '✓ PASS: Intake ports breathing within TSB spec.'
                    : `✗ FAIL (<49 g/s): Intake manifold carbon >3 mm (${faults.intakeManifoldSootMm.toFixed(1)} mm)!`}
                </div>
              </div>
            )}
          </div>

          {/* 3D Cutaway & All 7 Subsystem Layers */}
          <div className="panel-section">
            <div className="section-header">
              <Scissors size={13} />
              <span>Cutaway &amp; Vehicle Systems</span>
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
                className={`axis-btn ${xrayMode ? 'active' : ''}`}
                onClick={() => setXrayMode(!xrayMode)}
              >
                <Eye size={11} /> X-Ray
              </button>
            </div>

            {cutawayAxis !== 'none' && (
              <label className="slider-row">
                <div className="slider-label">
                  <span>Slice Plane ({cutawayAxis.toUpperCase()})</span>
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

            <div className="subsys-list">
              {SUBSYSTEM_ITEMS.map((item) => (
                <label key={item.id} className="check-row">
                  <input
                    type="checkbox"
                    checked={visibleSubsystems[item.id]}
                    onChange={() => toggleSubsystem(item.id)}
                  />
                  <span className="color-dot" style={{ background: item.color }} />
                  <span>{item.label}</span>
                </label>
              ))}
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 2 }}>
                <button className="btn-link" onClick={setAllSubsystemsVisible}>
                  Show All
                </button>
                <label className="check-row" style={{ marginLeft: 'auto', fontSize: 10.5 }}>
                  <input
                    type="checkbox"
                    checked={show3DBadges}
                    onChange={(e) => setShow3DBadges(e.target.checked)}
                  />
                  <span>3D Badges</span>
                </label>
              </div>
            </div>
          </div>

          {/* Quick Part Inspector Selector */}
          <div className="panel-section">
            <div className="section-header">
              <Search size={13} />
              <span>Jump to 3D Component</span>
            </div>
            <select
              className="part-jump-select"
              value={selectedPartId ?? ''}
              onChange={(e) => setSelectedPartId(e.target.value || null)}
            >
              <option value="">Select any 2AD-FHV part ({PARTS_MANIFEST.length})...</option>
              {PARTS_MANIFEST.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.teardownOrder} — {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Micro-Detail Cutaways */}
          <div className="panel-section">
            <div className="section-header">
              <Microscope size={13} />
              <span>Micro-Detail Cutaways (5)</span>
            </div>
            <div className="micro-btn-col">
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('dpf_diff_sensor')}>
                DPF Diff Sensor &amp; Pipe No.1 (P2002)
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('egr_throttle_choke')}>
                EGR Clog &amp; 89% Throttle (P0400)
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('alternator_charging')}>
                12.1V Alternator &amp; B2799 Bus
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('piezo_injector')}>
                Denso Piezo Injector (3-Way)
              </button>
              <button className="btn-mini" onClick={() => setActiveMicroCutaway('vnt_turbo')}>
                VNT Variable-Nozzle Turbo
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};
