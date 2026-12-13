import type { CylinderKinematics, StrokePhase } from './types';

/**
 * Toyota 2AD-FHV Mechanical Constants (SI meters)
 * Bore: 86.0 mm | Stroke: 96.0 mm (crank radius r = 48.0 mm) | Rod length l = 152.0 mm
 * Firing order: 1 - 3 - 4 - 2
 */
export const BORE_M = 0.086;
export const STROKE_M = 0.096;
export const CRANK_RADIUS_M = STROKE_M / 2; // 0.048 m
export const ROD_LENGTH_M = 0.152;          // 0.152 m (l/r = 3.167)
export const MAX_VALVE_LIFT_MM = 9.2;

/**
 * Firing order 1-3-4-2 across 720° 4-stroke cycle.
 * At master crankAngle = 0°:
 *   Cyl 1 is at 0°   (TDC Firing / Start of Power stroke)
 *   Cyl 3 is at 540° (180° before firing -> fires at master 180°)
 *   Cyl 4 is at 360° (360° before firing -> fires at master 360°)
 *   Cyl 2 is at 180° (540° before firing -> fires at master 540°)
 */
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

/**
 * Exact slider-crank vertical wrist-pin position from crankshaft centerline:
 * y(theta) = r * cos(theta) + sqrt(l^2 - r^2 * sin^2(theta))
 */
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

  // Connecting rod swing angle beta: sin(beta) = (r/l) * sin(theta)
  const rodAngleRad = Math.asin(Math.max(-0.99, Math.min(0.99, rSin / l)));
  return { y, normalized, rodAngleRad };
}

/**
 * Smooth raised-cosine cam lobe lift curve.
 * Valve opens at openDeg and closes at closeDeg (in 0..720 cycle degrees).
 */
function computeCamLift(cycleDeg: number, openDeg: number, closeDeg: number): number {
  let d = cycleDeg;
  let duration = closeDeg - openDeg;
  if (duration < 0) duration += 720;
  let elapsed = d - openDeg;
  if (elapsed < 0) elapsed += 720;
  if (elapsed >= 720) elapsed -= 720;

  if (elapsed < 0 || elapsed > duration) return 0;
  const phase = (elapsed / duration) * Math.PI;
  // Slightly steeper diesel lobe profile (sin^1.6)
  return MAX_VALVE_LIFT_MM * Math.pow(Math.sin(phase), 1.6);
}

export function getStrokePhase(cycleDeg: number): StrokePhase {
  if (cycleDeg < 180) return 'POWER';
  if (cycleDeg < 360) return 'EXHAUST';
  if (cycleDeg < 540) return 'INTAKE';
  return 'COMPRESSION';
}

/**
 * Computes full 4-cylinder kinematics for a given master crank angle (0..720 deg),
 * combustion quality per cylinder (0..1), and compression retention (0..1).
 */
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

    // Exhaust valve opens ~148° ATDC power -> closes ~374° (peak lift at 261° cycle -> cam angle 130.5°)
    const exhaustValveLiftMm = computeCamLift(cycleAngleDeg, 148, 374);
    // Intake valve opens ~348° (overlap) -> closes ~576° (peak lift at 462° cycle -> cam angle 231°)
    const intakeValveLiftMm = computeCamLift(cycleAngleDeg, 348, 576);

    // Exact per-cylinder cam lobe orientation (when cycleAngleDeg == peakDeg, lobe nose points straight down at -Y = Math.PI)
    const exhaustCamLobeRad = (((cycleAngleDeg - 261) * 0.5) * Math.PI) / 180 + Math.PI;
    const intakeCamLobeRad = (((cycleAngleDeg - 462) * 0.5) * Math.PI) / 180 + Math.PI;

    const stroke = getStrokePhase(cycleAngleDeg);

    // Denso Piezo multi-stage injection:
    // Pilot injection: ~701°..711° (19..9° BTDC)
    // Main injection: ~715°..16° (5° BTDC to 16° ATDC)
    // Post injection (active during DPNR regen thermal management): ~28°..42° ATDC
    const pilotInjectionActive =
      engineRunning && cycleAngleDeg >= 701 && cycleAngleDeg <= 711;
    const injectionActive =
      engineRunning && (cycleAngleDeg >= 715 || cycleAngleDeg <= 16);
    const postInjectionActive =
      engineRunning && postInjectionEnabled && cycleAngleDeg >= 28 && cycleAngleDeg <= 42;

    const compRetention = Math.max(0.15, 1 - (compressionLoss[idx] ?? 0));
    const combQ = Math.max(0, Math.min(1, combustionQuality[idx] ?? 1));

    // Compression glow builds from 610°..720°
    let compressionGlow = 0;
    if (engineRunning && cycleAngleDeg >= 600) {
      compressionGlow = Math.pow((cycleAngleDeg - 600) / 120, 2) * compRetention;
    }

    // Combustion flash peaks ~6°..25° ATDC and fades through 95° ATDC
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
