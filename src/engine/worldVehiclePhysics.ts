import {
  WORLD_BARRIER_LIMIT_M,
  WORLD_OBSTACLES,
  sampleTerrain,
  type TerrainSurface,
} from './worldTerrain';
import type { OpenWorldTelemetry, RoadSurfaceType } from './types';

/**
 * Assetto Corsa + BeamNG-inspired 4-Wheel Independent Rigid-Body Vehicle Dynamics
 * for the Toyota Avensis T25 2.2 D-CAT Wagon (1,525 kg, 61/39 FWD, 2.70m wheelbase, 1.516m track).
 *
 * Coordinate Convention (Meters, Right-Handed Y-Up):
 *  - +Z = Local Forward (at yawRad = 0, forward vector = (0, 0, +1))
 *  - +X = Local Left    (at yawRad = 0, left vector    = (+1, 0, 0))
 *  - +Y = Up
 *  - Positive yawRad rotates +Z toward +X (Left turn!).
 */

export const WHEELBASE_M = 2.7;
export const FRONT_AXLE_LOCAL_Z_M = 1.35;  // +1.35 m ahead of wheelbase center
export const REAR_AXLE_LOCAL_Z_M = -1.35;  // -1.35 m behind wheelbase center
export const HALF_TRACK_M = 0.758;         // ±0.758 m left/right

// Avensis T25 2.2 D-CAT Suspension Specs (MacPherson Front + Double-Wishbone Rear)
const CAR_MASS_KG = 1525;
const GRAVITY = 9.81;
const CG_HEIGHT_M = 0.56;
const YAW_INERTIA_KGM2 = 2580; // Realistic estate/wagon yaw moment of inertia
const FRONT_WEIGHT_SHARE = 0.61;
const REAR_WEIGHT_SHARE = 0.39;
const CG_LOCAL_Z_M = (FRONT_WEIGHT_SHARE - 0.5) * WHEELBASE_M; // +0.297m ahead of wheelbase midpoint -> exact static 61/39 pitch equilibrium!

// 4-Corner Spring / Damper / Anti-Roll Bar Constants
const K_SPRING_FRONT = 29500;  // N/m per front corner (MacPherson coil)
const K_SPRING_REAR = 25500;   // N/m per rear corner (Double-Wishbone coil)
const C_BUMP_FRONT = 2850;     // N*s/m compression damping
const C_REBOUND_FRONT = 3850;  // N*s/m rebound damping (stiffer rebound like real KYB/Toyota dampers!)
const C_BUMP_REAR = 2550;
const C_REBOUND_REAR = 3450;
const K_ARB_FRONT = 15500;     // N/m front anti-roll bar stiffness
const K_ARB_REAR = 9800;       // N/m rear anti-roll bar stiffness
const MAX_BUMP_TRAVEL_M = 0.105;  // +105 mm bump-stop compression
const MAX_DROOP_TRAVEL_M = -0.095; // -95 mm full droop extension

// Pacejka Magic Formula Lateral Tire Coefficients (205/55 R16 Touring Radial — progressive, planted grip)
const PACEJKA_B_FRONT = 10.5;
const PACEJKA_C_FRONT = 1.32;
const PACEJKA_E_FRONT = 0.15;
const PACEJKA_B_REAR = 12.2; // Higher rear cornering stiffness -> rock-solid planted Avensis T25 FWD stability
const PACEJKA_C_REAR = 1.34;
const PACEJKA_E_REAR = 0.18;

const FRONT_LEVER_FROM_CG_M = FRONT_AXLE_LOCAL_Z_M - CG_LOCAL_Z_M; // +1.053 m (exact 61/39 CG!)
const REAR_LEVER_FROM_CG_M = REAR_AXLE_LOCAL_Z_M - CG_LOCAL_Z_M;   // -1.647 m (exact 61/39 CG!)

export interface OpenWorldPhysicsState {
  posXM: number;
  posYM: number;
  posZM: number;
  yawRad: number;
  pitchRad: number; // + = nose UP (uphill), - = nose DOWN (dive)
  rollRad: number;  // + = left side UP / right side compressed (left turn!)
  velXMps: number;
  velZMps: number;
  velYMps: number;
  yawRateRadPerSec: number;
  pitchRateRadPerSec: number;
  rollRateRadPerSec: number;
  // Independent 4-corner wheel vertical offset relative to body [FL, FR, RL, RR] (m, + = compressed)
  wheelCompM: [number, number, number, number];
  wheelCompVelMps: [number, number, number, number];
  wheelHeightsM: [number, number, number, number];
  wheelContact: [boolean, boolean, boolean, boolean];
  lastZoneName: string;
  lastSurface: TerrainSurface;
  lastEffectiveMu: number;
  lastRoughness: number;
  lastTerrainGradePct: number;
  lastSuspensionImpact: number;
  lastBarrierImpact: number;
}

export function createInitialOpenWorldState(
  xM = 0,
  zM = 0,
  yawRad = 0
): OpenWorldPhysicsState {
  const ground = sampleTerrain(xM, zM);
  return {
    posXM: xM,
    posYM: ground.heightM,
    posZM: zM,
    yawRad,
    pitchRad: 0,
    rollRad: 0,
    velXMps: 0,
    velZMps: 0,
    velYMps: 0,
    yawRateRadPerSec: 0,
    pitchRateRadPerSec: 0,
    rollRateRadPerSec: 0,
    wheelCompM: [0, 0, 0, 0],
    wheelCompVelMps: [0, 0, 0, 0],
    wheelHeightsM: [ground.heightM, ground.heightM, ground.heightM, ground.heightM],
    wheelContact: [true, true, true, true],
    lastZoneName: ground.zoneName,
    lastSurface: ground.surface,
    lastEffectiveMu: ground.gripMu,
    lastRoughness: ground.roughness,
    lastTerrainGradePct: 0,
    lastSuspensionImpact: 0,
    lastBarrierImpact: 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evalPacejkaLateral(alphaRad: number, muLoadN: number, B: number, C: number, E: number): number {
  const bx = B * alphaRad;
  return muLoadN * Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
}

export interface OpenWorldStepInput {
  dtSec: number;
  paused: boolean;
  /** Signed longitudinal vehicle speed computed by the coupled 2AD-FHV powertrain (m/s) */
  powertrainSpeedMps: number;
  /** Longitudinal acceleration from powertrain/brakes (m/s²) */
  longitudinalAccelMps2: number;
  /** Ackermann front tire steer angles (rad, + = Left turn toward +X) */
  steerLeftRad: number;
  steerRightRad: number;
  /** Front wheelspin ratio 0..1 (reduces front lateral grip via combined friction ellipse!) */
  frontWheelSlipRatio: number;
  /** Brake pedal 0..1 */
  brakePedalPct: number;
  /** Handbrake engaged (locks rear wheels for hill-starts & handbrake turns!) */
  handbrake: boolean;
  /** Global weather override ('dry' | 'wet' | 'snow') */
  weatherSurface: RoadSurfaceType;
  /** Active ABS modulation */
  absActive: boolean;
}

export interface OpenWorldStepResult {
  nextState: OpenWorldPhysicsState;
  telemetry: OpenWorldTelemetry;
  /** Real terrain grade along car heading (%) to feed back into 2AD-FHV engine load & hill rollback! */
  terrainGradePct: number;
  /** Adjusted signed forward speed after barrier collisions / handbrake / lateral scrub (m/s) */
  postStepForwardSpeedMps: number;
  /** Dynamic 4-wheel vertical loads (kg) [FL, FR, RL, RR] */
  cornerLoadsKg: [number, number, number, number];
  /** Dynamic 4-wheel suspension travel (mm, + = compressed) [FL, FR, RL, RR] */
  cornerSuspCompMm: [number, number, number, number];
  /** Instantaneous lateral accel (m/s², + = left turn) */
  lateralAccelMps2: number;
  /** Effective grip μ combining terrain surface & global weather */
  effectiveMu: number;
  /** True when front tires are scrubbing past peak lateral grip */
  understeerScrub: boolean;
}

/**
 * Steps the 4-wheel rigid-body Open-World vehicle simulation (sub-stepped at 2x for rock-solid spring/tire stability!).
 */
export function stepOpenWorldVehicle(
  state: OpenWorldPhysicsState,
  input: OpenWorldStepInput
): OpenWorldStepResult {
  const totalDt = clamp(input.dtSec, 0.001, 0.05);

  if (input.paused) {
    const fwdX = Math.sin(state.yawRad);
    const fwdZ = Math.cos(state.yawRad);
    const leftX = Math.cos(state.yawRad);
    const leftZ = -Math.sin(state.yawRad);
    const vFwd = state.velXMps * fwdX + state.velZMps * fwdZ;
    const vLat = state.velXMps * leftX + state.velZMps * leftZ;
    const compMm: [number, number, number, number] = [
      Number((state.wheelCompM[0] * 1000).toFixed(1)),
      Number((state.wheelCompM[1] * 1000).toFixed(1)),
      Number((state.wheelCompM[2] * 1000).toFixed(1)),
      Number((state.wheelCompM[3] * 1000).toFixed(1)),
    ];
    return {
      nextState: state,
      telemetry: {
        active: true,
        posXM: state.posXM,
        posYM: state.posYM,
        posZM: state.posZM,
        yawRad: state.yawRad,
        pitchRad: state.pitchRad,
        rollRad: state.rollRad,
        velXMps: state.velXMps,
        velZMps: state.velZMps,
        localForwardMps: vFwd,
        localLateralMps: vLat,
        driftAngleDeg: Math.abs(vFwd) > 1.2 ? (Math.atan2(vLat, Math.abs(vFwd)) * 180) / Math.PI : 0,
        handbrakeActive: input.handbrake,
        zoneName: state.lastZoneName,
        surface: state.lastSurface,
        effectiveMu: state.lastEffectiveMu,
        roughness: state.lastRoughness,
        wheelHeightsM: [...state.wheelHeightsM] as [number, number, number, number],
        wheelSuspTravelMm: compMm,
        wheelContact: [...state.wheelContact] as [boolean, boolean, boolean, boolean],
        suspensionImpact: 0,
        barrierImpact: 0,
      },
      terrainGradePct: Number((Math.tan(state.pitchRad) * 100).toFixed(1)),
      postStepForwardSpeedMps: input.powertrainSpeedMps,
      cornerLoadsKg: [465, 465, 297, 298],
      cornerSuspCompMm: compMm,
      lateralAccelMps2: 0,
      effectiveMu: state.lastEffectiveMu,
      understeerScrub: false,
    };
  }

  // Sub-step physics (2 sub-steps -> ~120 Hz effective rate for crisp tire & bump response!)
  const SUBSTEPS = 2;
  const dt = totalDt / SUBSTEPS;

  let posXM = state.posXM;
  let posYM = state.posYM;
  let posZM = state.posZM;
  let yawRad = state.yawRad;
  let pitchRad = state.pitchRad;
  let rollRad = state.rollRad;
  let velYMps = state.velYMps;
  let yawRate = state.yawRateRadPerSec;
  let pitchRate = state.pitchRateRadPerSec;
  let rollRate = state.rollRateRadPerSec;

  // Decompose current horizontal velocity into car's local forward/lateral frame,
  // blending forward speed seamlessly from the coupled 2AD-FHV powertrain!
  let fwdX = Math.sin(yawRad);
  let fwdZ = Math.cos(yawRad);
  let leftX = Math.cos(yawRad);
  let leftZ = -Math.sin(yawRad);

  let vFwd = input.powertrainSpeedMps;
  let vLat = state.velXMps * leftX + state.velZMps * leftZ;

  // Handbrake dramatically resists forward/reverse rolling at low speeds & locks rear tires!
  const wheelCompM: [number, number, number, number] = [...state.wheelCompM] as [number, number, number, number];
  const wheelCompVel: [number, number, number, number] = [...state.wheelCompVelMps] as [number, number, number, number];
  let wheelHeightsM: [number, number, number, number] = [...state.wheelHeightsM] as [number, number, number, number];
  let wheelContact: [boolean, boolean, boolean, boolean] = [...state.wheelContact] as [boolean, boolean, boolean, boolean];

  let peakSuspImpact = 0;
  let peakBarrierImpact = 0;
  let latAccelMps2 = 0;
  let understeerScrub = false;
  let effectiveMu = 0.95;
  let centerZoneName = state.lastZoneName;
  let centerSurface: TerrainSurface = state.lastSurface;
  let centerRoughness = state.lastRoughness;
  let terrainGradePct = 0;
  let cornerLoadsKg: [number, number, number, number] = [465, 465, 297, 298];

  const weatherMuMult =
    input.weatherSurface === 'snow' ? 0.34 : input.weatherSurface === 'wet' ? 0.68 : 1.0;

  // Local 4-wheel coordinates relative to wheelbase midpoint: [FL, FR, RL, RR]
  const wheelLocals: readonly [number, number][] = [
    [HALF_TRACK_M, FRONT_AXLE_LOCAL_Z_M],   // FL (+X Left, +Z Front)
    [-HALF_TRACK_M, FRONT_AXLE_LOCAL_Z_M],  // FR (-X Right, +Z Front)
    [HALF_TRACK_M, REAR_AXLE_LOCAL_Z_M],    // RL (+X Left, -Z Rear)
    [-HALF_TRACK_M, REAR_AXLE_LOCAL_Z_M],   // RR (-X Right, -Z Rear)
  ];

  const rawSteerRad = (input.steerLeftRad + input.steerRightRad) * 0.5;
  const preSpeedTotal = Math.hypot(vFwd, vLat);
  // Speed-sensitive steering limit: full 33.5° lock for parking, progressive precision at highway speeds (Assetto Corsa feel!)
  const speedKmhStart = preSpeedTotal * 3.6;
  const maxSteerDegAtSpeed =
    speedKmhStart <= 20
      ? 33.5
      : speedKmhStart <= 70
      ? 33.5 - ((speedKmhStart - 20) / 50) * 19.5
      : Math.max(6.2, 14.0 - ((speedKmhStart - 70) / 110) * 7.8);
  const maxSteerRadAtSpeed = (maxSteerDegAtSpeed * Math.PI) / 180;
  const avgSteerRad = clamp(rawSteerRad, -maxSteerRadAtSpeed, maxSteerRadAtSpeed);

  for (let step = 0; step < SUBSTEPS; step++) {
    fwdX = Math.sin(yawRad);
    fwdZ = Math.cos(yawRad);
    leftX = Math.cos(yawRad);
    leftZ = -Math.sin(yawRad);

    // 1. Sample exact terrain at all 4 tires + chassis center
    const centerSample = sampleTerrain(posXM, posZM);
    centerZoneName = centerSample.zoneName;
    centerSurface = centerSample.surface;
    centerRoughness = centerSample.roughness;

    let minMu = 1.0;
    const hGround: [number, number, number, number] = [0, 0, 0, 0];
    const cornerMu: [number, number, number, number] = [0.95, 0.95, 0.95, 0.95];

    for (let i = 0; i < 4; i++) {
      const [lx, lz] = wheelLocals[i];
      const wx = posXM + leftX * lx + fwdX * lz;
      const wz = posZM + leftZ * lx + fwdZ * lz;
      const s = sampleTerrain(wx, wz);
      hGround[i] = s.heightM;
      // Combine local zone surface (e.g. wet/ice skidpad) with weather multiplier (ice stays ice!)
      const localMu =
        s.surface === 'ice_pad'
          ? 0.24
          : s.surface === 'wet_pad'
          ? Math.min(0.48, s.gripMu * weatherMuMult)
          : clamp(s.gripMu * weatherMuMult, 0.2, 0.98);
      cornerMu[i] = localMu;
      if (localMu < minMu) minMu = localMu;
    }
    wheelHeightsM = hGround;
    effectiveMu = Number(((cornerMu[0] + cornerMu[1] + cornerMu[2] + cornerMu[3]) * 0.25).toFixed(2));

    // Real terrain slope along the car's forward axis!
    const frontAvgH = (hGround[0] + hGround[1]) * 0.5;
    const rearAvgH = (hGround[2] + hGround[3]) * 0.5;
    const leftAvgH = (hGround[0] + hGround[2]) * 0.5;
    const rightAvgH = (hGround[1] + hGround[3]) * 0.5;

    const terrainPitchRad = Math.atan2(frontAvgH - rearAvgH, WHEELBASE_M);
    // Roll convention: +rollRad lifts LEFT (+X) side UP -> positive when left ground > right ground
    const terrainRollRad = Math.atan2(leftAvgH - rightAvgH, HALF_TRACK_M * 2);
    terrainGradePct = clamp(Math.tan(terrainPitchRad) * 100, -25, 25);

    // 2. Pacejka Combined-Slip Lateral & Yaw Dynamics (Assetto Corsa feel!)
    const speedAbs = Math.abs(vFwd);

    // Handbrake rear drag force
    if (input.handbrake) {
      const hbDecel = 7.2 * effectiveMu;
      if (speedAbs < hbDecel * dt) {
        vFwd = 0;
      } else {
        vFwd -= Math.sign(vFwd) * hbDecel * dt;
      }
    }

    // Dynamic front/rear normal loads from longitudinal accel + terrain pitch
    const longWeightShiftN =
      (CAR_MASS_KG * (input.longitudinalAccelMps2 + GRAVITY * Math.sin(terrainPitchRad)) * CG_HEIGHT_M) /
      WHEELBASE_M;
    const fzFrontTotal = clamp(
      CAR_MASS_KG * GRAVITY * FRONT_WEIGHT_SHARE - longWeightShiftN,
      2800,
      CAR_MASS_KG * GRAVITY * 0.85
    );
    const fzRearTotal = clamp(
      CAR_MASS_KG * GRAVITY * REAR_WEIGHT_SHARE + longWeightShiftN,
      2000,
      CAR_MASS_KG * GRAVITY * 0.68
    );

    const muFront = (cornerMu[0] + cornerMu[1]) * 0.5;
    const muRear = (cornerMu[2] + cornerMu[3]) * 0.5;

    const totalHorizSpeed = Math.hypot(vFwd, vLat);
    if (totalHorizSpeed > 0.25) {
      const vLongSafe = Math.max(2.2, Math.abs(vFwd));
      const fwdSign = vFwd >= 0 ? 1 : -1;

      // Tire slip angles at true 61/39 CG lever arms (positive alpha -> lateral force toward +X Left)
      const vyFront = vLat + yawRate * FRONT_LEVER_FROM_CG_M;
      const vyRear = vLat + yawRate * REAR_LEVER_FROM_CG_M;

      // When reversing, steering yaw direction naturally inverts!
      const alphaFront = avgSteerRad * fwdSign - Math.atan2(vyFront, vLongSafe);
      const alphaRear = -Math.atan2(vyRear, vLongSafe);

      // Combined-slip friction ellipse: wheelspin or heavy non-ABS braking reduces front lateral capacity
      const frontLongLoadPenalty = clamp(1 - input.frontWheelSlipRatio * 0.42 - input.brakePedalPct * 0.12, 0.48, 1.0);
      // Handbrake breaks rear lateral grip cleanly (~0.28x) ONLY when handbrake is pulled!
      const rearHandbrakeGrip = input.handbrake ? 0.28 : 1.05;

      const fyFrontMax = fzFrontTotal * muFront * frontLongLoadPenalty;
      const fyRearMax = fzRearTotal * muRear * rearHandbrakeGrip;

      const fyFront = evalPacejkaLateral(alphaFront, fyFrontMax, PACEJKA_B_FRONT, PACEJKA_C_FRONT, PACEJKA_E_FRONT);
      const fyRear = evalPacejkaLateral(alphaRear, fyRearMax, PACEJKA_B_REAR, PACEJKA_C_REAR, PACEJKA_E_REAR);

      // Detect front tire understeer scrub (slip angle > ~10° at speed)
      if (speedAbs > 5.0 && Math.abs(alphaFront) > 0.175) {
        understeerScrub = true;
      }

      const fyTotal = fyFront + fyRear;
      // Exact CG-referenced yaw torque + realistic pneumatic trail & steering damper yaw stability!
      const yawTorqueNm =
        fyFront * FRONT_LEVER_FROM_CG_M + fyRear * REAR_LEVER_FROM_CG_M - yawRate * 1150;

      latAccelMps2 = clamp(fyTotal / CAR_MASS_KG, -11, 11);

      // EXACT ENERGY-CONSERVING ROTATING-FRAME EQUATIONS:
      // Steered front tires create real longitudinal cornering drag (-fyFront * sin(steer)),
      // and rotating frame couples BOTH dvFwd/dt += vLat*yawRate AND dvLat/dt -= vFwd*yawRate!
      const steerCornerDragAccel = -(fyFront * Math.sin(avgSteerRad) * fwdSign) / CAR_MASS_KG;
      const slideScrubDecel = Math.min(4.8, Math.abs(vLat) * 0.42);
      const preSpeedStep = Math.hypot(vFwd, vLat);

      const nextVFwd =
        vFwd +
        (vLat * yawRate + steerCornerDragAccel - (speedAbs > 0.3 ? Math.sign(vFwd) * slideScrubDecel : 0)) * dt;
      let nextVLat = vLat + (fyTotal / CAR_MASS_KG - vFwd * yawRate) * dt;
      // Natural tire lateral carcass damping prevents micro-wobble
      nextVLat *= Math.exp(-dt * (input.handbrake ? 1.4 : 3.2));

      // STRICT KINETIC ENERGY CONSERVATION GUARD: turning/sliding can NEVER create speed out of thin air!
      const postSpeedStep = Math.hypot(nextVFwd, nextVLat);
      if (postSpeedStep > preSpeedStep && preSpeedStep > 0.1) {
        const scaleBack = preSpeedStep / postSpeedStep;
        vFwd = nextVFwd * scaleBack;
        vLat = nextVLat * scaleBack;
      } else {
        vFwd = nextVFwd;
        vLat = nextVLat;
      }

      yawRate += (yawTorqueNm / YAW_INERTIA_KGM2) * dt;
      yawRate = clamp(yawRate, -2.4, 2.4);

      // Low-speed kinematic blend below 4.5 m/s so parking-lot turning has zero slip & crisp Ackerman tracking!
      if (totalHorizSpeed < 4.5) {
        const kinBlend = 1 - totalHorizSpeed / 4.5;
        const kinematicYaw = (vFwd / WHEELBASE_M) * Math.tan(avgSteerRad);
        yawRate = yawRate * (1 - kinBlend) + kinematicYaw * kinBlend;
        vLat *= 1 - kinBlend * 0.72;
      }
    } else {
      // Near standstill: clean kinematic settle, zero drift creep!
      vLat *= Math.exp(-dt * 18);
      yawRate *= Math.exp(-dt * 18);
      latAccelMps2 = 0;
    }

    // Integrate heading yaw & world X/Z position
    yawRad += yawRate * dt;
    // Keep yaw wrapped in [-PI, PI]
    if (yawRad > Math.PI) yawRad -= Math.PI * 2;
    if (yawRad < -Math.PI) yawRad += Math.PI * 2;

    fwdX = Math.sin(yawRad);
    fwdZ = Math.cos(yawRad);
    leftX = Math.cos(yawRad);
    leftZ = -Math.sin(yawRad);

    const worldVx = fwdX * vFwd + leftX * vLat;
    const worldVz = fwdZ * vFwd + leftZ * vLat;

    posXM += worldVx * dt;
    posZM += worldVz * dt;

    // 3. Soft Perimeter Barrier & Service Garage Wall Collisions (Car NEVER falls off or gets stuck!)
    const carRadiusM = 2.05;
    if (posXM > WORLD_BARRIER_LIMIT_M - carRadiusM) {
      posXM = WORLD_BARRIER_LIMIT_M - carRadiusM;
      const impact = clamp(Math.abs(worldVx) / 14, 0, 1);
      if (impact > 0.08) peakBarrierImpact = Math.max(peakBarrierImpact, impact);
      vFwd *= 0.62;
      vLat *= -0.35;
      yawRate *= 0.5;
    } else if (posXM < -(WORLD_BARRIER_LIMIT_M - carRadiusM)) {
      posXM = -(WORLD_BARRIER_LIMIT_M - carRadiusM);
      const impact = clamp(Math.abs(worldVx) / 14, 0, 1);
      if (impact > 0.08) peakBarrierImpact = Math.max(peakBarrierImpact, impact);
      vFwd *= 0.62;
      vLat *= -0.35;
      yawRate *= 0.5;
    }
    if (posZM > WORLD_BARRIER_LIMIT_M - carRadiusM) {
      posZM = WORLD_BARRIER_LIMIT_M - carRadiusM;
      const impact = clamp(Math.abs(worldVz) / 14, 0, 1);
      if (impact > 0.08) peakBarrierImpact = Math.max(peakBarrierImpact, impact);
      vFwd *= 0.62;
      vLat *= -0.35;
      yawRate *= 0.5;
    } else if (posZM < -(WORLD_BARRIER_LIMIT_M - carRadiusM)) {
      posZM = -(WORLD_BARRIER_LIMIT_M - carRadiusM);
      const impact = clamp(Math.abs(worldVz) / 14, 0, 1);
      if (impact > 0.08) peakBarrierImpact = Math.max(peakBarrierImpact, impact);
      vFwd *= 0.62;
      vLat *= -0.35;
      yawRate *= 0.5;
    }

    // Garage Walls AABB collision resolution
    for (const obs of WORLD_OBSTACLES) {
      const closestX = clamp(posXM, obs.minX, obs.maxX);
      const closestZ = clamp(posZM, obs.minZ, obs.maxZ);
      const dx = posXM - closestX;
      const dz = posZM - closestZ;
      const distSq = dx * dx + dz * dz;
      const wallPad = 1.45;
      if (distSq < wallPad * wallPad) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 1;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          // Push out along shallowest axis
          const penL = Math.abs(posXM - obs.minX);
          const penR = Math.abs(obs.maxX - posXM);
          const penB = Math.abs(posZM - obs.minZ);
          const penF = Math.abs(obs.maxZ - posZM);
          const m = Math.min(penL, penR, penB, penF);
          if (m === penL) { nx = -1; nz = 0; }
          else if (m === penR) { nx = 1; nz = 0; }
          else if (m === penB) { nx = 0; nz = -1; }
          else { nx = 0; nz = 1; }
        }
        const push = wallPad - dist;
        posXM += nx * push;
        posZM += nz * push;
        const vn = worldVx * nx + worldVz * nz;
        if (vn < 0) {
          const impact = clamp(Math.abs(vn) / 12, 0, 1);
          if (impact > 0.08) peakBarrierImpact = Math.max(peakBarrierImpact, impact);
          vFwd *= 0.45;
          vLat *= -0.25;
          yawRate *= 0.4;
        }
      }
    }

    // 4. TRUE 4-CORNER INDEPENDENT SPRING-DAMPER-ARB VERTICAL, PITCH & ROLL PHYSICS (BeamNG Feel!)
    const staticCornerWeightN: readonly [number, number, number, number] = [
      CAR_MASS_KG * GRAVITY * FRONT_WEIGHT_SHARE * 0.5,
      CAR_MASS_KG * GRAVITY * FRONT_WEIGHT_SHARE * 0.5,
      CAR_MASS_KG * GRAVITY * REAR_WEIGHT_SHARE * 0.5,
      CAR_MASS_KG * GRAVITY * REAR_WEIGHT_SHARE * 0.5,
    ];

    // +pitchRad = nose UP: forward acceleration (+longitudinalAccelMps2) squats rear & lifts nose (+pitchTorque);
    // braking (<0) dives nose (-pitchTorque)!
    let totalVertForceN = -CAR_MASS_KG * GRAVITY;
    let totalPitchTorqueNm = CAR_MASS_KG * input.longitudinalAccelMps2 * CG_HEIGHT_M;
    // Left turn (latAccelMps2 > 0) shifts load to RIGHT (-X) -> rolls body positive (+rollRad lifts Left, compresses Right!)
    let totalRollTorqueNm = CAR_MASS_KG * latAccelMps2 * CG_HEIGHT_M * 0.85;

    const newLoadsKg: [number, number, number, number] = [0, 0, 0, 0];
    const rawComps: [number, number, number, number] = [0, 0, 0, 0];

    // Pass 4A: Update all 4 wheel compressions, velocities & ground contacts BEFORE ARB coupling (100% L/R symmetric!)
    for (let i = 0; i < 4; i++) {
      const [lx, lz] = wheelLocals[i];
      const bodyCornerY = posYM + (lz - CG_LOCAL_Z_M) * Math.sin(pitchRad) + lx * Math.sin(rollRad);
      const rawComp = hGround[i] - bodyCornerY;
      rawComps[i] = rawComp;
      const prevComp = wheelCompM[i];
      const clampedComp = clamp(rawComp, MAX_DROOP_TRAVEL_M, MAX_BUMP_TRAVEL_M);
      const compVel = (clampedComp - prevComp) / dt;
      wheelCompM[i] = clampedComp;
      wheelCompVel[i] = compVel;

      const inContact = rawComp >= MAX_DROOP_TRAVEL_M + 0.002;
      wheelContact[i] = inContact;

      if (inContact && compVel > 0.42) {
        const hitStrength = clamp((compVel - 0.35) / 1.4, 0, 1);
        peakSuspImpact = Math.max(peakSuspImpact, hitStrength);
      }
      if (rawComp > MAX_BUMP_TRAVEL_M * 0.92 && compVel > 0.15) {
        peakSuspImpact = Math.max(peakSuspImpact, 0.9);
      }
    }

    // Pass 4B: Compute symmetric Spring, Asymmetric Bump/Rebound Damper, Bump-Stop & Anti-Roll Bar Forces around true 61/39 CG!
    for (let i = 0; i < 4; i++) {
      const [lx, lz] = wheelLocals[i];
      const isFront = i < 2;
      const kSpring = isFront ? K_SPRING_FRONT : K_SPRING_REAR;
      const cBump = isFront ? C_BUMP_FRONT : C_BUMP_REAR;
      const cReb = isFront ? C_REBOUND_FRONT : C_REBOUND_REAR;

      if (wheelContact[i]) {
        const clampedComp = wheelCompM[i];
        const compVel = wheelCompVel[i];
        const rawComp = rawComps[i];
        const cDamp = compVel >= 0 ? cBump : cReb;
        const bumpStopForce =
          rawComp > MAX_BUMP_TRAVEL_M * 0.78
            ? Math.pow((rawComp - MAX_BUMP_TRAVEL_M * 0.78) / 0.03, 1.6) * 4200
            : 0;

        const oppIdx = i % 2 === 0 ? i + 1 : i - 1;
        const kArb = isFront ? K_ARB_FRONT : K_ARB_REAR;
        const arbForce = (wheelCompM[i] - wheelCompM[oppIdx]) * kArb;

        const cornerForceN = Math.max(
          0,
          staticCornerWeightN[i] + clampedComp * kSpring + compVel * cDamp + bumpStopForce + arbForce
        );

        totalVertForceN += cornerForceN;
        // Lever arm measured from true 61/39 CG (CG_LOCAL_Z_M = +0.297m) -> ZERO static ghost pitch torque!
        totalPitchTorqueNm += cornerForceN * (lz - CG_LOCAL_Z_M);
        totalRollTorqueNm += cornerForceN * lx;
        newLoadsKg[i] = Math.round(clamp(cornerForceN / GRAVITY, 0, 950));
      } else {
        newLoadsKg[i] = 0;
      }
    }

    // Integrate chassis vertical heave, pitch & roll with realistic rotational inertia & aerodynamic damping
    const pitchInertia = 2350;
    const rollInertia = 680;

    velYMps += (totalVertForceN / CAR_MASS_KG) * dt;
    velYMps *= Math.exp(-dt * 2.2);
    posYM += velYMps * dt;

    // Prevent chassis belly from sinking underground on huge landings
    const avgGroundH = (hGround[0] + hGround[1] + hGround[2] + hGround[3]) * 0.25;
    if (posYM < avgGroundH - 0.12) {
      posYM = avgGroundH - 0.12;
      if (velYMps < -0.5) peakSuspImpact = Math.max(peakSuspImpact, clamp(Math.abs(velYMps) / 3, 0.3, 1));
      velYMps = Math.max(0, velYMps);
    }

    pitchRate += (totalPitchTorqueNm / pitchInertia) * dt;
    pitchRate *= Math.exp(-dt * 3.8);
    pitchRad = clamp(pitchRad + pitchRate * dt, -0.38, 0.38);

    rollRate += (totalRollTorqueNm / rollInertia) * dt;
    rollRate *= Math.exp(-dt * 4.2);
    rollRad = clamp(rollRad + rollRate * dt, -0.34, 0.34);

    // Subtle gentle bias toward terrain pitch/roll when parked so chassis rests flat on ramps
    if (speedAbs < 0.25 && Math.abs(velYMps) < 0.08) {
      pitchRad += (terrainPitchRad - pitchRad) * clamp(dt * 3.0, 0, 1);
      rollRad += (terrainRollRad - rollRad) * clamp(dt * 3.0, 0, 1);
    }

    cornerLoadsKg = newLoadsKg;
  }

  const finalVx = Math.sin(yawRad) * vFwd + Math.cos(yawRad) * vLat;
  const finalVz = Math.cos(yawRad) * vFwd - Math.sin(yawRad) * vLat;
  const driftAngleDeg =
    Math.abs(vFwd) > 1.4 ? Number(((Math.atan2(vLat, Math.abs(vFwd)) * 180) / Math.PI).toFixed(1)) : 0;

  const cornerSuspCompMm: [number, number, number, number] = [
    Number((wheelCompM[0] * 1000).toFixed(1)),
    Number((wheelCompM[1] * 1000).toFixed(1)),
    Number((wheelCompM[2] * 1000).toFixed(1)),
    Number((wheelCompM[3] * 1000).toFixed(1)),
  ];

  const nextState: OpenWorldPhysicsState = {
    posXM,
    posYM,
    posZM,
    yawRad,
    pitchRad,
    rollRad,
    velXMps: finalVx,
    velZMps: finalVz,
    velYMps,
    yawRateRadPerSec: yawRate,
    pitchRateRadPerSec: pitchRate,
    rollRateRadPerSec: rollRate,
    wheelCompM,
    wheelCompVelMps: wheelCompVel,
    wheelHeightsM,
    wheelContact,
    lastZoneName: centerZoneName,
    lastSurface: centerSurface,
    lastEffectiveMu: effectiveMu,
    lastRoughness: centerRoughness,
    lastTerrainGradePct: Number(terrainGradePct.toFixed(1)),
    lastSuspensionImpact: peakSuspImpact,
    lastBarrierImpact: peakBarrierImpact,
  };

  const telemetry: OpenWorldTelemetry = {
    active: true,
    posXM: Number(posXM.toFixed(3)),
    posYM: Number(posYM.toFixed(3)),
    posZM: Number(posZM.toFixed(3)),
    yawRad: Number(yawRad.toFixed(4)),
    pitchRad: Number(pitchRad.toFixed(4)),
    rollRad: Number(rollRad.toFixed(4)),
    velXMps: Number(finalVx.toFixed(2)),
    velZMps: Number(finalVz.toFixed(2)),
    localForwardMps: Number(vFwd.toFixed(2)),
    localLateralMps: Number(vLat.toFixed(2)),
    driftAngleDeg,
    handbrakeActive: input.handbrake,
    zoneName: centerZoneName,
    surface: centerSurface,
    effectiveMu,
    roughness: centerRoughness,
    wheelHeightsM,
    wheelSuspTravelMm: cornerSuspCompMm,
    wheelContact,
    suspensionImpact: Number(peakSuspImpact.toFixed(2)),
    barrierImpact: Number(peakBarrierImpact.toFixed(2)),
  };

  return {
    nextState,
    telemetry,
    terrainGradePct: Number(terrainGradePct.toFixed(1)),
    postStepForwardSpeedMps: vFwd,
    cornerLoadsKg,
    cornerSuspCompMm,
    lateralAccelMps2: latAccelMps2,
    effectiveMu,
    understeerScrub,
  };
}
