import type {
  ActiveDtc,
  EngineControls,
  FaultState,
  IgnitionState,
  TelemetryFrame,
} from './types';
import { EA60_GEARS, TIRE_CIRCUMFERENCE_M, computeDrivetrainKinematics } from './kinematics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/** Authentic 2AD-FHV (2.2 D-CAT 177 HP / 400 Nm) full-load torque curve (Nm) vs RPM */
function eval2ADMaxTorqueNm(rpm: number): number {
  if (rpm < 400) return 90;
  if (rpm < 900) return lerp(140, 210, (rpm - 400) / 500);
  if (rpm < 1500) return lerp(210, 325, (rpm - 900) / 600);
  if (rpm < 2000) return lerp(325, 400, (rpm - 1500) / 500);
  if (rpm < 2700) return 400; // Iconic flat 400 Nm D-CAT torque plateau!
  if (rpm < 3600) return lerp(400, 345, (rpm - 2700) / 900); // 130 kW / 177 HP @ 3,600 RPM
  if (rpm < 4500) return lerp(345, 220, (rpm - 3600) / 900);
  return Math.max(0, lerp(220, 0, (rpm - 4500) / 220)); // Diesel governor fuel cut ~4,650 RPM
}

export interface SimulationRuntimeState {
  simTimeSec: number;
  crankAngleDeg: number;
  wheelAngleRad: number;
  currentRpm: number;
  vehicleSpeedMps: number;      // Signed road speed (m/s: + forward, - reverse)
  ignitionState: IgnitionState; // 'off' | 'ig_on' | 'glow_preheat' | 'cranking' | 'running' | 'stalled'
  preheatTimerSec: number;      // Glow-plug ceramic pre-heating timer before starter engages
  crankTimerSec: number;        // Counts starter crank duration (~1.35s)
  startupFlareSec: number;      // Brief post-start idle flare (~0.7s)
  starterBendixEngagement: number; // 0 (retracted) .. 1 (meshed into flywheel teeth!)
  prevClutchEngagement: number; // Tracks clutch release speed for realistic fast-dump stall detection
  stallReason: string | null;
  stallShudder: number;         // 0..1 physical 3D engine-mount vibration on stall/lug/crank
  // Live Multi-Zone Thermal State (°C)
  currentCoolantC: number;
  lastControlTempC: number;
  currentRadiatorC: number;
  currentOilC: number;
  currentCylWallC: number;
  currentExhManifoldC: number;
  currentGlowTipC: number;
  currentBrakeRotorC: number;
  currentRailMpa: number;
  currentB1S1C: number;
  currentB1S2C: number;
  currentMapKpa: number;
  currentVntPct: number;
  regenThermalProgress: number; // 0..1
  stalled: boolean;
}

export function createInitialRuntimeState(): SimulationRuntimeState {
  return {
    simTimeSec: 0,
    crankAngleDeg: 0,
    wheelAngleRad: 0,
    currentRpm: 980,
    vehicleSpeedMps: 0,
    ignitionState: 'running',
    preheatTimerSec: 0,
    crankTimerSec: 0,
    startupFlareSec: 0,
    starterBendixEngagement: 0,
    prevClutchEngagement: 1,
    stallReason: null,
    stallShudder: 0,
    currentCoolantC: 24,
    lastControlTempC: 24,
    currentRadiatorC: 21,
    currentOilC: 23,
    currentCylWallC: 85,
    currentExhManifoldC: 165,
    currentGlowTipC: 420,
    currentBrakeRotorC: 22,
    currentRailMpa: 38.5,
    currentB1S1C: 155,
    currentB1S2C: 135,
    currentMapKpa: 91.5,
    currentVntPct: 78,
    regenThermalProgress: 0,
    stalled: false,
  };
}

/**
 * Pure 60Hz physics & ECU simulation step for Toyota Avensis T25 (ADT251) 2AD-FHV (2.2 D-CAT).
 * Incorporates official NCF288E & RM01N3E specifications:
 * - RLO Smart Charging (Denso SE0 100A + B31 IB/THB Hall-IC sensor, 12.1–15.4 V spec & Techstream Active Test)
 * - EA60 Twin-Output-Shaft 6-Speed Manual Transaxle & wheel kinematics
 * - E-VRV Vacuum VNT Turbo (42.2 kPa idle vacuum), Dual-Valve Linear EGR (TIM_05 2.8–5.2 g/s healthy idle MAF)
 * - NSR + DPNR + DOC 3-mode catalyst (cyclic NOx rich spikes, PM >600°C regen, SOx 650–700°C sulfur recovery)
 * - Denso G2P Piezo Idle Quiet Mode (IDLO B32-62 -> EDU IJEN)
 */
export function stepEngineSimulation(
  runtime: SimulationRuntimeState,
  controls: EngineControls,
  faults: FaultState,
  dtSec: number,
  timeScale: number,
  paused: boolean
): { nextRuntime: SimulationRuntimeState; telemetry: TelemetryFrame } {
  const dt = clamp(dtSec, 0.001, 0.05);
  const simTimeSec = runtime.simTimeSec + (paused ? 0 : dt);
  const t = simTimeSec;

  const isDynoLock =
    controls.driveMode === 'dyno_lock' ||
    controls.tsbMaf3000Test ||
    controls.tsbPluggedHoseRegenTest ||
    controls.soxSulfurRegenActive;

  const isKeyOff = controls.ignitionKey === 'off';
  const isKoeoForced = controls.keyOnEngineOff || (isDynoLock && controls.targetRpm <= 0);

  // Sync live coolant temperature if user manually dragged ECT slider or switched preset
  let liveCoolantC = runtime.currentCoolantC;
  if (Math.abs(controls.engineTempC - runtime.lastControlTempC) > 0.25 || !controls.autoWarmupEnabled || isDynoLock) {
    liveCoolantC = controls.engineTempC;
  }

  // --- 1. Ignition State Machine, Glow Pre-Heat, Starter Bendix Cranking & Stall Physics ---
  const forceColdOverride = controls.coldStartMode && !controls.autoWarmupEnabled;
  const coldFactor = forceColdOverride
    ? 1.0
    : clamp((65 - liveCoolantC) / 55, 0, 1);

  const scvOsc =
    faults.scvSticking *
    (0.45 + 0.55 * coldFactor) *
    (Math.sin(t * 4.7) * 0.65 + Math.sin(t * 11.3) * 0.35);

  const airBubblePulse =
    faults.airInFuelLine *
    (Math.max(0, Math.sin(t * 3.1) * Math.cos(t * 7.9)) * 1.4);

  const avgInjFault =
    (faults.injectorFaults[0] +
      faults.injectorFaults[1] +
      faults.injectorFaults[2] +
      faults.injectorFaults[3]) /
    4;
  const avgCompLoss =
    (faults.compressionLoss[0] +
      faults.compressionLoss[1] +
      faults.compressionLoss[2] +
      faults.compressionLoss[3]) /
    4;

  const faultStallRisk =
    faults.railLeakRatio * 1.15 +
    faults.airInFuelLine * 0.85 +
    (controls.throttle < 0.15 ? faults.egrStuckOpen * 0.72 : 0) +
    (controls.coldStartMode && controls.throttle < 0.15 ? faults.scvSticking * 0.5 : 0);

  const gear = controls.selectedGear ?? 0;
  const gearSpec = EA60_GEARS[gear] ?? EA60_GEARS[0];
  const signedOverallRatio = gearSpec.gearRatio * gearSpec.finalDrive; // Negative for R, 0 for N, Positive for 1..6
  const inGear = gear !== 0 && Math.abs(signedOverallRatio) > 0.1;

  // LuK SAC Clutch realistic bite zone: pedal 0.78 -> 0.20 maps smoothly to engagement 0 -> 1
  const clutchPedal = clamp(controls.clutchPedalPct ?? 0, 0, 1);
  const clutchEngagement = clamp((0.78 - clutchPedal) / 0.58, 0, 1);
  const clutchReleaseRate = (clutchEngagement - runtime.prevClutchEngagement) / dt;

  let ignitionState: IgnitionState = runtime.ignitionState;
  let preheatTimerSec = runtime.preheatTimerSec;
  let crankTimerSec = runtime.crankTimerSec;
  let startupFlareSec = Math.max(0, runtime.startupFlareSec - (paused ? 0 : dt));
  let stallReason: string | null = runtime.stallReason;
  let stallShudder = Math.max(0, runtime.stallShudder - (paused ? 0 : dt * 1.8));
  let currentRpm = runtime.currentRpm;
  let vehicleSpeedMps = runtime.vehicleSpeedMps;
  let engineTorqueNm = 0;
  let clutchSlipPct = 0;
  let calculatedLoadPct = 0;

  // Handle key transitions
  if (isKeyOff) {
    ignitionState = 'off';
    preheatTimerSec = 0;
    crankTimerSec = 0;
    stallReason = null;
  } else if (isKoeoForced) {
    ignitionState = 'ig_on';
    preheatTimerSec = 0;
    crankTimerSec = 0;
    stallReason = null;
  } else if (controls.ignitionKey === 'start') {
    if (ignitionState !== 'running' && ignitionState !== 'glow_preheat' && ignitionState !== 'cranking') {
      if (inGear && clutchEngagement > 0.35 && !isDynoLock) {
        ignitionState = 'stalled';
        stallReason = `Ötürmədə (${gearSpec.label}) muftanı basmadan işə salmaq olmaz! Neytrala (N) atın və ya Muftanı basın.`;
        stallShudder = 0.85;
        preheatTimerSec = 0;
        crankTimerSec = 0;
      } else {
        // Step 1 of Diesel Start: Ceramic Glow-Plug Pre-Heat (longer when cold <55°C so user sees glow tips heat to 950°C!)
        ignitionState = 'glow_preheat';
        preheatTimerSec = 0;
        crankTimerSec = 0;
        stallReason = null;
      }
    }
  } else if (isDynoLock && (ignitionState === 'off' || ignitionState === 'ig_on' || ignitionState === 'stalled')) {
    ignitionState = 'running';
    stallReason = null;
  }

  // Smooth idle governor ramp from 1,000 RPM cold (<30°C) down to 800 RPM warm (>=72°C)!
  const coldIdleAdd = Math.round(clamp((72 - liveCoolantC) / 48, 0, 1) * 210);
  const minIdleRpm =
    controls.tsbPluggedHoseRegenTest || controls.soxSulfurRegenActive
      ? 1150
      : controls.dpnrRegenActive && controls.throttle > 0.22
      ? 1150
      : forceColdOverride
      ? Math.max(800 + coldIdleAdd, 1000)
      : 800 + coldIdleAdd;

  const effectiveThrottle = controls.tsbMaf3000Test ? 0.06 : clamp(controls.throttle, 0, 1);
  const brakePedal = clamp(controls.brakePedalPct ?? 0, 0, 1);
  const roadGradeRad = Math.atan((controls.roadGradePct ?? 0) / 100);

  const requiredPreheatSec = liveCoolantC < 50 || controls.coldStartMode ? 1.15 : 0.35;
  const requiredCrankSec = liveCoolantC < 50 || controls.coldStartMode ? 1.55 : 1.15;

  if (ignitionState === 'glow_preheat') {
    preheatTimerSec += paused ? 0 : dt;
    currentRpm = lerp(runtime.currentRpm, 0, clamp(dt * 10, 0, 1));
    if (preheatTimerSec >= requiredPreheatSec) {
      ignitionState = 'cranking';
      crankTimerSec = 0;
    }
  } else if (ignitionState === 'cranking') {
    // Step 2: Starter Solenoid pushes Bendix Pinion into Flywheel teeth & cranks engine at ~245 RPM!
    crankTimerSec += paused ? 0 : dt;
    const crankPulse = Math.sin(t * 28) * 20;
    currentRpm = lerp(runtime.currentRpm, 245 + crankPulse, clamp(dt * 12, 0, 1));
    stallShudder = 0.28;
    if (crankTimerSec >= requiredCrankSec) {
      if (faultStallRisk > 0.95) {
        ignitionState = 'stalled';
        stallReason = 'Yanacaq təzyiqi / hava sızması səbəbindən mühərrik tutmadı!';
        crankTimerSec = 0;
      } else {
        // Step 3 & 4: 15.8:1 Compression (580°C) + HP3 Rail (>32 MPa) + Piezo Spray -> Auto-Ignition!
        ignitionState = 'running';
        startupFlareSec = 0.85;
        currentRpm = minIdleRpm + 310;
        crankTimerSec = 0;
        stallReason = null;
      }
    }
  } else if (ignitionState === 'off' || ignitionState === 'ig_on' || ignitionState === 'stalled') {
    currentRpm = lerp(runtime.currentRpm, 0, clamp(dt * 9.5, 0, 1));
    if (currentRpm < 15) currentRpm = 0;
    // Vehicle coasts down naturally under rolling resistance & foot brake even if engine is off/stalled
    const brakeDecel = brakePedal * 9.2 + 0.35;
    if (Math.abs(vehicleSpeedMps) > 0.02) {
      const signV = Math.sign(vehicleSpeedMps);
      vehicleSpeedMps -= signV * Math.min(Math.abs(vehicleSpeedMps), brakeDecel * dt);
    } else {
      vehicleSpeedMps = 0;
    }
  } else if (isDynoLock) {
    // --- DYNO / TECHSTREAM FREEZE-FRAME LOCK MODE (exact pinned RPM & Load for TSB/FFD verification) ---
    if (faultStallRisk > 0.92) {
      ignitionState = 'stalled';
      stallReason = 'Yanacaq/EGR nasazlığı səbəbindən mühərrik söndü!';
      stallShudder = 0.85;
    } else {
      let desiredRpm = controls.tsbMaf3000Test ? 3000 : Math.max(controls.targetRpm, minIdleRpm);
      desiredRpm *= 1 - faults.dpnrClogRatio * 0.28 * effectiveThrottle;
      desiredRpm *= 1 - faults.boostLeakRatio * 0.12 * effectiveThrottle;
      desiredRpm += scvOsc * 165 - airBubblePulse * 240;
      const firingRipple =
        (avgCompLoss * 45 + avgInjFault * 35) *
        Math.sin((runtime.crankAngleDeg * Math.PI) / 180);
      desiredRpm = clamp(desiredRpm - firingRipple, 420, 4800);
      currentRpm = lerp(runtime.currentRpm, desiredRpm, clamp(dt * 6.5, 0, 1));
      const dk = computeDrivetrainKinematics(currentRpm, gear, clutchPedal);
      vehicleSpeedMps = (dk.vehicleSpeedKmh / 3.6) * (gear === -1 ? -1 : 1);
      calculatedLoadPct = clamp(effectiveThrottle * 92 + ((currentRpm - 750) / 3000) * (5 + effectiveThrottle * 16), 4, 100);
      engineTorqueNm = eval2ADMaxTorqueNm(currentRpm) * (calculatedLoadPct / 100);
    }
  } else {
    // --- REALISTIC 2AD-FHV + EA60 6MT COUPLED DRIVETRAIN PHYSICS ---
    // 1. Fault health multiplier (DPNR clog / boost leak / compression loss reduce real output torque!)
    const healthTorqueMult =
      (1 - faults.dpnrClogRatio * 0.35) *
      (1 - faults.boostLeakRatio * 0.28) *
      (1 - avgCompLoss * 0.45) *
      (1 - faults.railLeakRatio * 0.6);

    // 2. ECU Idle Speed Controller (ISC) adds automatic fuel below target idle so engine idles cleanly at 800 RPM!
    const targetIdle = minIdleRpm + (startupFlareSec > 0 ? startupFlareSec * 360 : 0);
    const idleError = targetIdle - currentRpm;
    const iscFuelDemand = clamp(0.11 + idleError * 0.0014, 0.0, 0.42);
    const governorCut = currentRpm > 4550 ? clamp((4700 - currentRpm) / 150, 0, 1) : 1;
    const totalFuelDemand = clamp(Math.max(effectiveThrottle, iscFuelDemand) * governorCut, 0, 1);

    const maxTorqueAtRpm = eval2ADMaxTorqueNm(currentRpm) * healthTorqueMult;
    const grossEngineTorqueNm = maxTorqueAtRpm * totalFuelDemand;
    // Internal engine pumping + accessory friction (increases with RPM)
    const frictionTorqueNm = 24 + (currentRpm / 1000) * 14 + (controls.electricalLoadOn ? 7 : 0);
    const faultDisturbNm = scvOsc * 28 - airBubblePulse * 48;
    const netEngineTorqueNm = grossEngineTorqueNm - frictionTorqueNm + faultDisturbNm;
    engineTorqueNm = Math.max(0, grossEngineTorqueNm);

    // 3. Vehicle longitudinal forces (Avensis T25 Wagon curb mass = 1,525 kg, CdA = 0.66 m², Crr = 0.013)
    const vehicleMassKg = 1525;
    const tireRadiusM = TIRE_CIRCUMFERENCE_M / (2 * Math.PI); // 0.316 m
    const vAbs = Math.abs(vehicleSpeedMps);
    const vSign = vehicleSpeedMps >= 0 ? 1 : -1;
    const rollingForceN = vAbs > 0.02 ? vSign * (vehicleMassKg * 9.81 * 0.013) : 0;
    const aeroForceN = vSign * 0.5 * 1.225 * 0.66 * vAbs * vAbs;
    const gradeForceN = vehicleMassKg * 9.81 * Math.sin(roadGradeRad);
    const brakeForceN = vAbs > 0.02 ? vSign * (brakePedal * 11500) : 0;

    if (!inGear || clutchEngagement < 0.03) {
      // --- NEUTRAL OR CLUTCH DISENGAGED: Engine revs freely against LuK DMF flywheel inertia! ---
      const flywheelInertia = 0.24; // kg·m²
      // Target free-rev RPM scales naturally with gas pedal (0% -> 800 RPM, 50% -> 2850 RPM, 100% -> 4600 RPM)
      const freeRevTarget = clamp(
        targetIdle + Math.pow(effectiveThrottle, 0.88) * (4600 - targetIdle) + scvOsc * 140 - airBubblePulse * 210,
        420,
        4650
      );
      const revRate = freeRevTarget > currentRpm ? 4.8 : 2.6; // Diesel revs up briskly, engine-brakes smoothly down
      currentRpm = lerp(currentRpm, freeRevTarget, clamp(dt * revRate, 0, 1));
      // Slight flywheel torque impulse check
      const accelTerm = (netEngineTorqueNm / flywheelInertia) * (30 / Math.PI) * dt * 0.04;
      currentRpm = clamp(currentRpm + accelTerm, 0, 4700);

      // Vehicle coasts freely with rolling + aero + grade + brake forces
      const netRoadForceN = -(rollingForceN + aeroForceN + gradeForceN + brakeForceN);
      const nextV = vehicleSpeedMps + (netRoadForceN / vehicleMassKg) * dt;
      vehicleSpeedMps = brakePedal > 0.05 && Math.sign(nextV) !== Math.sign(vehicleSpeedMps) ? 0 : nextV;
      if (Math.abs(vehicleSpeedMps) < 0.04 && Math.abs(controls.roadGradePct ?? 0) < 0.5) {
        vehicleSpeedMps = 0;
      }

      clutchSlipPct = inGear ? 100 : 0;
      // In Neutral, real ECU Calculated Load is low (~12–34%) because there is NO road load!
      const revAccelLoad = clamp((freeRevTarget - currentRpm) / 900, 0, 1) * 28;
      calculatedLoadPct = clamp(12 + effectiveThrottle * 20 + revAccelLoad, 8, 48);
    } else {
      // --- IN GEAR WITH CLUTCH ENGAGING / ENGAGED: True coupled Engine <-> Clutch <-> EA60 <-> Wheels! ---
      const wheelRpmFromCar = (vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60;
      const transMatchedEngineRpm = wheelRpmFromCar * signedOverallRatio; // Positive when car moves in gear's direction!
      const rpmSlip = currentRpm - transMatchedEngineRpm; // >0 engine spinning faster than gearbox input

      // Clutch capacity scales with engagement (LuK SAC 240 mm diesel clutch max ~460 Nm)
      const maxClutchTorqueNm = 460 * Math.pow(clutchEngagement, 1.35);
      // Clutch transfers torque proportional to slip speed, clamped to maxClutchTorqueNm
      const clutchTransferredTorqueNm = clamp(rpmSlip * 1.45 * clutchEngagement, -maxClutchTorqueNm, maxClutchTorqueNm);

      // Drive force at the front 205/55 R16 tires (signed by gear direction!)
      const driveForceN = (clutchTransferredTorqueNm * signedOverallRatio * 0.92) / tireRadiusM;
      const resistForceN = rollingForceN + aeroForceN + gradeForceN + brakeForceN;
      const netCarForceN = driveForceN - resistForceN;
      const nextV = vehicleSpeedMps + (netCarForceN / vehicleMassKg) * dt;

      // Prevent foot brake from reversing car direction when braking to a stop
      if (brakePedal > 0.1 && Math.abs(vehicleSpeedMps) < 0.35 && Math.abs(driveForceN) < brakePedal * 11500) {
        vehicleSpeedMps = 0;
      } else {
        vehicleSpeedMps = clamp(nextV, -14, 62); // -50 km/h Reverse .. +223 km/h Top Speed (6th gear)
      }

      // Reaction torque from the clutch slows/loads the crankshaft!
      const crankAccelRpmPerSec = ((netEngineTorqueNm - clutchTransferredTorqueNm) / 0.26) * (30 / Math.PI);
      currentRpm += crankAccelRpmPerSec * dt;

      // When clutch is firmly engaged (>0.82), lock crankshaft smoothly to wheel speed (zero rubber-banding!)
      if (clutchEngagement > 0.82) {
        const lockedRpm = ((vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60) * signedOverallRatio;
        currentRpm = lerp(currentRpm, Math.max(0, lockedRpm), clamp(dt * 14, 0, 1));
      }

      // Clutch slip readout (0..100%)
      clutchSlipPct = clamp((Math.abs(rpmSlip) / Math.max(400, currentRpm)) * 100 * (1 - clutchEngagement * 0.5), 0, 100);

      // Realistic ECU Calculated Load in gear: combines throttle, clutch/hill resistance & lugging!
      const lugFactor = currentRpm < 1400 && effectiveThrottle > 0.25 ? 24 : 0;
      const gradeLoad = Math.max(0, controls.roadGradePct ?? 0) * 2.2;
      calculatedLoadPct = clamp(
        14 + totalFuelDemand * 76 + (Math.abs(clutchTransferredTorqueNm) / 400) * 18 + lugFactor + gradeLoad,
        10,
        100
      );

      // Lugging shudder when RPM dips into danger zone (< 680 RPM) under load
      if (currentRpm < 680 && clutchEngagement > 0.25) {
        stallShudder = Math.max(stallShudder, clamp((680 - currentRpm) / 180, 0.2, 0.95));
      }

      // === REALISTIC ENGINE STALL CONDITIONS ===
      const fastClutchDump =
        clutchReleaseRate > 1.35 &&
        clutchEngagement > 0.52 &&
        rpmSlip > 460 &&
        effectiveThrottle < 0.22 &&
        vAbs < 1.2;

      const highGearLaunchStall =
        gear >= 3 &&
        vAbs < 2.2 &&
        clutchEngagement > 0.58 &&
        effectiveThrottle < 0.45;

      const draggedBelowIdleStall = currentRpm < 485 && clutchEngagement > 0.26;

      if (fastClutchDump || highGearLaunchStall || draggedBelowIdleStall || faultStallRisk > 0.92) {
        ignitionState = 'stalled';
        stallShudder = 1.0;
        currentRpm = Math.min(currentRpm, 220);
        if (brakePedal > 0.25 && vAbs < 1.5) {
          stallReason = `Əyləc basılı ikən muftanı basmadınız (${gearSpec.label}-ci pillə) — mühərrik söndü!`;
        } else if (highGearLaunchStall) {
          stallReason = `${gearSpec.label}-ci yüksək pillədə aşağı sürətdə qalxış — mühərrik boğulub söndü!`;
        } else if (fastClutchDump) {
          stallReason = `Mufta (Clutch) çox tez buraxıldı (${gearSpec.label}-ci pillə) — mühərrik söndü!`;
        } else if (faultStallRisk > 0.92) {
          stallReason = 'Yanacaq/EGR nasazlığı səbəbindən mühərrik söndü!';
        } else {
          stallReason = `Dövriyyə 500 RPM-dən aşağı düşdü (${gearSpec.label}-ci pillə) — mühərrik söndü!`;
        }
      }
    }
  }

  const stalled = ignitionState === 'stalled';
  const crankingActive = ignitionState === 'cranking';
  const preheatingActive = ignitionState === 'glow_preheat';
  const isKoeo = ignitionState === 'ig_on' || ignitionState === 'off' || preheatingActive;
  const engineRunning = ignitionState === 'running' && currentRpm > 140;

  // Starter Bendix Pinion Engagement (slides smoothly +X into Flywheel Ring Gear teeth during cranking, retracts when running!)
  const targetBendix = crankingActive ? 1.0 : 0.0;
  const starterBendixEngagement = lerp(runtime.starterBendixEngagement, targetBendix, clamp(dt * 16, 0, 1));
  const starterCurrentA = crankingActive ? Number((182 + Math.sin(t * 28) * 14).toFixed(0)) : 0;

  // Crankshaft & Visual Wheel Rotation
  const degPerSec = currentRpm * 6 * timeScale;
  const nextCrankAngleDeg = paused
    ? runtime.crankAngleDeg
    : (runtime.crankAngleDeg + degPerSec * dt) % 720;

  const signedWheelRpm = (vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60;
  const vehicleSpeedKmh = Number((Math.abs(vehicleSpeedMps) * 3.6).toFixed(1));
  const drivetrain = {
    gearLabel: gearSpec.label,
    activeOutputShaft: (inGear ? gearSpec.shaft : 0) as 0 | 1 | 2,
    overallRatio: Number(Math.abs(signedOverallRatio).toFixed(3)),
    wheelRpm: Number(signedWheelRpm.toFixed(1)),
    vehicleSpeedKmh,
  };

  // Exact 1:1 real-time wheel angular velocity when timeScale === 1.0, smoothly scaled in slow-motion
  const wheelRadPerSec = ((signedWheelRpm * 2 * Math.PI) / 60) * timeScale;
  const nextWheelAngleRad = paused
    ? runtime.wheelAngleRad
    : (runtime.wheelAngleRad + wheelRadPerSec * dt) % (Math.PI * 200);

  const rpmNorm = clamp((currentRpm - 750) / 3000, 0, 1);
  const load = engineRunning ? clamp(calculatedLoadPct / 100, 0.04, 1) : 0;

  // --- 2. Electrical & RLO Smart Charging System (NCF288E p.1173 & RM01N3E CHG_ONVEH / TIM_05) ---
  const voltageRipple = Math.sin(t * 2.3) * 0.04 + Math.cos(t * 0.7) * 0.03;
  let rloTargetVoltageV = 14.1;
  let smartChargingEcoMode = false;

  if (controls.activeTestAltVoltageV !== null && controls.activeTestAltVoltageV !== undefined) {
    // Techstream Active Test: Control the Voltage of Alternator (12.5 to 14.8 V)
    rloTargetVoltageV = clamp(controls.activeTestAltVoltageV, 12.5, 14.8);
  } else if (controls.electricalLoadOn || controls.coldStartMode || liveCoolantC < 65) {
    // High electrical load (High beams + Blower HI + PTC >=30 A) or cold battery -> full charge
    rloTargetVoltageV = 14.28;
  } else if (engineRunning && effectiveThrottle < 0.05 && currentRpm > 1350) {
    // Deceleration regeneration boost (NCF288E p.1173)
    rloTargetVoltageV = 14.55;
  } else if (engineRunning && effectiveThrottle > 0.42 && currentRpm > 1800) {
    // Cruise / acceleration fuel-economy RLO voltage reduction (RM01N3E unloaded spec: 12.1–15.4 V!)
    rloTargetVoltageV = 12.68;
    smartChargingEcoMode = faults.alternatorFailure < 0.25;
  } else {
    rloTargetVoltageV = 14.15;
  }

  let batteryVoltageV: number;
  let alternatorDutyPct = 0;
  let batteryCurrentIbA = -4.5;

  if (crankingActive) {
    // Starter motor draws ~180A -> realistic battery cranking voltage dip (spec >9.6V; weak battery dips <9.6V -> B2799!)
    batteryVoltageV = 10.65 - faults.alternatorFailure * 1.15 + Math.sin(t * 28) * 0.18;
    alternatorDutyPct = 0;
    batteryCurrentIbA = -185.0;
  } else if (!engineRunning) {
    batteryVoltageV =
      (ignitionState === 'off' ? 12.62 : 12.48) -
      faults.alternatorFailure * 1.12 -
      (controls.electricalLoadOn ? 0.32 : 0) +
      voltageRipple * 0.25;
    alternatorDutyPct = ignitionState === 'off' ? 0 : 31;
    batteryCurrentIbA = ignitionState === 'off' ? -0.1 : controls.electricalLoadOn ? -28.5 : -4.2;
  } else {
    const healthyRunningV = rloTargetVoltageV + Math.min(0.08, rpmNorm * 0.08);
    // Physical failure (worn brushes <4.5 mm / slip ring / rectifier): voltage sags to 12.1V even when RLO commands 14.8V!
    const failedRunningV = 12.14 + Math.sin(t * 0.9) * 0.07 - (controls.electricalLoadOn ? 0.34 : load * 0.05);
    batteryVoltageV = lerp(healthyRunningV, failedRunningV, faults.alternatorFailure) + voltageRipple * 0.35;

    // ALT (B32-54) Duty Ratio: healthy 22-72%; when brushes fail, regulator maxes duty to 96-99% trying in vain!
    const healthyDuty = clamp(
      24 + (rloTargetVoltageV - 12.5) * 14 + (controls.electricalLoadOn ? 32 : 8),
      14,
      82
    );
    alternatorDutyPct = Math.round(lerp(healthyDuty, 98, faults.alternatorFailure));

    // B31 Hall-IC Battery Current Sensor (IB B32-116): +charging / -discharging
    const healthyCurrentA = controls.electricalLoadOn
      ? 34.5 + rpmNorm * 6 // RM01N3E CHG_ONVEH with load: >= 30 A!
      : smartChargingEcoMode
      ? 1.8
      : 7.4;
    const failedCurrentA = controls.electricalLoadOn ? -36.2 : -14.8;
    batteryCurrentIbA = Number(lerp(healthyCurrentA, failedCurrentA, faults.alternatorFailure).toFixed(1));
  }
  batteryVoltageV = Number(clamp(batteryVoltageV, 10.2, 15.2).toFixed(2));

  // True charging fault: either physical alternator failure sags below 12.45V, OR fails to respond to Active Test / ELS load!
  const chargingFaultActive =
    engineRunning &&
    !smartChargingEcoMode &&
    (batteryVoltageV < 12.55 ||
      (controls.activeTestAltVoltageV !== null &&
        batteryVoltageV < controls.activeTestAltVoltageV - 0.85) ||
      (controls.electricalLoadOn && batteryVoltageV < 13.3));

  // --- 3. High-Pressure Fuel System (Denso HP3 + SCV + Common Rail + IDLO Quiet Idle) ---
  // RM01N3E TIM_05: Idle rail pressure = 37 to 43 MPa (target 20–180 MPa); during starter cranking HP3 builds 0.2 -> 35 MPa!
  const targetRailPressureMpa = crankingActive
    ? clamp(8 + crankTimerSec * 32, 8, 40)
    : !engineRunning
    ? 0.39
    : clamp(38 + load * 92 + rpmNorm * 36 + (controls.coldStartMode ? 5 : 0), 35, 180);

  const railOscMpa = scvOsc * 22 - airBubblePulse * 28;
  const leakLossMpa = targetRailPressureMpa * faults.railLeakRatio * 0.72;
  const rawActualRail = crankingActive
    ? clamp(targetRailPressureMpa - leakLossMpa, 2, 42)
    : !engineRunning
    ? 0.39
    : clamp(targetRailPressureMpa + railOscMpa - leakLossMpa, 6, 185);
  const currentRailMpa = lerp(runtime.currentRailMpa, rawActualRail, clamp(dt * 10, 0, 1));

  // NCF288E p.1196: IDLO (B32-62) -> EDU IJEN (4.0-5.5V) active at warm idle to soften piezo actuation noise
  const piezoQuietIdleIdloActive =
    engineRunning && currentRpm < 980 && effectiveThrottle < 0.16 && liveCoolantC >= 65;

  const targetScvCurrentMa = !engineRunning
    ? 0
    : clamp(
        1540 - load * 195 + scvOsc * 140 - faults.railLeakRatio * 180,
        950,
        1850
      );

  const baseHealthyCorrections: [number, number, number, number] = [-0.2, -0.2, 0.4, -0.4];
  const uncodedOffsets: [number, number, number, number] = [2.2, -1.9, 2.5, -2.3];
  const injectorCorrections: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning) return 0;
    const fInj = faults.injectorFaults[i];
    const fComp = Math.max(faults.compressionLoss[i], i === 1 ? faults.headGasketCyl2Leak * 0.65 : 0);
    const fUncoded = (faults.piezoUncodedOrDoubleWasher ?? 0) * uncodedOffsets[i];
    const faultTrim = fInj * (i % 2 === 0 ? 4.1 : -3.8) + fComp * 3.1 + fUncoded;
    const microJitter = Math.sin(t * (2.1 + i * 0.7)) * 0.06;
    return Number(clamp(baseHealthyCorrections[i] + faultTrim + microJitter, -5.0, 5.0).toFixed(2));
  }) as [number, number, number, number];

  // Real 4-Bottle Piezo Return Leak-Off ("Обратка" mL/min: HUPmE1wa5x8 / VLNNGQ3N1D8 / AkIdl6mwhno)
  const injectorLeakOffMlMin: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning && !crankingActive) return 0;
    const baseMl = crankingActive ? 8 : 17.5 + load * 6.5 + (i * 0.7 - 1.0);
    const faultLeak = faults.injectorFaults[i] * 86 + (faults.piezoUncodedOrDoubleWasher ?? 0) * 14;
    const railShare = faults.railLeakRatio * 24;
    return Number(clamp(baseMl + faultLeak + railShare + Math.sin(t * (3.1 + i)) * 0.6, 0, 130).toFixed(1));
  }) as [number, number, number, number];

  // Common Rail PRD Valve Mechanical Seat Leak vs Electrical Unplug Test (ydaXBdzBYcI)
  const prdLeakMlMin = !engineRunning && !crankingActive
    ? 0
    : Number(
        clamp(
          faults.railLeakRatio * (controls.prdUnpluggedTest ? 82 : 88) + (faults.airInFuelLine * 12),
          0,
          120
        ).toFixed(1)
      );

  // --- 4. EGR, Diesel Throttle Shutter, E-VRV Vacuum VNT Turbo, MAF & MAP ---
  const isIdleOrLight = engineRunning && currentRpm < 1650 && effectiveThrottle < 0.26;
  const isNoLoadFreeRev = engineRunning && effectiveThrottle < 0.14 && currentRpm >= 1650;
  const activeRegenOverridesEgr =
    controls.tsbPluggedHoseRegenTest ||
    controls.soxSulfurRegenActive ||
    (controls.dpnrRegenActive && !isIdleOrLight && !controls.tsbMaf3000Test);

  let targetEgrPct = 0;
  let actualThrottlePct = 0;
  if (engineRunning) {
    if (isIdleOrLight && !activeRegenOverridesEgr) {
      const baseEgr = 42 - effectiveThrottle * 60;
      targetEgrPct = clamp(baseEgr + faults.egrPassageClogRatio * 48, 0, 89.8);
      actualThrottlePct = clamp(
        14 + faults.egrPassageClogRatio * 75 + Math.sin(t * 1.4) * 1.5 * faults.egrPassageClogRatio,
        0,
        90
      );
    } else if (isNoLoadFreeRev && !controls.tsbPluggedHoseRegenTest && !controls.soxSulfurRegenActive) {
      targetEgrPct = clamp(28 + faults.egrPassageClogRatio * 18, 0, 52);
      actualThrottlePct = clamp(6 + faults.egrPassageClogRatio * 10, 0, 22);
    } else if (activeRegenOverridesEgr) {
      targetEgrPct = 0;
      actualThrottlePct = effectiveThrottle > 0.55 ? 6 : 36;
    } else {
      targetEgrPct = clamp(18 * (1 - effectiveThrottle), 0, 22);
      actualThrottlePct = clamp(4 + faults.egrPassageClogRatio * 6, 0, 18);
    }
  }

  const physicalEgrValvePct = Math.max(targetEgrPct, faults.egrStuckOpen * 95);
  const egrLiftSensorVoltPct = Number(
    clamp(78.5 - physicalEgrValvePct * 0.55, 18, 82).toFixed(1)
  );
  const egrCloseLrnValV = 3.94;

  const egrPassageOpenness = Math.max(0.03, 1 - faults.egrPassageClogRatio * 0.95);
  const actualEgrFlowPct = engineRunning
    ? clamp(physicalEgrValvePct * egrPassageOpenness, 0, 95)
    : 0;

  // VNT Turbocharger (E-VRV Vacuum Actuated per NCF288E p.1190 & RM01N3E: 42.2 kPa idle vacuum)
  // Cracked rear vacuum reservoir ("бочонок") / swollen E-VRV hose (PjgCcV9NBBM, TGoSxVU-nSk) collapses vacuum -> vanes open!
  const vacLeak = clamp(faults.vacuumLeakRatio ?? 0, 0, 1);
  let targetVntPct = !engineRunning
    ? 0
    : clamp(82 - load * 28 - rpmNorm * 14, 32, 88);
  if (faults.vntVaneStuckPosition !== null) {
    targetVntPct = faults.vntVaneStuckPosition * 100;
  } else if (vacLeak > 0.05) {
    targetVntPct = lerp(targetVntPct, 10, vacLeak);
  }
  const currentVntPct = lerp(runtime.currentVntPct, targetVntPct, clamp(dt * 5, 0, 1));
  const vntVacuumKpa = engineRunning
    ? Number(clamp((currentVntPct / 78) * 42.2 * (1 - vacLeak * 0.92), 0.5, 65).toFixed(1))
    : 0;

  const vntBoostFactor =
    faults.vntVaneStuckPosition !== null
      ? faults.vntVaneStuckPosition < 0.35
        ? 0.38
        : 1.32
      : lerp(1.0, 0.32, vacLeak);

  const dpnrSpoolPenalty = 1 - faults.dpnrClogRatio * 0.45;
  const boostLeakPenalty = 1 - faults.boostLeakRatio * 0.72;
  const egrLeakBoostPenalty = 1 - faults.egrStuckOpen * 0.35;

  let targetMapKpa = 101.3;
  if (engineRunning) {
    const enthalpyFactor = isNoLoadFreeRev
      ? 0.085 + rpmNorm * 0.045
      : Math.pow(clamp(load * 1.02 + rpmNorm * 0.24 * effectiveThrottle, 0, 1.25), 1.28);
    const rawBoostAboveAtm =
      enthalpyFactor *
      126 *
      vntBoostFactor *
      dpnrSpoolPenalty *
      boostLeakPenalty *
      egrLeakBoostPenalty;

    // Healthy idle with open EGR sits around 88-93 kPa (TIM_05 spec 85-93 kPa); clogged EGR shutter choke pulls 94-95 kPa
    const idleGentleEgrDrop = isIdleOrLight && faults.egrPassageClogRatio < 0.3 ? 8.5 : 0;
    const shutterClosureNorm = actualThrottlePct > 35 ? clamp((actualThrottlePct - 35) / 54, 0, 1) : 0;
    const postShutterBoost = rawBoostAboveAtm * (1 - shutterClosureNorm * 0.92);
    const throttleVacuumKpa =
      shutterClosureNorm > 0 && rawBoostAboveAtm < 18 ? shutterClosureNorm * 7.2 : 0;

    targetMapKpa = clamp(101.3 + postShutterBoost - throttleVacuumKpa - idleGentleEgrDrop, 85, 255);
  }
  const currentMapKpa = lerp(runtime.currentMapKpa, targetMapKpa, clamp(dt * 6, 0, 1));

  // MAF (g/s) calibrated to BOTH RM01N3E TIM_05 & Owner's Real Freeze Frame:
  // - Healthy warm idle (~800 RPM) with clean open EGR (40%): ~4.2–5.1 g/s (TIM_05 spec: 2.8–5.2 g/s!)
  // - Clogged EGR (P0400) idle (814–1000 RPM, actualEgrFlow ~0%): ~12.8–13.4 g/s (matches owner's 13.16 g/s!)
  // - 3,000 RPM no-load TSB Test 3: ~54–56 g/s clean (PASS 49–60), ~45–47 g/s with 4.5 mm soot (FAIL <49!)
  // - 2,650 RPM 70.5% load: ~88–104 g/s
  const sootChokeDepth =
    faults.intakeManifoldSootMm > 1.2
      ? ((faults.intakeManifoldSootMm - 1.2) / 4.8) *
        (0.11 + 0.37 * rpmNorm * (1 - effectiveThrottle * 0.8))
      : 0;
  const manifoldSootPenalty = 1 - clamp(sootChokeDepth, 0, 0.42);
  const idleShutterAirChoke =
    actualThrottlePct > 65 ? 1 - ((actualThrottlePct - 65) / 35) * 0.14 : 1;
  let mafGs = faults.intakeManifoldSootMm > 3.0 ? 0.62 : 0.05;
  if (engineRunning) {
    const ve = 0.86 * manifoldSootPenalty * idleShutterAirChoke * (1 - faults.dpnrClogRatio * 0.22);
    const egrDisplacementScale = isIdleOrLight ? 1.38 : 0.44;
    const egrDisplacement = clamp(1 - (actualEgrFlowPct / 100) * egrDisplacementScale, 0.36, 1);
    const cylinderAirGs =
      2.231 * (currentRpm / 120) * (currentMapKpa / 101.3) * 1.18 * ve * egrDisplacement;
    const leakExtraMaf = faults.boostLeakRatio * load * 34;
    mafGs = clamp(cylinderAirGs + leakExtraMaf + Math.sin(t * 5.5) * 0.22, 2.6, 165);
  }

  let tsbMaf3000Status: TelemetryFrame['tsbMaf3000Status'] = 'off';
  if (controls.tsbMaf3000Test && engineRunning) {
    if (Math.abs(currentRpm - 3000) > 140) {
      tsbMaf3000Status = 'stabilizing';
    } else if (mafGs >= 49.0 && mafGs <= 62.0) {
      tsbMaf3000Status = 'pass';
    } else {
      tsbMaf3000Status = 'fail';
    }
  }

  const glowPlugPowerPct =
    ignitionState === 'off'
      ? 0
      : preheatingActive || crankingActive
      ? 100
      : controls.coldStartMode && liveCoolantC < 60
      ? Math.round(clamp(((65 - liveCoolantC) / 45) * 95, 25, 100))
      : liveCoolantC < 55
      ? Math.round(clamp(((58 - liveCoolantC) / 40) * 85, 15, 95))
      : 0;

  // --- 5. D-CAT (NSR + DPNR + DOC) 3-Mode Chemistry, Diff Pressure & TSB EG-0170T-0311-EN ---
  const exhaustFlowNorm = engineRunning ? clamp(mafGs / 110, 0.04, 1.35) : 0;

  const trueCoreDeltaKpa = engineRunning
    ? (1.2 + faults.dpnrClogRatio * 36.0) * Math.pow(exhaustFlowNorm, 1.45)
    : 0;
  const trueDownstreamKpa = engineRunning
    ? (0.45 + 2.35 * Math.pow(exhaustFlowNorm, 1.35))
    : 0;
  const trueUpstreamKpa = trueDownstreamKpa + trueCoreDeltaKpa;

  const pipe1PulsationStrength = engineRunning
    ? clamp((1 - faults.diffPressurePipe1Clog * 0.96) * (0.45 + exhaustFlowNorm * 0.55), 0, 1)
    : 0;
  const pipe2PulsationStrength = engineRunning
    ? clamp(0.45 + exhaustFlowNorm * 0.55, 0, 1)
    : 0;

  let dpfDiffPressureKpa: number;
  if (controls.tsbHosesDisconnected) {
    dpfDiffPressureKpa = faults.diffPressureSensorOffsetKpa + Math.sin(t * 3) * 0.02;
  } else if (controls.tsbPluggedHoseRegenTest) {
    dpfDiffPressureKpa = 0.05;
  } else {
    const sensedUp = trueUpstreamKpa * (1 - faults.diffPressurePipe1Clog * 0.96);
    const sensedDown = trueDownstreamKpa;
    const rawDelta = faults.diffPressureHosesSwapped
      ? sensedDown - sensedUp
      : sensedUp - sensedDown;

    const pipe1Turbulence =
      faults.diffPressurePipe1Clog > 0.5 && engineRunning
        ? Math.sin(t * 1.9) * 0.45 - Math.max(0, Math.sin(t * 0.65)) * 0.55 * exhaustFlowNorm
        : 0;

    dpfDiffPressureKpa = rawDelta + faults.diffPressureSensorOffsetKpa + pipe1Turbulence;
  }
  dpfDiffPressureKpa = Number(clamp(dpfDiffPressureKpa, -6.0, 55.0).toFixed(3));
  // NCF288E p.1205 exact sensor voltage formula: Vp = 0.75 + 0.039 * dP
  const dpfDiffSensorVoltV = Number(clamp(0.75 + 0.039 * dpfDiffPressureKpa, 0.35, 4.85).toFixed(2));

  const fifthLeak = clamp(faults.fifthInjectorLeak ?? 0, 0, 1);
  const exhaustFuelAdditionFb = Number(
    clamp(
      1.04 + faults.fifthInjectorFault * 0.78 - fifthLeak * 0.34 + (faults.diffPressurePipe1Clog > 0.5 ? 0.22 : 0),
      0.65,
      2.1
    ).toFixed(2)
  );

  // Periodic NOx storage-reduction rich spike every ~18s sim time when warm (TI5 line 242: FIV pulses every 1-2 min even at warm idle!)
  const noxCyclePhase = t % 18;
  const noxRichSpikeActive =
    engineRunning &&
    liveCoolantC >= 70 &&
    faults.fifthInjectorFault < 0.45 &&
    noxCyclePhase >= 15.8 &&
    noxCyclePhase <= 17.4;

  const regenRequested =
    engineRunning &&
    !controls.tsbMaf3000Test &&
    (controls.tsbPluggedHoseRegenTest ||
      controls.soxSulfurRegenActive ||
      (controls.dpnrRegenActive && !isIdleOrLight));
  const diffSensorCorrupted =
    !controls.tsbPluggedHoseRegenTest &&
    (faults.diffPressurePipe1Clog > 0.45 ||
      Math.abs(faults.diffPressureSensorOffsetKpa) > 0.45 ||
      faults.diffPressureHosesSwapped ||
      dpfDiffPressureKpa < -0.15);

  const egrInhibitsRegen =
    !controls.tsbPluggedHoseRegenTest && faults.egrPassageClogRatio > 0.65;
  const fifthInjBlocksRegen = faults.fifthInjectorFault > 0.45;
  const trueCoreOverloaded = faults.dpnrClogRatio > 0.72;

  const dpfRegenAborted =
    regenRequested &&
    (diffSensorCorrupted || fifthInjBlocksRegen || trueCoreOverloaded);

  const regenActiveHealthy = regenRequested && !dpfRegenAborted;
  const fifthInjectorDosing =
    fifthLeak > 0.25 ||
    noxRichSpikeActive ||
    (regenRequested && !fifthInjBlocksRegen && (!dpfRegenAborted || Math.sin(t * 2.2) > 0.2));

  let targetB1S1 = 35;
  let targetB1S2 = 32;
  if (engineRunning) {
    const baseExhTemp = 175 + load * 265 + rpmNorm * 85;
    if (controls.soxSulfurRegenActive && !dpfRegenAborted) {
      // NCF288E Sulfur Poisoning Recovery (BaSO4 desorption): 650–700°C!
      targetB1S1 = 642;
      targetB1S2 = 682;
    } else if (controls.tsbPluggedHoseRegenTest && !fifthInjBlocksRegen && !trueCoreOverloaded) {
      targetB1S1 = 588;
      targetB1S2 = 638;
    } else if (regenActiveHealthy) {
      targetB1S1 = 582;
      targetB1S2 = 628 - (egrInhibitsRegen ? 22 : 0);
    } else if (dpfRegenAborted) {
      targetB1S1 = fifthInjBlocksRegen ? 435 : 576.4;
      targetB1S2 = fifthInjBlocksRegen ? 390 : 522.1;
    } else {
      targetB1S1 = baseExhTemp + (noxRichSpikeActive ? 22 : 0);
      targetB1S2 = baseExhTemp - 18 - faults.dpnrClogRatio * 12 + (noxRichSpikeActive ? 35 : 0);
    }
  } else {
    targetB1S1 = Math.max(20, liveCoolantC * 0.72);
    targetB1S2 = Math.max(20, liveCoolantC * 0.65);
  }

  const tempAlpha = clamp(dt * 1.8, 0, 1);
  const currentB1S1C = lerp(runtime.currentB1S1C, targetB1S1, tempAlpha);
  const currentB1S2C = lerp(runtime.currentB1S2C, targetB1S2, tempAlpha);
  const regenThermalProgress = clamp((currentB1S2C - 480) / 170, 0, 1);

  // --- 5B. LIVE MULTI-ZONE THERMAL WARM-UP PHYSICS (20°C Cold -> 82°C Thermostat -> 89°C Operating) ---
  const ambientC = 20;
  if (!paused && controls.autoWarmupEnabled && !isDynoLock) {
    if (engineRunning) {
      // Combustion heat input into engine block water jacket (faster under throttle/load/uphill + Cyl #2 head gasket blow!)
      const hgBlow = clamp(faults.headGasketCyl2Leak ?? 0, 0, 1);
      const heatRateCPerSec = 1.45 + load * 2.65 + rpmNorm * 0.85 + hgBlow * 2.25;
      // Wax thermostat opens between 81.5°C and 89.5°C -> dumps heat to front radiator & dual electric fans!
      const thermOpen = clamp((liveCoolantC - 81.5) / 8.0, 0, 1);
      const fanCoolingMult = liveCoolantC >= 88.0 ? 1.55 : 1.0;
      const radiatorRejectCPerSec = thermOpen * ((liveCoolantC - ambientC) / 68) * 3.85 * fanCoolingMult * (1 - hgBlow * 0.38);
      const passiveLossCPerSec = ((liveCoolantC - ambientC) / 70) * 0.22;
      liveCoolantC = clamp(
        liveCoolantC + (heatRateCPerSec - radiatorRejectCPerSec - passiveLossCPerSec) * dt,
        ambientC,
        108
      );
    } else {
      // Engine OFF / Stalled -> cools gradually toward 20°C ambient
      liveCoolantC = lerp(liveCoolantC, ambientC, clamp(dt * 0.06, 0, 1));
    }
  }

  const thermostatOpenPct = Number((clamp((liveCoolantC - 81.5) / 8.0, 0, 1) * 100).toFixed(0));

  // Radiator stays cool (~21-28°C) until thermostat opens at ~82°C, then hot coolant floods radiator!
  const targetRadiatorC =
    thermostatOpenPct > 2
      ? lerp(ambientC + 5, liveCoolantC - 7, thermostatOpenPct / 100)
      : ambientC + (liveCoolantC - ambientC) * 0.08;
  const currentRadiatorC = paused
    ? runtime.currentRadiatorC
    : lerp(runtime.currentRadiatorC, targetRadiatorC, clamp(dt * (thermostatOpenPct > 5 ? 1.4 : 0.35), 0, 1));

  // Engine oil lags slightly behind coolant on warm-up, then runs slightly hotter (94-106°C) under load
  const targetOilC = engineRunning ? liveCoolantC + 4 + load * 14 : liveCoolantC;
  const currentOilC = paused ? runtime.currentOilC : lerp(runtime.currentOilC, targetOilC, clamp(dt * 0.45, 0, 1));

  // Cylinder walls & piston crowns: heat rapidly on compression (560°C air peak!) & combustion
  const targetCylWallC = crankingActive
    ? Math.max(liveCoolantC + 45, 95)
    : engineRunning
    ? liveCoolantC + 65 + load * 125 + rpmNorm * 35
    : liveCoolantC;
  const currentCylWallC = paused
    ? runtime.currentCylWallC
    : lerp(runtime.currentCylWallC, targetCylWallC, clamp(dt * 2.2, 0, 1));

  // Cast exhaust manifold & VNT turbine scroll (heats fastest of all!)
  const targetExhManifoldC = engineRunning
    ? Math.max(currentB1S1C + 38 + load * 75, 225)
    : crankingActive
    ? liveCoolantC + 18
    : ambientC + (liveCoolantC - ambientC) * 0.5;
  const currentExhManifoldC = paused
    ? runtime.currentExhManifoldC
    : lerp(runtime.currentExhManifoldC, targetExhManifoldC, clamp(dt * 2.0, 0, 1));

  // Ceramic Glow Plug tip (reaches 950°C incandescent orange in ~1.2s!)
  const targetGlowTipC =
    glowPlugPowerPct > 5 ? ambientC + (glowPlugPowerPct / 100) * 935 : Math.max(ambientC, currentCylWallC);
  const currentGlowTipC = paused
    ? runtime.currentGlowTipC
    : lerp(runtime.currentGlowTipC, targetGlowTipC, clamp(dt * (glowPlugPowerPct > 5 ? 3.2 : 0.8), 0, 1));

  // Turbo compressed charge air BEFORE vs AFTER front-mount Intercooler!
  const boostRatio = Math.max(1, currentMapKpa / 101.3);
  const intakePreIcTempC = engineRunning
    ? Number((ambientC + 6 + (boostRatio - 1) * 105 + load * 14).toFixed(1))
    : ambientC;
  const intakePostIcTempC = engineRunning
    ? Number((ambientC + 3 + (intakePreIcTempC - ambientC) * 0.22).toFixed(1))
    : ambientC;

  // Disc brake rotors heat up under braking friction (0.5 * m * v * brake) and cool with airflow!
  const brakeHeatInput = Math.abs(vehicleSpeedMps) * brakePedal * 26;
  const brakeCoolingRate = 0.22 + Math.abs(vehicleSpeedMps) * 0.04;
  const currentBrakeRotorC = paused
    ? runtime.currentBrakeRotorC
    : clamp(
        runtime.currentBrakeRotorC + (brakeHeatInput - (runtime.currentBrakeRotorC - ambientC) * brakeCoolingRate) * dt,
        ambientC,
        380
      );

  // Clear Step-by-Step Startup & Operation Explanation for the User
  let startupStageLabel = '';
  if (ignitionState === 'off') {
    startupStageLabel = '0. AÇAR BAĞLI (OFF): Bütün sistemlər sönülüdür (0 RPM).';
  } else if (preheatingActive) {
    startupStageLabel = `1. QIZDIRMA ŞAMLARI: 12V Batareya → 4 keramik şamı ${Math.round(currentGlowTipC)}°C közərdir (soyuq silindri hazırlayır)...`;
  } else if (crankingActive) {
    startupStageLabel = `2. STARTER BENDİX → NAZİMÇARX: Bendix dişlisi nazimçarxa keçib dirsəkli valı və porşenləri (${Math.round(currentRpm)} RPM) fırladır → Hava 15.8:1 sıxılıb 580°C qızır + HP3 nasos ${currentRailMpa.toFixed(0)} MPa təzyiq yığır!`;
  } else if (ignitionState === 'ig_on') {
    startupStageLabel = `IG-ON (Alışma Açıq, 0 RPM): ECU aktivdir, şamlar ${Math.round(currentGlowTipC)}°C. İşə salmaq üçün START basın.`;
  } else if (stalled) {
    startupStageLabel = `SÖNDÜ (STALL): ${stallReason ?? 'Dövriyyə düşdüyü üçün yanma dayandı.'}`;
  } else if (startupFlareSec > 0.05) {
    startupStageLabel = '3. PİEZO ÖZ-ÖZÜNƏ ALIŞMA! Dizel 580°C sıxılmış havada partladı → Porşenlər valı öz gücü ilə fırladır, Starter Bendix geri çəkildi ✓';
  } else if (liveCoolantC < 81.5) {
    startupStageLabel = `4. QIZMA MƏRHƏLƏSİ (${liveCoolantC.toFixed(1)}°C): Yanma istiliyi bloku qızdırır • Termostat BAĞLIDIR (82°C-də açılacaq, Radiator sərin ${currentRadiatorC.toFixed(0)}°C) • Soyuq dövriyyə ${Math.round(currentRpm)} RPM.`;
  } else {
    startupStageLabel = `5. İŞÇİ REJİM (${liveCoolantC.toFixed(1)}°C): Termostat AÇIQ (${thermostatOpenPct}%) → Qaynar antifriz Radiatora (${currentRadiatorC.toFixed(0)}°C) dövr edir • Yanma (1-3-4-2) porşenləri fırladır.`;
  }

  const afLambdaB1S1 = !engineRunning
    ? 1.998
    : dpfRegenAborted
    ? 1.998
    : controls.soxSulfurRegenActive && regenActiveHealthy
    ? Number((1.02 + 0.14 * Math.sin(t * 2.4)).toFixed(3)) // Rich/lean sweep for SOx desorption
    : noxRichSpikeActive
    ? 0.94 // Rich spike (~AFR 13.6) reducing Ba(NO3)2 -> N2
    : regenActiveHealthy
    ? 1.18
    : Number(clamp(2.4 - load * 1.05 - faults.boostLeakRatio * 0.45, 0.95, 2.8).toFixed(3));

  let dpfPmBlockStatus: TelemetryFrame['dpfPmBlockStatus'] = 'Normal';
  if (controls.tsbPluggedHoseRegenTest && currentB1S2C > 595) {
    dpfPmBlockStatus = 'TSB Step 9B OK';
  } else if (dpfRegenAborted || faults.dpnrClogRatio > 0.55 || diffSensorCorrupted) {
    dpfPmBlockStatus = 'Block';
  } else if (controls.soxSulfurRegenActive && regenActiveHealthy) {
    dpfPmBlockStatus = 'SOx Recovery';
  } else if (regenActiveHealthy) {
    dpfPmBlockStatus = 'Regenerating';
  }

  // Coolant system pressure (0.85-1.05 bar normal; Cyl #2 MLS head gasket burn pushes combustion gases to 1.5-1.95 bar!)
  const hgCyl2 = clamp(faults.headGasketCyl2Leak ?? 0, 0, 1);
  const coolantPressureBar = Number(
    clamp(
      0.05 + clamp((liveCoolantC - 20) / 70, 0, 1) * 0.92 + (engineRunning ? hgCyl2 * (0.68 + load * 0.35 + Math.sin(t * 7.5) * 0.08) : hgCyl2 * 0.35),
      0.05,
      2.1
    ).toFixed(2)
  );

  // Tailpipe Smoke Physics: White diesel vapor (5th inj leak / TSB EG-0096T-1011) vs Black soot (boost/vac leak / EGR stuck open)
  const whiteSmokeLevel = engineRunning
    ? clamp(fifthLeak * (0.55 + load * 0.45) + (coldFactor > 0.7 && (faults.piezoUncodedOrDoubleWasher ?? 0) > 0.3 ? 0.35 : 0), 0, 1)
    : 0;
  const blackSmokeLevel = engineRunning
    ? clamp((faults.boostLeakRatio * 0.7 + vacLeak * 0.55 + faults.egrStuckOpen * 0.65 + (faults.piezoUncodedOrDoubleWasher ?? 0) * 0.3) * (0.35 + load * 0.65), 0, 1)
    : 0;
  const tailpipeSmokeType: TelemetryFrame['tailpipeSmokeType'] =
    whiteSmokeLevel >= 0.18 && whiteSmokeLevel >= blackSmokeLevel
      ? 'white_diesel'
      : blackSmokeLevel >= 0.18
      ? 'black_soot'
      : 'none';
  const tailpipeSmokeIntensity = Number(
    (tailpipeSmokeType === 'white_diesel' ? whiteSmokeLevel : tailpipeSmokeType === 'black_soot' ? blackSmokeLevel : 0).toFixed(2)
  );

  // --- 6. Per-Cylinder Combustion Quality ---
  const railFactor = engineRunning
    ? clamp(currentRailMpa / Math.max(25, targetRailPressureMpa), 0.2, 1.05)
    : 0;
  const airFactor = clamp(1 - faults.egrStuckOpen * 0.55 - faults.boostLeakRatio * 0.28 - vacLeak * 0.22, 0.25, 1);

  const cylinderCombustionQuality: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning) return 0;
    const effCompLoss = Math.max(faults.compressionLoss[i], i === 1 ? hgCyl2 * 0.65 : 0);
    const q =
      railFactor *
      airFactor *
      (1 - faults.injectorFaults[i] * 0.65) *
      (1 - effCompLoss * 0.75) *
      (1 - (faults.piezoUncodedOrDoubleWasher ?? 0) * 0.24) *
      (1 - airBubblePulse * 0.45);
    return Number(clamp(q, 0.08, 1.0).toFixed(2));
  }) as [number, number, number, number];

  // --- 7. Active DTC Evaluation ---
  const activeDtcs: ActiveDtc[] = [];

  if (chargingFaultActive) {
    activeDtcs.push({
      code: 'CHG-12.1V',
      title: 'Alternator Physical Failure (Fails RLO Active Test — No OBD DTC)',
      severity: 'critical',
      system: 'RLO Smart Charging (SE0 100A)',
      note: `${batteryVoltageV.toFixed(1)}V @ ${alternatorDutyPct}% ALT duty (IB ${batteryCurrentIbA}A). Brushes (<4.5mm) / slip ring / OAD worn.`,
    });
  }

  if (
    diffSensorCorrupted ||
    faults.dpnrClogRatio > 0.52 ||
    faults.fifthInjectorFault > 0.45
  ) {
    const p2002Note =
      faults.diffPressurePipe1Clog > 0.45
        ? 'Negative ΔP signature (TSB EG-0170T-0311-EN Pipe No.1 plug + sensor drift). Install 25706-26010 wide pipe & 89480-20030 sensor.'
        : faults.fifthInjectorFault > 0.45
        ? `5th Injector clogged (Exhaust Fuel Addition FB = ${exhaustFuelAdditionFb} > 1.4). Ream 25–30 cm port channel.`
        : 'High positive ΔP across NSR+DPNR catalyst core (soot/ash).';
    activeDtcs.push({
      code: 'P2002',
      title: 'Particulate Trap Efficiency Below Threshold (Bank 1)',
      severity: 'critical',
      system: 'D-CAT (NSR + DPNR)',
      note: p2002Note,
    });
  }

  if (faults.egrPassageClogRatio > 0.4 || faults.egrStuckOpen > 0.35) {
    activeDtcs.push({
      code: 'P0400',
      title: 'Exhaust Gas Recirculation Flow Malfunction',
      severity: 'warning',
      system: 'Dual-Valve EGR & Intake',
      note:
        faults.egrPassageClogRatio > 0.4
          ? `Linear EGR healthy (3.94V); 3 hidden intake ports clogged -> idle MAF ${mafGs.toFixed(1)} g/s (spec 2.8–5.2 g/s) & 89% throttle choke.`
          : 'EGR dual-poppet stuck open, flooding intake with exhaust gas.',
    });
  }

  if (faults.alternatorFailure > 0.55) {
    activeDtcs.push({
      code: 'B2799',
      title: 'Engine Immobiliser System (IMO A12-15 / IMI A12-16 Low-V Event)',
      severity: 'warning',
      system: 'Immobiliser / ECM',
      note: 'Secondary to 12.1V undervoltage (<9.6V cranking). Fix alternator, clear DTC, or bridge DLC3 Pin 4–13 for 30–35 min.',
    });
  }

  if (faults.boostLeakRatio > 0.3 || vacLeak > 0.35 || (faults.vntVaneStuckPosition !== null && faults.vntVaneStuckPosition < 0.35)) {
    activeDtcs.push({
      code: 'P0299',
      title: vacLeak > 0.35
        ? 'Turbo Underboost — Rear Vacuum Reservoir ("Бочонок") / E-VRV Hose Leak'
        : 'Turbocharger / Supercharger Underboost (VNT / Charge Leak)',
      severity: 'warning',
      system: 'IHI VNT & E-VRV',
      note: vacLeak > 0.35
        ? `VNT actuator vacuum collapsed to ${vntVacuumKpa} kPa (spec 42.2 kPa idle). Inspect rear vacuum tank & swollen E-VRV rubber hoses (PjgCcV9NBBM / TGoSxVU-nSk).`
        : undefined,
    });
  }

  if (fifthLeak > 0.35) {
    activeDtcs.push({
      code: 'TSB-0096T',
      title: '5th Exhaust Injector Dripping / White Diesel Smoke (EG-0096T-1011)',
      severity: 'critical',
      system: '5th Exhaust Injector & DPNR',
      note: `Unburned diesel dripping into Cyl #4 exhaust port (FB = ${exhaustFuelAdditionFb} low). Inspect 5th injector seal & apply GTS Techstream ECU update EG-0096T-1011 (MSsmkXQwO8Y).`,
    });
  }

  if (hgCyl2 > 0.35) {
    activeDtcs.push({
      code: 'GBC-CYL2',
      title: 'Cyl #2 MLS Head Gasket Burn-Through (Coolant Gas Pressurization)',
      severity: 'critical',
      system: 'Cylinder Head & Cooling',
      note: `Combustion gas pushing coolant to ${coolantPressureBar} bar with expansion-tank bubbles! Classic 2AD-FHV 200k–350k km Cyl #2 erosion — skim head & check aluminum block deck drop (ZB8mi-9ECXs / lyJqZ4c_6Ew).`,
    });
  }

  if ((faults.piezoUncodedOrDoubleWasher ?? 0) > 0.35) {
    activeDtcs.push({
      code: 'INJ-CODE',
      title: 'Uncoded 30-Digit Piezo IDs / Double 3.0mm Copper Washer Fault',
      severity: 'warning',
      system: 'Denso G2P Piezo (23670-0R040)',
      note: 'Weak low-end torque & rough trims! Code all 4 injector 30-digit compensation IDs in Techstream (GDqpOX4VV8A) and verify single 3.0mm OEM washer + milled bore seat (Tw3sUeFnCb8 / pfX6oLti6-A).',
    });
  }

  if (faults.vntVaneStuckPosition !== null && faults.vntVaneStuckPosition > 0.7) {
    activeDtcs.push({
      code: 'P0234',
      title: 'Turbocharger Overboost Condition (VNT Vanes Seized Shut)',
      severity: 'critical',
      system: 'IHI VNT & E-VRV',
    });
  }

  if (faults.railLeakRatio > 0.35) {
    activeDtcs.push({
      code: 'P0093',
      title: 'Fuel System Large Leak (Injector Return Leak-Off / PRD)',
      severity: 'critical',
      system: 'Denso Common Rail',
    });
  }

  if (faults.scvSticking > 0.45 || faults.airInFuelLine > 0.45) {
    activeDtcs.push({
      code: 'P0087',
      title: 'Fuel Rail / System Pressure Too Low / Oscillating',
      severity: 'warning',
      system: 'HP3 Pump & SCV',
    });
  }

  if (faults.fifthInjectorFault > 0.55) {
    activeDtcs.push({
      code: 'P1386',
      title: 'TOYOTA D-CAT Fuel Addition System Malfunction (80 km/h Limp)',
      severity: 'warning',
      system: '5th Exhaust Injector',
    });
  }

  const maxInjFault = Math.max(...faults.injectorFaults);
  if (maxInjFault > 0.45) {
    const cylNum = faults.injectorFaults.indexOf(maxInjFault) + 1;
    activeDtcs.push({
      code: `P020${cylNum}`,
      title: `Denso G2P Piezo Injector Trim Out of Spec (Cylinder #${cylNum})`,
      severity: 'warning',
      system: 'Denso Piezo Injectors',
    });
  }

  const maxCompLoss = Math.max(...faults.compressionLoss);
  if (maxCompLoss > 0.45) {
    const cylNum = faults.compressionLoss.indexOf(maxCompLoss) + 1;
    activeDtcs.push({
      code: `P030${cylNum}`,
      title: `Cylinder #${cylNum} Compression Loss (<2,200 kPa / Head Gasket)`,
      severity: 'warning',
      system: 'Cylinder Assembly',
    });
  }

  // --- 8. Top-Level Status Badge ---
  let statusLevel: TelemetryFrame['statusLevel'] = 'healthy';
  let statusLabel =
    ignitionState === 'off'
      ? 'AÇAR BAĞLI (OFF • 0 RPM)'
      : preheatingActive
      ? `ŞAMLAR QIZIR (${Math.round(currentGlowTipC)}°C)`
      : crankingActive
      ? `STARTER → NAZİMÇARX (${Math.round(currentRpm)} RPM)`
      : isKoeo
      ? 'IG-ON / KOEO (0 RPM)'
      : smartChargingEcoMode && activeDtcs.length === 0
      ? `RLO SMART ECO (${batteryVoltageV.toFixed(1)}V • OK)`
      : `İŞLƏK (${liveCoolantC.toFixed(0)}°C • ${Math.round(currentRpm)} RPM)`;
  if (stalled) {
    statusLevel = 'stalled';
    statusLabel = 'MÜHƏRRİK SÖNDÜ (STALL)';
  } else if (chargingFaultActive) {
    statusLevel = 'charging_alert';
    statusLabel = `ŞARJ NASAZLIĞI: ${batteryVoltageV.toFixed(1)}V`;
  } else if (activeDtcs.length > 0) {
    statusLevel = 'fault';
    statusLabel = `XƏTA AKTİV (${activeDtcs.length} DTC)`;
  }

  const nextRuntime: SimulationRuntimeState = {
    simTimeSec,
    crankAngleDeg: nextCrankAngleDeg,
    wheelAngleRad: nextWheelAngleRad,
    currentRpm,
    vehicleSpeedMps,
    ignitionState,
    preheatTimerSec,
    crankTimerSec,
    startupFlareSec,
    starterBendixEngagement,
    prevClutchEngagement: clutchEngagement,
    stallReason,
    stallShudder,
    currentCoolantC: liveCoolantC,
    lastControlTempC: controls.engineTempC,
    currentRadiatorC,
    currentOilC,
    currentCylWallC,
    currentExhManifoldC,
    currentGlowTipC,
    currentBrakeRotorC,
    currentRailMpa,
    currentB1S1C,
    currentB1S2C,
    currentMapKpa,
    currentVntPct,
    regenThermalProgress,
    stalled,
  };

  const telemetry: TelemetryFrame = {
    timestampSec: simTimeSec,
    crankAngleDeg: nextCrankAngleDeg,
    rpm: Math.round(currentRpm),
    stalled,
    ignitionState,
    crankingActive,
    calculatedLoadPct: Number(calculatedLoadPct.toFixed(1)),
    engineTorqueNm: Math.round(engineTorqueNm),
    clutchSlipPct: Math.round(clutchSlipPct),
    stallReason,
    stallShudder: Number(stallShudder.toFixed(2)),
    startupStageLabel,
    starterBendixEngagement: Number(starterBendixEngagement.toFixed(3)),
    starterCurrentA,
    thermostatOpenPct,
    radiatorTempC: Number(currentRadiatorC.toFixed(1)),
    oilTempC: Number(currentOilC.toFixed(1)),
    cylinderWallTempC: Number(currentCylWallC.toFixed(1)),
    exhaustManifoldTempC: Number(currentExhManifoldC.toFixed(1)),
    intakePreIcTempC,
    intakePostIcTempC,
    glowPlugTipTempC: Math.round(currentGlowTipC),
    brakeRotorTempC: Math.round(currentBrakeRotorC),
    batteryVoltageV,
    rloTargetVoltageV: Number(rloTargetVoltageV.toFixed(2)),
    alternatorDutyPct,
    batteryCurrentIbA,
    smartChargingEcoMode,
    chargingFaultActive,
    piezoQuietIdleIdloActive,
    coolantTempC: Number(liveCoolantC.toFixed(1)),
    mafGs: Number(mafGs.toFixed(2)),
    mapKpa: Number(currentMapKpa.toFixed(1)),
    targetRailPressureMpa: Number(targetRailPressureMpa.toFixed(1)),
    actualRailPressureMpa: Number(currentRailMpa.toFixed(1)),
    targetScvCurrentMa: Math.round(targetScvCurrentMa),
    injectorCorrections,
    targetEgrPct: Number(targetEgrPct.toFixed(1)),
    actualEgrFlowPct: Number(actualEgrFlowPct.toFixed(1)),
    egrLiftSensorVoltPct,
    egrCloseLrnValV,
    actualThrottlePct: Number(actualThrottlePct.toFixed(1)),
    vntVanePct: Number(currentVntPct.toFixed(1)),
    vntVacuumKpa,
    dpfDiffPressureKpa,
    dpfDiffSensorVoltV,
    dpfUpstreamKpa: Number(trueUpstreamKpa.toFixed(2)),
    dpfDownstreamKpa: Number(trueDownstreamKpa.toFixed(2)),
    exhaustTempB1S1C: Number(currentB1S1C.toFixed(1)),
    exhaustTempB1S2C: Number(currentB1S2C.toFixed(1)),
    afLambdaB1S1,
    exhaustFuelAdditionFb,
    fifthInjectorDosing,
    noxRichSpikeActive,
    dpfPmBlockStatus,
    dpfRegenAborted,
    pipe1PulsationStrength,
    pipe2PulsationStrength,
    glowPlugPowerPct,
    tsbMaf3000Status,
    selectedGear: controls.selectedGear ?? 0,
    gearLabel: drivetrain.gearLabel,
    activeOutputShaft: drivetrain.activeOutputShaft,
    gearOverallRatio: drivetrain.overallRatio,
    wheelRpm: drivetrain.wheelRpm,
    vehicleSpeedKmh: drivetrain.vehicleSpeedKmh,
    cylinderCombustionQuality,
    injectorLeakOffMlMin,
    coolantPressureBar,
    tailpipeSmokeType,
    tailpipeSmokeIntensity,
    prdLeakMlMin,
    activeDtcs,
    statusLevel,
    statusLabel,
  };

  return { nextRuntime, telemetry };
}
