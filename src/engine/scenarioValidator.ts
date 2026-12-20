import { DEFAULT_FAULT_STATE } from './types';
import type { DiagnosticScenarioJSON, EngineControls, FaultState } from './types';

export interface ValidationResult {
  ok: boolean;
  scenario?: DiagnosticScenarioJSON;
  mergedFaults?: FaultState;
  errors: string[];
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isFourNumberTuple(v: unknown): v is [number, number, number, number] {
  return Array.isArray(v) && v.length === 4 && v.every((n) => isFiniteNumber(n));
}

export function validateDiagnosticScenarioJson(rawText: string): ValidationResult {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errors: ['Root JSON payload must be an object.'] };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.title !== 'string' || !obj.title.trim()) {
    errors.push('Field "title" (non-empty string) is required.');
  }
  if (typeof obj.description !== 'string' || !obj.description.trim()) {
    errors.push('Field "description" (non-empty string) is required.');
  }
  if (!obj.faults || typeof obj.faults !== 'object' || Array.isArray(obj.faults)) {
    errors.push('Field "faults" (object) is required.');
    return { ok: false, errors };
  }

  const f = obj.faults as Record<string, unknown>;
  const mergedFaults: FaultState = {
    ...DEFAULT_FAULT_STATE,
    injectorFaults: [...DEFAULT_FAULT_STATE.injectorFaults],
    compressionLoss: [...DEFAULT_FAULT_STATE.compressionLoss],
  };

  const unitFields: Array<keyof FaultState> = [
    'boostLeakRatio',
    'scvSticking',
    'airInFuelLine',
    'egrStuckOpen',
    'egrPassageClogRatio',
    'dpnrClogRatio',
    'diffPressurePipe1Clog',
    'railLeakRatio',
    'fifthInjectorFault',
    'fifthInjectorLeak',
    'vacuumLeakRatio',
    'headGasketCyl2Leak',
    'piezoUncodedOrDoubleWasher',
    'alternatorFailure',
  ];

  for (const key of unitFields) {
    if (f[key] !== undefined) {
      if (!isFiniteNumber(f[key])) {
        errors.push(`faults.${key} must be a number in [0, 1].`);
      } else {
        (mergedFaults as unknown as Record<string, number>)[key] = clamp(f[key] as number, 0, 1);
      }
    }
  }

  if (f.intakeManifoldSootMm !== undefined) {
    if (!isFiniteNumber(f.intakeManifoldSootMm)) {
      errors.push('faults.intakeManifoldSootMm must be a number in [0, 8].');
    } else {
      mergedFaults.intakeManifoldSootMm = clamp(f.intakeManifoldSootMm, 0, 8);
    }
  }

  if (f.diffPressureSensorOffsetKpa !== undefined) {
    if (!isFiniteNumber(f.diffPressureSensorOffsetKpa)) {
      errors.push('faults.diffPressureSensorOffsetKpa must be a number in [-5, 5].');
    } else {
      mergedFaults.diffPressureSensorOffsetKpa = clamp(f.diffPressureSensorOffsetKpa, -5, 5);
    }
  }

  if (f.diffPressureHosesSwapped !== undefined) {
    if (typeof f.diffPressureHosesSwapped !== 'boolean') {
      errors.push('faults.diffPressureHosesSwapped must be a boolean.');
    } else {
      mergedFaults.diffPressureHosesSwapped = f.diffPressureHosesSwapped;
    }
  }

  if (f.vntVaneStuckPosition !== undefined) {
    if (f.vntVaneStuckPosition === null) {
      mergedFaults.vntVaneStuckPosition = null;
    } else if (isFiniteNumber(f.vntVaneStuckPosition)) {
      mergedFaults.vntVaneStuckPosition = clamp(f.vntVaneStuckPosition, 0, 1);
    } else {
      errors.push('faults.vntVaneStuckPosition must be null or a number in [0, 1].');
    }
  }

  if (f.injectorFaults !== undefined) {
    if (!isFourNumberTuple(f.injectorFaults)) {
      errors.push('faults.injectorFaults must be an array of 4 numbers [0..1].');
    } else {
      mergedFaults.injectorFaults = f.injectorFaults.map((v) => clamp(v, 0, 1)) as [
        number,
        number,
        number,
        number,
      ];
    }
  }

  if (f.compressionLoss !== undefined) {
    if (!isFourNumberTuple(f.compressionLoss)) {
      errors.push('faults.compressionLoss must be an array of 4 numbers [0..1].');
    } else {
      mergedFaults.compressionLoss = f.compressionLoss.map((v) => clamp(v, 0, 1)) as [
        number,
        number,
        number,
        number,
      ];
    }
  }

  const controls: Partial<EngineControls> = {};
  if (obj.controls && typeof obj.controls === 'object' && !Array.isArray(obj.controls)) {
    const c = obj.controls as Record<string, unknown>;
    if (isFiniteNumber(c.targetRpm)) controls.targetRpm = clamp(c.targetRpm, 0, 4200);
    if (isFiniteNumber(c.throttle)) controls.throttle = clamp(c.throttle, 0, 1);
    if (isFiniteNumber(c.engineTempC)) controls.engineTempC = clamp(c.engineTempC, 10, 95);
    if (typeof c.coldStartMode === 'boolean') controls.coldStartMode = c.coldStartMode;
    if (typeof c.dpnrRegenActive === 'boolean') controls.dpnrRegenActive = c.dpnrRegenActive;
    if (typeof c.tsbHosesDisconnected === 'boolean') controls.tsbHosesDisconnected = c.tsbHosesDisconnected;
    if (typeof c.tsbPluggedHoseRegenTest === 'boolean') controls.tsbPluggedHoseRegenTest = c.tsbPluggedHoseRegenTest;
    if (typeof c.tsbMaf3000Test === 'boolean') controls.tsbMaf3000Test = c.tsbMaf3000Test;
    if (typeof c.keyOnEngineOff === 'boolean') controls.keyOnEngineOff = c.keyOnEngineOff;
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const scenario: DiagnosticScenarioJSON = {
    schemaVersion: '1.0',
    id: typeof obj.id === 'string' ? obj.id : `custom-${Date.now()}`,
    title: (obj.title as string).trim(),
    description: (obj.description as string).trim(),
    vehicleContext: typeof obj.vehicleContext === 'string' ? obj.vehicleContext : undefined,
    controls,
    faults: mergedFaults,
    expectedDtcs: Array.isArray(obj.expectedDtcs) ? obj.expectedDtcs.map(String) : undefined,
    verifiedHealthySystems: Array.isArray(obj.verifiedHealthySystems)
      ? obj.verifiedHealthySystems.map(String)
      : undefined,
    notes: Array.isArray(obj.notes) ? obj.notes.map(String) : undefined,
  };

  return { ok: true, scenario, mergedFaults, errors: [] };
}

export const AVENSIS_REAL_CASE_JSON_TEMPLATE: DiagnosticScenarioJSON = {
  schemaVersion: '1.0',
  id: 'my-avensis-real-case-dec-2026',
  title: 'My Avensis Real Case (Dec 2026: P2002 + P0400 + B2799 + 12.1V)',
  description:
    'Real Techstream Freeze Frame & Live Data from 2006–2007 Toyota Avensis T25 2AD-FHV (0604-0706 pre-June 2007). Alternator fails at 12.1V, Pipe No.1 carbon plug + -0.83 kPa drifted diff sensor yields -2.71 kPa under load & aborts DPNR regen at 522°C, and EGR passage soot forces 89% throttle choke (MAP 95 kPa) while 4× piezo injectors, HP3 pump, VNT turbo & 5th injector (1.26) remain healthy.',
  vehicleContext: 'Toyota Avensis T25 ADT251 2AD-FHV (0604–0706 LHD, TSB EG-0170T-0311-EN)',
  controls: {
    targetRpm: 2650,
    throttle: 0.705,
    engineTempC: 89,
    dpnrRegenActive: true,
    coldStartMode: false,
    tsbHosesDisconnected: false,
    tsbPluggedHoseRegenTest: false,
    keyOnEngineOff: false,
  },
  faults: {
    alternatorFailure: 1.0,
    diffPressurePipe1Clog: 0.96,
    diffPressureSensorOffsetKpa: -0.83,
    diffPressureHosesSwapped: false,
    dpnrClogRatio: 0.14,
    egrPassageClogRatio: 0.92,
    intakeManifoldSootMm: 4.5,
    fifthInjectorFault: 0.0,
    injectorFaults: [0, 0, 0, 0],
    compressionLoss: [0, 0, 0, 0],
  },
  expectedDtcs: ['CHG-12.1V', 'P2002', 'P0400', 'B2799'],
  verifiedHealthySystems: [
    '4× Main Denso Piezo Injectors (-0.2 / -0.2 / +0.4 / -0.4 mm³/st)',
    'Denso HP3 Supply Pump & SCV (99–111 MPa, 1356–1406 mA)',
    'VNT Turbocharger (188–207 kPa MAP, 81–104 g/s MAF)',
    'Cooling System / Thermostat (89 °C steady)',
    '5th Exhaust Fuel Addition Injector (FB = 1.26 < 1.4 TSB OK)',
  ],
  notes: [
    'Priority 1: Repair Alternator / Charging circuit (12.1V running -> restore 13.8–14.4V).',
    'Priority 2: Clear/upgrade pre-June 2007 narrow Pipe No.1 + replace drifted DPF Diff Pressure Sensor, then verify with TSB Step 9B forced regen.',
    'Priority 3: Clean carbon-choked EGR valve/cooler passage & intake manifold (>3 mm soot), clean MAF sensor.',
    'Priority 4: Clear B2799 after alternator repair and monitor.',
  ],
};
