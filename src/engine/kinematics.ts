import type { CylinderKinematics, GearSelection, StrokePhase } from './types';

/**
 * Toyota 2AD-FHV Mechanical Constants (NCF288E & RM01N3E SI meters)
 * Bore: 86.0 mm | Stroke: 96.0 mm (crank radius r = 48.0 mm) | Rod length l = 152.0 mm
 * Compression ratio: 15.8 : 1 (stepless bowl-in-piston with Ni-Resist top groove & oil cooling gallery)
 * Firing order: 1 - 3 - 4 - 2
 * Valve timing (Authoritative Avensis T25 ADT251 NCF288E p.71 / 288EG03Y polar diagram & table):
 *   Intake:  opens 2° BTDC (358°), closes 31° ABDC (571°) -> duration 213°
 *   Exhaust: opens 51° BBDC (129°), closes 2° ATDC (362°) -> duration 233° (4° overlap)
 *   (Note: Corolla/Auris E150 OEM training slide EJK3mGRQ5dI prints IN 5°/51°, EX 31°/2°;
 *    we keep the primary Avensis T25 NCF288E p.71 diagram values here as authoritative for ADT251.)
 */
export const BORE_M = 0.086;
export const STROKE_M = 0.096;
export const CRANK_RADIUS_M = STROKE_M / 2; // 0.048 m
export const ROD_LENGTH_M = 0.152;          // 0.152 m (l/r = 3.167)
export const MAX_VALVE_LIFT_MM = 9.2;

/**
 * Toyota EA60 Twin-Output-Shaft 6-Speed Manual Transaxle Ratios (NCF288E p.1220–1221)
 * - Output Shaft No.1 (Final Drive = 3.777): 1st 3.538, 2nd 1.913, 3rd 1.218, 4th 0.860
 * - Output Shaft No.2 (Final Drive = 3.238): 5th 0.790, 6th 0.638, Reverse -3.831
 * Standard Avensis T25 ADT251 tire: 205/55 R16 (dynamic rolling circumference = 1.985 m)
 */
export const EA60_GEARS: Record<
  GearSelection,
  { label: string; gearRatio: number; finalDrive: number; shaft: 0 | 1 | 2 }
> = {
  [-1]: { label: 'R', gearRatio: -3.831, finalDrive: 3.238, shaft: 2 },
  [0]: { label: 'N', gearRatio: 0, finalDrive: 0, shaft: 0 },
  [1]: { label: '1', gearRatio: 3.538, finalDrive: 3.777, shaft: 1 },
  [2]: { label: '2', gearRatio: 1.913, finalDrive: 3.777, shaft: 1 },
  [3]: { label: '3', gearRatio: 1.218, finalDrive: 3.777, shaft: 1 },
  [4]: { label: '4', gearRatio: 0.86, finalDrive: 3.777, shaft: 1 },
  [5]: { label: '5', gearRatio: 0.79, finalDrive: 3.238, shaft: 2 },
  [6]: { label: '6', gearRatio: 0.638, finalDrive: 3.238, shaft: 2 },
};

export const TIRE_CIRCUMFERENCE_M = 1.985; // 205/55 R16 (~215/50 R17 equivalent)

export function computeDrivetrainKinematics(
  engineRpm: number,
  gear: GearSelection,
  clutchPedalPct: number
): {
  gearLabel: string;
  activeOutputShaft: 0 | 1 | 2;
  overallRatio: number;
  inputShaftRpm: number;
  wheelRpm: number;
  vehicleSpeedKmh: number;
} {
  const spec = EA60_GEARS[gear] ?? EA60_GEARS[0];
  const clutchEngagement = Math.max(0, Math.min(1, 1 - clutchPedalPct));
  const inputShaftRpm = engineRpm * clutchEngagement;

  if (spec.shaft === 0 || spec.gearRatio === 0 || inputShaftRpm < 5) {
    return {
      gearLabel: spec.label,
      activeOutputShaft: 0,
      overallRatio: 0,
      inputShaftRpm,
      wheelRpm: 0,
      vehicleSpeedKmh: 0,
    };
  }

  const overallRatio = spec.gearRatio * spec.finalDrive;
  const wheelRpm = inputShaftRpm / overallRatio;
  const vehicleSpeedKmh = Math.abs(wheelRpm) * TIRE_CIRCUMFERENCE_M * 0.06;

  return {
    gearLabel: spec.label,
    activeOutputShaft: spec.shaft,
    overallRatio: Number(Math.abs(overallRatio).toFixed(3)),
    inputShaftRpm,
    wheelRpm: Number(wheelRpm.toFixed(1)),
    vehicleSpeedKmh: Number(vehicleSpeedKmh.toFixed(1)),
  };
}

export const CYLINDER_PHASE_OFFSETS_DEG: readonly [number, number, number, number] = [
  0,
  180,
  540,
  360,
];

export function normalizeAngle720(deg: number): number {
  const m = deg % 720;
  return m < 0 ? m + 720 : m;
}

export function computePistonDisplacement(
  thetaRad: number,
  r: number = CRANK_RADIUS_M,
  l: number = ROD_LENGTH_M
): { y: number; normalized: number; rodAngleRad: number } {
  const sinT = Math.sin(thetaRad);
  const cosT = Math.cos(thetaRad);
  const rSin = r * sinT;
  const radical = Math.sqrt(Math.max(1e-9, l * l - rSin * rSin));
  const y = r * cosT + radical;

  const yMin = l - r; // BDC
  const yMax = l + r; // TDC
  const normalized = (y - yMin) / (yMax - yMin);

  const rodAngleRad = Math.asin(Math.max(-0.99, Math.min(0.99, rSin / l)));
  return { y, normalized, rodAngleRad };
}

function computeCamLift(cycleDeg: number, openDeg: number, closeDeg: number): number {
  const d = cycleDeg;
  let duration = closeDeg - openDeg;
  if (duration < 0) duration += 720;
  let elapsed = d - openDeg;
  if (elapsed < 0) elapsed += 720;
  if (elapsed >= 720) elapsed -= 720;

  if (elapsed < 0 || elapsed > duration) return 0;
  const phase = (elapsed / duration) * Math.PI;
  return MAX_VALVE_LIFT_MM * Math.pow(Math.sin(phase), 1.6);
}

export function getStrokePhase(cycleDeg: number): StrokePhase {
  if (cycleDeg < 180) return 'POWER';
  if (cycleDeg < 360) return 'EXHAUST';
  if (cycleDeg < 540) return 'INTAKE';
  return 'COMPRESSION';
}

export function computeEngineKinematics(
  masterCrankDeg: number,
  combustionQuality: readonly [number, number, number, number] = [1, 1, 1, 1],
  compressionLoss: readonly [number, number, number, number] = [0, 0, 0, 0],
  engineRunning: boolean = true,
  postInjectionEnabled: boolean = false
): {
  crankAngleDeg: number;
  crankAngleRad: number;
  camAngleRad: number;
  balanceShaftAngleRad: number;
  cylinders: [CylinderKinematics, CylinderKinematics, CylinderKinematics, CylinderKinematics];
} {
  const crankDeg = normalizeAngle720(masterCrankDeg);
  const crankRad = (crankDeg * Math.PI) / 180;
  const camAngleRad = crankRad * 0.5;
  const balanceShaftAngleRad = crankRad * 2.0;

  const cyls = CYLINDER_PHASE_OFFSETS_DEG.map((offset, idx): CylinderKinematics => {
    const cycleAngleDeg = normalizeAngle720(crankDeg + offset);
    const crankPinAngleRad = ((cycleAngleDeg % 360) * Math.PI) / 180;
    const { y, normalized, rodAngleRad } = computePistonDisplacement(crankPinAngleRad);

    // Exact NCF288E p.1181 2AD-FHV valve timing:
    // Exhaust: opens 51° BBDC (129°), closes 2° ATDC (362°), peak at 245.5°
    const exhaustValveLiftMm = computeCamLift(cycleAngleDeg, 129, 362);
    // Intake: opens 2° BTDC (358°), closes 31° ABDC (571°), peak at 464.5°
    const intakeValveLiftMm = computeCamLift(cycleAngleDeg, 358, 571);

    const exhaustCamLobeRad = (((cycleAngleDeg - 245.5) * 0.5) * Math.PI) / 180 + Math.PI;
    const intakeCamLobeRad = (((cycleAngleDeg - 464.5) * 0.5) * Math.PI) / 180 + Math.PI;

    const stroke = getStrokePhase(cycleAngleDeg);

    const pilotInjectionActive =
      engineRunning && cycleAngleDeg >= 701 && cycleAngleDeg <= 711;
    const injectionActive =
      engineRunning && (cycleAngleDeg >= 714 || cycleAngleDeg <= 16);
    const postInjectionActive =
      engineRunning && postInjectionEnabled && cycleAngleDeg >= 28 && cycleAngleDeg <= 42;

    const compRetention = Math.max(0.15, 1 - (compressionLoss[idx] ?? 0));
    const combQ = Math.max(0, Math.min(1, combustionQuality[idx] ?? 1));

    let compressionGlow = 0;
    if (engineRunning && cycleAngleDeg >= 600) {
      compressionGlow = Math.pow((cycleAngleDeg - 600) / 120, 2) * compRetention;
    }

    let combustionIntensity = 0;
    if (engineRunning && (cycleAngleDeg >= 717 || cycleAngleDeg <= 98)) {
      const degAfterIgnition = cycleAngleDeg >= 717 ? cycleAngleDeg - 717 : cycleAngleDeg + 3;
      if (degAfterIgnition <= 16) {
        combustionIntensity = (degAfterIgnition / 16) * combQ;
      } else {
        combustionIntensity = Math.max(0, 1 - (degAfterIgnition - 16) / 85) * combQ;
      }
    }

    return {
      cylinderIndex: idx,
      cycleAngleDeg,
      crankPinAngleRad,
      pistonY: y,
      pistonNormalized: normalized,
      rodAngleRad,
      intakeValveLiftMm,
      exhaustValveLiftMm,
      intakeCamLobeRad,
      exhaustCamLobeRad,
      stroke,
      injectionActive,
      pilotInjectionActive,
      postInjectionActive,
      combustionIntensity,
      compressionGlow,
    };
  }) as [CylinderKinematics, CylinderKinematics, CylinderKinematics, CylinderKinematics];

  return {
    crankAngleDeg: crankDeg,
    crankAngleRad: crankRad,
    camAngleRad,
    balanceShaftAngleRad,
    cylinders: cyls,
  };
}
