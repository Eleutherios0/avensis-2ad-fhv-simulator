import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { POS, RAIL_Y, RAIL_Z } from '../data/dimensions';
import { createAerodynamicStreakGeometry } from './SculptedGeometries';

interface FlowEffectsProps {
  clippingPlanes: THREE.Plane[];
}

interface LaminarStreamDef {
  curve: THREE.CatmullRomCurve3;
  coreGeo: THREE.TubeGeometry;
  count: number;
  radialScale: number;
  lengthScale: number;
}

const DUMMY = new THREE.Object3D();
const COLOR_TMP = new THREE.Color();
const FORWARD_Z = new THREE.Vector3(0, 0, 1);
const QUAT_TMP = new THREE.Quaternion();

/**
 * Engineering-Grade Laminar Fluid & Gas Flow Visualization (ZERO wobbling cartoon spheres!):
 * 1. Exact Concentric Fluid/Gas Core Columns matching every subsystem pipe centerline 1:1 (never leaves pipe walls!).
 * 2. Sleek Tangent-Aligned Aerodynamic Flow Streaks gliding strictly along each pipe axis (`Quaternion.setFromUnitVectors`),
 *    making flow medium, temperature/pressure transitions, thermostat gating (<82°C vs >=82°C), and flow direction crystal-clear!
 * 3. Soft dissipating volumetric exhaust plume wisps exiting behind the rear bumper tailpipe.
 */
export const FlowEffects: React.FC<FlowEffectsProps> = ({ clippingPlanes }) => {
  const intakeStreakRef = useRef<THREE.InstancedMesh>(null);
  const hotBoostStreakRef = useRef<THREE.InstancedMesh>(null);
  const coldBoostStreakRef = useRef<THREE.InstancedMesh>(null);
  const leakWispRef = useRef<THREE.InstancedMesh>(null);
  const fuelStreakRef = useRef<THREE.InstancedMesh>(null);
  const egrStreakRef = useRef<THREE.InstancedMesh>(null);
  const exhaustStreakRef = useRef<THREE.InstancedMesh>(null);
  const tailpipePlumeRef = useRef<THREE.InstancedMesh>(null);
  const coolantBypassStreakRef = useRef<THREE.InstancedMesh>(null);
  const coolantRadUpperStreakRef = useRef<THREE.InstancedMesh>(null);
  const coolantRadLowerStreakRef = useRef<THREE.InstancedMesh>(null);
  const oilStreakRef = useRef<THREE.InstancedMesh>(null);

  // Inner continuous fluid/gas volume core refs
  const intakeCoreRef = useRef<THREE.Mesh>(null);
  const hotBoostCoreRef = useRef<THREE.Mesh>(null);
  const coldBoostCoreRef = useRef<THREE.Mesh>(null);
  const fuelCoreRef = useRef<THREE.Mesh>(null);
  const egrCoreRef = useRef<THREE.Mesh>(null);
  const exhaustCoreRef = useRef<THREE.Mesh>(null);
  const coolantBypassCoreRef = useRef<THREE.Mesh>(null);
  const coolantUpperCoreRef = useRef<THREE.Mesh>(null);
  const coolantLowerCoreRef = useRef<THREE.Mesh>(null);
  const oilCoreRef = useRef<THREE.Mesh>(null);

  const streakGeo = useMemo(() => createAerodynamicStreakGeometry(), []);
  const plumeWispGeo = useMemo(() => new THREE.SphereGeometry(1, 12, 10), []);

  const streams = useMemo(() => {
    const makeStream = (
      pts: THREE.Vector3[],
      coreRadius: number,
      tubularSegs: number,
      count: number,
      radialScale: number,
      lengthScale: number
    ): LaminarStreamDef => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const coreGeo = new THREE.TubeGeometry(curve, tubularSegs, coreRadius, 12, false);
      return { curve, coreGeo, count, radialScale, lengthScale };
    };

    // 1. Fresh Cold Intake Air: Snorkel -> Airbox -> MAF -> Corrugated Duct -> +X VNT Turbo Compressor (Exact IntakeTurboSubsystem curve!)
    const intake = makeStream(
      [
        new THREE.Vector3(POS.intakeSnorkel[0] - 0.35, POS.intakeSnorkel[1], POS.intakeSnorkel[2] + 0.32),
        new THREE.Vector3(POS.intakeSnorkel[0], POS.intakeSnorkel[1] - 0.04, POS.intakeSnorkel[2] - 0.35),
        new THREE.Vector3(POS.airbox[0] + 0.12, POS.airbox[1] + 0.06, POS.airbox[2] + 0.48),
        new THREE.Vector3(POS.airbox[0] - 0.36, POS.airbox[1] + 0.1, POS.airbox[2] - 0.35),
        new THREE.Vector3(POS.mafSensor[0], POS.mafSensor[1], POS.mafSensor[2]),
        new THREE.Vector3(2.26, 2.66, -0.88),
        new THREE.Vector3(1.68, 2.54, -1.56),
        new THREE.Vector3(POS.turboCenter[0] + 0.56, POS.turboCenter[1] + 0.06, POS.turboCenter[2]),
      ],
      0.068,
      44,
      18,
      0.095,
      0.11
    );

    // 2A. Hot Compressed Turbo Charge Air: +X Compressor -> Under Sump -> +X Intercooler End-Tank (Exact hotChargeCurve!)
    const hotBoost = makeStream(
      [
        new THREE.Vector3(POS.turboCenter[0] + 0.42, POS.turboCenter[1] - 0.34, POS.turboCenter[2] + 0.16),
        new THREE.Vector3(1.18, -0.95, -1.65),
        new THREE.Vector3(1.42, -1.42, 0.45),
        new THREE.Vector3(1.62, -0.62, 2.55),
        new THREE.Vector3(POS.intercooler[0] + 1.38, POS.intercooler[1], POS.intercooler[2]),
      ],
      0.062,
      36,
      16,
      0.088,
      0.105
    );

    // 2B. Intercooler-Cooled Charge Air: -X Intercooler End-Tank -> Up into Vertical Diesel Throttle -> Cast Box Intake Plenum!
    const coldBoost = makeStream(
      [
        new THREE.Vector3(POS.intercooler[0] - 1.38, POS.intercooler[1], POS.intercooler[2]),
        new THREE.Vector3(-1.72, 0.58, 2.95),
        new THREE.Vector3(-1.56, 1.48, 1.92),
        new THREE.Vector3(POS.dieselThrottle[0], POS.dieselThrottle[1] - 0.16, POS.dieselThrottle[2]),
        new THREE.Vector3(POS.dieselThrottle[0], POS.dieselThrottle[1] + 0.34, POS.dieselThrottle[2] - 0.18),
        new THREE.Vector3(-1.12, POS.intakeManifold[1], POS.intakeManifold[2]),
        new THREE.Vector3(1.25, POS.intakeManifold[1], POS.intakeManifold[2]),
      ],
      0.062,
      36,
      16,
      0.088,
      0.105
    );

    // 2C. Boost Hose Leak Jet (only visible when boostLeakRatio fault > 0.15)
    const leakCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.62, 1.48, 2.15),
      new THREE.Vector3(-2.15, 1.95, 2.85),
      new THREE.Vector3(-2.65, 2.45, 3.45),
    ]);

    // 3. Diesel Fuel Stream: Fuel Filter -> Outboard +X Low-Pressure Line -> HP3 Pump -> Top Supply Pipe -> Rail Port #4 -> Rail!
    const fuel = makeStream(
      [
        new THREE.Vector3(POS.fuelFilter[0] + 0.08, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] + 0.08),
        new THREE.Vector3(2.74, 2.98, -0.58),
        new THREE.Vector3(POS.hpPumpScv[0] + 0.22, POS.hpPumpScv[1] + 0.06, POS.hpPumpScv[2] - 0.14),
        new THREE.Vector3(2.12, 3.48, 0.46),
        new THREE.Vector3(1.82, 3.84, 0.50),
        new THREE.Vector3(1.16, 3.84, 0.50),
        new THREE.Vector3(0.96, RAIL_Y, RAIL_Z),
        new THREE.Vector3(-1.44, RAIL_Y, RAIL_Z),
      ],
      0.022,
      38,
      18,
      0.038,
      0.055
    );

    // 4. PHOTO-VERIFIED EGR Gas Path (NCF288E p.79 + ig_buscapiezas_014 + DPAMFMIPVFE_001):
    // Rear Exhaust (-X #1 drop) -> Rear 5-Layer EGR Cooler -> +X Bypass Valve -> INTERNAL +X CYLINDER HEAD BORE (Z=-0.82 -> +0.76)
    // -> Front 2-Bolt Head Port -> Front Corrugated Stainless Pipe 25611-26010 -> Front 25620-26090 EGR Valve -> Intake!
    const egr = makeStream(
      [
        new THREE.Vector3(-1.32, POS.exhaustManifold[1] - 0.08, -1.04),
        new THREE.Vector3(-0.98, POS.egrCooler[1] + 0.06, POS.egrCooler[2]),
        new THREE.Vector3(POS.egrCooler[0], POS.egrCooler[1], POS.egrCooler[2]),
        new THREE.Vector3(POS.egrBypassPod[0], POS.egrBypassPod[1], POS.egrBypassPod[2]),
        new THREE.Vector3(1.48, 2.38, -1.16),
        new THREE.Vector3(POS.egrHeadRearPort[0], POS.egrHeadRearPort[1], POS.egrHeadRearPort[2]),
        new THREE.Vector3(POS.egrHeadFrontPort[0], POS.egrHeadFrontPort[1], POS.egrHeadFrontPort[2]),
        new THREE.Vector3(1.74, 2.94, 1.38),
        new THREE.Vector3(0.85, 3.16, 1.56),
        new THREE.Vector3(-0.15, 3.18, 1.56),
        new THREE.Vector3(POS.egrValve[0] + 0.08, POS.egrValve[1] + 0.30, POS.egrValve[2] + 0.08),
        new THREE.Vector3(POS.egrValve[0], POS.egrValve[1], POS.egrValve[2]),
        new THREE.Vector3(POS.egrValve[0], POS.intakeManifold[1] + 0.02, POS.intakeManifold[2]),
      ],
      0.044,
      44,
      18,
      0.066,
      0.084
    );

    // 5. Full 3.56m Exhaust Gas Path: Collector -> VNT Turbine -> Downpipe -> DPNR -> DOC -> Resonator -> Over-Axle -> Muffler -> Tailpipe!
    const exhaust = makeStream(
      [
        new THREE.Vector3(0.16, 2.28, -1.62),
        new THREE.Vector3(POS.turboCenter[0] - 0.36, POS.turboCenter[1] + 0.1, POS.turboCenter[2]),
        new THREE.Vector3(POS.turboCenter[0] - 0.42, POS.turboCenter[1] - 0.14, POS.turboCenter[2] - 0.16),
        new THREE.Vector3(0.36, 1.12, -2.42),
        new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1] + 0.05, POS.dpnrCenter[2] + 1.25),
        new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1], POS.dpnrCenter[2] - 1.25),
        new THREE.Vector3(POS.docCatalyst[0], POS.docCatalyst[1], POS.docCatalyst[2] + 0.75),
        new THREE.Vector3(POS.docCatalyst[0], POS.docCatalyst[1], POS.docCatalyst[2] - 0.75),
        new THREE.Vector3(POS.resonator[0], POS.resonator[1], POS.resonator[2] + 1.05),
        new THREE.Vector3(POS.resonator[0], POS.resonator[1], POS.resonator[2] - 1.3),
        new THREE.Vector3(0.65, -0.92, -23.5),
        new THREE.Vector3(1.15, -0.18, -27.55),
        new THREE.Vector3(POS.rearMuffler[0] - 0.15, POS.rearMuffler[1], POS.rearMuffler[2] + 1.15),
        new THREE.Vector3(POS.rearMuffler[0] + 0.15, POS.rearMuffler[1] - 0.05, POS.rearMuffler[2] - 1.18),
        new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2] + 0.85),
        new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2]),
      ],
      0.072,
      80,
      36,
      0.098,
      0.135
    );

    // Soft Dissipating Tailpipe Vapor Plume behind Rear Bumper
    const tailpipePlumeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2] - 0.08),
      new THREE.Vector3(POS.tailpipeExit[0] + 0.08, POS.tailpipeExit[1] + 0.06, POS.tailpipeExit[2] - 1.1),
      new THREE.Vector3(POS.tailpipeExit[0] + 0.22, POS.tailpipeExit[1] + 0.24, POS.tailpipeExit[2] - 2.6),
    ]);

    // 6A. Always-Circulating Internal Engine Bypass Coolant Loop: Head -> EGR Cooler -> Turbo Jacket -> Heater Core -> Water Pump (Exact heaterLoopCurve!)
    const coolantBypass = makeStream(
      [
        new THREE.Vector3(-1.35, 1.72, -1.05),
        new THREE.Vector3(POS.egrCooler[0], POS.egrCooler[1] - 0.24, POS.egrCooler[2]),
        new THREE.Vector3(POS.turboCenter[0] + 0.05, POS.turboCenter[1] - 0.42, POS.turboCenter[2]),
        new THREE.Vector3(POS.heaterCore[0] + 0.45, POS.heaterCore[1], POS.heaterCore[2]),
        new THREE.Vector3(POS.heaterCore[0] - 0.45, POS.heaterCore[1], POS.heaterCore[2]),
        new THREE.Vector3(-2.62, 1.55, -1.65),
        new THREE.Vector3(-2.62, 0.95, 0.45),
        new THREE.Vector3(POS.waterPump[0] + 0.18, POS.waterPump[1] + 0.14, POS.waterPump[2] - 0.16),
      ],
      0.028,
      44,
      16,
      0.045,
      0.062
    );

    // 6B. Thermostat-Gated Upper Hot Radiator Hose (Verified ad_cooling.png #5): +X Front Cylinder Head Outlet -> Radiator Top!
    const coolantUpper = makeStream(
      [
        new THREE.Vector3(POS.upperWaterOutlet[0], POS.upperWaterOutlet[1], POS.upperWaterOutlet[2]),
        new THREE.Vector3(1.92, 2.32, 2.35),
        new THREE.Vector3(1.58, 2.15, POS.radiator[2] - 0.12),
      ],
      0.052,
      24,
      10,
      0.075,
      0.088
    );

    // 6C. Thermostat-Gated Lower Cold Radiator Hose (Verified ad_cooling.png #7/#8): -X Radiator Bottom -> -X Thermostat -> Water Pump!
    const coolantLower = makeStream(
      [
        new THREE.Vector3(-1.62, 0.78, POS.radiator[2] - 0.12),
        new THREE.Vector3(-1.82, 0.68, 2.85),
        new THREE.Vector3(POS.thermostat[0], POS.thermostat[1], POS.thermostat[2]),
        new THREE.Vector3(-1.95, 0.48, 1.05),
        new THREE.Vector3(POS.waterPump[0] + 0.22, POS.waterPump[1], POS.waterPump[2] + 0.12),
      ],
      0.052,
      28,
      12,
      0.075,
      0.088
    );

    // 7. Pressurized Engine Oil Feed: Oil Filter/Cooler -> VNT Turbo Center Bearing (Exact turboOilFeedCurve!)
    const oil = makeStream(
      [
        new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1] + 0.24, POS.oilFilterCooler[2]),
        new THREE.Vector3(-2.65, 0.35, 0.72),
        new THREE.Vector3(-2.45, 1.72, -1.22),
        new THREE.Vector3(-0.55, 2.58, -1.92),
        new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.36, POS.turboCenter[2]),
      ],
      0.018,
      30,
      14,
      0.032,
      0.048
    );

    return {
      intake,
      hotBoost,
      coldBoost,
      leakCurve,
      fuel,
      egr,
      exhaust,
      tailpipePlumeCurve,
      coolantBypass,
      coolantUpper,
      coolantLower,
      oil,
    };
  }, []);

  const phaseRef = useRef(0);

  useFrame((_, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry } = liveSim;
    const { faults, visibleSubsystems, teardownProgress, partSpreadFactor, xrayMode, cutawayAxis } = state;
    const hideBecauseExploded = teardownProgress > 0.25 || partSpreadFactor > 0.12;
    // In Realistic Solid PBR Studio Mode (!xrayMode & no cutaway), hide internal pipe fluid streaks so solid metal pipes look 100% real!
    const showInternalFlows = xrayMode || cutawayAxis !== 'none';
    const running = telemetry.rpm > 90 && !hideBecauseExploded && showInternalFlows;

    if (!state.paused && running) {
      const speedMult = Math.max(0.22, (telemetry.rpm / 1100) * Math.max(0.38, state.timeScale * 4.8));
      phaseRef.current += dt * speedMult * 0.36;
    }
    const pBase = phaseRef.current;

    const updateLaminarStreaks = (
      mesh: THREE.InstancedMesh | null,
      coreMesh: THREE.Mesh | null,
      def: LaminarStreamDef,
      active: boolean,
      speedScale: number,
      densityRatio: number,
      coreColorHex: string,
      coreOpacity: number,
      colorFn: (u: number, idx: number) => THREE.Color
    ) => {
      if (coreMesh) {
        coreMesh.visible = active && coreOpacity > 0.02;
        if (coreMesh.visible) {
          const cMat = coreMesh.material as THREE.MeshBasicMaterial;
          cMat.color.set(coreColorHex);
          cMat.opacity = coreOpacity;
        }
      }
      if (!mesh) return;
      mesh.visible = active;
      if (!active) return;

      const visibleCount = Math.max(1, Math.round(def.count * Math.max(0, Math.min(1, densityRatio))));
      const velocityStretch = 0.85 + Math.min(0.85, speedScale * 0.35);

      for (let i = 0; i < def.count; i++) {
        if (i >= visibleCount) {
          DUMMY.scale.set(0, 0, 0);
          DUMMY.updateMatrix();
          mesh.setMatrixAt(i, DUMMY.matrix);
          continue;
        }
        const u = Math.min(0.996, Math.max(0.004, ((i / visibleCount) + pBase * speedScale) % 1));
        const pos = def.curve.getPointAt(u);
        const tangent = def.curve.getTangentAt(u);
        QUAT_TMP.setFromUnitVectors(FORWARD_Z, tangent);

        DUMMY.position.copy(pos);
        DUMMY.quaternion.copy(QUAT_TMP);
        // Smooth fade-in/fade-out at pipe ends so streaks never pop abruptly
        const endTaper = Math.min(1, u * 10, (1 - u) * 10);
        const rS = def.radialScale * (0.65 + 0.35 * endTaper);
        const lS = def.lengthScale * velocityStretch * (0.55 + 0.45 * endTaper);
        DUMMY.scale.set(rS, rS, lS);
        DUMMY.updateMatrix();
        mesh.setMatrixAt(i, DUMMY.matrix);
        mesh.setColorAt(i, colorFn(u, i));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    // 1. Fresh Intake Air (crisp sky-blue)
    const mafNorm = Math.max(0.32, Math.min(1, telemetry.mafGs / 75));
    updateLaminarStreaks(
      intakeStreakRef.current,
      intakeCoreRef.current,
      streams.intake,
      running && visibleSubsystems.intake_turbo,
      0.85 + telemetry.mafGs / 130,
      mafNorm,
      '#38bdf8',
      0.16 + mafNorm * 0.12,
      () => COLOR_TMP.set('#bae6fd')
    );

    // 2A. Hot Turbo-Compressed Air (Compressor -> Intercooler: bright amber-orange!)
    const boostNorm = Math.max(0.3, Math.min(1, (telemetry.mapKpa - 85) / 140));
    updateLaminarStreaks(
      hotBoostStreakRef.current,
      hotBoostCoreRef.current,
      streams.hotBoost,
      running && visibleSubsystems.intake_turbo,
      1.1 + boostNorm * 0.55,
      Math.max(0.4, 1 - faults.boostLeakRatio * 0.35),
      '#f97316',
      0.18 + boostNorm * 0.16,
      () => COLOR_TMP.set('#fdba74')
    );

    // 2B. Intercooler-Cooled Charge Air (Intercooler -> Throttle -> Manifold: crisp cyan-turquoise, turning violet if P0400 throttle chokes!)
    const chokedVac = telemetry.actualThrottlePct > 55 && telemetry.mapKpa < 98;
    updateLaminarStreaks(
      coldBoostStreakRef.current,
      coldBoostCoreRef.current,
      streams.coldBoost,
      running && visibleSubsystems.intake_turbo,
      1.05 + boostNorm * 0.45,
      Math.max(0.35, 1 - faults.boostLeakRatio * 0.55),
      chokedVac ? '#a855f7' : '#06b6d4',
      0.18 + boostNorm * 0.14,
      (u) => (u > 0.6 && chokedVac ? COLOR_TMP.set('#e9d5ff') : COLOR_TMP.set('#67e8f9'))
    );

    // 2C. Boost Hose Leak Mist (only when boostLeakRatio > 0.15)
    if (leakWispRef.current) {
      const leakActive = running && visibleSubsystems.intake_turbo && faults.boostLeakRatio > 0.15;
      leakWispRef.current.visible = leakActive;
      if (leakActive) {
        for (let i = 0; i < 12; i++) {
          const u = ((i / 12) + pBase * 1.9) % 1;
          const pos = streams.leakCurve.getPointAt(u);
          const tan = streams.leakCurve.getTangentAt(u);
          QUAT_TMP.setFromUnitVectors(FORWARD_Z, tan);
          DUMMY.position.copy(pos);
          DUMMY.quaternion.copy(QUAT_TMP);
          const s = (0.04 + u * 0.14) * faults.boostLeakRatio;
          DUMMY.scale.set(s, s, s * 2.2);
          DUMMY.updateMatrix();
          leakWispRef.current.setMatrixAt(i, DUMMY.matrix);
          leakWispRef.current.setColorAt(i, COLOR_TMP.set('#fed7aa'));
        }
        leakWispRef.current.instanceMatrix.needsUpdate = true;
        if (leakWispRef.current.instanceColor) leakWispRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 3. Diesel Fuel Column & Velocity Streaks (emerald green liquid; shows white air voids ONLY if airInFuelLine fault active!)
    updateLaminarStreaks(
      fuelStreakRef.current,
      fuelCoreRef.current,
      streams.fuel,
      running && visibleSubsystems.fuel,
      0.95 * Math.max(0.35, 1 - faults.railLeakRatio * 0.55),
      Math.max(0.35, 1 - faults.railLeakRatio * 0.45),
      '#16a34a',
      0.34,
      (u, idx) => {
        if (faults.airInFuelLine > 0.2 && u < 0.52 && idx % 3 === 0) return COLOR_TMP.set('#f8fafc');
        return COLOR_TMP.set('#86efac');
      }
    );

    // 4. Recirculated EGR Gas (violet stream; slows & dims downstream when EGR passage is clogged >45%)
    const egrFlowRatio = Math.max(0, Math.min(1, telemetry.actualEgrFlowPct / 60));
    const egrBackpressure = faults.egrPassageClogRatio > 0.45 && telemetry.targetEgrPct > 35;
    updateLaminarStreaks(
      egrStreakRef.current,
      egrCoreRef.current,
      streams.egr,
      running && visibleSubsystems.exhaust_dcat && (egrFlowRatio > 0.04 || egrBackpressure),
      egrBackpressure ? 0.28 : 0.78,
      egrBackpressure ? 0.45 : Math.max(0.3, egrFlowRatio),
      '#9333ea',
      egrBackpressure ? 0.14 : 0.22,
      (u) => (egrBackpressure && u > 0.72 ? COLOR_TMP.set('#581c87') : COLOR_TMP.set('#e9d5ff'))
    );

    // 5. Full Exhaust Gas Stream: Fiery orange-red leaving engine/turbo -> glowing gold in DPNR regen -> clean silver-gray after DPNR/DOC!
    const exhaustSlowdown = Math.max(0.32, 1 - faults.dpnrClogRatio * 0.65);
    const regenHot = telemetry.exhaustTempB1S2C >= 590;
    updateLaminarStreaks(
      exhaustStreakRef.current,
      exhaustCoreRef.current,
      streams.exhaust,
      running && visibleSubsystems.exhaust_dcat,
      0.85 * exhaustSlowdown,
      0.92,
      regenHot ? '#ea580c' : '#64748b',
      0.16,
      (u) => {
        if (u < 0.22) return COLOR_TMP.set('#fb7185'); // Hot turbine/downpipe gas
        if (regenHot && u < 0.42) return COLOR_TMP.set('#fde047'); // >600°C DPNR soot oxidation
        return COLOR_TMP.set('#cbd5e1'); // Clean D-CAT filtered exhaust gas
      }
    );

    // 5B. Soft Expanding Exhaust Vapor Plume behind Rear Tailpipe (gentle dissipating mist, stronger when cold <45°C or smoky fault!)
    if (tailpipePlumeRef.current) {
      const plumeActive = running && visibleSubsystems.exhaust_dcat;
      tailpipePlumeRef.current.visible = plumeActive;
      if (plumeActive) {
        const smoky = faults.egrStuckOpen > 0.4 || faults.boostLeakRatio > 0.4;
        const coldVapor = telemetry.coolantTempC < 50;
        for (let i = 0; i < 14; i++) {
          const u = ((i / 14) + pBase * 1.15) % 1;
          const pos = streams.tailpipePlumeCurve.getPointAt(u);
          const tan = streams.tailpipePlumeCurve.getTangentAt(u);
          QUAT_TMP.setFromUnitVectors(FORWARD_Z, tan);
          DUMMY.position.set(
            pos.x + Math.sin(u * 6 + i) * u * 0.12,
            pos.y + u * 0.14,
            pos.z
          );
          DUMMY.quaternion.copy(QUAT_TMP);
          const fade = Math.sin(u * Math.PI);
          const baseR = (0.09 + u * 0.34) * fade * (smoky ? 1.25 : coldVapor ? 1.05 : 0.72);
          DUMMY.scale.set(baseR, baseR * 0.85, baseR * 1.9);
          DUMMY.updateMatrix();
          tailpipePlumeRef.current.setMatrixAt(i, DUMMY.matrix);
          tailpipePlumeRef.current.setColorAt(
            i,
            COLOR_TMP.set(smoky ? '#334155' : coldVapor ? '#e2e8f0' : '#94a3b8')
          );
        }
        tailpipePlumeRef.current.instanceMatrix.needsUpdate = true;
        if (tailpipePlumeRef.current.instanceColor) tailpipePlumeRef.current.instanceColor.needsUpdate = true;
      }
    }

    // 6A. Internal Coolant Bypass Loop (EGR Cooler -> Turbo Water Jacket -> Cabin Heater -> Water Pump: ALWAYS circulates when pump spins!)
    const warmBlend = Math.max(0, Math.min(1, (telemetry.coolantTempC - 25) / 62));
    updateLaminarStreaks(
      coolantBypassStreakRef.current,
      coolantBypassCoreRef.current,
      streams.coolantBypass,
      running && visibleSubsystems.cooling,
      0.72,
      0.88,
      warmBlend > 0.6 ? '#f43f5e' : '#14b8a6',
      0.34,
      () => COLOR_TMP.set(warmBlend > 0.6 ? '#fda4af' : '#5eead4')
    );

    // 6B & 6C. Radiator Upper & Lower Hoses — GATED BY 82°C WAX THERMOSTAT!
    // Below 82°C (thermostatOpenPct <= 2%), liquid sits stationary inside radiator hoses; once >=82°C, hot coolant surges into radiator!
    const thermoFlow = Math.max(0, telemetry.thermostatOpenPct / 100);
    const radFlowActive = running && visibleSubsystems.cooling && thermoFlow > 0.02;
    if (coolantUpperCoreRef.current && !radFlowActive) {
      coolantUpperCoreRef.current.visible = visibleSubsystems.cooling && !hideBecauseExploded;
      const m = coolantUpperCoreRef.current.material as THREE.MeshBasicMaterial;
      m.color.set('#0891b2');
      m.opacity = 0.2;
    }
    if (coolantLowerCoreRef.current && !radFlowActive) {
      coolantLowerCoreRef.current.visible = visibleSubsystems.cooling && !hideBecauseExploded;
      const m = coolantLowerCoreRef.current.material as THREE.MeshBasicMaterial;
      m.color.set('#0284c7');
      m.opacity = 0.22;
    }
    updateLaminarStreaks(
      coolantRadUpperStreakRef.current,
      radFlowActive ? coolantUpperCoreRef.current : null,
      streams.coolantUpper,
      radFlowActive,
      0.45 + thermoFlow * 0.65,
      0.5 + thermoFlow * 0.5,
      '#fb7185',
      0.36,
      () => COLOR_TMP.set('#fecdd3')
    );
    updateLaminarStreaks(
      coolantRadLowerStreakRef.current,
      radFlowActive ? coolantLowerCoreRef.current : null,
      streams.coolantLower,
      radFlowActive,
      0.45 + thermoFlow * 0.65,
      0.5 + thermoFlow * 0.5,
      '#06b6d4',
      0.36,
      () => COLOR_TMP.set('#a5f3fc')
    );

    // 7. Pressurized Golden ACEA C2 5W-30 Engine Oil Feed to VNT Turbo Bearing
    updateLaminarStreaks(
      oilStreakRef.current,
      oilCoreRef.current,
      streams.oil,
      running && visibleSubsystems.lubrication,
      0.82,
      0.88,
      '#eab308',
      0.38,
      () => COLOR_TMP.set('#fef08a')
    );
  });

  const coreDefs = [
    { ref: intakeCoreRef, geo: streams.intake.coreGeo },
    { ref: hotBoostCoreRef, geo: streams.hotBoost.coreGeo },
    { ref: coldBoostCoreRef, geo: streams.coldBoost.coreGeo },
    { ref: fuelCoreRef, geo: streams.fuel.coreGeo },
    { ref: egrCoreRef, geo: streams.egr.coreGeo },
    { ref: exhaustCoreRef, geo: streams.exhaust.coreGeo },
    { ref: coolantBypassCoreRef, geo: streams.coolantBypass.coreGeo },
    { ref: coolantUpperCoreRef, geo: streams.coolantUpper.coreGeo },
    { ref: coolantLowerCoreRef, geo: streams.coolantLower.coreGeo },
    { ref: oilCoreRef, geo: streams.oil.coreGeo },
  ];

  const streakDefs = [
    { ref: intakeStreakRef, count: streams.intake.count },
    { ref: hotBoostStreakRef, count: streams.hotBoost.count },
    { ref: coldBoostStreakRef, count: streams.coldBoost.count },
    { ref: fuelStreakRef, count: streams.fuel.count },
    { ref: egrStreakRef, count: streams.egr.count },
    { ref: exhaustStreakRef, count: streams.exhaust.count },
    { ref: coolantBypassStreakRef, count: streams.coolantBypass.count },
    { ref: coolantRadUpperStreakRef, count: streams.coolantUpper.count },
    { ref: coolantRadLowerStreakRef, count: streams.coolantLower.count },
    { ref: oilStreakRef, count: streams.oil.count },
  ];

  return (
    <group>
      {/* Continuous Inner Liquid & Gas Volume Cores (100% concentric inside every pipe bore!) */}
      {coreDefs.map((c, idx) => (
        <mesh key={`core-${idx}`} ref={c.ref} geometry={c.geo} visible={false} frustumCulled={false}>
          <meshBasicMaterial transparent opacity={0.22} depthWrite={false} clippingPlanes={clippingPlanes} />
        </mesh>
      ))}

      {/* Sleek Tangent-Aligned Aerodynamic Laminar Flow Streaks (ZERO wobbling spheres!) */}
      {streakDefs.map((item, idx) => (
        <instancedMesh
          key={`streak-${idx}`}
          ref={item.ref}
          args={[streakGeo, undefined, item.count]}
          frustumCulled={false}
        >
          <meshBasicMaterial transparent opacity={0.82} depthWrite={false} clippingPlanes={clippingPlanes} />
        </instancedMesh>
      ))}

      {/* Boost Leak Jet & Soft Expanding Rear Tailpipe Vapor Mist */}
      <instancedMesh ref={leakWispRef} args={[streakGeo, undefined, 12]} visible={false} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.55} depthWrite={false} clippingPlanes={clippingPlanes} />
      </instancedMesh>
      <instancedMesh ref={tailpipePlumeRef} args={[plumeWispGeo, undefined, 14]} visible={false} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.22} depthWrite={false} clippingPlanes={clippingPlanes} />
      </instancedMesh>
    </group>
  );
};
