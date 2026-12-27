import React from 'react';
import { X } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { MicroCutawayType } from '../data/partsManifest';

const CUTAWAY_TABS: Array<{ id: MicroCutawayType; label: string }> = [
  { id: 'drivetrain_diff', label: 'Ötürmə & Ön Diferensial (FWD)' },
  { id: 'suspension_loads', label: 'Asqı & Çəki Paylanması' },
  { id: 'dpf_diff_sensor', label: 'DPF Pipe No.1 (P2002)' },
  { id: 'egr_throttle_choke', label: 'EGR & 89% Throttle (P0400)' },
  { id: 'alternator_charging', label: '12.1V Alternator & B2799' },
  { id: 'piezo_injector', label: 'Denso Piezo 23670' },
  { id: 'vnt_turbo', label: 'VNT Turbo & Vac' },
  { id: 'balance_shaft_timing', label: 'Balans Valları (M6/B)' },
  { id: 'head_gasket_cyl2', label: 'GBC Silindr #2' },
];

export const MicroCutawayModal: React.FC = () => {
  const active = useSimulatorStore((s) => s.activeMicroCutaway);
  const setActive = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const faults = useSimulatorStore((s) => s.faults);
  const controls = useSimulatorStore((s) => s.controls);

  if (!active) return null;

  return (
    <div className="modal-backdrop" onClick={() => setActive(null)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="tag-chip tag-info">INTERACTIVE MICRO-DETAIL CUTAWAY</span>
            <h3 className="modal-title">
              {active === 'piezo_injector' && 'Denso Piezoelectric Injector — Hydraulic 3-Way Valve Cutaway'}
              {active === 'vnt_turbo' && 'VNT Variable-Nozzle Turbocharger — Vane Ring & Flow Cutaway'}
              {active === 'dpf_diff_sensor' &&
                'DPF Differential Pressure Sensor & Pipe No.1 Blockage Physics (TSB EG-0170T-0311-EN)'}
              {active === 'egr_throttle_choke' &&
                'P0400 Soot-Clogged EGR Passage, >3mm Manifold Crust & 89% Diesel Throttle Vacuum Choke'}
              {active === 'alternator_charging' &&
                'Hidden 12.1V Alternator Failure (No OBD DTC) & B2799 Immobiliser Bus Vulnerability'}
              {active === 'balance_shaft_timing' &&
                '2AD-FHV Twin Balance Shafts — Letter "B" + M6 Locking Bolt & Anti-Backlash Scissor Gear'}
              {active === 'head_gasket_cyl2' &&
                '2AD-FHV Classic Cyl #2 MLS Head Gasket Burn-Through & Open-Deck Block Erosion'}
              {active === 'drivetrain_diff' &&
                '2AD-FHV → LuK Mufta → EA60 6MT → Ön Açıq Diferensial → 2-Hissəli Qranat Aksları (FWD)'}
              {active === 'suspension_loads' &&
                'Toyota Avensis T25 Tam Asqı Sistemi (Ön MacPherson + Arxa Double-Wishbone) & Dinamik Çəki Paylanması'}
            </h3>
          </div>
          <button className="icon-btn" onClick={() => setActive(null)} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-tab-strip">
          {CUTAWAY_TABS.map((t) => (
            <button
              key={t.id}
              className={`cam-btn ${active === t.id ? 'active' : ''}`}
              onClick={() => setActive(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {active === 'piezo_injector' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 360 320" className="cutaway-svg">
                <rect x="0" y="0" width="360" height="320" fill="#0b111a" rx="8" />
                {/* Injector Outer Body */}
                <path d="M135 20 H225 V195 L198 255 V295 H162 V255 L135 195 Z" fill="#172231" stroke="#4ade80" strokeWidth="1.5" />
                {/* Piezo Crystal Stack */}
                <rect x="155" y="34" width="50" height="72" fill="#065f46" stroke="#86efac" strokeWidth="1.5" />
                {[44, 54, 64, 74, 84, 94].map((y) => (
                  <line key={y} x1="157" y1={y} x2="203" y2={y} stroke="#4ade80" strokeWidth="1.5" />
                ))}
                <text x="236" y="68" fill="#86efac" fontSize="11" fontWeight="700">Piezo Crystal Stack</text>
                <text x="236" y="82" fill="#94a3b8" fontSize="9.5">100–150V microsecond</text>
                <text x="236" y="94" fill="#94a3b8" fontSize="9.5">expansion (up to 5 pulses)</text>

                {/* Hydraulic 3-Way Valve */}
                <rect x="160" y="118" width="40" height="32" fill="#0f766e" stroke="#2dd4bf" strokeWidth="1.5" />
                <text x="236" y="132" fill="#2dd4bf" fontSize="11" fontWeight="700">3-Way Control Valve</text>
                <text x="236" y="145" fill="#94a3b8" fontSize="9.5">Vents control chamber</text>

                {/* Control Chamber */}
                <rect x="166" y="158" width="28" height="28" fill="#16a34a" fillOpacity="0.45" stroke="#4ade80" strokeWidth="1.5" />
                <text x="12" y="172" fill="#4ade80" fontSize="11" fontWeight="700">Control Chamber</text>
                <text x="12" y="185" fill="#94a3b8" fontSize="9.5">Rail: {telemetry.actualRailPressureMpa.toFixed(1)} MPa</text>

                {/* High-Pressure Fuel Gallery */}
                <line x1="88" y1="120" x2="145" y2="120" stroke="#22c55e" strokeWidth="5" />
                <line x1="145" y1="120" x2="145" y2="255" stroke="#22c55e" strokeWidth="3" />
                <text x="12" y="114" fill="#4ade80" fontSize="10" fontWeight="700">HP Rail Supply</text>

                {/* Nozzle Needle */}
                <polygon points="175,186 185,186 185,275 180,288 175,275" fill="#e2e8f0" stroke="#facc15" strokeWidth="1.2" />
                {/* Multi-Hole Spray Plumes */}
                <polygon points="176,294 128,315 152,315" fill="#4ade80" fillOpacity="0.6" />
                <polygon points="184,294 232,315 208,315" fill="#4ade80" fillOpacity="0.6" />
                <text x="236" y="275" fill="#fde047" fontSize="11" fontWeight="700">Needle Lift & Spray</text>
                <text x="236" y="289" fill="#94a3b8" fontSize="9.5">Pilot + Main + Post</text>
              </svg>
              <div className="cutaway-notes">
                <h4>Live 2AD-FHV Piezo Telemetry</h4>
                <div className="metric-list">
                  <div>Rail Pressure: <strong>{telemetry.actualRailPressureMpa.toFixed(1)} MPa</strong> (Target {telemetry.targetRailPressureMpa.toFixed(1)})</div>
                  <div>SCV Current: <strong>{telemetry.targetScvCurrentMa} mA</strong></div>
                  <div>
                    Cylinder Trims (spec ±3.0 mm³/st):
                    <div className="trim-row">
                      {telemetry.injectorCorrections.map((v, i) => (
                        <span key={i} className={Math.abs(v) > 2.8 ? 'pill-red' : 'pill-green'}>
                          #{i + 1}: {v >= 0 ? '+' : ''}{v.toFixed(1)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <p>
                  When energized, the piezo crystal expands and shifts the <strong>3-way valve</strong>, draining high-pressure fuel from the <strong>control chamber</strong>. Rail pressure underneath the needle overcomes the dropped top force and snaps the needle open in microseconds.
                </p>
                <p style={{ color: '#fca5a5', fontSize: '11px', marginTop: 6 }}>
                  <strong>⚠ KRİTİK USTA QAYDALARI (562 Video Arxivi):</strong> Yapışmış piezo injektoru heç vaxt açarla sola-sağa burmayın (<em>СТО Ковш</em>)! Sökülüb yığılanda daxili <strong>hidrokompensatoru təmiz dizel vannasında havası tam çıxana qədər pompalayın</strong>, 2 ştifti kilidləyin, köhnə 3.0 mm mis şaybanı unutmayın və 30-simvollu kodu Techstream-ə yazın!
                </p>
              </div>
            </div>
          )}

          {active === 'vnt_turbo' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 360 320" className="cutaway-svg">
                <rect x="0" y="0" width="360" height="320" fill="#0b111a" rx="8" />
                {/* Turbine Housing Scroll */}
                <circle cx="180" cy="160" r="112" fill="#2c1010" stroke="#ef4444" strokeWidth="2" />
                <circle cx="180" cy="160" r="78" fill="#180b0b" stroke="#f87171" strokeWidth="1.2" strokeDasharray="4 3" />
                {/* 8 Variable Nozzle Vanes rotated by live telemetry.vntVanePct */}
                {Array.from({ length: 8 }).map((_, i) => {
                  const deg = (i / 8) * 360;
                  const rad = (deg * Math.PI) / 180;
                  const x = 180 + Math.cos(rad) * 92;
                  const y = 160 + Math.sin(rad) * 92;
                  const vaneTilt = deg + 42 + ((telemetry.vntVanePct - 50) / 50) * 28;
                  return (
                    <g key={i} transform={`translate(${x},${y}) rotate(${vaneTilt})`}>
                      <rect x="-14" y="-3.5" width="28" height="7" rx="3" fill="#f59e0b" stroke="#fde047" strokeWidth="1" />
                    </g>
                  );
                })}
                {/* Central Turbine Wheel */}
                <circle cx="180" cy="160" r="54" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="2" />
                {Array.from({ length: 10 }).map((_, i) => {
                  const a = (i / 10) * Math.PI * 2;
                  return (
                    <line
                      key={i}
                      x1={180 + Math.cos(a) * 14}
                      y1={160 + Math.sin(a) * 14}
                      x2={180 + Math.cos(a + 0.35) * 52}
                      y2={160 + Math.sin(a + 0.35) * 52}
                      stroke="#fecaca"
                      strokeWidth="2.5"
                    />
                  );
                })}
                <circle cx="180" cy="160" r="14" fill="#cbd5e1" />
                <text x="16" y="28" fill="#fbbf24" fontSize="11" fontWeight="700">
                  VN Turbo Command: {telemetry.vntVanePct.toFixed(0)}%
                </text>
                <text x="16" y="44" fill="#94a3b8" fontSize="9.5">
                  {telemetry.vntVanePct > 65 ? 'Closed vanes → high exhaust velocity (spool)' : 'Open vanes → high flow (boost control)'}
                </text>
                <text x="16" y="302" fill="#38bdf8" fontSize="11" fontWeight="700">
                  Live MAP: {telemetry.mapKpa.toFixed(1)} kPa | MAF: {telemetry.mafGs.toFixed(1)} g/s
                </text>
              </svg>
              <div className="cutaway-notes">
                <h4>VNT Variable Nozzle Mechanics</h4>
                <p>
                  At low RPM, the stepper actuator closes the <strong>8 nozzle vanes</strong>, narrowing the throat to accelerate exhaust gas across the turbine wheel for instant torque. At high load, vanes open to prevent overboost.
                </p>
                <div className="metric-list">
                  <div>
                    Vane State:{' '}
                    <strong>
                      {faults.vntVaneStuckPosition === null
                        ? 'Actuating Smoothly (Healthy)'
                        : `SEIZED AT ${Math.round(faults.vntVaneStuckPosition * 100)}%`}
                    </strong>
                  </div>
                  <div>Avensis Real Data Baseline: <strong>188–207 kPa MAP, 80.9–104.3 g/s MAF, VNT 74% → 55% (Healthy)</strong></div>
                </div>
              </div>
            </div>
          )}

          {active === 'dpf_diff_sensor' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                {/* Firewall Sensor */}
                <rect x="115" y="18" width="150" height="58" rx="6" fill={telemetry.dpfDiffPressureKpa < -0.15 ? '#450a0a' : '#0f172a'} stroke={telemetry.dpfDiffPressureKpa < -0.15 ? '#f87171' : '#38bdf8'} strokeWidth="2" />
                <text x="190" y="39" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">DPF Diff Pressure Sensor</text>
                <text x="190" y="59" textAnchor="middle" fill={telemetry.dpfDiffPressureKpa < -0.15 ? '#fca5a5' : '#4ade80'} fontSize="13" fontWeight="800">
                  ΔP = {telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}{telemetry.dpfDiffPressureKpa.toFixed(2)} kPa
                </text>

                {/* Pipe No.1 (Upstream) */}
                <path d="M148 76 V225 H90" fill="none" stroke={faults.diffPressurePipe1Clog > 0.35 ? '#ef4444' : '#f59e0b'} strokeWidth="8" />
                {/* Soot Plug inside Pipe No.1 */}
                {faults.diffPressurePipe1Clog > 0.35 && (
                  <rect x="142" y="138" width="12" height="56" rx="3" fill="#111" stroke="#f87171" strokeWidth="1.5" />
                )}
                <text x="14" y="128" fill="#fbbf24" fontSize="10.5" fontWeight="700">Pipe No.1 (Upstream)</text>
                <text x="14" y="142" fill="#94a3b8" fontSize="9.5">Pre-0706 narrow bore</text>
                <text x="14" y="160" fill={faults.diffPressurePipe1Clog > 0.35 ? '#f87171' : '#4ade80'} fontSize="10" fontWeight="700">
                  {faults.diffPressurePipe1Clog > 0.35 ? 'SOLID SOOT PLUG → 0 kPa' : `Sensing +${telemetry.dpfUpstreamKpa.toFixed(1)} kPa`}
                </text>

                {/* Pipe No.2 (Downstream) */}
                <path d="M232 76 V225 H290" fill="none" stroke="#38bdf8" strokeWidth="8" />
                <text x="246" y="128" fill="#38bdf8" fontSize="10" fontWeight="700">Pipe No.2 (Outlet)</text>
                <text x="248" y="142" fill="#94a3b8" fontSize="9.5">Clean post-DPNR gas</text>
                <text x="248" y="160" fill="#7dd3fc" fontSize="10" fontWeight="700">
                  Sensing +{telemetry.dpfDownstreamKpa.toFixed(1)} kPa
                </text>

                {/* DPNR Canister */}
                <rect x="85" y="218" width="210" height="72" rx="14" fill="#271212" stroke="#f87171" strokeWidth="2" />
                <text x="190" y="246" textAnchor="middle" fill="#fed7aa" fontSize="11" fontWeight="700">DPNR Catalyst Core</text>
                <text x="190" y="264" textAnchor="middle" fill={telemetry.exhaustTempB1S2C >= 595 ? '#4ade80' : '#fca5a5'} fontSize="10" fontWeight="700">
                  B1S1: {telemetry.exhaustTempB1S1C.toFixed(0)}°C → B1S2: {telemetry.exhaustTempB1S2C.toFixed(0)}°C
                </text>
                <text x="190" y="280" textAnchor="middle" fill="#94a3b8" fontSize="9">
                  {controls.tsbPluggedHoseRegenTest
                    ? 'TSB Step 9B M8-Bolts Active: Healthy Core >600°C!'
                    : telemetry.dpfRegenAborted
                    ? 'Negative ΔP Aborts Regen Prematurely (P2002)'
                    : 'Normal Differential Flow'}
                </text>
              </svg>
              <div className="cutaway-notes">
                <h4>Why ΔP Goes Negative (-2.71 kPa) Under Load</h4>
                <p>
                  The sensor computes <code>ΔP = P_upstream - P_downstream + Offset</code>. When pre-June 2007 narrow <strong>Pipe No.1</strong> plugs solid with soot, upstream exhaust pressure cannot reach the sensor (<code>P_up ≈ 0</code>), while clean downstream <strong>Pipe No.2</strong> still transmits tailpipe backpressure (<code>+2.2 kPa</code>). Combined with a drifted sensor (<code>-0.83 kPa</code> at 0 RPM), the ECU sees <strong>-2.71 kPa</strong> and aborts DPNR regeneration at <code>522 °C</code>!
                </p>
                <div className="metric-list">
                  <div>Sensor Offset (0 RPM): <strong>{faults.diffPressureSensorOffsetKpa.toFixed(2)} kPa</strong> (Spec 0.00 ± 0.15)</div>
                  <div>5th Injector FB: <strong className={telemetry.exhaustFuelAdditionFb < 1.4 ? 'text-green' : 'text-red'}>{telemetry.exhaustFuelAdditionFb.toFixed(2)}</strong> (TSB OK &lt; 1.4)</div>
                </div>
              </div>
            </div>
          )}

          {active === 'egr_throttle_choke' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                {/* Intake Duct & Diesel Throttle Shutter */}
                <rect x="18" y="42" width="344" height="58" rx="8" fill="#131f31" stroke="#38bdf8" strokeWidth="1.8" />
                {/* Soot Crust inside Intake Manifold */}
                {faults.intakeManifoldSootMm > 1.2 && (
                  <>
                    <rect x="195" y="44" width="160" height={Math.min(18, faults.intakeManifoldSootMm * 2.6)} fill="#181210" stroke="#f87171" strokeWidth="0.8" />
                    <rect x="195" y={98 - Math.min(18, faults.intakeManifoldSootMm * 2.6)} width="160" height={Math.min(18, faults.intakeManifoldSootMm * 2.6)} fill="#181210" stroke="#f87171" strokeWidth="0.8" />
                  </>
                )}
                {/* Animated Butterfly Plate rotated by actualThrottlePct */}
                <g transform={`translate(112, 71) rotate(${90 - (telemetry.actualThrottlePct / 100) * 82})`}>
                  <rect x="-3" y="-25" width="6" height="50" rx="2" fill={telemetry.actualThrottlePct > 55 ? '#ef4444' : '#fbbf24'} stroke="#fef08a" strokeWidth="1.2" />
                </g>
                <circle cx="112" cy="71" r="4" fill="#e2e8f0" />
                <text x="24" y="32" fill="#fbbf24" fontSize="10.5" fontWeight="700">
                  Diesel Throttle Closed: {telemetry.actualThrottlePct.toFixed(0)}%
                </text>
                <text x="215" y="32" fill={telemetry.mapKpa < 97 ? '#c084fc' : '#38bdf8'} fontSize="10.5" fontWeight="700">
                  Manifold MAP: {telemetry.mapKpa.toFixed(1)} kPa
                </text>
                <text x="220" y="75" fill="#e2e8f0" fontSize="10" fontWeight="700">
                  Intake Soot: {faults.intakeManifoldSootMm.toFixed(1)} mm {faults.intakeManifoldSootMm > 3 ? '(>3mm TSB FAIL)' : '(OK)'}
                </text>

                {/* EGR Mixing Port */}
                <rect x="166" y="100" width="48" height="125" fill="#231236" stroke="#a855f7" strokeWidth="1.8" />
                {/* Heavy Carbon Restriction inside EGR Port */}
                {faults.egrPassageClogRatio > 0.25 && (
                  <>
                    <rect x="168" y="114" width={19 * faults.egrPassageClogRatio} height="68" rx="3" fill="#120e0d" stroke="#ef4444" strokeWidth="1.2" />
                    <rect x={212 - 19 * faults.egrPassageClogRatio} y="114" width={19 * faults.egrPassageClogRatio} height="68" rx="3" fill="#120e0d" stroke="#ef4444" strokeWidth="1.2" />
                  </>
                )}

                {/* Electric EGR Valve Motor & Pintle */}
                <rect x="150" y="225" width="80" height="72" rx="6" fill="#3b0764" stroke="#c084fc" strokeWidth="1.8" />
                <text x="190" y="286" textAnchor="middle" fill="#f3e8ff" fontSize="10" fontWeight="700">
                  DC Motor + Lift Sensor ({telemetry.egrCloseLrnValV.toFixed(2)}V OK)
                </text>
                {/* Moving Pintle */}
                <g transform={`translate(0, ${(telemetry.targetEgrPct / 100) * 18})`}>
                  <line x1="190" y1="192" x2="190" y2="255" stroke="#e9d5ff" strokeWidth="4" />
                  <polygon points="174,196 206,196 198,184 182,184" fill="#c084fc" stroke="#fff" strokeWidth="1" />
                </g>

                <text x="238" y="152" fill="#f87171" fontSize="10" fontWeight="700">
                  {faults.egrPassageClogRatio > 0.4 ? 'CARBON PLUG CHOKES FLOW!' : 'Clean EGR Port'}
                </text>
                <text x="238" y="168" fill="#c084fc" fontSize="9.5">
                  ECU Command: {telemetry.targetEgrPct.toFixed(1)}%
                </text>
                <text x="238" y="183" fill="#94a3b8" fontSize="9.5">
                  Actual Flow: {telemetry.actualEgrFlowPct.toFixed(1)}%
                </text>
              </svg>

              <div className="cutaway-notes">
                <h4>Why P0400 Pulls 94–95 kPa Vacuum at Idle</h4>
                <p>
                  Your Avensis EGR DC motor and lift sensor are <strong>electrically healthy</strong> (<code>Close Lrn = 3.94 V</code>). However, dense carbon crust inside the EGR cooler/port prevents exhaust gas from entering the intake manifold.
                </p>
                <p>
                  Because the ECU does not see the expected fresh-air MAF drop, it commands the EGR valve to <strong>89.8% open</strong> AND slams the <strong>Diesel Throttle Shutter to 89% closed</strong> to suck exhaust gas by vacuum—pulling <code>MAP</code> down to <strong>94–95 kPa</strong> and logging <code>P0400</code>.
                </p>
                <div className="metric-list">
                  <div>Live MAF: <strong>{telemetry.mafGs.toFixed(2)} g/s</strong> (3,000 RPM No-Load TSB Spec: <strong>49–60 g/s</strong>)</div>
                  <div>EGR Lift Sensor: <strong>{telemetry.egrLiftSensorVoltPct.toFixed(1)}%</strong> | Target: <strong>{telemetry.targetEgrPct.toFixed(1)}%</strong></div>
                </div>
              </div>
            </div>
          )}

          {active === 'alternator_charging' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                {/* Alternator */}
                <rect x="18" y="34" width="136" height="96" rx="10" fill={telemetry.chargingFaultActive ? '#450a0a' : '#0f293a'} stroke={telemetry.chargingFaultActive ? '#ff2e4c' : '#22d3ee'} strokeWidth="2" />
                <text x="86" y="56" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="700">Denso 12V Alternator</text>
                <text x="86" y="75" textAnchor="middle" fill={telemetry.chargingFaultActive ? '#fca5a5' : '#67e8f9'} fontSize="10" fontWeight="700">
                  {telemetry.chargingFaultActive ? 'REGULATOR / BRUSH FAIL' : 'Regulator Output: 14.2V'}
                </text>
                <text x="86" y="94" textAnchor="middle" fill="#fbbf24" fontSize="9.5">
                  No OBD-II DTC Monitored!
                </text>
                <text x="86" y="114" textAnchor="middle" fill="#94a3b8" fontSize="9">
                  RPM: {telemetry.rpm}
                </text>

                {/* Main B+ Bus Wire */}
                <line x1="154" y1="82" x2="225" y2="82" stroke={telemetry.chargingFaultActive ? '#ef4444' : '#22d3ee'} strokeWidth="5" strokeDasharray={telemetry.chargingFaultActive ? '6 4' : undefined} />

                {/* 12V Battery */}
                <rect x="225" y="38" width="136" height="88" rx="8" fill="#111926" stroke={telemetry.chargingFaultActive ? '#f87171' : '#4ade80'} strokeWidth="2" />
                <text x="293" y="62" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">12V Lead-Acid Battery</text>
                <text x="293" y="88" textAnchor="middle" fill={telemetry.chargingFaultActive ? '#ff2e4c' : '#4ade80'} fontSize="16" fontWeight="800">
                  {telemetry.batteryVoltageV.toFixed(2)} V
                </text>
                <text x="293" y="110" textAnchor="middle" fill="#94a3b8" fontSize="9">
                  Running Spec: 13.8 – 14.4 V
                </text>

                {/* Downstream Modules */}
                <line x1="293" y1="126" x2="293" y2="168" stroke={telemetry.chargingFaultActive ? '#f87171' : '#38bdf8'} strokeWidth="3" />
                <line x1="85" y1="168" x2="305" y2="168" stroke={telemetry.chargingFaultActive ? '#f87171' : '#38bdf8'} strokeWidth="2.5" />

                {/* Engine ECU */}
                <rect x="20" y="190" width="104" height="96" rx="7" fill="#131f31" stroke="#38bdf8" strokeWidth="1.5" />
                <text x="72" y="216" textAnchor="middle" fill="#7dd3fc" fontSize="10.5" fontWeight="700">Engine ECU</text>
                <text x="72" y="236" textAnchor="middle" fill="#cbd5e1" fontSize="9">5V Sensor Ref</text>
                <text x="72" y="254" textAnchor="middle" fill="#cbd5e1" fontSize="9">DPNR &amp; EGR Maps</text>

                {/* Piezo EDU */}
                <rect x="138" y="190" width="104" height="96" rx="7" fill="#062e22" stroke="#4ade80" strokeWidth="1.5" />
                <text x="190" y="216" textAnchor="middle" fill="#86efac" fontSize="10.5" fontWeight="700">Piezo EDU</text>
                <text x="190" y="236" textAnchor="middle" fill="#cbd5e1" fontSize="9">12V → 150V Boost</text>
                <text x="190" y="254" textAnchor="middle" fill="#cbd5e1" fontSize="9">High Current Draw</text>

                {/* Immobiliser ECU (B2799) */}
                <rect x="256" y="190" width="106" height="96" rx="7" fill={faults.alternatorFailure > 0.5 ? '#3b1219' : '#131f31'} stroke={faults.alternatorFailure > 0.5 ? '#f87171' : '#94a3b8'} strokeWidth="1.5" />
                <text x="309" y="216" textAnchor="middle" fill="#fda4af" fontSize="10.5" fontWeight="700">Immobiliser ECU</text>
                <text x="309" y="236" textAnchor="middle" fill="#fecdd3" fontSize="9.5" fontWeight="700">
                  {faults.alternatorFailure > 0.5 ? 'DTC B2799 Risk!' : 'Handshake OK'}
                </text>
                <text x="309" y="254" textAnchor="middle" fill="#94a3b8" fontSize="8.8">Key-On Crank Dip</text>
              </svg>

              <div className="cutaway-notes">
                <h4>Priority #1 Hidden Breakdown Risk (12.1 V)</h4>
                <p>
                  In the real <code>P2002</code> Freeze Frame after <strong>35 minutes of highway driving</strong> (<code>2,693 RPM</code>, <code>65 km/h</code>, A/C OFF), battery voltage sagged <code>12.3 → 12.2 → 12.1 V</code> without triggering any alternator DTC.
                </p>
                <p>
                  Because the <strong>Denso Piezo EDU</strong>, electric EGR motor, glow plugs, and ECU draw continuous current from an uncharged battery, cranking/key-on voltage dips disrupt the <code>IMO / IMI</code> digital handshake between the Engine ECU and Transponder Key ECU—logging secondary <strong><code>B2799</code></strong>.
                </p>
                <div className="metric-list">
                  <div>Live Bus Voltage: <strong className={telemetry.chargingFaultActive ? 'text-red' : 'text-green'}>{telemetry.batteryVoltageV.toFixed(2)} V</strong> (Must be 13.8–14.4 V running)</div>
                  <div>Action: <strong>Test B+ voltage at alternator stud @ 2,000 RPM, repair regulator/brushes FIRST, then clear B2799.</strong></div>
                </div>
              </div>
            </div>
          )}

          {active === 'balance_shaft_timing' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                <text x="190" y="24" textAnchor="middle" fill="#fde047" fontSize="11.5" fontWeight="700">
                  2AD-FHV Balance Shaft Timing (Cyl #1 TDC = 0°)
                </text>
                {/* Crankshaft Gear */}
                <circle cx="190" cy="108" r="56" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="7 4" />
                <circle cx="190" cy="108" r="14" fill="#38bdf8" />
                <circle cx="190" cy="160" r="5" fill="#facc15" />
                <text x="190" y="88" textAnchor="middle" fill="#7dd3fc" fontSize="10.5" fontWeight="700">Crankshaft Gear (1×)</text>
                <text x="262" y="156" fill="#fde047" fontSize="9.5" fontWeight="700">← TDC Dot Mark</text>

                {/* Left Balance Shaft + Pre-Loaded Scissor Gear */}
                <circle cx="132" cy="224" r="46" fill="#451a03" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="6 3" />
                <circle cx="132" cy="224" r="37" fill="none" stroke="#fde047" strokeWidth="2" strokeDasharray="4 4" />
                <circle cx="132" cy="224" r="11" fill="#f59e0b" />
                <text x="132" y="290" textAnchor="middle" fill="#fbbf24" fontSize="10" fontWeight="700">Shaft #1 (2× CCW)</text>
                <text x="132" y="304" textAnchor="middle" fill="#fde047" fontSize="9">Scissor Gear ("Взвод")</text>

                {/* M6 Locking Bolt & Letter B */}
                <rect x="78" y="182" width="16" height="24" rx="2" fill="#22c55e" stroke="#86efac" strokeWidth="1.5" />
                <text x="36" y="196" fill="#4ade80" fontSize="10" fontWeight="800">M6 Bolt</text>
                <text x="36" y="210" fill="#86efac" fontSize="9.5">Mark "B"</text>

                {/* Right Balance Shaft */}
                <circle cx="248" cy="224" r="46" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="6 3" />
                <circle cx="248" cy="224" r="11" fill="#38bdf8" />
                <text x="248" y="290" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="700">Shaft #2 (2× CW)</text>
                <text x="248" y="304" textAnchor="middle" fill="#94a3b8" fontSize="9">Counter-rotating</text>
              </svg>

              <div className="cutaway-notes">
                <h4>2AD-FHV Balans Vallarının Mütləq Quraşdırma Qaydaları</h4>
                <div className="metric-list">
                  <div>Canlı Dövriyyə: <strong>{telemetry.rpm} RPM</strong> → Balans Valları: <strong>{telemetry.rpm * 2} RPM (2×)</strong></div>
                  <div>Mənbə: <strong>ТехноМеханик32 (<code>0L3dQgq8eP8</code> &amp; <code>f_RyUEq8aPs</code>)</strong></div>
                </div>
                <p>
                  <strong>1. M6 Kilid Boltu &amp; "B" Metkası:</strong> Balans blokunu sökmədən <strong>əvvəl</strong> 1-ci silindri ÜÖN (TDC) vəziyyətinə gətirib, <strong>"B"</strong> hərfinin qarşısındakı yivli dəliyə <strong>M6 kilid boltu</strong> bağlayın.
                </p>
                <p>
                  <strong>2. Kəsikli Dişlinin Qurulması ("Взвод"):</strong> Quraşdırarkən yaylı kəsikli dişlini (<em>разрезная шестерня</em>) mütləq öncədən qurub saxlayın — əks halda boşluq qalır və mühərrik yüksək vıyıltı verir. Yağ quyusundakı şlamı tam yuyun!
                </p>
              </div>
            </div>
          )}

          {active === 'head_gasket_cyl2' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                <text x="190" y="24" textAnchor="middle" fill="#f87171" fontSize="11.5" fontWeight="700">
                  2AD-FHV Open-Deck Block — Classic Cyl #2 MLS Burn Path
                </text>
                {/* Open-Deck Block Contour */}
                <rect x="28" y="54" width="324" height="148" rx="14" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                {/* Water Jacket Channel */}
                <rect x="40" y="66" width="300" height="124" rx="10" fill="#083344" stroke="#22d3ee" strokeWidth="1.5" />
                {/* 4 Cylinders */}
                {[82, 154, 226, 298].map((cx, i) => (
                  <g key={i}>
                    <circle
                      cx={cx}
                      cy="128"
                      r="30"
                      fill="#0f172a"
                      stroke={i === 1 && (faults.headGasketCyl2Leak ?? 0) > 0.25 ? '#ff2e4c' : '#94a3b8'}
                      strokeWidth={i === 1 ? '3.5' : '2.5'}
                    />
                    <text x={cx} y="132" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">#{i + 1}</text>
                  </g>
                ))}
                {/* Cyl #2 Burn-Through Crescent Breach */}
                <path d="M 146 95 Q 154 78 164 95" fill="none" stroke="#ff2e4c" strokeWidth="5" />
                <circle cx="154" cy="82" r="6" fill="#facc15" />
                <text x="154" y="46" textAnchor="middle" fill="#fde047" fontSize="9.5" fontWeight="800">
                  ↓ Cyl #2 Burn-Through (160 bar gas → Coolant!)
                </text>

                {/* Live Telemetry Box */}
                <rect x="36" y="220" width="308" height="80" rx="8" fill="#131c2b" stroke={(faults.headGasketCyl2Leak ?? 0) > 0.25 ? '#f87171' : '#38bdf8'} strokeWidth="1.5" />
                <text x="54" y="246" fill="#cbd5e1" fontSize="11">
                  Coolant Temp: <tspan fill="#fbbf24" fontWeight="700">{telemetry.coolantTempC.toFixed(1)} °C</tspan> • Pressure: <tspan fill={telemetry.coolantPressureBar > 1.35 ? '#ff2e4c' : '#4ade80'} fontWeight="700">{telemetry.coolantPressureBar.toFixed(2)} bar</tspan>
                </text>
                <text x="54" y="268" fill="#cbd5e1" fontSize="10.5">
                  Expansion Tank: <tspan fill={(faults.headGasketCyl2Leak ?? 0) > 0.25 ? '#fde047' : '#4ade80'} fontWeight="700">{(faults.headGasketCyl2Leak ?? 0) > 0.25 ? 'BOILING EXHAUST BUBBLES (CO2 +)' : 'SEALED / NO BUBBLES'}</tspan>
                </text>
                <text x="54" y="288" fill="#94a3b8" fontSize="9.5">
                  Spec: Normal 0.85–1.05 bar • Open-deck block must be checked with straightedge!
                </text>
              </svg>

              <div className="cutaway-notes">
                <h4>2AD-FHV 2-ci Silindr Başlıq Araqatı (`GBC`) Diaqnostikası</h4>
                <p>
                  200,000–350,000 km aralığında (<em>ZB8mi-9ECXs</em>, <em>YECtn5Xcdk4</em>, <em>lyJqZ4c_6Ew</em>) 2AD-FHV alüminium blokunda başlıq araqatı demək olar həmişə <strong>2-ci silindr kənarından</strong> su köynəyinə yanır.
                </p>
                <p>
                  <strong>Simptomlar:</strong> Radiator şlanqları "qazlı su şüşəsi" kimi şişir, antifriz çənindən çölə atır, soba soyuyur.
                </p>
                <p style={{ color: '#fde047', fontSize: '11px' }}>
                  <strong>Təmir Qaydası:</strong> Əvvəlcə EGR soyuducusunu təzyiqlə yoxlayın. Başlıq açıldıqda 2-ci silindr kənarındakı aypara eroziyasını cilalayın və alüminium blokun çökməsini (<em>просел блок</em>) mütləq xətkeşlə ölçün!
                </p>
              </div>
            </div>
          )}

          {active === 'drivetrain_diff' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                <text x="190" y="22" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="800">
                  MÜHƏRRİKDƏN ÖN TƏKƏRLƏRƏ TORK ÖTÜRMƏ ZƏNCİRİ (FWD)
                </text>

                {/* 1. 2AD-FHV Engine Block */}
                <rect x="20" y="42" width="96" height="58" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.6" />
                <text x="68" y="64" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="800">2AD-FHV</text>
                <text x="68" y="78" textAnchor="middle" fill="#4ade80" fontSize="9.5" fontWeight="700">{telemetry.rpm} RPM</text>
                <text x="68" y="92" textAnchor="middle" fill="#fde047" fontSize="9">{telemetry.engineTorqueNm} Nm</text>

                {/* Arrow Engine -> Clutch */}
                <line x1="116" y1="71" x2="142" y2="71" stroke="#facc15" strokeWidth="3" />

                {/* 2. LuK DMF & SAC Clutch */}
                <rect x="142" y="42" width="76" height="58" rx="6" fill="#431407" stroke="#fb923c" strokeWidth="1.6" />
                <text x="180" y="62" textAnchor="middle" fill="#fed7aa" fontSize="9.5" fontWeight="800">LuK DMF</text>
                <text x="180" y="76" textAnchor="middle" fill="#fb923c" fontSize="9">240mm SAC</text>
                <text x="180" y="90" textAnchor="middle" fill="#fde047" fontSize="8.5">Mufta {Math.round(controls.clutchPedalPct * 100)}%</text>

                {/* Arrow Clutch -> EA60 */}
                <line x1="218" y1="71" x2="244" y2="71" stroke="#38bdf8" strokeWidth="3" />

                {/* 3. EA60 Twin-Output Gearbox */}
                <rect x="244" y="38" width="116" height="66" rx="6" fill="#0f2942" stroke="#38bdf8" strokeWidth="1.8" />
                <text x="302" y="57" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="800">EA60 6MT [{telemetry.gearLabel}]</text>
                <text x="302" y="71" textAnchor="middle" fill="#e2e8f0" fontSize="8.5">Val #1 (1-4: 3.777)</text>
                <text x="302" y="83" textAnchor="middle" fill="#e2e8f0" fontSize="8.5">Val #2 (5-6-R: 3.238)</text>
                <text x="302" y="96" textAnchor="middle" fill="#4ade80" fontSize="9" fontWeight="700">Ümumi: {telemetry.gearOverallRatio || '0'}×</text>

                {/* Down arrow into Front Open Differential */}
                <line x1="274" y1="104" x2="274" y2="140" stroke="#22d3ee" strokeWidth="3.5" />

                {/* 4. FRONT OPEN DIFFERENTIAL INSIDE EA60 */}
                <rect x="196" y="140" width="144" height="62" rx="8" fill="#083344" stroke="#22d3ee" strokeWidth="2" />
                <text x="268" y="158" textAnchor="middle" fill="#67e8f9" fontSize="9.5" fontWeight="800">ÖN AÇIQ DİFERENSİAL (42T)</text>
                <text x="268" y="173" textAnchor="middle" fill="#fde047" fontSize="8.5">2× Yan + 2× Satellit Dişli</text>
                <text x="268" y="188" textAnchor="middle" fill="#4ade80" fontSize="9.5" fontWeight="800">
                  Cəmi Təkər Torku: {telemetry.wheelTorqueNm} Nm
                </text>

                {/* Left Short CV Axle (+X) -> Left Front Tire */}
                <line x1="340" y1="171" x2="366" y2="171" stroke="#4ade80" strokeWidth="4" />
                <text x="355" y="158" textAnchor="middle" fill="#86efac" fontSize="8" fontWeight="700">SOL</text>
                <text x="355" y="190" textAnchor="middle" fill="#86efac" fontSize="8">50%</text>

                {/* Right 2-Piece Intermediate Shaft + Carrier Bearing -> Right Front Tire */}
                <line x1="196" y1="171" x2="124" y2="171" stroke="#7dd3fc" strokeWidth="4.5" />
                <rect x="108" y="158" width="22" height="26" rx="3" fill="#78350f" stroke="#fde047" strokeWidth="1.5" />
                <text x="119" y="152" textAnchor="middle" fill="#fde047" fontSize="7.5" fontWeight="700">Dayaq Podş.</text>
                <line x1="108" y1="171" x2="22" y2="171" stroke="#38bdf8" strokeWidth="4" />
                <text x="64" y="162" textAnchor="middle" fill="#bae6fd" fontSize="8" fontWeight="700">SAĞ 2-Hissəli Aks (50%)</text>
                <text x="64" y="187" textAnchor="middle" fill="#94a3b8" fontSize="7.5">Tripod + Rzeppa Qranat</text>

                {/* Rear Axle Honest FWD Box */}
                <rect x="20" y="224" width="340" height="78" rx="8" fill="#131c2b" stroke="#64748b" strokeDasharray="5 3" strokeWidth="1.5" />
                <text x="190" y="246" textAnchor="middle" fill="#fbbf24" fontSize="10.5" fontWeight="800">
                  ARXA OX (DOUBLE-WISHBONE) — DİFERENSİAL VƏ KARDAN YOXDUR!
                </text>
                <text x="190" y="264" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">
                  Avensis T25 2.2 D-CAT 100% Ön Çəkişlidir (FWD): Arxa təkərlərə 0 Nm tork gedir.
                </text>
                <text x="190" y="280" textAnchor="middle" fill="#94a3b8" fontSize="9">
                  Ön təkərlər maşını dartır, arxa təkərlər isə asfalt sürtünməsi ilə sərbəst fırlanır.
                </text>
                <text x="190" y="294" textAnchor="middle" fill="#38bdf8" fontSize="8.8" fontWeight="700">
                  Arxada: 4-qollu asqı + 280mm disk + baraban-içi əl əyləci + ABS sensorları var.
                </text>
              </svg>

              <div className="cutaway-notes">
                <h4>Hərəkət Mühərrikdən Təkərə Necə Ötürülür?</h4>
                <div className="metric-list">
                  <div>Mühərrik Torku: <strong>{telemetry.engineTorqueNm} Nm</strong> ({telemetry.rpm} RPM)</div>
                  <div>EA60 Pillə: <strong>[{telemetry.gearLabel}]</strong> (Ümumi Nisbət <strong>{telemetry.gearOverallRatio || 0}×</strong>)</div>
                  <div>Ön Təkər Torku (Cəmi): <strong>{telemetry.wheelTorqueNm} Nm</strong> ({Math.round(telemetry.wheelTorqueNm / 2)} Nm Sol + {Math.round(telemetry.wheelTorqueNm / 2)} Nm Sağ)</div>
                  <div>Arxa Təkər Torku: <strong>0 Nm (FWD Sərbəst Fırlanma)</strong></div>
                </div>
                <p>
                  <strong>Niyə sağ aks 2 hissəlidir?</strong> EA60 qutu sol tərəfdə (+X) yerləşdiyi üçün sağ təkərə məsafə uzundur. Toyota sağ tərəfdə mühərrik blokuna bərkidilmiş <strong>Dayaq Podşipnikli aralıq val</strong> qoyub ki, sol və sağ qranatların iş bucağı bərabərləşsin və 400 Nm torkda sükan yana dartmasın!
                </p>
                <p style={{ color: '#fde047', fontSize: '11px' }}>
                  <strong>Ön Diferensial nə iş görür?</strong> Döngədə xarici ön təkər daxili təkərdən daha uzun yol gedir. Qutu daxilindəki <strong>satellit konus dişliləri</strong> hər iki təkərə bərabər tork (50/50) verərək fərqli sürətlərdə fırlanmasına imkan yaradır.
                </p>
              </div>
            </div>
          )}

          {active === 'suspension_loads' && (
            <div className="cutaway-grid">
              <svg viewBox="0 0 380 320" className="cutaway-svg">
                <rect x="0" y="0" width="380" height="320" fill="#0b111a" rx="8" />
                <text x="190" y="22" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="800">
                  AVENSIS T25 ASQI SİSTEMİ &amp; DİNAMİK YÜK PAYLANMASI (1,525 KG)
                </text>

                {/* Tilted road + schematic vehicle */}
                <g transform={`rotate(${(-telemetry.roadGradeRad * 180) / Math.PI} 190 165)`}>
                  {/* Asphalt line */}
                  <line x1="22" y1="215" x2="358" y2="215" stroke="#475569" strokeWidth="6" />
                  <line x1="28" y1="215" x2="352" y2="215" stroke="#f59e0b" strokeDasharray="10 8" strokeWidth="1.5" />

                  {/* Wagon Body Silhouette (Rear Left -> Front Right) */}
                  <path
                    d="M 55 170 L 66 118 L 195 114 L 252 142 L 326 150 L 330 182 L 52 182 Z"
                    fill="#1e293b"
                    stroke="#94a3b8"
                    strokeWidth="2"
                  />
                  {/* Center of Gravity (CG) marker — 61% toward Front! */}
                  <circle cx="220" cy="158" r="7" fill="#4ade80" stroke="#fff" strokeWidth="1.5" />
                  <text x="220" y="144" textAnchor="middle" fill="#86efac" fontSize="9" fontWeight="800">CG (61/39)</text>

                  {/* Rear Wheel (Double-Wishbone) */}
                  <circle cx="102" cy="192" r="22" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
                  <circle cx="102" cy="192" r="10" fill="#334155" />

                  {/* Front Wheel (MacPherson + FWD) */}
                  <circle cx="282" cy="192" r="22" fill="#0f172a" stroke="#f59e0b" strokeWidth="3" />
                  <circle cx="282" cy="192" r="10" fill="#334155" />

                  {/* Dynamic Vertical Load Arrows */}
                  <line
                    x1="102"
                    y1={192 - 26 - (telemetry.rearWeightPct / 100) * 75}
                    x2="102"
                    y2="168"
                    stroke="#38bdf8"
                    strokeWidth="4"
                  />
                  <line
                    x1="282"
                    y1={192 - 26 - (telemetry.frontWeightPct / 100) * 75}
                    x2="282"
                    y2="168"
                    stroke="#f59e0b"
                    strokeWidth="4"
                  />
                </g>

                {/* Live Axle Telemetry Cards */}
                <rect x="18" y="242" width="166" height="64" rx="6" fill="#0f1b2d" stroke="#38bdf8" strokeWidth="1.4" />
                <text x="101" y="259" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="800">ARXA: DOUBLE-WISHBONE</text>
                <text x="101" y="275" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800">
                  {telemetry.rearAxleLoadKg} kg ({telemetry.rearWeightPct.toFixed(1)}%)
                </text>
                <text x="101" y="293" textAnchor="middle" fill="#94a3b8" fontSize="8.8">
                  Yay Sıxılması: {telemetry.rearSuspCompMm >= 0 ? '+' : ''}{telemetry.rearSuspCompMm.toFixed(1)} mm • 4 Qol
                </text>

                <rect x="196" y="242" width="166" height="64" rx="6" fill="#23180c" stroke="#f59e0b" strokeWidth="1.4" />
                <text x="279" y="259" textAnchor="middle" fill="#fde047" fontSize="9.5" fontWeight="800">ÖN: MACPHERSON (FWD)</text>
                <text x="279" y="275" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800">
                  {telemetry.frontAxleLoadKg} kg ({telemetry.frontWeightPct.toFixed(1)}%)
                </text>
                <text x="279" y="293" textAnchor="middle" fill="#94a3b8" fontSize="8.8">
                  Yay Sıxılması: {telemetry.frontSuspCompMm >= 0 ? '+' : ''}{telemetry.frontSuspCompMm.toFixed(1)} mm • L-Qol
                </text>
              </svg>

              <div className="cutaway-notes">
                <h4>Yüklər Necə Paylanır və Asqı Necə İşləyir?</h4>
                <div className="metric-list">
                  <div>Yol Meyli: <strong>{telemetry.roadGradePct > 0 ? `+${telemetry.roadGradePct}% Yoxuş` : telemetry.roadGradePct < 0 ? `${telemetry.roadGradePct}% Eniş` : '0% Düz Yol'}</strong></div>
                  <div>Statik Balans: <strong>61% Ön (~930 kg) / 39% Arxa (~595 kg)</strong> (ağır 2AD dizel + EA60 öndə)</div>
                  <div>Canlı Balans: <strong>{telemetry.frontWeightPct.toFixed(1)}% Ön / {telemetry.rearWeightPct.toFixed(1)}% Arxa</strong></div>
                </div>
                <p>
                  <strong>1) Yoxuşda (+%):</strong> Ağırlıq mərkəzinin (CG h=56 sm) momenti çəkini <strong>arxa Double-Wishbone yaylarına</strong> ötürür. Ön təkərlərin asfalta basma gücü azalır — buna görə dik yaş yoxuşda FWD ön təkərlər patinaj edə bilər!
                </p>
                <p>
                  <strong>2) Əyləcdə və Enişdə (-%):</strong> Çəki kəskin şəkildə <strong>ön MacPherson yaylarına</strong> yüklənir (70–78%-ə qədər). Məhz buna görə ön disklər daha böyük (295mm ventilyasiyalı), arxa disklər isə 280mm-dir.
                </p>
                <p style={{ color: '#bae6fd', fontSize: '11px' }}>
                  <strong>4-Qollu Arxa Double-Wishbone:</strong> Hər arxa təkərdə <em>Aşağı Yaylı Qol</em> (şaquli yük), <em>Yuxarı Kamber Qolu</em> (döngədə təkər bucağı), <em>Sxojdeniye Qolu</em> (düz istiqamət) və <em>Uzununa Trailing Arm</em> (əyləc/çuxur zərbəsi) birlikdə işləyir!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
