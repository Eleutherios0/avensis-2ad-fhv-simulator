import type { EngineControls } from '../engine/types';

export interface NarratorStep {
  id: string;
  stepNumber: number;
  title: string;
  badge: string;
  cameraPresetId: string;
  highlightPartIds: string[];
  controlsOverride?: Partial<EngineControls>;
  summary: string;
  evidence: string[];
  actionTip: string;
}

export const AVENSIS_NARRATOR_STEPS: NarratorStep[] = [
  {
    id: 'step-1-alternator',
    stepNumber: 1,
    title: 'Priority #1 — Hidden Alternator Fault (12.1 V Running)',
    badge: 'CRITICAL • NO DTC',
    cameraPresetId: 'charging',
    highlightPartIds: ['alternator', 'battery_bus'],
    controlsOverride: { targetRpm: 2550, throttle: 0.65, dpnrRegenActive: true, keyOnEngineOff: false, tsbHosesDisconnected: false, tsbPluggedHoseRegenTest: false },
    summary:
      'Although no alternator DTC is stored, the P2002 Freeze Frame caught Battery Voltage dropping 12.2 → 12.3 → 12.2 → 12.1 → 12.1 V after 35 minutes at 2,600 RPM (normal must be 13.8–14.4 V). The car is running purely off battery reserve.',
    evidence: [
      'Engine Run Time 2,101–2,103 s @ 65 km/h, A/C OFF: 12.1 V (spec 13.8–14.4 V)',
      'Secondary B2799 Immobiliser fault (0 RPM, 12.5 V) is strongly linked to undervoltage comm glitches',
    ],
    actionTip:
      'Test alternator B+ output & voltage drop across ground strap immediately. Repair/replace alternator or regulator FIRST before further road testing.',
  },
  {
    id: 'step-2-dpf-pipe1',
    stepNumber: 2,
    title: 'Priority #2 — Pre-June 2007 Pipe No.1 Soot Plug & Drifted Sensor (P2002)',
    badge: 'TSB EG-0170T-0311-EN',
    cameraPresetId: 'dpnr_diff',
    highlightPartIds: ['dpf_pipe_no1', 'dpf_diff_pressure_sensor', 'dpnr_catalyst', 'egt_b1s2'],
    controlsOverride: { targetRpm: 2650, throttle: 0.705, dpnrRegenActive: true, keyOnEngineOff: false, tsbHosesDisconnected: false, tsbPluggedHoseRegenTest: false },
    summary:
      'Your 0604–0706 Avensis has the narrow pre-June 2007 upstream Pipe No.1. Carbon plugs Pipe No.1 while the sensor zero-point drifted to -0.83 kPa (0 RPM). Under load, downstream Pipe No.2 pressure exceeds blocked upstream pressure, driving ΔP to -2.71 kPa and aborting DPNR regen at B1S2 = 522 °C.',
    evidence: [
      '0 RPM (B2799 FFD): DPF Diff Press = -0.829 kPa (spec 0.00 ± 0.15 kPa → sensor faulty)',
      '2,693 RPM / 104.34 g/s MAF: Diff Press = -2.708 kPa (negative instead of +3..+15 kPa)',
      '5th Injector Exhaust Fuel Addition FB = 1.26 (< 1.4 TSB OK → 5th injector NOT the root cause)',
    ],
    actionTip:
      'Run TSB Test 1 (disconnect hoses at idle) and TSB Step 9B (M8 bolts forced regen) in the left TSB Lab panel to verify the DPNR core climbs cleanly past 600 °C!',
  },
  {
    id: 'step-3-egr-clog',
    stepNumber: 3,
    title: 'Priority #3 — Soot-Clogged EGR Passage & 89% Throttle Choke (P0400)',
    badge: 'EGR MOTOR ALIVE',
    cameraPresetId: 'intake_egr',
    highlightPartIds: ['egr_valve', 'egr_cooler', 'diesel_throttle', 'intake_manifold', 'maf_sensor'],
    controlsOverride: { targetRpm: 1000, throttle: 0.08, engineTempC: 54, dpnrRegenActive: false, keyOnEngineOff: false, tsbHosesDisconnected: false, tsbPluggedHoseRegenTest: false },
    summary:
      'Notice the Diesel Throttle Shutter swinging shut to 89% while EGR opens to 89.8% at 1,000 RPM idle! Your EGR motor & lift sensor work fine, but carbon buildup (>3 mm) in the EGR passage and intake manifold chokes purple exhaust flow to a trickle and pulls MAP down to 94–95 kPa vacuum.',
    evidence: [
      'EGR Lift Sensor tracks smoothly (71.8% → 78.5%, Close Lrn = 3.94 V OK)',
      'Idle 1,000 RPM: Target EGR = 89.8%, Throttle = 89% closed, MAP = 94–95 kPa vacuum',
      '2,774 RPM MAF = 47.75 g/s (below 49–60 g/s TSB spec for >3 mm manifold soot); 0 RPM MAF = 0.62 g/s',
    ],
    actionTip:
      'Mechanically remove & decarbonize EGR valve, EGR cooler port, and intake manifold runners; clean hot-wire MAF sensor with dedicated MAF cleaner.',
  },
  {
    id: 'step-4-healthy-core',
    stepNumber: 4,
    title: 'Verified Healthy Expensive Core Systems (Do NOT Replace!)',
    badge: 'CONFIRMED HEALTHY',
    cameraPresetId: 'fuel_piezo',
    highlightPartIds: ['piezo_injectors', 'hp_pump_scv', 'vnt_turbo', 'fifth_injector'],
    controlsOverride: { targetRpm: 2650, throttle: 0.705, engineTempC: 89, dpnrRegenActive: false, keyOnEngineOff: false, tsbHosesDisconnected: false, tsbPluggedHoseRegenTest: false },
    summary:
      'Real Techstream load data proves the most expensive 2AD-FHV components are in excellent health: all 4 Denso piezo injectors, HP3 supply pump/SCV, VNT turbocharger, cooling thermostat, and the 5th exhaust injector all pass factory specs.',
    evidence: [
      '4× Piezo Injectors under load: -0.2, -0.2, +0.4, -0.4 mm³/st (spec ±3.0 mm³/st)',
      'Denso HP3 Pump & SCV: 98.96–111.46 MPa, SCV 1355.7–1406.1 mA (rock steady)',
      'VNT Turbo: MAP 188–207 kPa, MAF 80.92–104.34 g/s, VNT Cmd 74% → 55% | Coolant 89 °C',
    ],
    actionTip:
      'Save thousands by NOT blindly replacing injectors, turbo, 5th injector, or the DPNR catalyst before completing the targeted repairs in Step 5.',
  },
  {
    id: 'step-5-repair-plan',
    stepNumber: 5,
    title: 'Step-by-Step Repair Sequence & Verification Protocol',
    badge: 'ACTION PLAN',
    cameraPresetId: 'dpnr_diff',
    highlightPartIds: ['alternator', 'dpf_pipe_no1', 'dpf_diff_pressure_sensor', 'egr_valve'],
    controlsOverride: { targetRpm: 2200, throttle: 0.45, engineTempC: 89, dpnrRegenActive: true, tsbPluggedHoseRegenTest: true, tsbHosesDisconnected: false, keyOnEngineOff: false },
    summary:
      'Follow the exact sequence below to eliminate all 4 issues systematically and verify with Techstream live data:',
    evidence: [
      '1) Fix Alternator / Charging to restore 13.8–14.4 V running → Clear B2799 & monitor.',
      '2) Clean EGR passage, cooler & intake manifold (>3 mm soot) + clean MAF → Verify P0400 clears & idle throttle opens.',
      '3) Clear/upgrade narrow pre-0706 Pipe No.1 + replace drifted DPF Diff Pressure Sensor (verify 0.00 kPa @ 0 RPM).',
      '4) Perform Techstream DPF reset + forced regen (or TSB Step 9B check first) → Verify B1S2 climbs >600 °C & positive ΔP!',
    ],
    actionTip:
      'Right now TSB Step 9B (M8-bolt plugged-hose forced regen) is active in the viewport — watch EGT B1S2 climb past 625 °C proving your DPNR core works!',
  },
];
