import { DEFAULT_ENGINE_CONTROLS, DEFAULT_FAULT_STATE } from '../engine/types';
import type { EngineControls, FaultState } from '../engine/types';

export interface FaultPreset {
  id: string;
  name: string;
  badge: string;
  flagship?: boolean;
  dtcs: string[];
  summary: string;
  controls: Partial<EngineControls>;
  faults: Partial<FaultState>;
  verifiedHealthy?: string[];
  recommendedCamera?: string;
}

export const FAULT_PRESETS: FaultPreset[] = [
  {
    id: 'my-avensis-real-case',
    name: 'Mənim Avensis Real Halım (26 Dek 2026: SCV İlişməsi + P2002 + EGR Fail)',
    badge: 'REAL AVENSIS (26 DEK)',
    flagship: true,
    dtcs: ['SCV-20.5MPa', 'P2002', 'EGR-FAIL'],
    summary:
      '26 Dekabr 2026 Techstream canlı yazısı (ADT251L-AWFQXW, 315,233 km): 1) Denso SCV boşda ilişir (40,000 → 20,530 kPa, -19.5 MPa çöküş → soyuqda sönmə & RPM oynaması). 2) P2002 qayıdıb (Pipe No.1 / sensor -0.83 kPa @0 RPM, -3.08 kPa yükdə, 11.1 L/100km). 3) Akkumulyator startda 9.3V (Dinamo 13.6–14.2V SAĞLAMDIR!). 4× Piezo injektor, 5-ci injektor (1.17) və Turbo sağlamdır.',
    controls: {
      targetRpm: 800,
      throttle: 0.05,
      engineTempC: 36,
      dpnrRegenActive: false,
      coldStartMode: true,
      tsbHosesDisconnected: false,
      tsbPluggedHoseRegenTest: false,
      keyOnEngineOff: false,
    },
    faults: {
      alternatorFailure: 0.0,
      scvSticking: 0.85,
      diffPressurePipe1Clog: 0.96,
      diffPressureSensorOffsetKpa: -0.83,
      diffPressureHosesSwapped: false,
      dpnrClogRatio: 0.14,
      egrPassageClogRatio: 0.38,
      intakeManifoldSootMm: 2.2,
      fifthInjectorFault: 0.0,
    },
    verifiedHealthy: [
      '4× Denso Piezo İnjektor (-0.8 / +0.4 / +1.2 / -0.8 mm³/st)',
      'Alternator / Dinamo (13.6–14.2V — Tam Sağlamdır!)',
      'VNT Turbocharger (193 kPa MAP, 84.7 g/s MAF)',
      '5-ci D-CAT İnjektor (FB = 1.17 < 1.4 TSB OK)',
      'Soyutma / Termostat (86°C sabit)',
    ],
    recommendedCamera: 'fuel_piezo',
  },
  {
    id: 'healthy-baseline',
    name: 'Healthy 2AD-FHV Baseline (All Systems Nominal)',
    badge: 'HEALTHY',
    dtcs: [],
    summary:
      'Factory-spec 2.2 D-CAT operation: 14.2V charging, crisp piezo multi-injection, balanced rail pressure, clean EGR/intake, and positive DPNR differential pressure.',
    controls: { ...DEFAULT_ENGINE_CONTROLS, targetRpm: 1850, throttle: 0.35 },
    faults: { ...DEFAULT_FAULT_STATE },
    recommendedCamera: 'overview',
  },
  {
    id: 'boost-hose-leak',
    name: '1. Intercooler / Boost Hose Leak (P0299)',
    badge: 'AIR / BOOST',
    dtcs: ['P0299'],
    summary:
      'Split intercooler charge hose vents pressurized orange boost air directly to atmosphere. MAF reads abnormally HIGH while MAP collapses and combustion runs smoky/rich.',
    controls: { targetRpm: 2600, throttle: 0.72, engineTempC: 88, dpnrRegenActive: false },
    faults: { boostLeakRatio: 0.78 },
    recommendedCamera: 'intake_egr',
  },
  {
    id: 'sticking-scv',
    name: '2. Sticking HP3 Suction Control Valve (SCV)',
    badge: 'FUEL / SCV',
    dtcs: ['P0087'],
    summary:
      'Worn/sticking Denso SCV causes severe cold-start idle RPM hunting, ±20 MPa rail pressure oscillations, erratic SCV current, and stalling risk.',
    controls: { targetRpm: 920, throttle: 0.08, engineTempC: 24, coldStartMode: true },
    faults: { scvSticking: 0.85 },
    recommendedCamera: 'fuel_piezo',
  },
  {
    id: 'air-in-fuel',
    name: '3. Air Ingress in Fuel Supply Line / Filter',
    badge: 'FUEL / AIR',
    dtcs: ['P0087'],
    summary:
      'Vacuum-side air leak at fuel filter primer/seal draws air bubbles into the HP3 pump, causing abrupt rail pressure collapse, rough combustion, and stalling.',
    controls: { targetRpm: 1100, throttle: 0.18, engineTempC: 72 },
    faults: { airInFuelLine: 0.82 },
    recommendedCamera: 'fuel_piezo',
  },
  {
    id: 'egr-stuck-open',
    name: '4. EGR Valve Stuck Open (P0400)',
    badge: 'EGR VALVE',
    dtcs: ['P0400'],
    summary:
      'EGR pintle mechanically jammed open floods cylinders with inert exhaust gas at all loads, collapsing MAF/boost and causing sluggish, smoky combustion.',
    controls: { targetRpm: 1350, throttle: 0.25, engineTempC: 84 },
    faults: { egrStuckOpen: 0.88 },
    recommendedCamera: 'intake_egr',
  },
  {
    id: 'egr-passage-clog',
    name: '5. EGR Passage & Intake Manifold Carbon Clog (P0400)',
    badge: 'REAL AVENSIS P0400',
    dtcs: ['P0400'],
    summary:
      'Electric EGR motor works normally, but heavy soot (>3 mm) chokes the passage & manifold. ECU commands EGR to 89.8% and slams Diesel Throttle closed to 89%, pulling MAP down to 94–95 kPa vacuum.',
    controls: { targetRpm: 1000, throttle: 0.08, engineTempC: 54, dpnrRegenActive: false },
    faults: { egrPassageClogRatio: 0.94, intakeManifoldSootMm: 5.2 },
    recommendedCamera: 'intake_egr',
  },
  {
    id: 'tsb-pipe1-clog',
    name: '6. Pre-June 2007 Blocked Pipe No.1 & Drifted Sensor (TSB EG-0170T-0311-EN)',
    badge: 'TSB P2002',
    dtcs: ['P2002'],
    summary:
      'Narrow upstream Pipe No.1 plugs solid with soot while sensor zero-point drifts to -0.83 kPa. Under load ΔP plunges to -2.71 kPa, aborting DPNR regen at 522°C despite a healthy DPNR core.',
    controls: { targetRpm: 2650, throttle: 0.70, engineTempC: 89, dpnrRegenActive: true },
    faults: { diffPressurePipe1Clog: 0.96, diffPressureSensorOffsetKpa: -0.83, dpnrClogRatio: 0.14 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'true-dpnr-clog',
    name: '7. Truly Clogged DPNR Catalyst Core (P2002)',
    badge: 'DPNR CORE',
    dtcs: ['P2002'],
    summary:
      'Genuine severe soot/ash saturation inside the DPNR honeycomb drives high POSITIVE differential pressure (+25 to +42 kPa), high exhaust backpressure, and sluggish turbo spool.',
    controls: { targetRpm: 2600, throttle: 0.72, engineTempC: 89, dpnrRegenActive: true },
    faults: { dpnrClogRatio: 0.88 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'fuel-rail-leak',
    name: '8. Large High-Pressure Fuel Rail Leak (P0093)',
    badge: 'CRITICAL FUEL',
    dtcs: ['P0093'],
    summary:
      'Failed rail pressure discharge valve or leaking piezo return collapses actual rail pressure far below target, triggering P0093 limp/stall protection.',
    controls: { targetRpm: 1900, throttle: 0.45, engineTempC: 86 },
    faults: { railLeakRatio: 0.72 },
    recommendedCamera: 'fuel_piezo',
  },
  {
    id: 'piezo-injector-cyl3',
    name: '9. Piezo Injector Clog / Leak-Off (Cylinder #3)',
    badge: 'PIEZO #3',
    dtcs: ['P0203'],
    summary:
      'Cylinder #3 Denso piezo injector clogs/leaks internally, driving feedback correction past +3.9 mm³/st (spec ±3.0) with uneven spray cone and combustion knock.',
    controls: { targetRpm: 950, throttle: 0.15, engineTempC: 87 },
    faults: { injectorFaults: [0, 0, 0.86, 0] },
    recommendedCamera: 'cylinders',
  },
  {
    id: 'vnt-vanes-stuck',
    name: '10. VNT Turbo Vanes Stuck Open (P0299 Underboost)',
    badge: 'VNT TURBO',
    dtcs: ['P0299'],
    summary:
      'Carbon-seized VNT variable vane ring stays stuck open, preventing low-to-mid RPM boost buildup despite high throttle demand.',
    controls: { targetRpm: 2700, throttle: 0.78, engineTempC: 89 },
    faults: { vntVaneStuckPosition: 0.12 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'fifth-injector-clog',
    name: '11. 5th Exhaust Injector Clogged (FB > 1.4 / Failed Regen)',
    badge: '5TH INJECTOR',
    dtcs: ['P2002', 'P1386'],
    summary:
      'Carbon-coked 5th exhaust port injector cannot dose fuel into the DPNR. Exhaust Fuel Addition FB climbs past 1.4 (1.68+) and B1S2 fails to heat during regeneration.',
    controls: { targetRpm: 2200, throttle: 0.45, engineTempC: 89, dpnrRegenActive: true },
    faults: { fifthInjectorFault: 0.85 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'alternator-failure',
    name: '12. Alternator / Charging Failure (12.1V + B2799)',
    badge: 'CHARGING 12.1V',
    dtcs: ['CHG-12.1V', 'B2799'],
    summary:
      'Hidden no-DTC charging breakdown: running battery voltage falls to 12.1V instead of 13.8–14.4V, dimming electrical bus and risking B2799 immobilizer & sensor dropouts.',
    controls: { targetRpm: 2450, throttle: 0.55, engineTempC: 89 },
    faults: { alternatorFailure: 1.0 },
    recommendedCamera: 'charging',
  },
  {
    id: 'compression-loss-cyl2',
    name: '13. Cyl #2 MLS Head Gasket Blown & Coolant Gas Bubbles (Classic 2AD-FHV)',
    badge: 'GBC CYL #2',
    dtcs: ['GBC-CYL2', 'P0302'],
    summary:
      'Iconic 200k–350k km 2AD-FHV failure (ZB8mi-9ECXs / lyJqZ4c_6Ew): MLS head gasket burns at Cylinder #2 into the cooling jacket, pressurizing radiator hoses to ~1.7 bar with boiling expansion-tank bubbles & Cyl #2 misfire.',
    controls: { targetRpm: 1650, throttle: 0.38, engineTempC: 96 },
    faults: { headGasketCyl2Leak: 0.88, compressionLoss: [0, 0.72, 0, 0] },
    recommendedCamera: 'cooling',
  },
  {
    id: 'vacuum-reservoir-leak',
    name: '14. VNT Vacuum Reservoir ("Бочонок") / E-VRV Hose Leak (P0299)',
    badge: 'VNT VACUUM',
    dtcs: ['P0299'],
    summary:
      'Cracked rear vacuum tank ("бочонок") or swollen brown Denso E-VRV rubber hose (PjgCcV9NBBM / TGoSxVU-nSk) drops actuator vacuum from 42 kPa to ~3 kPa — sudden total boost loss despite a healthy IHI RHF5V (VB13/VB15) water-cooled VNT turbo!',
    controls: { targetRpm: 2600, throttle: 0.74, engineTempC: 89 },
    faults: { vacuumLeakRatio: 0.92 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'fifth-injector-white-smoke',
    name: '15. Leaking 5th Injector — Dense White Diesel Smoke (TSB EG-0096T-1011)',
    badge: 'WHITE SMOKE',
    dtcs: ['TSB-0096T'],
    summary:
      'Dripping 5th exhaust injector (maWPOLqa1aE / KahaAvEW3W8 / MSsmkXQwO8Y) dumps unburned diesel into Cyl #4 exhaust port, sending thick white vapor plumes from the tailpipe & lowering FB to ~0.72. Fix: replace/clean 5th injector + GTS Techstream EG-0096T-1011 update.',
    controls: { targetRpm: 1950, throttle: 0.42, engineTempC: 89 },
    faults: { fifthInjectorLeak: 0.88 },
    recommendedCamera: 'dpnr_diff',
  },
  {
    id: 'piezo-uncoded-double-washer',
    name: '16. Uncoded 30-Digit Piezo IDs (P1601) / Double Copper Washer Trap',
    badge: 'PIEZO TRAP',
    dtcs: ['P1601'],
    summary:
      'Common workshop mistake (EJK3mGRQ5dI / GDqpOX4VV8A / Tw3sUeFnCb8 / pfX6oLti6-A): installing 23670-0R040 Piezo injectors without coding 30-digit ECU IDs sets P1601 (Techstream DATA LIST: Injector Memory Error), and leaving an old 3.0 mm copper washer under the new one kills low-end torque & throws all 4 trims wild.',
    controls: { targetRpm: 1350, throttle: 0.35, engineTempC: 87 },
    faults: { piezoUncodedOrDoubleWasher: 0.88 },
    recommendedCamera: 'fuel_piezo',
  },
  {
    id: 'prd-valve-mechanical-leak',
    name: '17. Common Rail PRD Valve Mechanical Seat Leak & Unplug Test (P0093)',
    badge: 'PRD LEAK',
    dtcs: ['P0093'],
    summary:
      'Worn electronic Pressure Discharge Valve (PRD) on the Common Rail dumps fuel to return even when its electrical plug is disconnected (ydaXBdzBYcI test), collapsing rail pressure below start threshold.',
    controls: { targetRpm: 1200, throttle: 0.25, engineTempC: 85, prdUnpluggedTest: true },
    faults: { railLeakRatio: 0.78 },
    recommendedCamera: 'fuel_piezo',
  },
];

export function buildFaultStateFromPreset(preset: FaultPreset): FaultState {
  return {
    ...DEFAULT_FAULT_STATE,
    ...preset.faults,
    injectorFaults: preset.faults.injectorFaults
      ? ([...preset.faults.injectorFaults] as [number, number, number, number])
      : [...DEFAULT_FAULT_STATE.injectorFaults],
    compressionLoss: preset.faults.compressionLoss
      ? ([...preset.faults.compressionLoss] as [number, number, number, number])
      : [...DEFAULT_FAULT_STATE.compressionLoss],
  };
}

export function buildControlsFromPreset(preset: FaultPreset): EngineControls {
  return {
    ...DEFAULT_ENGINE_CONTROLS,
    ...preset.controls,
  };
}
