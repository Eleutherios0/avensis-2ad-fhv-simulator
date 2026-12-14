import type {
  ActiveDtc,
  EngineControls,
  FaultState,
  TelemetryFrame,
} from './types';
import { computeDrivetrainKinematics } from './kinematics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export interface SimulationRuntimeState {
  simTimeSec: number;
  crankAngleDeg: number;
  wheelAngleRad: number;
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
    wheelAngleRad: 0,
    currentRpm: 820,
    currentRailMpa: 38.5,
    currentB1S1C: 220,
    currentB1S2C: 205,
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

  const isKoeo = controls.keyOnEngineOff || controls.targetRpm <= 0;

  // --- 1. Stall / Cranking / Hunting RPM Dynamics ---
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

  const stallRisk =
    faults.railLeakRatio * 1.15 +
    faults.airInFuelLine * 0.85 +
    (controls.throttle < 0.15 ? faults.egrStuckOpen * 0.72 : 0) +
    (controls.coldStartMode && controls.throttle < 0.15 ? faults.scvSticking * 0.5 : 0);

  const stalled = !isKoeo && stallRisk > 0.92;

  let desiredRpm = isKoeo || stalled ? 0 : controls.tsbMaf3000Test ? 3000 : controls.targetRpm;
  const effectiveThrottle = controls.tsbMaf3000Test ? 0.06 : controls.throttle;
  if (!isKoeo && !stalled) {
    const minIdle =
      controls.tsbPluggedHoseRegenTest || controls.soxSulfurRegenActive
        ? 1150
        : controls.dpnrRegenActive && effectiveThrottle > 0.22
        ? 1150
        : controls.coldStartMode || controls.engineTempC < 65
        ? 1000
        : 790;
    desiredRpm = Math.max(desiredRpm, minIdle);

    desiredRpm *= 1 - faults.dpnrClogRatio * 0.28 * effectiveThrottle;
    desiredRpm *= 1 - faults.boostLeakRatio * 0.12 * effectiveThrottle;
    desiredRpm += scvOsc * 165 - airBubblePulse * 240;
    const firingRipple =
      (avgCompLoss * 45 + avgInjFault * 35) *
      Math.sin((runtime.crankAngleDeg * Math.PI) / 180);
    desiredRpm -= firingRipple;
    desiredRpm = clamp(desiredRpm, 420, 5200);
  }

  const rpmAlpha = clamp(dt * 6.5, 0, 1);
  const currentRpm = isKoeo || stalled
    ? lerp(runtime.currentRpm, 0, clamp(dt * 8, 0, 1))
    : lerp(runtime.currentRpm, desiredRpm, rpmAlpha);
  const engineRunning = currentRpm > 120;

  const degPerSec = currentRpm * 6 * timeScale;
  const nextCrankAngleDeg = paused
    ? runtime.crankAngleDeg
    : (runtime.crankAngleDeg + degPerSec * dt) % 720;

  // --- 1B. EA60 6-Speed Transaxle & Wheel Rotation ---
  const drivetrain = computeDrivetrainKinematics(
    engineRunning ? currentRpm : 0,
    controls.selectedGear ?? 0,
    controls.clutchPedalPct ?? 0
  );
  // Scale visual wheel angular velocity cleanly with timeScale so spokes/chevrons are ultra-easy to read
  const wheelRadPerSec = ((drivetrain.wheelRpm * 2 * Math.PI) / 60) * Math.max(0.22, timeScale * 3.5);
  const nextWheelAngleRad = paused
    ? runtime.wheelAngleRad
    : (runtime.wheelAngleRad + wheelRadPerSec * dt) % (Math.PI * 200);

  const rpmNorm = clamp((currentRpm - 750) / 3000, 0, 1);
  const load = engineRunning
    ? clamp(effectiveThrottle * 0.92 + rpmNorm * (0.05 + effectiveThrottle * 0.16), 0.04, 1)
    : 0;

  // --- 2. Electrical & RLO Smart Charging System (NCF288E p.1173 & RM01N3E CHG_ONVEH / TIM_05) ---
  const voltageRipple = Math.sin(t * 2.3) * 0.04 + Math.cos(t * 0.7) * 0.03;
  let rloTargetVoltageV = 14.1;
  let smartChargingEcoMode = false;

  if (controls.activeTestAltVoltageV !== null && controls.activeTestAltVoltageV !== undefined) {
    // Techstream Active Test: Control the Voltage of Alternator (12.5 to 14.8 V)
    rloTargetVoltageV = clamp(controls.activeTestAltVoltageV, 12.5, 14.8);
  } else if (controls.electricalLoadOn || controls.coldStartMode || controls.engineTempC < 65) {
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

  if (!engineRunning) {
    batteryVoltageV = 12.52 - faults.alternatorFailure * 0.18 - (controls.electricalLoadOn ? 0.32 : 0) + voltageRipple * 0.25;
    alternatorDutyPct = 0;
    batteryCurrentIbA = controls.electricalLoadOn ? -28.5 : -4.2;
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
  // RM01N3E TIM_05: Idle rail pressure = 37 to 43 MPa (target 20–180 MPa)
  const targetRailPressureMpa = !engineRunning
    ? 0.2
    : clamp(38 + load * 92 + rpmNorm * 36 + (controls.coldStartMode ? 5 : 0), 35, 180);

  const railOscMpa = scvOsc * 22 - airBubblePulse * 28;
  const leakLossMpa = targetRailPressureMpa * faults.railLeakRatio * 0.72;
  const rawActualRail = !engineRunning
    ? 0.2
    : clamp(targetRailPressureMpa + railOscMpa - leakLossMpa, 6, 185);
  const currentRailMpa = lerp(runtime.currentRailMpa, rawActualRail, clamp(dt * 10, 0, 1));

  // NCF288E p.1196: IDLO (B32-62) -> EDU IJEN (4.0-5.5V) active at warm idle to soften piezo actuation noise
  const piezoQuietIdleIdloActive =
    engineRunning && currentRpm < 980 && effectiveThrottle < 0.16 && controls.engineTempC >= 65;

  const targetScvCurrentMa = !engineRunning
    ? 0
    : clamp(
        1540 - load * 195 + scvOsc * 140 - faults.railLeakRatio * 180,
        950,
        1850
      );

  const baseHealthyCorrections: [number, number, number, number] = [-0.2, -0.2, 0.4, -0.4];
  const injectorCorrections: [number, number, number, number] = [0, 1, 2, 3].map((i) => {
    if (!engineRunning) return 0;
    const fInj = faults.injectorFaults[i];
    const fComp = faults.compressionLoss[i];
    const faultTrim = fInj * (i % 2 === 0 ? 4.1 : -3.8) + fComp * 3.1;
    const microJitter = Math.sin(t * (2.1 + i * 0.7)) * 0.06;
    return Number(clamp(baseHealthyCorrections[i] + faultTrim + microJitter, -5.0, 5.0).toFixed(2));
  }) as [number, number, number, number];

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
  let targetVntPct = !engineRunning
    ? 0
    : clamp(82 - load * 28 - rpmNorm * 14, 32, 88);
  if (faults.vntVaneStuckPosition !== null) {
    targetVntPct = faults.vntVaneStuckPosition * 100;
  }
  const currentVntPct = lerp(runtime.currentVntPct, targetVntPct, clamp(dt * 5, 0, 1));
  const vntVacuumKpa = engineRunning
    ? Number(clamp((currentVntPct / 78) * 42.2, 5, 65).toFixed(1))
    : 0;

  const vntBoostFactor =
    faults.vntVaneStuckPosition === null
      ? 1.0
      : faults.vntVaneStuckPosition < 0.35
      ? 0.38
      : 1.32;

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

  const glowPlugPowerPct = controls.coldStartMode
    ? 100
    : controls.engineTempC < 60
    ? Math.round(clamp(((60 - controls.engineTempC) / 45) * 90, 15, 95))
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

  const exhaustFuelAdditionFb = Number(
    clamp(1.04 + faults.fifthInjectorFault * 0.78 + (faults.diffPressurePipe1Clog > 0.5 ? 0.22 : 0), 0.85, 2.1).toFixed(2)
  );

  // Periodic NOx storage-reduction rich spike every ~18s sim time when warm (TI5 line 242: FIV pulses every 1-2 min even at warm idle!)
  const noxCyclePhase = t % 18;
  const noxRichSpikeActive =
    engineRunning &&
    controls.engineTempC >= 70 &&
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
    targetB1S1 = Math.max(25, controls.engineTempC * 0.7);
    targetB1S2 = Math.max(25, controls.engineTempC * 0.65);
  }

  const tempAlpha = clamp(dt * 1.8, 0, 1);
  const currentB1S1C = lerp(runtime.currentB1S1C, targetB1S1, tempAlpha);
  const currentB1S2C = lerp(runtime.currentB1S2C, targetB1S2, tempAlpha);
  const regenThermalProgress = clamp((currentB1S2C - 480) / 170, 0, 1);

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

  if (faults.boostLeakRatio > 0.3 || (faults.vntVaneStuckPosition !== null && faults.vntVaneStuckPosition < 0.35)) {
    activeDtcs.push({
      code: 'P0299',
      title: 'Turbocharger / Supercharger Underboost (VNT / Charge Leak)',
      severity: 'warning',
      system: 'IHI VNT & E-VRV',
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
  let statusLabel = isKoeo
    ? 'KOEO DIAGNOSTIC (0 RPM)'
    : smartChargingEcoMode && activeDtcs.length === 0
    ? `RLO SMART ECO (${batteryVoltageV.toFixed(1)}V • OK)`
    : 'NOMINAL — ALL SYSTEMS OK';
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
    wheelAngleRad: nextWheelAngleRad,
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
    rloTargetVoltageV: Number(rloTargetVoltageV.toFixed(2)),
    alternatorDutyPct,
    batteryCurrentIbA,
    smartChargingEcoMode,
    chargingFaultActive,
    piezoQuietIdleIdloActive,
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
    activeDtcs,
    statusLevel,
    statusLabel,
  };

  return { nextRuntime, telemetry };
}
