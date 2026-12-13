import React from 'react';
import { X } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';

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
            <span className="tag-chip tag-info">MICRO-DETAIL CUTAWAY</span>
            <h3 className="modal-title">
              {active === 'piezo_injector' && 'Denso Piezoelectric Injector — Hydraulic 3-Way Valve Cutaway'}
              {active === 'vnt_turbo' && 'VNT Variable-Nozzle Turbocharger — Vane Ring & Flow Cutaway'}
              {active === 'dpf_diff_sensor' &&
                'DPF Differential Pressure Sensor & Pipe No.1 Blockage Physics (TSB EG-0170T-0311-EN)'}
            </h3>
          </div>
          <button className="icon-btn" onClick={() => setActive(null)} aria-label="Close">
            <X size={16} />
          </button>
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
        </div>
      </div>
    </div>
  );
};
