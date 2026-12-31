import type {
  ActiveDtc,
  DamageEvent,
  DamagePartId,
  DamageSeverity,
  DamageTelemetry,
  EngineControls,
  FaultState,
  GearSelection,
  IgnitionState,
  OpenWorldTelemetry,
  PerformanceDynoTelemetry,
  SteeringTelemetry,
  TelemetryFrame,
  TractionAndCruiseTelemetry,
  TripAndFuelTelemetry,
  WorldMode,
} from './types';
import { EA60_GEARS, TIRE_CIRCUMFERENCE_M, computeDrivetrainKinematics } from './kinematics';
import {
  createInitialOpenWorldState,
  stepOpenWorldVehicle,
  type OpenWorldPhysicsState,
} from './worldVehiclePhysics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/** Authentic 2AD-FHV (2.2 D-CAT 177 PS / 130 kW @ 3600 RPM, 400 Nm @ 2000–2600 RPM) DIN NET flywheel torque curve */
function eval2ADMaxTorqueNm(rpm: number): number {
  if (rpm < 400) return 110;
  if (rpm < 800) return lerp(110, 195, (rpm - 400) / 400);
  if (rpm < 1400) return lerp(195, 305, (rpm - 800) / 600);
  if (rpm < 2000) return lerp(305, 400, (rpm - 1400) / 600);
  if (rpm < 2600) return 400; // Iconic flat 400 Nm D-CAT torque plateau!
  if (rpm < 3600) return lerp(400, 345, (rpm - 2600) / 1000); // 130 kW / 177 PS @ 3,600 RPM
  if (rpm < 4400) return lerp(345, 255, (rpm - 3600) / 800);
  if (rpm < 4750) return lerp(255, 0, (rpm - 4400) / 350); // Diesel governor fuel cut ~4,750 RPM
  return 0;
}

/** Realistic off-throttle diesel compression & pumping engine-braking torque (Nm, negative) */
function eval2ADEngineBrakeNm(rpm: number, electricalLoadOn: boolean): number {
  return -(18 + (rpm / 1000) * 14 + (electricalLoadOn ? 5 : 0));
}

export interface SimulationRuntimeState {
  simTimeSec: number;
  crankAngleDeg: number;
  wheelAngleRad: number;
  frontWheelAngleRad: number;
  leftFrontWheelAngleRad: number;
  rightFrontWheelAngleRad: number;
  diffSpiderAngleRad: number;
  frontWheelExtraRpm: number;
  currentSteeringInput: number;
  roadLateralDriftM: number;
  smoothedLatAccelMps2: number;
  flSuspCompMm: number;
  frSuspCompMm: number;
  rlSuspCompMm: number;
  rrSuspCompMm: number;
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
  // Live Chassis Suspension & Road Kinematics
  roadTravelM: number;
  smoothedAccelMps2: number;
  frontSuspCompMm: number;
  rearSuspCompMm: number;
  // Mechanical Damage & Failure State (100 = brand new, 0 = destroyed)
  valvetrainHealth: number;
  gearboxHealth: number;
  clutchHealth: number;
  headGasketHealth: number;
  turboHealth: number;
  brakesHealth: number;
  clutchTempC: number;
  peakOverRevRpm: number;
  prevGear: GearSelection;
  prevIgnitionState: IgnitionState;
  damageEventSeq: number;
  damageCooldowns: Record<string, number>;
  lastDamageEvent: DamageEvent | null;
  damageEventLog: DamageEvent[];
  // Trip Computer & 60L Diesel Tank State
  fuelTankLiters: number;
  tripDistanceKm: number;
  tripVirtualDistKm: number;
  tripVirtualFuelL: number;
  // Cruise Control PI Integrator
  cruiseIntegral: number;
  // Automatic Drag / Elasticity / Braking Performance Box State
  accelArmed: boolean;
  accelRunning: boolean;
  accelTimerSec: number;
  accelDistM: number;
  zeroTo60Sec: number | null;
  zeroTo100Sec: number | null;
  zeroTo160Sec: number | null;
  quarterMileSec: number | null;
  quarterMileTrapKmh: number | null;
  elastArmed: boolean;
  elastRunning: boolean;
  elastTimerSec: number;
  eightyTo120Sec: number | null;
  brakeTestArmed: boolean;
  brakeTestRunning: boolean;
  brakeTestTimerSec: number;
  brakeTestDistM: number;
  hundredToZeroSec: number | null;
  hundredToZeroMeters: number | null;
  // Open-World 4-Wheel Rigid-Body Proving Ground State
  openWorld: OpenWorldPhysicsState;
}

export function createInitialRuntimeState(): SimulationRuntimeState {
  return {
    simTimeSec: 0,
    crankAngleDeg: 0,
    wheelAngleRad: 0,
    frontWheelAngleRad: 0,
    leftFrontWheelAngleRad: 0,
    rightFrontWheelAngleRad: 0,
    diffSpiderAngleRad: 0,
    frontWheelExtraRpm: 0,
    currentSteeringInput: 0,
    roadLateralDriftM: 0,
    smoothedLatAccelMps2: 0,
    flSuspCompMm: 0,
    frSuspCompMm: 0,
    rlSuspCompMm: 0,
    rrSuspCompMm: 0,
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
    roadTravelM: 0,
    smoothedAccelMps2: 0,
    frontSuspCompMm: 0,
    rearSuspCompMm: 0,
    valvetrainHealth: 100,
    gearboxHealth: 100,
    clutchHealth: 100,
    headGasketHealth: 100,
    turboHealth: 100,
    brakesHealth: 100,
    clutchTempC: 28,
    peakOverRevRpm: 0,
    prevGear: 0,
    prevIgnitionState: 'running',
    damageEventSeq: 0,
    damageCooldowns: {},
    lastDamageEvent: null,
    damageEventLog: [],
    fuelTankLiters: 48.0,
    tripDistanceKm: 0,
    tripVirtualDistKm: 2.0,
    tripVirtualFuelL: 0.136, // Starts at realistic 6.8 L/100km mixed baseline
    cruiseIntegral: 0,
    accelArmed: true,
    accelRunning: false,
    accelTimerSec: 0,
    accelDistM: 0,
    zeroTo60Sec: null,
    zeroTo100Sec: null,
    zeroTo160Sec: null,
    quarterMileSec: null,
    quarterMileTrapKmh: null,
    elastArmed: true,
    elastRunning: false,
    elastTimerSec: 0,
    eightyTo120Sec: null,
    brakeTestArmed: false,
    brakeTestRunning: false,
    brakeTestTimerSec: 0,
    brakeTestDistM: 0,
    hundredToZeroSec: null,
    hundredToZeroMeters: null,
    openWorld: createInitialOpenWorldState(0, 0, 0),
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
  paused: boolean,
  worldMode: WorldMode = 'lab_stand'
): { nextRuntime: SimulationRuntimeState; telemetry: TelemetryFrame } {
  const dt = clamp(dtSec, 0.001, 0.05);
  const simTimeSec = runtime.simTimeSec + (paused ? 0 : dt);
  const t = simTimeSec;

  const isDynoLock =
    controls.driveMode === 'dyno_lock' ||
    controls.tsbMaf3000Test ||
    controls.tsbPluggedHoseRegenTest ||
    controls.soxSulfurRegenActive;
  const isOpenWorld = worldMode === 'open_world' && !isDynoLock;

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

  // --- DAMAGE SYSTEM STATE ---
  const damageEnabled = controls.damageEnabled !== false && !isDynoLock;
  let valvetrainHealth = runtime.valvetrainHealth;
  let gearboxHealth = runtime.gearboxHealth;
  let clutchHealth = runtime.clutchHealth;
  let headGasketHealth = runtime.headGasketHealth;
  let turboHealth = runtime.turboHealth;
  let brakesHealth = runtime.brakesHealth;
  let clutchTempC = runtime.clutchTempC;
  let peakOverRevRpm = runtime.peakOverRevRpm;
  let damageEventSeq = runtime.damageEventSeq;
  const damageCooldowns: Record<string, number> = { ...runtime.damageCooldowns };
  let lastDamageEvent: DamageEvent | null = runtime.lastDamageEvent;
  let damageEventLog: DamageEvent[] = runtime.damageEventLog;

  const pushDamageEvent = (
    key: string,
    cooldownSec: number,
    part: DamagePartId,
    title: string,
    detail: string,
    severity: DamageSeverity,
    damageDeltaPct: number
  ) => {
    const lastTs = damageCooldowns[key] ?? -999;
    if (simTimeSec - lastTs < cooldownSec && severity !== 'destroyed') return;
    damageCooldowns[key] = simTimeSec;
    damageEventSeq += 1;
    const ev: DamageEvent = {
      id: damageEventSeq,
      part,
      title,
      detail,
      severity,
      damageDeltaPct: Number(damageDeltaPct.toFixed(1)),
      timestampSec: Number(simTimeSec.toFixed(1)),
    };
    lastDamageEvent = ev;
    damageEventLog = [ev, ...damageEventLog].slice(0, 12);
  };

  let engineDestroyed = damageEnabled && (valvetrainHealth <= 0 || headGasketHealth <= 0);
  let gearboxDestroyed = damageEnabled && gearboxHealth <= 0;
  let clutchDestroyed = damageEnabled && clutchHealth <= 0;
  let fuelTankLiters = runtime.fuelTankLiters;
  const outOfFuel = fuelTankLiters <= 0.01 && !isDynoLock;

  // Toyota Avensis T25 C1201 Logic: Any major Engine DTC disables VSC, TRC & Cruise Control automatically!
  const c1201VscTrcDisabled =
    faults.diffPressurePipe1Clog > 0.45 ||
    Math.abs(faults.diffPressureSensorOffsetKpa) > 0.45 ||
    faults.dpnrClogRatio > 0.52 ||
    faults.egrPassageClogRatio > 0.4 ||
    faults.egrStuckOpen > 0.35 ||
    faults.boostLeakRatio > 0.3 ||
    (faults.vacuumLeakRatio ?? 0) > 0.35 ||
    faults.railLeakRatio > 0.35 ||
    faults.scvSticking > 0.45 ||
    faults.fifthInjectorFault > 0.45;

  const roadSurface = controls.roadSurface ?? 'dry';
  const baseWeatherMu = roadSurface === 'snow' ? 0.24 : roadSurface === 'wet' ? 0.62 : 0.96;
  const surfaceMu = isOpenWorld ? Math.min(baseWeatherMu, runtime.openWorld.lastEffectiveMu) : baseWeatherMu;
  const trcSwitchOn = controls.trcEnabled !== false;
  const trcEffectiveActive = trcSwitchOn && !c1201VscTrcDisabled;
  let wheelSlipPct = 0;
  let frontWheelExtraRpm = runtime.frontWheelExtraRpm;
  let trcIntervening = false;
  let absIntervening = false;
  let cruiseActiveNow = false;
  let cruiseThrottlePct = 0;
  let cruiseIntegral = runtime.cruiseIntegral;

  // Handle key transitions
  if (isKeyOff) {
    // Hot turbo shutdown check (turning ignition OFF while exhaust manifold > 460°C cooks bearing oil!)
    if (damageEnabled && runtime.prevIgnitionState === 'running' && runtime.currentExhManifoldC > 460) {
      const dmg = clamp((runtime.currentExhManifoldC - 440) * 0.08, 6, 22);
      turboHealth = clamp(turboHealth - dmg, 0, 100);
      pushDamageEvent(
        'hot_turbo_off',
        2.5,
        'turbo',
        'Qaynar Turbo Söndürüldü!',
        `Egzoz ${Math.round(runtime.currentExhManifoldC)}°C ikən mühərriki söndürdün — turbo milində yağ yandı (-${dmg.toFixed(0)}%).`,
        turboHealth <= 0 ? 'destroyed' : 'critical',
        dmg
      );
    }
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
    if (outOfFuel) {
      ignitionState = 'stalled';
      stallReason = '⛽ Yanacaq çəni boşdur (0.0 L)! Ayarlardan 60L dizel doldurun.';
      stallShudder = 0.55;
      preheatTimerSec = 0;
      crankTimerSec = 0;
    } else if (engineDestroyed) {
      ignitionState = 'stalled';
      stallReason =
        valvetrainHealth <= 0
          ? 'Mühərrik dağılıb (Money Shift — klapan/şatun əyilib)! Təmir etmədən işə düşməz.'
          : 'Başlıq araqatı yanıb / mühərrik sıxılıb! Təmir etmədən işə düşməz.';
      stallShudder = 0.65;
      preheatTimerSec = 0;
      crankTimerSec = 0;
    } else if (ignitionState !== 'running' && ignitionState !== 'glow_preheat' && ignitionState !== 'cranking') {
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

  // --- GEAR SHIFT ABUSE DETECTION (EA60 Synchro Grind & Reverse-at-Speed!) ---
  if (damageEnabled && !paused && gear !== runtime.prevGear && gear !== 0) {
    const prevSpec = EA60_GEARS[runtime.prevGear] ?? EA60_GEARS[0];
    const oppositeDirectionShift =
      (gear === -1 && vehicleSpeedMps > 1.7) || (gear > 0 && vehicleSpeedMps < -1.7);

    if (oppositeDirectionShift) {
      const speedKmh = Math.abs(vehicleSpeedMps) * 3.6;
      const clutchMult = clutchPedal < 0.45 ? 1.35 : 0.9;
      const dmg = clamp((16 + speedKmh * 0.72) * clutchMult, 18, 70);
      gearboxHealth = clamp(gearboxHealth - dmg, 0, 100);
      gearboxDestroyed = gearboxHealth <= 0;
      stallShudder = 1.0;
      pushDamageEvent(
        'reverse_crash',
        0.4,
        'gearbox',
        gearboxDestroyed ? 'EA60 Şanzıman Dağıldı!' : 'Hərəkətdə Əks Ötürmə!',
        `${speedKmh.toFixed(0)} km/h sürətdə ${prevSpec.label}→${gearSpec.label} keçidi dişliləri qırdı (-${dmg.toFixed(0)}%).`,
        gearboxDestroyed ? 'destroyed' : 'critical',
        dmg
      );
    } else if (clutchPedal < 0.45 && (currentRpm > 300 || Math.abs(vehicleSpeedMps) > 1.0)) {
      const expectedRpm = Math.abs((vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60 * signedOverallRatio);
      const mismatch = Math.abs(currentRpm - expectedRpm);
      const dmg = clamp(6 + mismatch / 320, 6, 20);
      gearboxHealth = clamp(gearboxHealth - dmg, 0, 100);
      gearboxDestroyed = gearboxHealth <= 0;
      stallShudder = Math.max(stallShudder, 0.58);
      pushDamageEvent(
        'no_clutch_shift',
        0.35,
        'gearbox',
        gearboxDestroyed ? 'EA60 Sinxronizator Dağıldı!' : 'Muftasız Ötürmə (Cırılma)!',
        `Muftanı basmadan ${prevSpec.label}→${gearSpec.label} atdın — EA60 sinxronizatoru zərər gördü (-${dmg.toFixed(0)}%).`,
        gearboxDestroyed ? 'destroyed' : 'warning',
        dmg
      );
    }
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

  const driverThrottle = controls.tsbMaf3000Test ? 0.06 : clamp(controls.throttle, 0, 1);
  const handbrakeActive = Boolean(controls.handbrake);
  const brakePedal = clamp(
    Math.max(controls.brakePedalPct ?? 0, handbrakeActive && Math.abs(vehicleSpeedMps) < 1.2 ? 0.65 : 0),
    0,
    1
  );
  const activeRoadGradePct = isOpenWorld
    ? clamp(runtime.openWorld.lastTerrainGradePct, -24, 24)
    : clamp(controls.roadGradePct ?? 0, -12, 18);
  const roadGradeRad = Math.atan(activeRoadGradePct / 100);

  // Toyota T25 Cruise Control PI Regulator (operates >=38 km/h in gears 3..6, cancels on Brake/Clutch/C1201!)
  const speedKmhPre = Math.abs(vehicleSpeedMps) * 3.6;
  const cruisePermitted =
    Boolean(controls.cruiseActive) &&
    !isDynoLock &&
    !c1201VscTrcDisabled &&
    !outOfFuel &&
    ignitionState === 'running' &&
    gear >= 3 &&
    clutchPedal < 0.18 &&
    brakePedal < 0.04 &&
    speedKmhPre >= 36;

  if (cruisePermitted) {
    cruiseActiveNow = true;
    const targetKmh = clamp(controls.cruiseTargetKmh ?? 90, 40, 200);
    const errKmh = targetKmh - speedKmhPre;
    if (!paused) {
      cruiseIntegral = clamp(cruiseIntegral + errKmh * dt * 0.028, -0.15, 0.88);
    }
    const piOut = clamp(0.14 + errKmh * 0.055 + cruiseIntegral + Math.max(0, activeRoadGradePct) * 0.025, 0, 0.96);
    cruiseThrottlePct = Math.round(piOut * 100);
  } else {
    cruiseIntegral = 0;
  }

  const effectiveThrottle = cruiseActiveNow
    ? Math.max(driverThrottle, cruiseThrottlePct / 100)
    : driverThrottle;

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
    // --- REALISTIC 2AD-FHV + EA60 6MT COUPLED DRIVETRAIN PHYSICS (Factory 177 PS / 400 Nm, 0–100 ~8.6s, Top ~220 km/h) ---
    // 1. Fault + Mechanical Damage health multiplier
    const dmgTorqueMult = damageEnabled
      ? lerp(0.32, 1.0, valvetrainHealth / 100) *
        lerp(0.45, 1.0, headGasketHealth / 100) *
        lerp(0.58, 1.0, turboHealth / 100)
      : 1.0;
    const healthTorqueMult =
      (1 - faults.dpnrClogRatio * 0.35) *
      (1 - faults.boostLeakRatio * 0.28) *
      (1 - avgCompLoss * 0.45) *
      (1 - faults.railLeakRatio * 0.6) *
      dmgTorqueMult;

    // 2. ECU Idle Speed Controller (ISC) adds smooth fuel below target idle so engine holds ~800 RPM cleanly
    const targetIdle = minIdleRpm + (startupFlareSec > 0 ? startupFlareSec * 320 : 0);
    const idleError = targetIdle - currentRpm;
    const iscFuelDemand = currentRpm < targetIdle + 140 ? clamp(0.06 + idleError * 0.0014, 0.0, 0.36) : 0;
    const governorCut = currentRpm > 4550 ? clamp((4750 - currentRpm) / 200, 0, 1) : 1;
    const totalFuelDemand = clamp(Math.max(effectiveThrottle, iscFuelDemand) * governorCut, 0, 1);

    // Mild realistic turbo boost spool coupling (instant low-end diesel grunt + full 400 Nm as boost builds)
    const boostBuildNorm = clamp((runtime.currentMapKpa - 101.3) / 95, 0, 1);
    const turboSpoolMult = currentRpm < 1500 ? 0.86 + 0.14 * boostBuildNorm : 0.78 + 0.22 * boostBuildNorm;

    // DIN NET flywheel torque curve already includes internal friction at full load;
    // blend cleanly between engine braking (at 0% fuel) and DIN NET torque (at 100% fuel)!
    const maxNetTorqueAtRpm = eval2ADMaxTorqueNm(currentRpm) * healthTorqueMult * turboSpoolMult;
    const engineBrakeTorqueNm = eval2ADEngineBrakeNm(currentRpm, controls.electricalLoadOn);
    const faultDisturbNm = scvOsc * 28 - airBubblePulse * 48;
    const netEngineTorqueNm =
      lerp(engineBrakeTorqueNm, maxNetTorqueAtRpm, totalFuelDemand) + faultDisturbNm;
    engineTorqueNm = Math.max(0, netEngineTorqueNm);

    // 3. Vehicle longitudinal forces & Weather-Dependent Tire Grip (Dry μ=0.85, Wet μ=0.49, Snow/Ice μ=0.21)
    const vehicleMassKg = 1620;
    const engineInertiaKgM2 = 0.28; // Crankshaft + pistons + LuK DMF flywheel
    const drivetrainEff = 0.89 * (damageEnabled ? lerp(0.75, 1.0, gearboxHealth / 100) : 1.0);
    const tireRadiusM = TIRE_CIRCUMFERENCE_M / (2 * Math.PI); // 0.316 m

    // Dynamic Front-Axle Normal Force (shifts rearward on uphill/acceleration -> real FWD traction loss!)
    const approxNormalN = vehicleMassKg * 9.81 * Math.cos(roadGradeRad);
    const approxGradeShiftN = vehicleMassKg * 9.81 * Math.sin(roadGradeRad) * (0.56 / 2.7);
    const approxAccelShiftN = vehicleMassKg * runtime.smoothedAccelMps2 * (0.56 / 2.7);
    const dynFrontNormalN = clamp(approxNormalN * 0.61 - approxGradeShiftN - approxAccelShiftN, 1800, 13800);
    const maxTireTractionN = dynFrontNormalN * surfaceMu;

    const vAbs = Math.abs(vehicleSpeedMps);
    const vSign = vehicleSpeedMps >= 0 ? 1 : -1;
    const rollingCrr = roadSurface === 'snow' ? 0.018 : roadSurface === 'wet' ? 0.0135 : 0.012;
    const steerScrubCrr = Math.abs(runtime.currentSteeringInput ?? 0) * 0.012;
    const rollingForceN = vAbs > 0.02 ? vSign * (vehicleMassKg * 9.81 * (rollingCrr + steerScrubCrr)) : 0;
    const aeroForceN = vSign * 0.5 * 1.225 * 0.685 * vAbs * vAbs;
    const gradeForceN = vehicleMassKg * 9.81 * Math.sin(roadGradeRad);

    // Brake Fade + 4-Wheel ABS Road Grip Limit! (Avensis T25 295mm ventilated discs: 100–0 dry ~38.5 m)
    const liveBrakeFadeRatio = damageEnabled ? clamp((runtime.currentBrakeRotorC - 305) / 140, 0, 0.55) : 0;
    const brakeHealthMult = damageEnabled ? lerp(0.45, 1.0, brakesHealth / 100) : 1.0;
    const effectiveBrakeMaxN = 16800 * (1 - liveBrakeFadeRatio) * brakeHealthMult;
    const requestedBrakeN = brakePedal * effectiveBrakeMaxN;
    const maxRoadBrakeGripN = approxNormalN * surfaceMu * 1.05;
    let appliedBrakeMagN = requestedBrakeN;
    if (vAbs > 1.2 && brakePedal > 0.08 && requestedBrakeN > maxRoadBrakeGripN) {
      absIntervening = true;
      const absPulse = 0.92 + 0.07 * Math.sin(t * 88); // 14 Hz Bosch/Toyota ABS hydraulic modulation!
      appliedBrakeMagN = maxRoadBrakeGripN * absPulse;
      stallShudder = Math.max(stallShudder, 0.22);
      if (cruiseActiveNow) cruiseActiveNow = false;
    }
    const brakeForceN = vAbs > 0.02 ? vSign * appliedBrakeMagN : 0;

    if (outOfFuel) {
      ignitionState = 'stalled';
      stallReason = '⛽ Yanacaq bitdi (0.0 L)! Mühərrik dayandı.';
      stallShudder = 0.7;
      currentRpm = Math.min(currentRpm, 180);
    } else if (!inGear || clutchEngagement < 0.03 || gearboxDestroyed) {
      // --- NEUTRAL, CLUTCH DISENGAGED, OR DESTROYED GEARBOX: Engine revs freely! ---
      frontWheelExtraRpm = lerp(frontWheelExtraRpm, 0, clamp(dt * 8, 0, 1));
      const freeRevTarget = clamp(
        targetIdle + Math.pow(effectiveThrottle, 0.88) * (4650 - targetIdle) + scvOsc * 140 - airBubblePulse * 210,
        420,
        4700
      );
      const revRate = freeRevTarget > currentRpm ? 4.8 : 2.6;
      currentRpm = lerp(runtime.currentRpm, freeRevTarget, clamp(dt * revRate, 0, 1));

      // Vehicle coasts freely with rolling + aero + grade + brake forces
      const netRoadForceN = -(rollingForceN + aeroForceN + gradeForceN + brakeForceN);
      const nextV = vehicleSpeedMps + (netRoadForceN / vehicleMassKg) * dt;
      vehicleSpeedMps = brakePedal > 0.05 && Math.sign(nextV) !== Math.sign(vehicleSpeedMps) ? 0 : nextV;
      if (Math.abs(vehicleSpeedMps) < 0.04 && Math.abs(activeRoadGradePct) < 0.5) {
        vehicleSpeedMps = 0;
      }

      clutchSlipPct = inGear ? 100 : 0;
      const revAccelLoad = clamp((freeRevTarget - currentRpm) / 900, 0, 1) * 28;
      calculatedLoadPct = clamp(12 + effectiveThrottle * 20 + revAccelLoad, 8, 48);
    } else {
      // --- IN GEAR WITH CLUTCH ENGAGING / LOCKED: True Rigid-Body Coupled Drivetrain + FWD Wheelspin/TRC! ---
      const wheelRpmFromCar = (vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60;
      const transMatchedEngineRpm = wheelRpmFromCar * signedOverallRatio;
      const rpmSlip = currentRpm - transMatchedEngineRpm;

      // LuK SAC 240 mm diesel clutch max holding torque ~480 Nm (degrades realistically as clutch burns!)
      const clutchWearMult = damageEnabled ? lerp(0.12, 1.0, clutchHealth / 100) : 1.0;
      const maxClutchTorqueNm = 480 * clutchWearMult * Math.pow(clutchEngagement, 1.35);
      const clutchLocked =
        !clutchDestroyed &&
        clutchEngagement >= 0.85 &&
        Math.abs(rpmSlip) < 180 &&
        Math.abs(netEngineTorqueNm) <= maxClutchTorqueNm;

      const resistForceN = rollingForceN + aeroForceN + gradeForceN + brakeForceN;
      let transferredTorqueNm: number;

      // Helper applying FWD Tire Grip limit, TRC intervention, or real Wheelspin flare!
      const resolveTireTraction = (rawDriveN: number): number => {
        if (Math.abs(rawDriveN) <= maxTireTractionN || effectiveThrottle < 0.06) {
          frontWheelExtraRpm = lerp(frontWheelExtraRpm, 0, clamp(dt * 9, 0, 1));
          wheelSlipPct = Math.round(clamp((frontWheelExtraRpm / Math.max(80, Math.abs(wheelRpmFromCar) + frontWheelExtraRpm)) * 100, 0, 100));
          return rawDriveN;
        }
        const dirSign = Math.sign(rawDriveN);
        if (trcEffectiveActive) {
          // Toyota TRC intervenes: trims fuel & pulses front brake to keep tire at ~6% peak-grip slip!
          trcIntervening = true;
          if (cruiseActiveNow) cruiseActiveNow = false;
          frontWheelExtraRpm = lerp(frontWheelExtraRpm, 18, clamp(dt * 10, 0, 1));
          wheelSlipPct = 6 + Math.round(Math.abs(Math.sin(t * 24)) * 3);
          return dirSign * maxTireTractionN * 0.95;
        } else {
          // TRC OFF (manual button OR disabled by C1201 fault!): Front tires break loose & spin!
          const excessRatio = (Math.abs(rawDriveN) - maxTireTractionN) / Math.max(400, maxTireTractionN);
          const targetSpinRpm = clamp(excessRatio * 460, 35, 1150);
          frontWheelExtraRpm = lerp(frontWheelExtraRpm, targetSpinRpm, clamp(dt * 7.5, 0, 1));
          wheelSlipPct = Math.round(
            clamp((frontWheelExtraRpm / Math.max(60, Math.abs(wheelRpmFromCar) + frontWheelExtraRpm)) * 100, 8, 100)
          );
          // Kinetic sliding tire friction is ~22% lower than static peak grip!
          return dirSign * maxTireTractionN * 0.78;
        }
      };

      if (clutchLocked) {
        // ZERO CLUTCH SLIP RIGID COUPLING
        transferredTorqueNm = netEngineTorqueNm;
        const absG = Math.abs(signedOverallRatio);
        const effMassKg = vehicleMassKg + engineInertiaKgM2 * Math.pow(absG / tireRadiusM, 2);
        const rawDriveForceN = (netEngineTorqueNm * signedOverallRatio * drivetrainEff) / tireRadiusM;
        const driveForceN = resolveTireTraction(rawDriveForceN);
        if (trcIntervening) {
          engineTorqueNm = Math.round(engineTorqueNm * clamp(maxTireTractionN / Math.max(1, Math.abs(rawDriveForceN)), 0.25, 0.95));
        }
        const netCarForceN = driveForceN - resistForceN;
        const nextV = vehicleSpeedMps + (netCarForceN / effMassKg) * dt;

        if (brakePedal > 0.1 && Math.abs(vehicleSpeedMps) < 0.35 && Math.abs(driveForceN) < appliedBrakeMagN) {
          vehicleSpeedMps = 0;
        } else {
          vehicleSpeedMps = clamp(nextV, -16, 72);
        }

        // Wheels dictate crank RPM (+ wheelspin flare if front tires are spinning without TRC!)
        const lockedRpm = ((vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60) * signedOverallRatio;
        const spinEngineFlare = !trcEffectiveActive && frontWheelExtraRpm > 5
          ? Math.min(4620 - Math.max(0, lockedRpm), frontWheelExtraRpm * absG * 0.42)
          : 0;
        currentRpm = clamp(lockedRpm + Math.max(0, spinEngineFlare), 0, 9500);
        clutchSlipPct = 0;
      } else {
        // ACTIVE CLUTCH SLIP (Launch / Gear Shift / Money-Shift Spin-Up / Burnt Clutch Slip)
        transferredTorqueNm = clamp(rpmSlip * 2.4 * clutchEngagement, -maxClutchTorqueNm, maxClutchTorqueNm);
        const rawDriveForceN = (transferredTorqueNm * signedOverallRatio * drivetrainEff) / tireRadiusM;
        const driveForceN = resolveTireTraction(rawDriveForceN);
        const netCarForceN = driveForceN - resistForceN;
        const nextV = vehicleSpeedMps + (netCarForceN / vehicleMassKg) * dt;

        if (brakePedal > 0.1 && Math.abs(vehicleSpeedMps) < 0.35 && Math.abs(driveForceN) < appliedBrakeMagN) {
          vehicleSpeedMps = 0;
        } else {
          vehicleSpeedMps = clamp(nextV, -16, 72);
        }

        const crankAccelRpmPerSec = ((netEngineTorqueNm - transferredTorqueNm) / engineInertiaKgM2) * (30 / Math.PI);
        // Upper cap allows mechanical over-rev up to 9,500 RPM during a Money Shift (wheels driving crank!)
        const maxAllowedRpm = Math.max(4750, transMatchedEngineRpm + 200);
        currentRpm = clamp(currentRpm + crankAccelRpmPerSec * dt, 0, Math.min(9500, maxAllowedRpm));
        clutchSlipPct = clamp((Math.abs(rpmSlip) / Math.max(400, currentRpm)) * 100 * (1 - clutchEngagement * 0.45), 0, 100);

        // Real LuK SAC Clutch Thermal Dissipation: P_slip = |T * Δω| (Watts)
        if (damageEnabled && !paused && Math.abs(rpmSlip) > 120) {
          const slipWatts = Math.abs(transferredTorqueNm) * Math.abs(rpmSlip) * (Math.PI / 30);
          clutchTempC = clamp(clutchTempC + (slipWatts / 2000) * dt, 25, 520);
        }
      }

      // Realistic ECU Calculated Load in gear: combines throttle, engine torque & hill resistance!
      const lugFactor = currentRpm < 1400 && effectiveThrottle > 0.25 ? 20 : 0;
      const gradeLoad = Math.max(0, activeRoadGradePct) * 2.0;
      calculatedLoadPct = clamp(
        10 + totalFuelDemand * 82 + (Math.max(0, transferredTorqueNm) / 400) * 14 + lugFactor + gradeLoad,
        8,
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

    // === CONTINUOUS MECHANICAL DAMAGE EVALUATION ===
    if (damageEnabled && !paused) {
      // A) MONEY SHIFT & MECHANICAL OVER-REV (>4,850 RPM!)
      if (currentRpm > peakOverRevRpm) {
        peakOverRevRpm = Math.round(currentRpm);
      }
      if (currentRpm > 4850) {
        const isMoneyShift = currentRpm >= 5250;
        const overRpm = currentRpm - 4850;
        const dmgRate = isMoneyShift
          ? 28 + Math.pow((currentRpm - 5200) / 350, 1.55) * 42
          : (overRpm / 400) * 14;
        const dmgStep = dmgRate * dt;
        valvetrainHealth = clamp(valvetrainHealth - dmgStep, 0, 100);
        stallShudder = Math.max(stallShudder, isMoneyShift ? 1.0 : 0.65);

        if (valvetrainHealth <= 0) {
          engineDestroyed = true;
          ignitionState = 'stalled';
          currentRpm = 0;
          stallReason = `💥 MONEY SHIFT (${Math.round(peakOverRevRpm)} RPM)! Klapanlar porşenə vurdu — mühərrik dağıldı!`;
          pushDamageEvent(
            'money_shift_blown',
            0.1,
            'valvetrain',
            'MONEY SHIFT! Mühərrik Dağıldı!',
            `${Math.round(peakOverRevRpm)} RPM mexaniki hədd aşımı — klapanlar əyildi, şatun zədələndi!`,
            'destroyed',
            100
          );
        } else if (isMoneyShift) {
          pushDamageEvent(
            'money_shift',
            1.4,
            'valvetrain',
            `MONEY SHIFT! ${Math.round(currentRpm)} RPM!`,
            `Təkərlər mühərriki qırmızı xətdən (${Math.round(currentRpm)} RPM) yuxarı fırladır — klapan/zəncir ağır zərər görür!`,
            'critical',
            Math.max(5, dmgStep * 15)
          );
        } else {
          pushDamageEvent(
            'over_rev',
            2.2,
            'valvetrain',
            `Mexaniki Hədd Aşımı (${Math.round(currentRpm)} RPM)`,
            `Qırmızı xətt (4,750 RPM) keçildi — klapan yayları və zəncir aşınır.`,
            'warning',
            Math.max(1, dmgStep * 10)
          );
        }
      }

      // B) CLUTCH THERMAL BURN (>240°C)
      if (clutchTempC > 240) {
        const burnStep = (clutchTempC - 235) * 0.11 * dt;
        clutchHealth = clamp(clutchHealth - burnStep, 0, 100);
        clutchDestroyed = clutchHealth <= 0;
        if (clutchDestroyed) {
          pushDamageEvent(
            'clutch_blown',
            10,
            'clutch',
            'LuK Mufta Tam Yandı (0%)!',
            `Mufta ${Math.round(clutchTempC)}°C-də sürtünmə qatını itirdi — artıq gücü ötürmür (sürüşür).`,
            'destroyed',
            100
          );
        } else {
          pushDamageEvent(
            'clutch_burn',
            3.0,
            'clutch',
            `Mufta Yanır (${Math.round(clutchTempC)}°C)!`,
            `Yarım mufta/sürüşmə LuK SAC diskini yandırır (Sağlamlıq: ${clutchHealth.toFixed(0)}%).`,
            clutchTempC > 340 ? 'critical' : 'warning',
            Math.max(2, burnStep * 15)
          );
        }
      }

      // C) COLD ENGINE ABUSE (<50°C high RPM/load) & OVERHEATING (>100°C)
      if (liveCoolantC < 50 && (currentRpm > 3050 || (calculatedLoadPct > 74 && currentRpm > 2350))) {
        const coldSeverity = clamp((50 - liveCoolantC) / 30, 0.25, 1.0);
        const dmgStep = (currentRpm > 3300 ? 2.6 : 1.35) * coldSeverity * dt;
        headGasketHealth = clamp(headGasketHealth - dmgStep, 0, 100);
        pushDamageEvent(
          'cold_abuse',
          4.0,
          'headGasket',
          `Soyuq Mühərrikə Yüksək Qaz (${liveCoolantC.toFixed(0)}°C)!`,
          `Qatı yağda ${Math.round(currentRpm)} RPM alüminium bloku və yastıqları aşındırır.`,
          'warning',
          Math.max(1, dmgStep * 12)
        );
      }

      if (liveCoolantC > 99.5) {
        const dmgStep = (liveCoolantC - 99.0) * 1.5 * dt;
        headGasketHealth = clamp(headGasketHealth - dmgStep, 0, 100);
        if (headGasketHealth <= 0) {
          engineDestroyed = true;
          ignitionState = 'stalled';
          currentRpm = 0;
          stallReason = `🔥 Həddindən artıq qızma (${liveCoolantC.toFixed(0)}°C) — MLS başlıq araqatı yandı!`;
          pushDamageEvent(
            'overheat_blown',
            0.1,
            'headGasket',
            'Başlıq Araqatı Yandı (Overheat)!',
            `${liveCoolantC.toFixed(0)}°C qızma nəticəsində silindr başlığı əyildi — mühərrik dayandı!`,
            'destroyed',
            100
          );
        } else {
          pushDamageEvent(
            'overheat',
            3.0,
            'headGasket',
            `Mühərrik Qızır (${liveCoolantC.toFixed(0)}°C)!`,
            `2AD-FHV alüminium başlıq araqatı 100°C+ temperaturda zərər görür!`,
            'critical',
            Math.max(2, dmgStep * 12)
          );
        }
      }

      // D) COLD FULL-BOOST TURBO WEAR
      if (runtime.currentOilC < 40 && runtime.currentMapKpa > 185) {
        const dmgStep = 1.15 * dt;
        turboHealth = clamp(turboHealth - dmgStep, 0, 100);
        pushDamageEvent(
          'cold_turbo',
          4.5,
          'turbo',
          'Soyuq Yağda Tam Turbo Təzyiqi!',
          `Yağ ${runtime.currentOilC.toFixed(0)}°C ikən ${runtime.currentMapKpa.toFixed(0)} kPa boost VNT milini aşındırır.`,
          'warning',
          Math.max(1, dmgStep * 10)
        );
      }

      // E) BRAKE OVERHEAT & FADE (>320°C while braking)
      if (brakePedal > 0.2 && runtime.currentBrakeRotorC > 315) {
        const dmgStep = (runtime.currentBrakeRotorC - 310) * 0.075 * dt;
        brakesHealth = clamp(brakesHealth - dmgStep, 0, 100);
        pushDamageEvent(
          'brake_fade',
          3.5,
          'brakes',
          `Əyləclər Qızdı (${Math.round(runtime.currentBrakeRotorC)}°C — Brake Fade)!`,
          `Qaynar disklərdə tormoz gücü ${Math.round(liveBrakeFadeRatio * 100)}% zəifləyib və nakladkalar yanır.`,
          runtime.currentBrakeRotorC > 370 ? 'critical' : 'warning',
          Math.max(1, dmgStep * 12)
        );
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
  const frontSpinSign = gear === -1 ? -1 : 1;
  const signedFrontWheelRpm = signedWheelRpm + frontSpinSign * frontWheelExtraRpm;
  const frontWheelRadPerSec = ((signedFrontWheelRpm * 2 * Math.PI) / 60) * timeScale;
  const nextFrontWheelAngleRad = paused
    ? runtime.frontWheelAngleRad
    : (runtime.frontWheelAngleRad + frontWheelRadPerSec * dt) % (Math.PI * 200);

  // --- 1B. True-Physics Suspension, Ackermann Steering, Cornering Roll & Dynamic 4-Wheel Loads ---
  const roadGradePct = Number(activeRoadGradePct.toFixed(1));
  const nextRoadTravelM = paused
    ? runtime.roadTravelM
    : runtime.roadTravelM + vehicleSpeedMps * timeScale * dt;

  // Smooth hydraulic PAS steering rack actuator response (-1 = Full Left, +1 = Full Right)
  const targetSteerInput = clamp(controls.steeringInput ?? 0, -1, 1);
  const steerSlewMax = dt * 4.2;
  const currentSteeringInput = paused
    ? runtime.currentSteeringInput
    : clamp(
        targetSteerInput,
        runtime.currentSteeringInput - steerSlewMax,
        runtime.currentSteeringInput + steerSlewMax
      );
  const steeringWheelDeg = Number((currentSteeringInput * 540).toFixed(1));

  // Exact Ackermann Geometry (Avensis T25: L = 2.70 m, Kingpin Track W_kp = 1.344 m, Max Inner Lock = 33.5° -> Factory 5.4 m curb radius / 10.8 m circle!)
  // Right-handed Y-up (+Z Forward, +X Left): positive rotation.y (+rad) turns front of wheel toward +X (LEFT)!
  const leftTurnCommand = -currentSteeringInput; // +1 = Full Left, -1 = Full Right
  const MAX_INNER_STEER_RAD = (33.5 * Math.PI) / 180;
  const wheelbaseM = 2.7;
  const kingpinTrackM = 1.344;
  const trackWidthM = 1.516;
  let steerLeftRad = 0;
  let steerRightRad = 0;
  let turningRadiusM: number | null = null;

  if (Math.abs(leftTurnCommand) > 0.0015) {
    const absU = Math.abs(leftTurnCommand);
    const deltaIn = absU * MAX_INNER_STEER_RAD;
    const rInner = wheelbaseM / Math.tan(deltaIn);
    const deltaOut = Math.atan(wheelbaseM / (rInner + kingpinTrackM));
    // Factory curb-to-curb outer front tire turning radius (~5.4 m at full lock = 10.8 m turning circle!)
    const rCurb = Math.hypot(rInner + trackWidthM * 0.82, wheelbaseM * 0.72);
    turningRadiusM = Number(rCurb.toFixed(2));
    if (leftTurnCommand > 0) {
      // Turning LEFT (+X): Left wheel is inner (sharper), Right wheel is outer
      steerLeftRad = deltaIn;
      steerRightRad = deltaOut;
    } else {
      // Turning RIGHT (-X): Right wheel is inner (sharper), Left wheel is outer
      steerRightRad = -deltaIn;
      steerLeftRad = -deltaOut;
    }
  }

  // Rear-mounted hydraulic steering rack (Z = -2.05 behind Front Axle Z = -0.55):
  // Left turn (currentSteeringInput < 0) pulls rack toward -X; Right turn (+1) pushes rack toward +X (±68 mm travel)!
  const rackDisplacementMm = Number((currentSteeringInput * 68.0).toFixed(1));
  const steerEffort = Math.abs(currentSteeringInput);
  const dryParkEffort = clamp(1 - Math.abs(vehicleSpeedMps) / 4.5, 0, 1);
  const pasFluidPressureBar = engineRunning
    ? Number((8.5 + steerEffort * (38 + dryParkEffort * 38.5) + Math.abs(Math.sin(t * 9)) * 0.6).toFixed(1))
    : 0;

  // Differential Left vs Right Front Wheel Angular Velocity & Spider Bevel Gear Spin in Turns!
  let leftWheelRatio = 1.0;
  let rightWheelRatio = 1.0;
  if (turningRadiusM !== null && turningRadiusM > 1.2) {
    const turnSign = leftTurnCommand > 0 ? 1 : -1; // +1 Left turn -> Right wheel outer (faster), Left wheel inner (slower)
    leftWheelRatio = clamp((turningRadiusM - turnSign * trackWidthM * 0.5) / turningRadiusM, 0.72, 1.28);
    rightWheelRatio = clamp((turningRadiusM + turnSign * trackWidthM * 0.5) / turningRadiusM, 0.72, 1.28);
  }
  const nextLeftFrontWheelAngleRad = paused
    ? runtime.leftFrontWheelAngleRad
    : (runtime.leftFrontWheelAngleRad + frontWheelRadPerSec * leftWheelRatio * dt) % (Math.PI * 200);
  const nextRightFrontWheelAngleRad = paused
    ? runtime.rightFrontWheelAngleRad
    : (runtime.rightFrontWheelAngleRad + frontWheelRadPerSec * rightWheelRatio * dt) % (Math.PI * 200);
  const diffDeltaRadPerSec = frontWheelRadPerSec * (rightWheelRatio - leftWheelRatio) * 1.8;
  const nextDiffSpiderAngleRad = paused
    ? runtime.diffSpiderAngleRad
    : (runtime.diffSpiderAngleRad + diffDeltaRadPerSec * dt) % (Math.PI * 200);

  // Cornering Yaw Rate & Lateral Acceleration (clamped by weather tire grip μ -> realistic wet/snow understeer!)
  const rawKinematicLatAccel =
    turningRadiusM !== null && turningRadiusM > 1.0
      ? (leftTurnCommand >= 0 ? 1 : -1) * ((vehicleSpeedMps * vehicleSpeedMps) / turningRadiusM)
      : 0;
  const maxTireLatAccelMps2 = surfaceMu * 9.81 * 0.96;
  const understeerScrub = Math.abs(vehicleSpeedMps) > 2.0 && Math.abs(rawKinematicLatAccel) > maxTireLatAccelMps2;
  const clampedLatAccelMps2 = clamp(rawKinematicLatAccel, -maxTireLatAccelMps2, maxTireLatAccelMps2);
  const nextSmoothedLatAccelMps2 = paused
    ? runtime.smoothedLatAccelMps2
    : lerp(runtime.smoothedLatAccelMps2, clampedLatAccelMps2, clamp(dt * 8.0, 0, 1));
  const effectiveTurnInvR =
    turningRadiusM !== null && Math.abs(rawKinematicLatAccel) > 0.01
      ? (Math.sign(leftTurnCommand) / turningRadiusM) *
        Math.min(1, maxTireLatAccelMps2 / Math.max(0.01, Math.abs(rawKinematicLatAccel)))
      : turningRadiusM !== null
      ? Math.sign(leftTurnCommand) / turningRadiusM
      : 0;
  const yawRateRadPerSec = vehicleSpeedMps * effectiveTurnInvR;
  const yawRateDegPerSec = Number(((yawRateRadPerSec * 180) / Math.PI).toFixed(1));
  const nextRoadLateralDriftM = paused
    ? runtime.roadLateralDriftM
    : runtime.roadLateralDriftM + yawRateRadPerSec * 2.2 * timeScale * dt;

  // Compute real longitudinal acceleration (m/s²) for realistic braking dive & throttle squat
  const rawAccelMps2 = paused ? 0 : clamp((vehicleSpeedMps - runtime.vehicleSpeedMps) / dt, -9.5, 4.8);
  const nextSmoothedAccelMps2 = paused
    ? runtime.smoothedAccelMps2
    : lerp(runtime.smoothedAccelMps2, rawAccelMps2, clamp(dt * 7.5, 0, 1));

  const chassisMassKg = 1525; // ADT251 2.2 D-CAT Wagon curb mass
  const gravity = 9.81;
  const staticFrontRatio = 0.61; // Heavy 2AD-FHV diesel + EA60 + D-CAT upfront -> 61% Front / 39% Rear!
  const cgHeightM = 0.56;
  const normalWeightN = chassisMassKg * gravity * Math.cos(roadGradeRad);
  const gradeTransferN = chassisMassKg * gravity * Math.sin(roadGradeRad) * (cgHeightM / wheelbaseM);
  const accelTransferN = chassisMassKg * nextSmoothedAccelMps2 * (cgHeightM / wheelbaseM);
  // Brake torque dive also dips front slightly when holding brake on a hill at 0 speed
  const staticHoldDiveN =
    brakePedal > 0.08 && Math.abs(vehicleSpeedMps) < 0.25
      ? brakePedal * Math.max(0, -roadGradePct) * 65
      : 0;

  const frontAxleLoadN = clamp(
    normalWeightN * staticFrontRatio - gradeTransferN - accelTransferN + staticHoldDiveN,
    1800,
    13800
  );
  const rearAxleLoadN = clamp(
    normalWeightN * (1 - staticFrontRatio) + gradeTransferN + accelTransferN - staticHoldDiveN,
    1400,
    12600
  );
  const totalNormalLoadN = Math.max(1, frontAxleLoadN + rearAxleLoadN);
  const frontWeightPct = Number(((frontAxleLoadN / totalNormalLoadN) * 100).toFixed(1));
  const rearWeightPct = Number((100 - frontWeightPct).toFixed(1));
  const frontAxleLoadKg = Number((frontAxleLoadN / gravity).toFixed(0));
  const rearAxleLoadKg = Number((rearAxleLoadN / gravity).toFixed(0));

  // Cornering Lateral Weight Transfer across Front (58% roll couple) & Rear (42% roll couple):
  // Left turn (+latAccel) throws centrifugal load onto Right (-X) outer tires!
  const totalLatTransferN = chassisMassKg * nextSmoothedLatAccelMps2 * (cgHeightM / trackWidthM);
  const frontLatTransferN = totalLatTransferN * 0.58;
  const rearLatTransferN = totalLatTransferN * 0.42;
  const flLoadN = clamp(frontAxleLoadN * 0.5 - frontLatTransferN, 450, 9200);
  const frLoadN = clamp(frontAxleLoadN * 0.5 + frontLatTransferN, 450, 9200);
  const rlLoadN = clamp(rearAxleLoadN * 0.5 - rearLatTransferN, 350, 8200);
  const rrLoadN = clamp(rearAxleLoadN * 0.5 + rearLatTransferN, 350, 8200);

  // Damped spring-damper compression (mm) + anti-roll bar stiffness + wheelbase-delayed road texture micro-undulation
  const staticFrontN = chassisMassKg * gravity * staticFrontRatio;
  const staticRearN = chassisMassKg * gravity * (1 - staticFrontRatio);
  const speedRollFactor = clamp(Math.abs(vehicleSpeedMps) / 14, 0, 1);
  const roadBumpFrontMm =
    speedRollFactor *
    (Math.sin(nextRoadTravelM * 1.15) * 4.8 + Math.sin(nextRoadTravelM * 2.85) * 2.1);
  const roadBumpRearMm =
    speedRollFactor *
    (Math.sin((nextRoadTravelM - wheelbaseM) * 1.15) * 4.8 +
      Math.sin((nextRoadTravelM - wheelbaseM) * 2.85) * 2.1);

  // Front MacPherson axle rate ~68 N/mm (heave) & ~54 N/mm per-side roll stiffness with 23mm anti-roll bar
  const targetFrontCompMm = clamp((frontAxleLoadN - staticFrontN) / 68 + roadBumpFrontMm, -42, 52);
  const targetRearCompMm = clamp((rearAxleLoadN - staticRearN) / 52 + roadBumpRearMm, -42, 52);
  const frontRollDeltaMm = clamp(frontLatTransferN / 58, -32, 32);
  const rearRollDeltaMm = clamp(rearLatTransferN / 48, -28, 28);

  const nextFrontSuspCompMm = paused
    ? runtime.frontSuspCompMm
    : lerp(runtime.frontSuspCompMm, targetFrontCompMm, clamp(dt * 9.5, 0, 1));
  const nextRearSuspCompMm = paused
    ? runtime.rearSuspCompMm
    : lerp(runtime.rearSuspCompMm, targetRearCompMm, clamp(dt * 9.5, 0, 1));

  const nextFlSuspCompMm = paused
    ? runtime.flSuspCompMm
    : lerp(runtime.flSuspCompMm, clamp(targetFrontCompMm - frontRollDeltaMm, -45, 56), clamp(dt * 9.5, 0, 1));
  const nextFrSuspCompMm = paused
    ? runtime.frSuspCompMm
    : lerp(runtime.frSuspCompMm, clamp(targetFrontCompMm + frontRollDeltaMm, -45, 56), clamp(dt * 9.5, 0, 1));
  const nextRlSuspCompMm = paused
    ? runtime.rlSuspCompMm
    : lerp(runtime.rlSuspCompMm, clamp(targetRearCompMm - rearRollDeltaMm, -45, 56), clamp(dt * 9.5, 0, 1));
  const nextRrSuspCompMm = paused
    ? runtime.rrSuspCompMm
    : lerp(runtime.rrSuspCompMm, clamp(targetRearCompMm + rearRollDeltaMm, -45, 56), clamp(dt * 9.5, 0, 1));

  const bodyPitchRelRoadRad = Math.atan((nextFrontSuspCompMm - nextRearSuspCompMm) / 2700);
  // Positive bodyRollRad tilts -X (Right) DOWN and +X (Left) UP when turning Left (nextFrSuspCompMm > nextFlSuspCompMm)!
  const avgRightMinusLeftMm = (nextFrSuspCompMm - nextFlSuspCompMm) * 0.5 + (nextRrSuspCompMm - nextRlSuspCompMm) * 0.5;
  const bodyRollRad = Math.atan(avgRightMinusLeftMm / 1516);

  const steeringTelemetry: SteeringTelemetry = {
    steeringInput: Number(currentSteeringInput.toFixed(3)),
    steeringWheelDeg,
    steerLeftDeg: Number(((steerLeftRad * 180) / Math.PI).toFixed(1)),
    steerRightDeg: Number(((steerRightRad * 180) / Math.PI).toFixed(1)),
    steerLeftRad,
    steerRightRad,
    rackDisplacementMm,
    pasFluidPressureBar,
    turningRadiusM,
    yawRateDegPerSec,
    lateralAccelG: Number((nextSmoothedLatAccelMps2 / 9.81).toFixed(2)),
    bodyRollDeg: Number(((bodyRollRad * 180) / Math.PI).toFixed(2)),
    bodyRollRad,
    flLoadKg: Math.round(flLoadN / gravity),
    frLoadKg: Math.round(frLoadN / gravity),
    rlLoadKg: Math.round(rlLoadN / gravity),
    rrLoadKg: Math.round(rrLoadN / gravity),
    flSuspCompMm: Number(nextFlSuspCompMm.toFixed(1)),
    frSuspCompMm: Number(nextFrSuspCompMm.toFixed(1)),
    rlSuspCompMm: Number(nextRlSuspCompMm.toFixed(1)),
    rrSuspCompMm: Number(nextRrSuspCompMm.toFixed(1)),
    understeerScrub,
  };

  // --- 1C. OPEN-WORLD 4-WHEEL RIGID-BODY PROVING GROUND STEP (Assetto Corsa / BeamNG Physics) ---
  let nextOpenWorldState = runtime.openWorld;
  let openWorldTelemetry: OpenWorldTelemetry = {
    active: false,
    posXM: runtime.openWorld.posXM,
    posYM: runtime.openWorld.posYM,
    posZM: runtime.openWorld.posZM,
    yawRad: runtime.openWorld.yawRad,
    pitchRad: runtime.openWorld.pitchRad,
    rollRad: runtime.openWorld.rollRad,
    velXMps: 0,
    velZMps: 0,
    localForwardMps: vehicleSpeedMps,
    localLateralMps: 0,
    driftAngleDeg: 0,
    handbrakeActive,
    zoneName: 'Stend / Diaqnostika Rejimi',
    surface: 'asphalt',
    effectiveMu: surfaceMu,
    roughness: 0.03,
    wheelHeightsM: [0, 0, 0, 0],
    wheelSuspTravelMm: [
      steeringTelemetry.flSuspCompMm,
      steeringTelemetry.frSuspCompMm,
      steeringTelemetry.rlSuspCompMm,
      steeringTelemetry.rrSuspCompMm,
    ],
    wheelContact: [true, true, true, true],
    suspensionImpact: 0,
    barrierImpact: 0,
  };

  let finalFrontAxleLoadKg = frontAxleLoadKg;
  let finalRearAxleLoadKg = rearAxleLoadKg;
  let finalFrontWeightPct = frontWeightPct;
  let finalRearWeightPct = rearWeightPct;
  let finalFrontSuspCompMm = nextFrontSuspCompMm;
  let finalRearSuspCompMm = nextRearSuspCompMm;
  let finalBodyPitchRelRoadRad = bodyPitchRelRoadRad;

  if (isOpenWorld) {
    const owRes = stepOpenWorldVehicle(runtime.openWorld, {
      dtSec: dt,
      paused,
      powertrainSpeedMps: vehicleSpeedMps,
      longitudinalAccelMps2: nextSmoothedAccelMps2,
      steerLeftRad,
      steerRightRad,
      frontWheelSlipRatio: clamp(wheelSlipPct / 100, 0, 1),
      brakePedalPct: controls.brakePedalPct ?? 0,
      handbrake: handbrakeActive,
      weatherSurface: roadSurface,
      absActive: absIntervening,
    });
    nextOpenWorldState = owRes.nextState;
    openWorldTelemetry = owRes.telemetry;
    vehicleSpeedMps = owRes.postStepForwardSpeedMps;
    drivetrain.vehicleSpeedKmh = Number((Math.abs(vehicleSpeedMps) * 3.6).toFixed(1));
    drivetrain.wheelRpm = Number(((vehicleSpeedMps / TIRE_CIRCUMFERENCE_M) * 60).toFixed(1));

    // Sync real 4-corner BeamNG suspension & corner loads directly into Steering/Chassis Telemetry!
    const [flKg, frKg, rlKg, rrKg] = owRes.cornerLoadsKg;
    const [flMm, frMm, rlMm, rrMm] = owRes.cornerSuspCompMm;
    steeringTelemetry.flLoadKg = flKg;
    steeringTelemetry.frLoadKg = frKg;
    steeringTelemetry.rlLoadKg = rlKg;
    steeringTelemetry.rrLoadKg = rrKg;
    steeringTelemetry.flSuspCompMm = flMm;
    steeringTelemetry.frSuspCompMm = frMm;
    steeringTelemetry.rlSuspCompMm = rlMm;
    steeringTelemetry.rrSuspCompMm = rrMm;
    steeringTelemetry.lateralAccelG = Number((owRes.lateralAccelMps2 / 9.81).toFixed(2));
    steeringTelemetry.bodyRollRad = owRes.nextState.rollRad;
    steeringTelemetry.bodyRollDeg = Number(((owRes.nextState.rollRad * 180) / Math.PI).toFixed(2));
    steeringTelemetry.yawRateDegPerSec = Number(((owRes.nextState.yawRateRadPerSec * 180) / Math.PI).toFixed(1));
    steeringTelemetry.understeerScrub = owRes.understeerScrub;

    finalFrontAxleLoadKg = flKg + frKg;
    finalRearAxleLoadKg = rlKg + rrKg;
    const totKg = Math.max(1, finalFrontAxleLoadKg + finalRearAxleLoadKg);
    finalFrontWeightPct = Number(((finalFrontAxleLoadKg / totKg) * 100).toFixed(1));
    finalRearWeightPct = Number((100 - finalFrontWeightPct).toFixed(1));
    finalFrontSuspCompMm = (flMm + frMm) * 0.5;
    finalRearSuspCompMm = (rlMm + rrMm) * 0.5;
    finalBodyPitchRelRoadRad = -owRes.nextState.pitchRad;

    // Bump/barrier shocks also gently shudder the engine mounts!
    if (owRes.telemetry.suspensionImpact > 0.25) {
      stallShudder = Math.max(stallShudder, owRes.telemetry.suspensionImpact * 0.48);
    }
    if (owRes.telemetry.barrierImpact > 0.2) {
      stallShudder = Math.max(stallShudder, owRes.telemetry.barrierImpact * 0.72);
    }
  }

  // Total multiplied torque delivered to the front differential & CV axles (Nm)
  const wheelTorqueNm =
    inGear && engineRunning
      ? Math.round(Math.abs(engineTorqueNm * signedOverallRatio * 0.92 * clutchEngagement))
      : 0;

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

  // Verified from real Techstream CSV (ADT251 2AD-FHV): NC SCV current ~980-1050 mA at idle, ~1280-1410 mA under 70% load!
  // When SCV sticks, current swings wildly (850 -> 1160 mA) fighting rail pressure drops (40 -> 20.5 MPa).
  const targetScvCurrentMa = !engineRunning
    ? 0
    : clamp(
        985 + load * 410 + rpmNorm * 65 - scvOsc * 145 + faults.railLeakRatio * 220,
        820,
        1750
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

  const turboDmgBoostMult = damageEnabled ? lerp(0.25, 1.0, turboHealth / 100) : 1.0;
  const vntBoostFactor =
    (faults.vntVaneStuckPosition !== null
      ? faults.vntVaneStuckPosition < 0.35
        ? 0.38
        : 1.32
      : lerp(1.0, 0.32, vacLeak)) * turboDmgBoostMult;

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
  const mapAlpha = targetMapKpa > runtime.currentMapKpa ? clamp(dt * 3.4, 0, 1) : clamp(dt * 4.8, 0, 1);
  const currentMapKpa = lerp(runtime.currentMapKpa, targetMapKpa, mapAlpha);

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
  // OEM 2-stage PM regen (Toyota AD Training EJK3mGRQ5dI):
  // Stage 1: in-cylinder Post Injection heats DPNR substrate up to >=550°C burn threshold
  // (below 550°C, 5th-injector fuel does not oxidize).
  // Stage 2: Double Slit-nozzle 5th injector (~1.0 MPa from HP3 feed pump) burns PM >600°C.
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

  // Realistic exhaust & DPNR ceramic monolith thermal inertia (seconds, not instant snap!)
  const b1s1Alpha = clamp(dt * (engineRunning ? 0.14 : 0.025), 0, 1);
  const b1s2Alpha = clamp(dt * (engineRunning ? 0.09 : 0.018), 0, 1);
  const currentB1S1C = paused ? runtime.currentB1S1C : lerp(runtime.currentB1S1C, targetB1S1, b1s1Alpha);
  const currentB1S2C = paused ? runtime.currentB1S2C : lerp(runtime.currentB1S2C, targetB1S2, b1s2Alpha);
  const regenThermalProgress = clamp((currentB1S2C - 480) / 170, 0, 1);

  // --- 5B. REALISTIC MULTI-ZONE DIESEL THERMAL PHYSICS (7.3L Coolant + Aluminum Block + 5.9L Service / 6.7L Dry Oil) ---
  // Idle 20->82°C takes ~8–10 min (~0.11 °C/s); Driving 20->86°C takes ~3–4 min (~0.30–0.45 °C/s);
  // Engine OFF cools very slowly (~1.5–2°C/min, tau ~30–40 min) and thermostat holds 84–89°C rock steady!
  const ambientC = 20;
  if (!paused && controls.autoWarmupEnabled && !isDynoLock) {
    if (engineRunning) {
      const hgBlow = clamp(faults.headGasketCyl2Leak ?? 0, 0, 1);
      // Realistic diesel combustion heat rejection into coolant jacket (°C/sec)
      const heatRateCPerSec = 0.085 + load * 0.36 + rpmNorm * 0.14 + hgBlow * 0.45;
      // Wax thermostat opens progressively 81.5°C -> 89.5°C; ram-air speed + dual fans reject excess heat
      const thermOpen = clamp((liveCoolantC - 81.5) / 8.0, 0, 1);
      const ramAirFactor = 1.0 + clamp(Math.abs(vehicleSpeedMps) / 30, 0, 0.85);
      const fanCoolingMult = liveCoolantC >= 90.0 ? 1.65 : liveCoolantC >= 88.0 ? 1.25 : 1.0;
      const radiatorRejectCPerSec =
        thermOpen *
        ((liveCoolantC - ambientC) / 68) *
        0.72 *
        ramAirFactor *
        fanCoolingMult *
        (1 - hgBlow * 0.42);
      // Small passive block heat loss to engine bay air (does NOT drop temp quickly at idle!)
      const passiveLossCPerSec = ((liveCoolantC - ambientC) / 70) * 0.028;
      liveCoolantC = clamp(
        liveCoolantC + (heatRateCPerSec - radiatorRejectCPerSec - passiveLossCPerSec) * dt,
        ambientC,
        108
      );
    } else {
      // Engine OFF / Stalled -> realistic slow engine-bay cooldown (tau ~ 2400s: ~1.6°C/min from 88°C!)
      liveCoolantC = lerp(liveCoolantC, ambientC, clamp(dt * 0.00042, 0, 1));
    }
  }

  const thermostatOpenPct = Number((clamp((liveCoolantC - 81.5) / 8.0, 0, 1) * 100).toFixed(0));

  // Radiator stays cool (~21–28°C) until thermostat opens at ~82°C, then warms smoothly over ~10–15s
  const targetRadiatorC =
    thermostatOpenPct > 2
      ? lerp(ambientC + 5, liveCoolantC - 7, thermostatOpenPct / 100)
      : ambientC + (liveCoolantC - ambientC) * 0.08;
  const currentRadiatorC = paused
    ? runtime.currentRadiatorC
    : lerp(
        runtime.currentRadiatorC,
        targetRadiatorC,
        clamp(dt * (engineRunning ? (thermostatOpenPct > 5 ? 0.12 : 0.02) : 0.003), 0, 1)
      );

  // 5.9L Engine oil has high thermal mass: lags coolant by ~2 min on warm-up, stays warm longer after shutoff
  const targetOilC = engineRunning ? liveCoolantC + 4 + load * 16 : ambientC;
  const currentOilC = paused
    ? runtime.currentOilC
    : lerp(runtime.currentOilC, targetOilC, clamp(dt * (engineRunning ? 0.022 : 0.00035), 0, 1));

  // Cylinder walls & piston crowns: respond faster than coolant (~8–12s), cool down smoothly toward coolant when OFF
  const targetCylWallC = crankingActive
    ? Math.max(liveCoolantC + 25, 65)
    : engineRunning
    ? liveCoolantC + 65 + load * 125 + rpmNorm * 35
    : liveCoolantC;
  const currentCylWallC = paused
    ? runtime.currentCylWallC
    : lerp(runtime.currentCylWallC, targetCylWallC, clamp(dt * (engineRunning ? 0.22 : 0.03), 0, 1));

  // Cast exhaust manifold & VNT turbine scroll (heats over ~6–10s under load, cools slowly over ~30–60s when OFF)
  const targetExhManifoldC = engineRunning
    ? Math.max(currentB1S1C + 38 + load * 75, 225)
    : crankingActive
    ? liveCoolantC + 18
    : ambientC + (liveCoolantC - ambientC) * 0.5;
  const currentExhManifoldC = paused
    ? runtime.currentExhManifoldC
    : lerp(runtime.currentExhManifoldC, targetExhManifoldC, clamp(dt * (engineRunning ? 0.18 : 0.022), 0, 1));

  // Ceramic Glow Plug tip (reaches 950°C incandescent orange in ~1.2s, cools over ~5s!)
  const targetGlowTipC =
    glowPlugPowerPct > 5 ? ambientC + (glowPlugPowerPct / 100) * 935 : Math.max(ambientC, currentCylWallC);
  const currentGlowTipC = paused
    ? runtime.currentGlowTipC
    : lerp(runtime.currentGlowTipC, targetGlowTipC, clamp(dt * (glowPlugPowerPct > 5 ? 3.0 : 0.35), 0, 1));

  // Turbo compressed charge air BEFORE vs AFTER front-mount Intercooler!
  const boostRatio = Math.max(1, currentMapKpa / 101.3);
  const intakePreIcTempC = engineRunning
    ? Number((ambientC + 6 + (boostRatio - 1) * 105 + load * 14).toFixed(1))
    : ambientC;
  const intakePostIcTempC = engineRunning
    ? Number((ambientC + 3 + (intakePreIcTempC - ambientC) * 0.22).toFixed(1))
    : ambientC;

  // Cast-iron ventilated brake rotors: single 100-0 stop adds ~125°C (no fade); repeated 180-0 / long downhill exceeds 315°C -> Brake Fade!
  const brakeHeatInput = Math.abs(vehicleSpeedMps) * brakePedal * 3.4;
  const brakeCoolingRate = 0.014 + Math.abs(vehicleSpeedMps) * 0.0032;
  const currentBrakeRotorC = paused
    ? runtime.currentBrakeRotorC
    : clamp(
        runtime.currentBrakeRotorC + (brakeHeatInput - (runtime.currentBrakeRotorC - ambientC) * brakeCoolingRate) * dt,
        ambientC,
        420
      );

  // LuK SAC Clutch cools smoothly when not slipping
  if (!paused) {
    const clutchCoolRate = 0.028 + Math.abs(vehicleSpeedMps) * 0.003;
    clutchTempC = clamp(lerp(clutchTempC, 28, clamp(dt * clutchCoolRate, 0, 1)), 25, 520);
  }
  const brakeFadePct = damageEnabled ? Number((clamp((currentBrakeRotorC - 290) / 145, 0, 0.55) * 100).toFixed(0)) : 0;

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
        ? 'Negative ΔP signature (TSB EG-0170T-0311-EN Pipe No.1 plug + sensor drift). 1-trip P2002 also triggers when EGT fails to rise during regen (Thermal Degradation Record). Install 25706-26010 wide pipe & 89480-20030 sensor; run Catalyst Record Clear only if replacing DPNR.'
        : faults.fifthInjectorFault > 0.45
        ? `5th Injector clogged (Exhaust Fuel Addition FB = ${exhaustFuelAdditionFb} > 1.4; substrate stays below 550°C burn threshold). Ream 25–30 cm port channel & inspect Double Slit-nozzle.`
        : 'High positive ΔP (>threshold for >10 s, 1-trip logic) across NSR+DPNR catalyst core (soot/ash).';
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
      code: 'P1601',
      title: 'EEPROM Error — Uncoded 30-Digit Piezo IDs / Double 3.0mm Washer Trap',
      severity: 'warning',
      system: 'Denso G2P Piezo (23670-0R040) / ECM',
      note: 'Check Techstream DATA LIST: Injector Memory Error & Catalyst Memory Error (1-trip P1601 per OEM EJK3mGRQ5dI). Code all 4 injector 30-digit compensation IDs (GDqpOX4VV8A) and verify single 3.0mm OEM washer + milled bore seat (Tw3sUeFnCb8 / pfX6oLti6-A).',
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
  const overallHealth = Number(
    (
      valvetrainHealth * 0.24 +
      gearboxHealth * 0.2 +
      clutchHealth * 0.16 +
      headGasketHealth * 0.18 +
      turboHealth * 0.12 +
      brakesHealth * 0.1
    ).toFixed(1)
  );

  const damageTelemetry: DamageTelemetry = {
    enabled: damageEnabled,
    valvetrainHealth: Number(valvetrainHealth.toFixed(1)),
    gearboxHealth: Number(gearboxHealth.toFixed(1)),
    clutchHealth: Number(clutchHealth.toFixed(1)),
    headGasketHealth: Number(headGasketHealth.toFixed(1)),
    turboHealth: Number(turboHealth.toFixed(1)),
    brakesHealth: Number(brakesHealth.toFixed(1)),
    overallHealth,
    clutchTempC: Math.round(clutchTempC),
    brakeFadePct,
    peakOverRevRpm,
    engineDestroyed,
    gearboxDestroyed,
    clutchDestroyed,
    lastEvent: lastDamageEvent,
    eventLog: damageEventLog,
  };

  // --- 9. Avensis T25 Trip Computer, DFCO (0.0 L/100km), D-CAT Regen Fuel & 60L Tank ---
  const enginePowerKw = engineRunning ? Number(((engineTorqueNm * currentRpm) / 9549).toFixed(1)) : 0;
  const enginePowerPs = engineRunning ? Number((enginePowerKw * 1.35962).toFixed(1)) : 0;
  const wheelPowerKw =
    engineRunning && inGear && !gearboxDestroyed
      ? Number(
          (
            enginePowerKw *
            0.89 *
            (damageEnabled ? lerp(0.75, 1.0, gearboxHealth / 100) : 1.0) *
            (1 - clamp(clutchSlipPct / 100, 0, 0.85)) *
            (1 - clamp(wheelSlipPct / 160, 0, 0.45))
          ).toFixed(1)
        )
      : 0;
  const wheelPowerPs = Number((wheelPowerKw * 1.35962).toFixed(1));

  // Deceleration Fuel Cut-Off (DFCO): 0.0 L/100km when coasting in gear >1,280 RPM with 0% gas!
  const dfcoActive =
    engineRunning &&
    !isDynoLock &&
    inGear &&
    !gearboxDestroyed &&
    clutchEngagement > 0.72 &&
    effectiveThrottle < 0.015 &&
    currentRpm > 1280;

  let fuelRateLh = 0;
  let injectionVolumeMm3St = 0;
  if (engineRunning && !dfcoActive) {
    const coldFuelPenalty = 1 + clamp((75 - liveCoolantC) / 140, 0, 0.35);
    const faultFuelPenalty =
      1 +
      faults.boostLeakRatio * 0.2 +
      faults.egrPassageClogRatio * 0.12 +
      faults.dpnrClogRatio * 0.18 +
      (faults.piezoUncodedOrDoubleWasher ?? 0) * 0.14;
    const baseIdleLh = 0.68 * coldFuelPenalty;
    const powerBurnLh = enginePowerKw * 0.272 * faultFuelPenalty;
    // 5th D-CAT injector fuel addition (+2.5 L/h during active/aborted P2002 regen -> pushes avg to ~11.1 L/100km!)
    const fifthDcatLh = fifthLeak > 0.2 ? fifthLeak * 3.4 : fifthInjectorDosing ? 2.45 : dpfRegenAborted ? 2.1 : 0;
    fuelRateLh = Number(clamp(baseIdleLh + powerBurnLh + fifthDcatLh, 0.45, 38.5).toFixed(2));
    // 4-cylinder 4-stroke: strokes/hour = currentRpm * 2 * 60 = currentRpm * 120; 1 L = 1,000,000 mm³
    const mainFuelLh = Math.max(0.42, baseIdleLh + powerBurnLh);
    injectionVolumeMm3St = Number(clamp((mainFuelLh * 1_000_000) / Math.max(60000, currentRpm * 120), 4.5, 76.0).toFixed(2));
  }

  const distStepKm = paused ? 0 : (Math.abs(vehicleSpeedMps) * dt) / 1000;
  const fuelStepL = paused ? 0 : (fuelRateLh / 3600) * dt;
  if (!paused && !isDynoLock) {
    fuelTankLiters = clamp(fuelTankLiters - fuelStepL, 0, 60);
  }
  const nextTripDistanceKm = runtime.tripDistanceKm + distStepKm;
  // Rolling trip average (smooth exponential decay over ~12 km window so faults/driving immediately reflect realistically!)
  const decay = distStepKm > 0 ? Math.exp(-distStepKm / 12.0) : 1.0;
  const nextVirtualDistKm = runtime.tripVirtualDistKm * decay + distStepKm;
  const nextVirtualFuelL = runtime.tripVirtualFuelL * decay + (vehicleSpeedKmh > 2 ? fuelStepL : fuelStepL * 0.25);
  const avgFuelL100km = Number(clamp((nextVirtualFuelL / Math.max(0.25, nextVirtualDistKm)) * 100, 3.8, 29.9).toFixed(1));
  const instantFuelL100km = dfcoActive
    ? 0.0
    : vehicleSpeedKmh >= 4.0
    ? Number(clamp((fuelRateLh / vehicleSpeedKmh) * 100, 0, 49.9).toFixed(1))
    : Number(fuelRateLh.toFixed(1));
  const estimatedRangeKm = Math.round(clamp((fuelTankLiters / Math.max(4.2, avgFuelL100km)) * 100, 0, 1250));

  const tripTelemetry: TripAndFuelTelemetry = {
    injectionVolumeMm3St,
    fuelRateLh,
    instantFuelL100km,
    avgFuelL100km,
    fuelTankLiters: Number(fuelTankLiters.toFixed(2)),
    fuelTankPct: Number(((fuelTankLiters / 60) * 100).toFixed(1)),
    estimatedRangeKm,
    tripDistanceKm: Number(nextTripDistanceKm.toFixed(2)),
    dfcoActive,
    lowFuelWarning: fuelTankLiters < 7.5,
  };

  const tractionTelemetry: TractionAndCruiseTelemetry = {
    roadSurface,
    surfaceMu,
    wheelSlipPct,
    trcEnabled: trcSwitchOn,
    c1201VscTrcDisabled,
    trcIntervening,
    absIntervening,
    cruiseActive: cruiseActiveNow,
    cruiseTargetKmh: Math.round(controls.cruiseTargetKmh ?? 90),
    cruiseThrottlePct,
  };

  // --- 10. Automatic Precision Performance Box (0–60, 0–100, 0–160, 400m, 80–120, 100–0 m) ---
  let accelArmed = runtime.accelArmed;
  let accelRunning = runtime.accelRunning;
  let accelTimerSec = runtime.accelTimerSec;
  let accelDistM = runtime.accelDistM;
  let zeroTo60Sec = runtime.zeroTo60Sec;
  let zeroTo100Sec = runtime.zeroTo100Sec;
  let zeroTo160Sec = runtime.zeroTo160Sec;
  let quarterMileSec = runtime.quarterMileSec;
  let quarterMileTrapKmh = runtime.quarterMileTrapKmh;

  let elastArmed = runtime.elastArmed;
  let elastRunning = runtime.elastRunning;
  let elastTimerSec = runtime.elastTimerSec;
  let eightyTo120Sec = runtime.eightyTo120Sec;

  let brakeTestArmed = runtime.brakeTestArmed;
  let brakeTestRunning = runtime.brakeTestRunning;
  let brakeTestTimerSec = runtime.brakeTestTimerSec;
  let brakeTestDistM = runtime.brakeTestDistM;
  let hundredToZeroSec = runtime.hundredToZeroSec;
  let hundredToZeroMeters = runtime.hundredToZeroMeters;

  if (!paused && !isDynoLock) {
    // A) Standing-start 0–100 / 400m timer
    if (vehicleSpeedKmh < 0.8) {
      accelArmed = true;
      accelRunning = false;
      accelTimerSec = 0;
      accelDistM = 0;
    } else if (accelArmed && !accelRunning && vehicleSpeedKmh >= 1.0 && effectiveThrottle > 0.25 && gear > 0) {
      accelRunning = true;
      accelArmed = false;
      accelTimerSec = dt;
      accelDistM = Math.abs(vehicleSpeedMps) * dt;
      zeroTo60Sec = null;
      zeroTo100Sec = null;
      zeroTo160Sec = null;
      quarterMileSec = null;
      quarterMileTrapKmh = null;
    } else if (accelRunning) {
      if (brakePedal > 0.25 || gear <= 0) {
        accelRunning = false;
      } else {
        accelTimerSec += dt;
        accelDistM += Math.abs(vehicleSpeedMps) * dt;
        if (zeroTo60Sec === null && vehicleSpeedKmh >= 60) zeroTo60Sec = Number(accelTimerSec.toFixed(2));
        if (zeroTo100Sec === null && vehicleSpeedKmh >= 100) zeroTo100Sec = Number(accelTimerSec.toFixed(2));
        if (zeroTo160Sec === null && vehicleSpeedKmh >= 160) zeroTo160Sec = Number(accelTimerSec.toFixed(2));
        if (quarterMileSec === null && accelDistM >= 402.3) {
          quarterMileSec = Number(accelTimerSec.toFixed(2));
          quarterMileTrapKmh = Number(vehicleSpeedKmh.toFixed(1));
        }
        if (zeroTo160Sec !== null && quarterMileSec !== null) {
          accelRunning = false;
        }
      }
    }

    // B) Rolling 80–120 km/h elasticity timer
    if (vehicleSpeedKmh < 78.5) {
      elastArmed = true;
      elastRunning = false;
      elastTimerSec = 0;
    } else if (elastArmed && !elastRunning && vehicleSpeedKmh >= 80.0 && vehicleSpeedKmh < 84.0 && effectiveThrottle > 0.5) {
      elastRunning = true;
      elastArmed = false;
      elastTimerSec = dt;
    } else if (elastRunning) {
      if (brakePedal > 0.1 || effectiveThrottle < 0.2 || vehicleSpeedKmh < 77.0) {
        elastRunning = false;
      } else {
        elastTimerSec += dt;
        if (vehicleSpeedKmh >= 120.0) {
          eightyTo120Sec = Number(elastTimerSec.toFixed(2));
          elastRunning = false;
        }
      }
    }

    // C) 100–0 km/h Braking Distance & Time
    if (vehicleSpeedKmh >= 100.5 && brakePedal < 0.1) {
      brakeTestArmed = true;
      brakeTestRunning = false;
    } else if (brakeTestArmed && !brakeTestRunning && brakePedal > 0.25 && vehicleSpeedKmh <= 100.5 && vehicleSpeedKmh >= 92.0) {
      brakeTestRunning = true;
      brakeTestArmed = false;
      brakeTestTimerSec = dt;
      brakeTestDistM = Math.abs(vehicleSpeedMps) * dt;
    } else if (brakeTestRunning) {
      if (effectiveThrottle > 0.2 || brakePedal < 0.05) {
        brakeTestRunning = false;
      } else {
        brakeTestTimerSec += dt;
        brakeTestDistM += Math.abs(vehicleSpeedMps) * dt;
        if (vehicleSpeedKmh <= 0.6) {
          hundredToZeroSec = Number(brakeTestTimerSec.toFixed(2));
          hundredToZeroMeters = Number(brakeTestDistM.toFixed(1));
          brakeTestRunning = false;
        }
      }
    }
  }

  const dynoTelemetry: PerformanceDynoTelemetry = {
    enginePowerPs,
    enginePowerKw,
    wheelPowerPs,
    zeroTo60Sec,
    zeroTo100Sec,
    zeroTo160Sec,
    quarterMileSec,
    quarterMileTrapKmh,
    eightyTo120Sec,
    hundredToZeroSec,
    hundredToZeroMeters,
    accelRunArmed: accelArmed || accelRunning,
    accelRunTimerSec: Number(accelTimerSec.toFixed(2)),
  };

  if (engineDestroyed) {
    statusLevel = 'stalled';
    statusLabel = 'MÜHƏRRİK DAĞILDI (TƏMİR LAZIM)';
  } else if (gearboxDestroyed) {
    statusLevel = 'fault';
    statusLabel = 'EA60 ŞANZIMAN QIRILDI!';
  } else if (stalled) {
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
    frontWheelAngleRad: nextFrontWheelAngleRad,
    leftFrontWheelAngleRad: nextLeftFrontWheelAngleRad,
    rightFrontWheelAngleRad: nextRightFrontWheelAngleRad,
    diffSpiderAngleRad: nextDiffSpiderAngleRad,
    frontWheelExtraRpm,
    currentSteeringInput,
    roadLateralDriftM: nextRoadLateralDriftM,
    smoothedLatAccelMps2: nextSmoothedLatAccelMps2,
    flSuspCompMm: nextFlSuspCompMm,
    frSuspCompMm: nextFrSuspCompMm,
    rlSuspCompMm: nextRlSuspCompMm,
    rrSuspCompMm: nextRrSuspCompMm,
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
    roadTravelM: nextRoadTravelM,
    smoothedAccelMps2: nextSmoothedAccelMps2,
    frontSuspCompMm: nextFrontSuspCompMm,
    rearSuspCompMm: nextRearSuspCompMm,
    valvetrainHealth,
    gearboxHealth,
    clutchHealth,
    headGasketHealth,
    turboHealth,
    brakesHealth,
    clutchTempC,
    peakOverRevRpm,
    prevGear: gear,
    prevIgnitionState: ignitionState,
    damageEventSeq,
    damageCooldowns,
    lastDamageEvent,
    damageEventLog,
    fuelTankLiters,
    tripDistanceKm: nextTripDistanceKm,
    tripVirtualDistKm: nextVirtualDistKm,
    tripVirtualFuelL: nextVirtualFuelL,
    cruiseIntegral,
    accelArmed,
    accelRunning,
    accelTimerSec,
    accelDistM,
    zeroTo60Sec,
    zeroTo100Sec,
    zeroTo160Sec,
    quarterMileSec,
    quarterMileTrapKmh,
    elastArmed,
    elastRunning,
    elastTimerSec,
    eightyTo120Sec,
    brakeTestArmed,
    brakeTestRunning,
    brakeTestTimerSec,
    brakeTestDistM,
    hundredToZeroSec,
    hundredToZeroMeters,
    openWorld: nextOpenWorldState,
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
    wheelTorqueNm,
    roadGradePct,
    roadGradeRad,
    roadTravelM: nextRoadTravelM,
    longitudinalAccelMps2: Number(nextSmoothedAccelMps2.toFixed(2)),
    frontAxleLoadKg: finalFrontAxleLoadKg,
    rearAxleLoadKg: finalRearAxleLoadKg,
    frontWeightPct: finalFrontWeightPct,
    rearWeightPct: finalRearWeightPct,
    frontSuspCompMm: Number(finalFrontSuspCompMm.toFixed(1)),
    rearSuspCompMm: Number(finalRearSuspCompMm.toFixed(1)),
    bodyPitchRelRoadRad: finalBodyPitchRelRoadRad,
    cylinderCombustionQuality,
    injectorLeakOffMlMin,
    coolantPressureBar,
    tailpipeSmokeType,
    tailpipeSmokeIntensity,
    prdLeakMlMin,
    damage: damageTelemetry,
    trip: tripTelemetry,
    traction: tractionTelemetry,
    steering: steeringTelemetry,
    dyno: dynoTelemetry,
    openWorld: openWorldTelemetry,
    activeDtcs,
    statusLevel,
    statusLabel,
  };

  return { nextRuntime, telemetry };
}
