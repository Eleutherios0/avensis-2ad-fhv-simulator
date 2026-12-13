import type {
  ActiveDtc,
  EngineControls,
  FaultState,
  TelemetryFrame,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export interface SimulationRuntimeState {
  simTimeSec: number;
  crankAngleDeg: number;
  currentRpm: number;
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
    currentRpm: 820,
    currentRailMpa: 33.5,
    currentB1S1C: 220,
    currentB1S2C: 205,
    currentMapKpa: 101.2,
    currentVntPct: 78,
    regenThermalProgress: 0,
    stalled: false,
  };
}

/**
 * Pure 60Hz physics & ECU simulation step for Toyota 2AD-FHV (2.2 D-CAT).
 * Zero React or Three.js dependencies.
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

  const isKoeo = controls.keyOnEngineOff || controls.targetRpm <= 0;

  // --- 1. Determine stall / cranking / hunting RPM dynamics ---
  const coldFactor = controls.coldStartMode
    ? 1.0
    : clamp((65 - controls.engineTempC) / 55, 0, 1);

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

  // Severe rail leak, extreme air ingress, or extreme stuck-open EGR at idle can stall engine
  const stallRisk =
    faults.railLeakRatio * 1.15 +
    faults.airInFuelLine * 0.85 +
    (controls.throttle < 0.15 ? faults.egrStuckOpen * 0.72 : 0) +
    (controls.coldStartMode && controls.throttle < 0.15 ? faults.scvSticking * 0.5 : 0);

  const stalled = !isKoeo && stallRisk > 0.92;

  let desiredRpm = isKoeo || stalled ? 0 : controls.targetRpm;
  if (!isKoeo && !stalled) {
    // Cold idle bump (2AD-FHV idles ~980-1050 RPM when cold or during regen)
    const minIdle =
      controls.dpnrRegenActive || controls.tsbPluggedHoseRegenTest
        ? 1150
        : controls.coldStartMode || controls.engineTempC < 65
        ? 1000
        : 800;
    desiredRpm = Math.max(desiredRpm, minIdle);

    // DPNR severe backpressure chokes top-end RPM
    desiredRpm *= 1 - faults.dpnrClogRatio * 0.28 * controls.throttle;
    // Boost leak reduces load pull slightly
    desiredRpm *= 1 - faults.boostLeakRatio * 0.12 * controls.throttle;
    // SCV hunting & air ingress RPM swings
    desiredRpm += scvOsc * 165 - airBubblePulse * 240;
    // Single-cylinder compression/injector imbalance slight cyclic roughness
    const firingRipple =
      (avgCompLoss * 45 + avgInjFault * 35) *
      Math.sin((runtime.crankAngleDeg * Math.PI) / 180);
    desiredRpm -= firingRipple;
    desiredRpm = clamp(desiredRpm, 420, 4400);
  }

  const rpmAlpha = clamp(dt * 6.5, 0, 1);
  const currentRpm = isKoeo || stalled
    ? lerp(runtime.currentRpm, 0, clamp(dt * 8, 0, 1))
    : lerp(runtime.currentRpm, desiredRpm, rpmAlpha);
  const engineRunning = currentRpm > 120;

  // Advance crankshaft angle (RPM -> deg/sec = RPM * 6)
  // Apply timeScale so user can slow-motion inspect 4-stroke cycle
  const degPerSec = currentRpm * 6 * timeScale;
  const nextCrankAngleDeg = paused
    ? runtime.crankAngleDeg
    : (runtime.crankAngleDeg + degPerSec * dt) % 720;

  const rpmNorm = clamp((currentRpm - 750) / 3000, 0, 1);
  const load = engineRunning ? clamp(controls.throttle * 0.85 + rpmNorm * 0.25, 0.05, 1) : 0;

  // --- 2. Electrical & Charging System (12.1V Critical Fault) ---
  // Normal: 12.5V KOEO, 14.15V running. With alternatorFailure=1: 12.1-12.25V running!
  const voltageRipple = Math.sin(t * 2.3) * 0.06 + Math.cos(t * 0.7) * 0.05;
  let batteryVoltageV: number;
  if (!engineRunning) {
    batteryVoltageV = 12.52 - faults.alternatorFailure * 0.12 + voltageRipple * 0.3;
  } else {
    const healthyRunningV = 14.18 + Math.min(0.15, rpmNorm * 0.15);
    // Real Avensis P2002 FFD: 12.2 -> 12.3 -> 12.2 -> 12.1 -> 12.1 V
    const failedRunningV = 12.14 + Math.sin(t * 0.9) * 0.08 - load * 0.05;
    batteryVoltageV = lerp(healthyRunningV, failedRunningV, faults.alternatorFailure) + voltageRipple * 0.4;
  }
  batteryVoltageV = Number(clamp(batteryVoltageV, 10.5, 14.8).toFixed(2));
  const chargingFaultActive = engineRunning && batteryVoltageV < 13.5;

  // --- 3. High-Pressure Fuel System (Denso HP3 + SCV + Common Rail) ---
  const targetRailPressureMpa = !engineRunning
    ? 0.2
    : clamp(32 + load * 92 + rpmNorm * 38 + (controls.coldStartMode ? 6 : 0), 28, 175);

  const railOscMpa = scvOsc * 22 - airBubblePulse * 28;
  const leakLossMpa = targetRailPressureMpa * faults.railLeakRatio * 0.72;
  const rawActualRail = !engineRunning
    ? 0.2
    : clamp(targetRailPressureMpa + railOscMpa - leakLossMpa, 6, 185);
  const currentRailMpa = lerp(runtime.currentRailMpa, rawActualRail, clamp(dt * 10, 0, 1));

  // Target Pump SCV Current: healthy load ~1355-1406 mA, idle ~1520 mA
  const targetScvCurrentMa = !engineRunning
    ? 0
    : clamp(
        1540 - load * 195 + scvOsc * 140 - faults.railLeakRatio * 180,
        950,
        1850
      );

  // Per-cylinder Denso Piezo Injector Feedback Corrections (mm3/st)
  // Healthy baseline matches real Avensis load FFD: [-0.2, -0.2, +0.4, -0.4]
  const baseHealthyCorrections: [number, number, number, number] = [-0.2, -0.2, 0.4, -0.4];
  const injectorCorrections: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning) return 0;
    const fInj = faults.injectorFaults[i];
    const fComp = faults.compressionLoss[i];
    // Clogged/leaking injector pushes correction strongly positive/negative (up to +4.2 mm3/st)
    const faultTrim = fInj * (i % 2 === 0 ? 4.1 : -3.8) + fComp * 3.1;
    const microJitter = Math.sin(t * (2.1 + i * 0.7)) * 0.06;
    return Number(clamp(baseHealthyCorrections[i] + faultTrim + microJitter, -5.0, 5.0).toFixed(2));
  }) as [number, number, number, number];

  // --- 4. EGR, Diesel Throttle Shutter, VNT Turbo, MAF & MAP ---
  // Idle/light load requests EGR; high load closes EGR.
  const isIdleOrLight = engineRunning && currentRpm < 1650 && controls.throttle < 0.32;

  // When EGR passage is clogged (P0400), ECU commands Target EGR up to 89.8% AND closes Diesel Throttle to 89%!
  let targetEgrPct = 0;
  let actualThrottlePct = 0; // Toyota convention: higher % = more closed (68..89% choked in real log!)
  if (engineRunning) {
    if (isIdleOrLight && !controls.dpnrRegenActive && !controls.tsbPluggedHoseRegenTest) {
      const baseEgr = 34 - controls.throttle * 55;
      // ECU ramps EGR up to 70-89.8% trying to achieve target MAF delta when passage is clogged
      targetEgrPct = clamp(baseEgr + faults.egrPassageClogRatio * 56, 0, 89.8);
      // Throttle shutter closes 14% normally for gentle EGR draw, up to 89% when passage is clogged
      actualThrottlePct = clamp(
        14 + faults.egrPassageClogRatio * 75 + Math.sin(t * 1.4) * 1.5 * faults.egrPassageClogRatio,
        0,
        90
      );
    } else if (controls.dpnrRegenActive || controls.tsbPluggedHoseRegenTest) {
      targetEgrPct = 0;
      actualThrottlePct = 36; // DPNR regen throttles intake to raise exhaust temp
    } else {
      // Medium/high load: EGR closes toward 0-13.7% (matching real P2002 FFD)
      targetEgrPct = clamp(18 * (1 - controls.throttle), 0, 22);
      actualThrottlePct = clamp(4 + faults.egrPassageClogRatio * 6, 0, 18);
    }
  }

  // Physical EGR valve opening (motor works even if passage is clogged!)
  const physicalEgrValvePct = Math.max(targetEgrPct, faults.egrStuckOpen * 95);
  // Real P2002 FFD: EGR Lift Sensor Volt % tracks inverse/scaled ~71.8%..78.5% when closing
  const egrLiftSensorVoltPct = Number(
    clamp(78.5 - physicalEgrValvePct * 0.55, 18, 82).toFixed(1)
  );
  const egrCloseLrnValV = 3.94;

  // Actual EGR mass flow: blocked by egrPassageClogRatio!
  const egrPassageOpenness = Math.max(0.06, 1 - faults.egrPassageClogRatio * 0.91);
  const actualEgrFlowPct = engineRunning
    ? clamp(physicalEgrValvePct * egrPassageOpenness, 0, 95)
    : 0;

  // VNT Turbocharger Command & Boost (MAP)
  let targetVntPct = !engineRunning
    ? 0
    : clamp(82 - load * 28 - rpmNorm * 14, 32, 88);
  if (faults.vntVaneStuckPosition !== null) {
    targetVntPct = faults.vntVaneStuckPosition * 100;
  }
  const currentVntPct = lerp(runtime.currentVntPct, targetVntPct, clamp(dt * 5, 0, 1));

  // Ideal boost from RPM, load, and VNT vanes (2AD-FHV reaches 188-207 kPa at 2650 RPM / 70% load)
  const vntBoostFactor =
    faults.vntVaneStuckPosition === null
      ? 1.0
      : faults.vntVaneStuckPosition < 0.35
      ? 0.38 // Stuck open -> severe underboost
      : 1.32; // Stuck closed -> overboost

  const dpnrSpoolPenalty = 1 - faults.dpnrClogRatio * 0.45;
  const boostLeakPenalty = 1 - faults.boostLeakRatio * 0.72;
  const egrLeakBoostPenalty = 1 - faults.egrStuckOpen * 0.35;

  let targetMapKpa = 101.3;
  if (engineRunning) {
    const rawBoostAboveAtm =
      Math.pow(clamp(load * 0.95 + rpmNorm * 0.35, 0, 1.2), 1.35) *
      118 *
      vntBoostFactor *
      dpnrSpoolPenalty *
      boostLeakPenalty *
      egrLeakBoostPenalty;

    // Throttle shutter choking at idle pulls MAP below atmospheric (94-95 kPa in real log!)
    const throttleVacuumKpa =
      actualThrottlePct > 35 && rawBoostAboveAtm < 15
        ? ((actualThrottlePct - 35) / 55) * 6.8
        : 0;

    targetMapKpa = clamp(101.3 + rawBoostAboveAtm - throttleVacuumKpa, 86, 255);
  }
  const currentMapKpa = lerp(runtime.currentMapKpa, targetMapKpa, clamp(dt * 6, 0, 1));

  // MAF (g/s):
  // - 0 RPM baseline: ~0.05 healthy, 0.62 when soot/dirty intake present
  // - Boost leak INCREASES MAF (turbo draws air that escapes before manifold!)
  // - Intake manifold soot (>3mm) restricts volumetric efficiency (TSB: 49-60 g/s @3000 RPM)
  // - EGR flow displaces fresh air (high actual EGR flow lowers MAF)
  const manifoldSootPenalty =
    faults.intakeManifoldSootMm > 2.5
      ? 1 - clamp((faults.intakeManifoldSootMm - 2.5) / 16, 0, 0.28)
      : 1;
  let mafGs = faults.intakeManifoldSootMm > 3.0 ? 0.62 : 0.05;
  if (engineRunning) {
    // 2.231L 4-stroke air mass formula scaled to real 2AD-FHV data:
    // At 2650 RPM, 200 kPa MAP -> ~98-104 g/s; at 1000 RPM, 95 kPa -> ~11-15 g/s
    const ve = 0.86 * manifoldSootPenalty * (1 - faults.dpnrClogRatio * 0.22);
    const egrDisplacement = 1 - (actualEgrFlowPct / 100) * 0.44;
    const cylinderAirGs =
      (2.231 * (currentRpm / 120) * (currentMapKpa / 101.3) * 1.18 * ve * egrDisplacement);
    // Boost leak adds unmetered-out escaping air seen by MAF upstream of compressor!
    const leakExtraMaf = faults.boostLeakRatio * load * 34;
    mafGs = clamp(cylinderAirGs + leakExtraMaf + Math.sin(t * 5.5) * 0.35, 2.5, 165);
  }

  // --- 5. DPNR Aftertreatment, Differential Pressure & TSB EG-0170T-0311-EN ---
  // Exhaust mass flow proxy
  const exhaustFlowNorm = engineRunning ? clamp(mafGs / 110, 0.04, 1.35) : 0;

  // True physical pressures upstream & downstream of DPNR core
  const trueCoreDeltaKpa = engineRunning
    ? (1.2 + faults.dpnrClogRatio * 36.0) * Math.pow(exhaustFlowNorm, 1.45)
    : 0;
  const trueDownstreamKpa = engineRunning
    ? (0.45 + 2.35 * Math.pow(exhaustFlowNorm, 1.35))
    : 0;
  const trueUpstreamKpa = trueDownstreamKpa + trueCoreDeltaKpa;

  // TSB Test 1: Hose pulsation strength at disconnected hoses
  const pipe1PulsationStrength = engineRunning
    ? clamp((1 - faults.diffPressurePipe1Clog * 0.96) * (0.45 + exhaustFlowNorm * 0.55), 0, 1)
    : 0;
  const pipe2PulsationStrength = engineRunning
    ? clamp(0.45 + exhaustFlowNorm * 0.55, 0, 1)
    : 0;

  // What the Differential Pressure Sensor actually reads:
  let dpfDiffPressureKpa: number;
  if (controls.tsbHosesDisconnected) {
    // Both ports open to atmosphere -> healthy = 0.00 kPa, drifted sensor stays at offset (-0.83 kPa)
    dpfDiffPressureKpa = faults.diffPressureSensorOffsetKpa + Math.sin(t * 3) * 0.02;
  } else if (controls.tsbPluggedHoseRegenTest) {
    // Step 9B: hoses plugged with M8 bolts -> static zero + offset isolated from exhaust pulses
    dpfDiffPressureKpa = 0.05;
  } else {
    // Pipe No.1 blockage attenuates upstream pressure reaching sensor!
    // Downstream Pipe No.2 still transmits trueDownstreamKpa -> P_up_sensed - P_down_sensed goes NEGATIVE!
    const sensedUp = trueUpstreamKpa * (1 - faults.diffPressurePipe1Clog * 0.96);
    const sensedDown = trueDownstreamKpa;
    const rawDelta = faults.diffPressureHosesSwapped
      ? sensedDown - sensedUp
      : sensedUp - sensedDown;

    // Reproduce realistic negative dip under load (-2.71 kPa in owner's P2002 FFD)
    const pipe1Turbulence =
      faults.diffPressurePipe1Clog > 0.5 && engineRunning
        ? Math.sin(t * 1.9) * 0.45 - Math.max(0, Math.sin(t * 0.65)) * 0.55 * exhaustFlowNorm
        : 0;

    dpfDiffPressureKpa = rawDelta + faults.diffPressureSensorOffsetKpa + pipe1Turbulence;
  }
  dpfDiffPressureKpa = Number(clamp(dpfDiffPressureKpa, -6.0, 55.0).toFixed(3));

  // 5th Exhaust Injector & Exhaust Fuel Addition FB (TSB OK < 1.4; owner Avensis = 1.26)
  const exhaustFuelAdditionFb = Number(
    clamp(1.04 + faults.fifthInjectorFault * 0.78 + (faults.diffPressurePipe1Clog > 0.5 ? 0.22 : 0), 0.85, 2.1).toFixed(2)
  );

  // Determine whether DPNR Regeneration runs cleanly or ABORTS!
  const regenRequested = engineRunning && (controls.dpnrRegenActive || controls.tsbPluggedHoseRegenTest);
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
    regenRequested && !fifthInjBlocksRegen && (!dpfRegenAborted || Math.sin(t * 2.2) > 0.2);

  // Thermal model for EGT B1S1 (inlet) & EGT B1S2 (outlet)
  let targetB1S1 = 35;
  let targetB1S2 = 32;
  if (engineRunning) {
    const baseExhTemp = 175 + load * 265 + rpmNorm * 85;
    if (controls.tsbPluggedHoseRegenTest && !fifthInjBlocksRegen && !trueCoreOverloaded) {
      // TSB Step 9B M8-bolt forced regen: healthy DPNR climbs > 600°C!
      targetB1S1 = 588;
      targetB1S2 = 638;
    } else if (regenActiveHealthy) {
      // Healthy exothermic regen: B1S2 rises ABOVE B1S1 (>600°C)
      targetB1S1 = 582;
      targetB1S2 = 628 - (egrInhibitsRegen ? 22 : 0);
    } else if (dpfRegenAborted) {
      // Real Avensis P2002 Freeze Frame thermal signature:
      // B1S1 hits 576°C, B1S2 stalls ~55°C colder at 522°C!
      targetB1S1 = fifthInjBlocksRegen ? 435 : 576.4;
      targetB1S2 = fifthInjBlocksRegen ? 390 : 522.1;
    } else {
      targetB1S1 = baseExhTemp;
      targetB1S2 = baseExhTemp - 18 - faults.dpnrClogRatio * 12;
    }
  } else {
    targetB1S1 = Math.max(25, controls.engineTempC * 0.7);
    targetB1S2 = Math.max(25, controls.engineTempC * 0.65);
  }

  const tempAlpha = clamp(dt * 1.8, 0, 1);
  const currentB1S1C = lerp(runtime.currentB1S1C, targetB1S1, tempAlpha);
  const currentB1S2C = lerp(runtime.currentB1S2C, targetB1S2, tempAlpha);

  const regenThermalProgress = clamp((currentB1S2C - 480) / 150, 0, 1);

  const afLambdaB1S1 = !engineRunning
    ? 1.998
    : dpfRegenAborted
    ? 1.998
    : regenActiveHealthy
    ? 1.18
    : Number(clamp(2.4 - load * 1.05 - faults.boostLeakRatio * 0.45, 0.95, 2.8).toFixed(3));

  let dpfPmBlockStatus: TelemetryFrame['dpfPmBlockStatus'] = 'Normal';
  if (controls.tsbPluggedHoseRegenTest && currentB1S2C > 595) {
    dpfPmBlockStatus = 'TSB Step 9B OK';
  } else if (dpfRegenAborted || faults.dpnrClogRatio > 0.55 || diffSensorCorrupted) {
    dpfPmBlockStatus = 'Block';
  } else if (regenActiveHealthy) {
    dpfPmBlockStatus = 'Regenerating';
  }

  // --- 6. Per-Cylinder Combustion Quality ---
  const railFactor = engineRunning
    ? clamp(currentRailMpa / Math.max(25, targetRailPressureMpa), 0.2, 1.05)
    : 0;
  const airFactor = clamp(1 - faults.egrStuckOpen * 0.55 - faults.boostLeakRatio * 0.28, 0.25, 1);

  const cylinderCombustionQuality: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning) return 0;
    const q =
      railFactor *
      airFactor *
      (1 - faults.injectorFaults[i] * 0.65) *
      (1 - faults.compressionLoss[i] * 0.75) *
      (1 - airBubblePulse * 0.45);
    return Number(clamp(q, 0.08, 1.0).toFixed(2));
  }) as [number, number, number, number];

  // --- 7. Active DTC Evaluation ---
  const activeDtcs: ActiveDtc[] = [];

  if (chargingFaultActive) {
    activeDtcs.push({
      code: 'CHG-12.1V',
      title: 'Alternator / Charging Voltage Low (No OBD DTC)',
      severity: 'critical',
      system: 'Electrical & Charging',
      note: `${batteryVoltageV.toFixed(1)}V running (spec 13.8–14.4V). High risk of roadside breakdown & ECU glitches.`,
    });
  }

  if (
    diffSensorCorrupted ||
    faults.dpnrClogRatio > 0.52 ||
    faults.fifthInjectorFault > 0.45
  ) {
    const p2002Note =
      faults.diffPressurePipe1Clog > 0.45
        ? 'Negative ΔP signature (TSB EG-0170T-0311-EN Pipe No.1 plug + sensor drift). DPNR core likely salvageable.'
        : faults.fifthInjectorFault > 0.45
        ? `5th Injector clogged (Exhaust Fuel Addition FB = ${exhaustFuelAdditionFb} > 1.4).`
        : 'High positive ΔP across DPNR catalyst core.';
    activeDtcs.push({
      code: 'P2002',
      title: 'Particulate Trap Efficiency Below Threshold (Bank 1)',
      severity: 'critical',
      system: 'D-CAT / DPNR',
      note: p2002Note,
    });
  }

  if (faults.egrPassageClogRatio > 0.4 || faults.egrStuckOpen > 0.35) {
    activeDtcs.push({
      code: 'P0400',
      title: 'Exhaust Gas Recirculation Flow Malfunction',
      severity: 'warning',
      system: 'EGR & Intake',
      note:
        faults.egrPassageClogRatio > 0.4
          ? 'Motor/sensor healthy; soot-clogged EGR passage forcing 89% throttle choke & 95 kPa vacuum.'
          : 'EGR valve pintle stuck open, flooding intake with exhaust gas.',
    });
  }

  if (faults.alternatorFailure > 0.55) {
    activeDtcs.push({
      code: 'B2799',
      title: 'Engine Immobiliser System (Low-Voltage Comm Event)',
      severity: 'warning',
      system: 'Immobiliser / ECU',
      note: 'Likely secondary to 12.1V alternator fault. Repair charging first, clear & monitor.',
    });
  }

  if (faults.boostLeakRatio > 0.3 || (faults.vntVaneStuckPosition !== null && faults.vntVaneStuckPosition < 0.35)) {
    activeDtcs.push({
      code: 'P0299',
      title: 'Turbocharger / Supercharger Underboost',
      severity: 'warning',
      system: 'Air & VNT Turbo',
    });
  }

  if (faults.vntVaneStuckPosition !== null && faults.vntVaneStuckPosition > 0.7) {
    activeDtcs.push({
      code: 'P0234',
      title: 'Turbocharger Overboost Condition',
      severity: 'critical',
      system: 'Air & VNT Turbo',
    });
  }

  if (faults.railLeakRatio > 0.35) {
    activeDtcs.push({
      code: 'P0093',
      title: 'Fuel System Leak Detected — Large Leak',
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
      title: 'Exhaust Fuel Addition Injector Circuit / Flow',
      severity: 'warning',
      system: '5th Exhaust Injector',
    });
  }

  const maxInjFault = Math.max(...faults.injectorFaults);
  if (maxInjFault > 0.45) {
    const cylNum = faults.injectorFaults.indexOf(maxInjFault) + 1;
    activeDtcs.push({
      code: `P020${cylNum}`,
      title: `Piezo Injector Trim Out of Spec (Cylinder #${cylNum})`,
      severity: 'warning',
      system: 'Denso Piezo Injectors',
    });
  }

  const maxCompLoss = Math.max(...faults.compressionLoss);
  if (maxCompLoss > 0.45) {
    const cylNum = faults.compressionLoss.indexOf(maxCompLoss) + 1;
    activeDtcs.push({
      code: `P030${cylNum}`,
      title: `Cylinder #${cylNum} Compression / Misfire Imbalance`,
      severity: 'warning',
      system: 'Cylinder Assembly',
    });
  }

  // --- 8. Top-Level Status Badge ---
  let statusLevel: TelemetryFrame['statusLevel'] = 'healthy';
  let statusLabel = isKoeo ? 'KOEO DIAGNOSTIC (0 RPM)' : 'NOMINAL — ALL SYSTEMS OK';
  if (stalled) {
    statusLevel = 'stalled';
    statusLabel = 'ENGINE STALLED';
  } else if (chargingFaultActive) {
    statusLevel = 'charging_alert';
    statusLabel = `CHARGING FAULT: ${batteryVoltageV.toFixed(1)}V`;
  } else if (activeDtcs.length > 0) {
    statusLevel = 'fault';
    statusLabel = `FAULT ACTIVE (${activeDtcs.length} DTC${activeDtcs.length > 1 ? 's' : ''})`;
  }

  const nextRuntime: SimulationRuntimeState = {
    simTimeSec,
    crankAngleDeg: nextCrankAngleDeg,
    currentRpm,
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
    batteryVoltageV,
    chargingFaultActive,
    coolantTempC: controls.engineTempC,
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
    dpfDiffPressureKpa,
    dpfUpstreamKpa: Number(trueUpstreamKpa.toFixed(2)),
    dpfDownstreamKpa: Number(trueDownstreamKpa.toFixed(2)),
    exhaustTempB1S1C: Number(currentB1S1C.toFixed(1)),
    exhaustTempB1S2C: Number(currentB1S2C.toFixed(1)),
    afLambdaB1S1,
    exhaustFuelAdditionFb,
    fifthInjectorDosing,
    dpfPmBlockStatus,
    dpfRegenAborted,
    pipe1PulsationStrength,
    pipe2PulsationStrength,
    cylinderCombustionQuality,
    activeDtcs,
    statusLevel,
    statusLabel,
  };

  return { nextRuntime, telemetry };
}
