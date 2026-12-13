import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileSpreadsheet,
  Pause,
  Play,
  Sliders,
  Upload,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { RightPanelTab } from '../store/useSimulatorStore';
import { FAULT_PRESETS } from '../data/faultPresets';
import { AVENSIS_NARRATOR_STEPS } from '../data/narratorSteps';
import {
  AVENSIS_REAL_CASE_JSON_TEMPLATE,
  validateDiagnosticScenarioJson,
} from '../engine/scenarioValidator';
import {
  parseTechstreamCsv,
  SAMPLE_AVENSIS_TECHSTREAM_CSV,
} from '../engine/techstreamCsvParser';
import { OscilloscopePanel } from './OscilloscopePanel';

const ALL_TABS: Array<{ id: RightPanelTab; label: string; basicLabel?: string; icon: React.ReactNode; advancedOnly?: boolean }> = [
  { id: 'oscilloscope', label: 'ECU', basicLabel: 'Status', icon: <Activity size={13} /> },
  { id: 'presets', label: 'Faults', icon: <Sliders size={13} /> },
  { id: 'narrator', label: 'Guide', icon: <BookOpen size={13} /> },
  { id: 'json', label: 'JSON', icon: <Code2 size={13} />, advancedOnly: true },
  { id: 'csv', label: 'CSV', icon: <FileSpreadsheet size={13} />, advancedOnly: true },
];

export const RightPanel: React.FC = () => {
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const rightTab = useSimulatorStore((s) => s.rightTab);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);
  const faults = useSimulatorStore((s) => s.faults);
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const setFault = useSimulatorStore((s) => s.setFault);
  const setInjectorFault = useSimulatorStore((s) => s.setInjectorFault);
  const setCompressionLoss = useSimulatorStore((s) => s.setCompressionLoss);
  const applyJsonScenario = useSimulatorStore((s) => s.applyJsonScenario);

  const narratorStepIndex = useSimulatorStore((s) => s.narratorStepIndex);
  const goToNarratorStep = useSimulatorStore((s) => s.goToNarratorStep);

  const csvLog = useSimulatorStore((s) => s.csvLog);
  const csvPlaying = useSimulatorStore((s) => s.csvPlaying);
  const csvSampleIndex = useSimulatorStore((s) => s.csvSampleIndex);
  const csvActiveFfdIndex = useSimulatorStore((s) => s.csvActiveFfdIndex);
  const loadCsvLog = useSimulatorStore((s) => s.loadCsvLog);
  const clearCsvLog = useSimulatorStore((s) => s.clearCsvLog);
  const setCsvPlaying = useSimulatorStore((s) => s.setCsvPlaying);
  const setCsvSampleIndex = useSimulatorStore((s) => s.setCsvSampleIndex);
  const selectCsvFreezeFrame = useSimulatorStore((s) => s.selectCsvFreezeFrame);

  const [jsonText, setJsonText] = useState<string>(() =>
    JSON.stringify(AVENSIS_REAL_CASE_JSON_TEMPLATE, null, 2)
  );
  const [jsonStatus, setJsonStatus] = useState<{ ok: boolean; messages: string[] } | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  const visibleTabs = uiMode === 'advanced' ? ALL_TABS : ALL_TABS.filter((t) => !t.advancedOnly);
  const activePreset = FAULT_PRESETS.find((p) => p.id === activePresetId);
  const currentStep = AVENSIS_NARRATOR_STEPS[narratorStepIndex];

  const handleApplyJson = () => {
    const res = validateDiagnosticScenarioJson(jsonText);
    if (!res.ok || !res.scenario || !res.mergedFaults) {
      setJsonStatus({ ok: false, messages: res.errors });
      return;
    }
    applyJsonScenario(res.scenario, res.mergedFaults);
    setJsonStatus({ ok: true, messages: [`Applied scenario: "${res.scenario.title}"`] });
  };

  const handleCsvFile = (file: File) => {
    setCsvError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseTechstreamCsv(content, file.name);
      if (parsed.snapshotSamples.length === 0 && parsed.freezeFrames.length === 0) {
        setCsvError('Could not detect Techstream Freeze Frame or Tester Snapshot rows in this file.');
        return;
      }
      loadCsvLog(parsed);
    };
    reader.onerror = () => setCsvError('Failed to read selected CSV file.');
    reader.readAsText(file);
  };

  return (
    <aside className="side-panel right-panel">
      <div className="tab-bar" style={{ gridTemplateColumns: `repeat(${visibleTabs.length}, 1fr)` }}>
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            className={`tab-btn ${rightTab === t.id ? 'active' : ''}`}
            onClick={() => setRightTab(t.id)}
          >
            {t.icon}
            <span>{uiMode === 'basic' && t.basicLabel ? t.basicLabel : t.label}</span>
          </button>
        ))}
      </div>

      <div className="tab-content">
        {rightTab === 'oscilloscope' && <OscilloscopePanel compact={uiMode === 'basic'} />}

        {rightTab === 'presets' && (
          <div className="presets-tab">
            {activePreset?.verifiedHealthy && (
              <div className="checklist-card">
                <div className="checklist-title">
                  <CheckCircle2 size={13} className="text-green" /> Verified Healthy vs. Active Faults
                </div>
                <div className="checklist-cols">
                  <div>
                    <div className="mini-head text-green">CONFIRMED HEALTHY</div>
                    {activePreset.verifiedHealthy.map((h, i) => (
                      <div key={i} className="check-item ok">✓ {h}</div>
                    ))}
                  </div>
                  <div>
                    <div className="mini-head text-red">ACTIVE REAL FAULTS</div>
                    <div className="check-item bad">⚠ Alternator 12.1V (No DTC!)</div>
                    <div className="check-item bad">⚠ Pipe No.1 Plug + Sensor -0.83/-2.71 kPa (P2002)</div>
                    <div className="check-item bad">⚠ EGR Passage Clog + 89% Throttle (P0400)</div>
                    <div className="check-item bad">⚠ B2799 Immobiliser (Low-V link)</div>
                  </div>
                </div>
              </div>
            )}

            <div className="preset-list">
              {FAULT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  className={`preset-card ${p.flagship ? 'preset-flagship' : ''} ${
                    activePresetId === p.id ? 'selected' : ''
                  }`}
                  onClick={() => applyPreset(p.id)}
                >
                  <div className="preset-top">
                    <span className={`tag-chip ${p.flagship ? 'tag-danger' : p.id === 'healthy-baseline' ? 'tag-ok' : 'tag-info'}`}>
                      {p.badge}
                    </span>
                    <div className="preset-dtcs">
                      {p.dtcs.map((c) => (
                        <span key={c} className="mini-dtc">{c}</span>
                      ))}
                    </div>
                  </div>
                  <div className="preset-name">{p.name}</div>
                  {uiMode === 'advanced' && <div className="preset-summary">{p.summary}</div>}
                </button>
              ))}
            </div>

            {uiMode === 'advanced' && (
              <div className="manual-faults">
                <div className="section-header">
                  <AlertTriangle size={13} />
                  <span>Manual Fault Injection</span>
                </div>

                {(
                  [
                    ['alternatorFailure', 'Alternator Failure (→12.1V)', 0, 1, 0.05],
                    ['diffPressurePipe1Clog', 'DPF Pipe No.1 Soot Plug', 0, 1, 0.05],
                    ['diffPressureSensorOffsetKpa', 'Diff Sensor Offset (kPa)', -2.0, 2.0, 0.05],
                    ['dpnrClogRatio', 'True DPNR Core Clog', 0, 1, 0.05],
                    ['egrPassageClogRatio', 'EGR Passage Clog (P0400)', 0, 1, 0.05],
                    ['intakeManifoldSootMm', 'Intake Manifold Soot (mm)', 0, 8, 0.2],
                    ['egrStuckOpen', 'EGR Valve Stuck Open', 0, 1, 0.05],
                    ['boostLeakRatio', 'Intercooler Boost Leak', 0, 1, 0.05],
                    ['scvSticking', 'Sticking HP3 SCV Valve', 0, 1, 0.05],
                    ['airInFuelLine', 'Air in Fuel Supply Line', 0, 1, 0.05],
                    ['railLeakRatio', 'Fuel Rail Large Leak (P0093)', 0, 1, 0.05],
                    ['fifthInjectorFault', '5th Exhaust Injector Clog', 0, 1, 0.05],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <label key={key} className="slider-row">
                    <div className="slider-label">
                      <span>{label}</span>
                      <span className="mono-val">
                        {typeof faults[key] === 'number' ? (faults[key] as number).toFixed(2) : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={faults[key] as number}
                      onChange={(e) => setFault(key, parseFloat(e.target.value))}
                    />
                  </label>
                ))}

                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={faults.diffPressureHosesSwapped}
                    onChange={(e) => setFault('diffPressureHosesSwapped', e.target.checked)}
                  />
                  <span>Swap Pipe No.1 &amp; Pipe No.2 Hoses (Invert ΔP)</span>
                </label>

                <div className="slider-label" style={{ marginTop: 6 }}>
                  <span>Cyl #3 Piezo Injector Fault</span>
                  <span className="mono-val">{Math.round(faults.injectorFaults[2] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={faults.injectorFaults[2]}
                  onChange={(e) => setInjectorFault(2, parseFloat(e.target.value))}
                  className="full-range"
                />

                <div className="slider-label" style={{ marginTop: 6 }}>
                  <span>Cyl #2 Compression Loss</span>
                  <span className="mono-val">{Math.round(faults.compressionLoss[1] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={faults.compressionLoss[1]}
                  onChange={(e) => setCompressionLoss(1, parseFloat(e.target.value))}
                  className="full-range"
                />
              </div>
            )}
          </div>
        )}

        {rightTab === 'narrator' && (
          <div className="narrator-tab">
            <div className="narrator-progress">
              {AVENSIS_NARRATOR_STEPS.map((st, idx) => (
                <button
                  key={st.id}
                  className={`step-dot ${idx === narratorStepIndex ? 'active' : ''}`}
                  onClick={() => goToNarratorStep(idx)}
                >
                  {st.stepNumber}
                </button>
              ))}
            </div>

            <div className="narrator-card">
              <span className="tag-chip tag-danger">{currentStep.badge}</span>
              <h4 className="narrator-title">{currentStep.title}</h4>
              <p className="narrator-summary">{currentStep.summary}</p>
              <div className="section-mini-label">Real Techstream Evidence</div>
              <ul className="mini-list">
                {currentStep.evidence.map((ev, i) => (
                  <li key={i}>{ev}</li>
                ))}
              </ul>
              <div className="narrator-action">
                <strong>Recommended Action:</strong> {currentStep.actionTip}
              </div>
            </div>

            <div className="narrator-nav">
              <button
                className="ctrl-btn"
                disabled={narratorStepIndex === 0}
                onClick={() => goToNarratorStep(narratorStepIndex - 1)}
              >
                <ChevronLeft size={14} /> Prev Step
              </button>
              <button
                className="btn-primary"
                onClick={() =>
                  goToNarratorStep(
                    narratorStepIndex < AVENSIS_NARRATOR_STEPS.length - 1 ? narratorStepIndex + 1 : 0
                  )
                }
              >
                {narratorStepIndex < AVENSIS_NARRATOR_STEPS.length - 1 ? (
                  <>
                    Next Step <ChevronRight size={14} />
                  </>
                ) : (
                  'Restart Walkthrough'
                )}
              </button>
            </div>
          </div>
        )}

        {rightTab === 'json' && (
          <div className="json-tab">
            <p className="helper-copy">
              Paste a structured <code>DiagnosticScenarioJSON</code> generated from external AI troubleshooting chats.
            </p>
            <div className="flagship-subrow">
              <button
                className="btn-mini"
                onClick={() => setJsonText(JSON.stringify(AVENSIS_REAL_CASE_JSON_TEMPLATE, null, 2))}
              >
                Load Avensis JSON
              </button>
              <button className="btn-primary" onClick={handleApplyJson}>
                Validate &amp; Apply
              </button>
            </div>
            <textarea
              className="json-editor"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
            />
            {jsonStatus && (
              <div className={`json-feedback ${jsonStatus.ok ? 'callout-ok' : 'callout-fault'}`}>
                {jsonStatus.messages.map((m, i) => (
                  <div key={i}>{m}</div>
                ))}
              </div>
            )}
          </div>
        )}

        {rightTab === 'csv' && (
          <div className="csv-tab">
            <p className="helper-copy">
              Import tab-delimited <strong>Toyota Techstream .CSV</strong> exports (European comma decimals like <code>80,92</code> supported).
            </p>

            <div
              className="csv-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleCsvFile(file);
              }}
            >
              <Upload size={18} />
              <span>Drag &amp; drop Techstream .CSV here</span>
              <label className="btn-mini" style={{ cursor: 'pointer' }}>
                Browse File
                <input
                  type="file"
                  accept=".csv,.txt,.tsv"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCsvFile(f);
                  }}
                />
              </label>
            </div>

            <button
              className="btn-primary full-width"
              onClick={() => {
                const parsed = parseTechstreamCsv(
                  SAMPLE_AVENSIS_TECHSTREAM_CSV,
                  'Avensis_2AD-FHV_Real_Log_Dec2026.csv'
                );
                loadCsvLog(parsed);
              }}
            >
              Load Embedded Avensis Real Techstream Log
            </button>

            {csvError && <div className="real-case-callout callout-fault">{csvError}</div>}

            {csvLog && (
              <div className="csv-player-card">
                <div className="csv-player-header">
                  <strong>{csvLog.fileName}</strong>
                  <button className="btn-link" onClick={clearCsvLog}>
                    Exit CSV
                  </button>
                </div>

                {csvLog.dtcs.length > 0 && (
                  <div className="csv-dtcs">
                    {csvLog.dtcs.map((d, i) => (
                      <span key={i} className="mini-dtc" title={d.description}>
                        {d.code}
                      </span>
                    ))}
                  </div>
                )}

                {csvLog.freezeFrames.length > 0 && (
                  <div>
                    <div className="section-mini-label">Parsed Freeze Frames</div>
                    <div className="ffd-grid">
                      {csvLog.freezeFrames.map((ff, idx) => (
                        <button
                          key={idx}
                          className={`btn-mini ${csvActiveFfdIndex === idx ? 'active-cyan' : ''}`}
                          onClick={() => selectCsvFreezeFrame(idx)}
                        >
                          {ff.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {csvLog.snapshotSamples.length > 0 && (
                  <div className="csv-scrubber">
                    <div className="section-mini-label">
                      Live Snapshot ({csvSampleIndex + 1} / {csvLog.snapshotSamples.length})
                    </div>
                    <div className="csv-controls">
                      <button className="ctrl-btn" onClick={() => setCsvPlaying(!csvPlaying)}>
                        {csvPlaying ? <Pause size={13} /> : <Play size={13} />}
                        <span>{csvPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, csvLog.snapshotSamples.length - 1)}
                        value={csvSampleIndex}
                        onChange={(e) => setCsvSampleIndex(Number(e.target.value))}
                        className="full-range"
                      />
                    </div>
                    {(() => {
                      const cur =
                        csvActiveFfdIndex !== null
                          ? csvLog.freezeFrames[csvActiveFfdIndex]?.sample
                          : csvLog.snapshotSamples[csvSampleIndex];
                      if (!cur) return null;
                      return (
                        <div className="csv-sample-stats">
                          <span>RPM: <b>{cur.engineSpeedRpm ?? '-'}</b></span>
                          <span>Batt: <b>{cur.batteryVoltageV ?? '-'}V</b></span>
                          <span>MAF: <b>{cur.mafGs ?? '-'} g/s</b></span>
                          <span>MAP: <b>{cur.mapKpa ?? '-'} kPa</b></span>
                          <span>EGR: <b>{cur.targetEgrPct ?? '-'}%</b></span>
                          <span>Thr: <b>{cur.actualThrottlePct ?? '-'}%</b></span>
                          <span>ΔP: <b>{cur.dpfDiffPressureKpa ?? '-'} kPa</b></span>
                          <span>EGT: <b>{cur.exhaustTempB1S1C ?? '-'}→{cur.exhaustTempB1S2C ?? '-'}°C</b></span>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
