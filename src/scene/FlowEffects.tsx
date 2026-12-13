import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { POS, RAIL_Y, RAIL_Z } from '../data/dimensions';

interface FlowEffectsProps {
  clippingPlanes: THREE.Plane[];
}

interface StreamDef {
  curve: THREE.CatmullRomCurve3;
  count: number;
  baseSize: number;
}

const DUMMY = new THREE.Object3D();
const COLOR_TMP = new THREE.Color();

/**
 * High-performance InstancedMesh particle streams reading mutable `liveSim`
 * directly at 60 FPS with ZERO React re-renders:
 * - Light Blue: Atmospheric intake air (Snorkel -> Airbox -> MAF -> Compressor)
 * - Orange/Amber: Pressurized boost air (Compressor -> Intercooler -> Throttle -> Manifold + Boost Leak Plume)
 * - Bright Green: High-pressure diesel fuel (Tank/Filter -> HP3 -> Rail + Air Bubbles)
 * - Purple: EGR gas (Exhaust -> EGR Cooler -> Valve -> Intake, choked when clogged)
 * - Dark Red -> Gray: Exhaust all the way from Manifold -> VNT -> DPNR -> Resonator -> Muffler -> Tailpipe Exit!
 * - Teal/Rose: Pressurized Coolant Flow (Radiator -> Water Pump -> Block -> Thermostat -> Radiator) in Advanced Mode
 * - Gold: Pressurized Engine Oil Flow (Sump -> Filter -> Turbo & Head) in Advanced Mode
 * - Cyan/Red: 12V Charging Bus (Alternator -> Battery -> ECU)
 */
export const FlowEffects: React.FC<FlowEffectsProps> = ({ clippingPlanes }) => {
  const intakeRef = useRef<THREE.InstancedMesh>(null);
  const boostRef = useRef<THREE.InstancedMesh>(null);
  const leakRef = useRef<THREE.InstancedMesh>(null);
  const fuelRef = useRef<THREE.InstancedMesh>(null);
  const egrRef = useRef<THREE.InstancedMesh>(null);
  const exhaustRef = useRef<THREE.InstancedMesh>(null);
  const coolantRef = useRef<THREE.InstancedMesh>(null);
  const oilRef = useRef<THREE.InstancedMesh>(null);
  const elecRef = useRef<THREE.InstancedMesh>(null);

  const streams = useMemo(() => {
    const intake: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.intakeSnorkel[0] + 0.5, POS.intakeSnorkel[1], POS.intakeSnorkel[2] + 0.3),
        new THREE.Vector3(POS.airbox[0], POS.airbox[1] + 0.08, POS.airbox[2]),
        new THREE.Vector3(POS.mafSensor[0], POS.mafSensor[1], POS.mafSensor[2]),
        new THREE.Vector3(-1.55, 2.35, -1.45),
        new THREE.Vector3(POS.turboCenter[0] - 0.52, POS.turboCenter[1], POS.turboCenter[2]),
      ]),
      count: 28,
      baseSize: 0.052,
    };

    const boost: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.turboCenter[0] - 0.38, POS.turboCenter[1] - 0.34, POS.turboCenter[2] + 0.18),
        new THREE.Vector3(-0.85, 0.42, -0.55),
        new THREE.Vector3(-1.55, 0.25, 1.85),
        new THREE.Vector3(POS.intercooler[0] - 1.35, POS.intercooler[1], POS.intercooler[2]),
        new THREE.Vector3(POS.intercooler[0] + 1.35, POS.intercooler[1], POS.intercooler[2]),
        new THREE.Vector3(1.55, 0.52, 3.1),
        new THREE.Vector3(0.55, 1.62, 2.55),
        new THREE.Vector3(POS.dieselThrottle[0], POS.dieselThrottle[1], POS.dieselThrottle[2]),
        new THREE.Vector3(POS.intakeManifold[0] - 0.8, POS.intakeManifold[1], POS.intakeManifold[2]),
        new THREE.Vector3(POS.intakeManifold[0] + 0.9, POS.intakeManifold[1], POS.intakeManifold[2]),
      ]),
      count: 46,
      baseSize: 0.055,
    };

    const leak: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.65, 1.42, 2.55),
        new THREE.Vector3(1.05, 1.85, 3.15),
        new THREE.Vector3(1.55, 2.35, 3.85),
      ]),
      count: 20,
      baseSize: 0.068,
    };

    const fuel: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.hpPumpScv[0], POS.hpPumpScv[1], POS.hpPumpScv[2]),
        new THREE.Vector3(-1.55, 3.25, 1.05),
        new THREE.Vector3(-1.55, RAIL_Y, RAIL_Z),
        new THREE.Vector3(0.0, RAIL_Y, RAIL_Z),
        new THREE.Vector3(1.44, RAIL_Y, RAIL_Z),
      ]),
      count: 26,
      baseSize: 0.044,
    };

    const egr: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.44, POS.exhaustManifold[1], POS.exhaustManifold[2]),
        new THREE.Vector3(POS.egrCooler[0], POS.egrCooler[1], POS.egrCooler[2] - 0.4),
        new THREE.Vector3(POS.egrCooler[0], POS.egrCooler[1], POS.egrCooler[2] + 0.65),
        new THREE.Vector3(POS.egrValve[0], POS.egrValve[1], POS.egrValve[2]),
        new THREE.Vector3(1.1, POS.intakeManifold[1], POS.intakeManifold[2]),
        new THREE.Vector3(0.0, POS.intakeManifold[1], POS.intakeManifold[2]),
      ]),
      count: 26,
      baseSize: 0.052,
    };

    // Complete Exhaust Flow: Manifold -> VNT Turbine -> DPNR -> Mid-Pipe -> Resonator -> Over-Axle -> Rear Muffler -> Tailpipe Exit Plume!
    const exhaust: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2, 2.35, -1.62),
        new THREE.Vector3(POS.turboCenter[0] + 0.4, POS.turboCenter[1], POS.turboCenter[2]),
        new THREE.Vector3(0.45, 1.1, -2.35),
        new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1], POS.dpnrCenter[2] + 0.8),
        new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1], POS.dpnrCenter[2] - 0.8),
        new THREE.Vector3(POS.dpnrCenter[0], -0.15, -5.6),
        new THREE.Vector3(POS.resonator[0], POS.resonator[1], POS.resonator[2]),
        new THREE.Vector3(0.75, 0.22, -9.1),
        new THREE.Vector3(POS.rearMuffler[0], POS.rearMuffler[1], POS.rearMuffler[2]),
        new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2]),
        new THREE.Vector3(POS.tailpipeExit[0] + 0.1, POS.tailpipeExit[1] + 0.18, POS.tailpipeExit[2] - 1.35),
      ]),
      count: 64,
      baseSize: 0.062,
    };

    // Cooling loop (Advanced Mode): Radiator Bottom (Cool Cyan) -> Water Pump -> Block -> Thermostat -> Radiator Top (Warm Rose)
    const coolant: StreamDef = {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-1.8, 0.82, POS.radiator[2] - 0.1),
          new THREE.Vector3(-2.35, 0.55, 2.65),
          new THREE.Vector3(POS.waterPump[0], POS.waterPump[1], POS.waterPump[2]),
          new THREE.Vector3(0, 1.65, 0.6),
          new THREE.Vector3(POS.thermostat[0], POS.thermostat[1], POS.thermostat[2]),
          new THREE.Vector3(2.25, 2.35, 2.45),
          new THREE.Vector3(1.8, 2.15, POS.radiator[2] - 0.1),
          new THREE.Vector3(0, 1.45, POS.radiator[2] - 0.1),
        ],
        true
      ),
      count: 34,
      baseSize: 0.048,
    };

    // Lubrication Oil Loop (Advanced Mode)
    const oil: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -1.1, 0),
        new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1], POS.oilFilterCooler[2]),
        new THREE.Vector3(-1.35, 1.35, 0.65),
        new THREE.Vector3(-0.65, 2.05, -1.2),
        new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.25, POS.turboCenter[2]),
      ]),
      count: 20,
      baseSize: 0.04,
    };

    // 12V Charging Bus
    const elec: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.alternator[0], POS.alternator[1] + 0.15, POS.alternator[2]),
        new THREE.Vector3(-3.05, 1.55, 1.92),
        new THREE.Vector3(POS.battery[0] + 0.3, POS.battery[1] + 0.38, POS.battery[2]),
        new THREE.Vector3(-2.3, 3.15, 1.55),
        new THREE.Vector3(-0.8, 3.65, 1.0),
      ]),
      count: 20,
      baseSize: 0.045,
    };

    return { intake, boost, leak, fuel, egr, exhaust, coolant, oil, elec };
  }, []);

  const sphereGeo = useMemo(() => new THREE.SphereGeometry(1, 6, 6), []);
  const phaseRef = useRef(0);

  useFrame((_, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry } = liveSim;
    const { faults, visibleSubsystems, teardownProgress, uiMode, realCaseMode } = state;
    const hideBecauseTeardown = teardownProgress > 0.35;
    const running = telemetry.rpm > 100 && !hideBecauseTeardown;

    if (!state.paused) {
      const speedMult = Math.max(0.2, (telemetry.rpm / 1200) * Math.max(0.35, state.timeScale * 5.5));
      phaseRef.current += dt * speedMult * 0.4;
    }
    const pBase = phaseRef.current;

    const updateStream = (
      mesh: THREE.InstancedMesh | null,
      def: StreamDef,
      active: boolean,
      speedScale: number,
      densityRatio: number,
      colorFn: (u: number, idx: number) => THREE.Color,
      jitterAmp: number = 0.032,
      sizeScaleFn?: (u: number) => number
    ) => {
      if (!mesh) return;
      mesh.visible = active;
      if (!active) return;

      const visibleCount = Math.max(1, Math.round(def.count * Math.max(0, Math.min(1, densityRatio))));
      for (let i = 0; i < def.count; i++) {
        if (i >= visibleCount) {
          DUMMY.scale.set(0, 0, 0);
          DUMMY.updateMatrix();
          mesh.setMatrixAt(i, DUMMY.matrix);
          continue;
        }
        const u = ((i / visibleCount) + pBase * speedScale) % 1;
        const pos = def.curve.getPointAt(u);
        const angle = i * 2.399 + pBase * 5;
        DUMMY.position.set(
          pos.x + Math.cos(angle) * jitterAmp,
          pos.y + Math.sin(angle) * jitterAmp,
          pos.z + Math.sin(angle * 1.3) * jitterAmp
        );
        const s = def.baseSize * (sizeScaleFn ? sizeScaleFn(u) : 1);
        DUMMY.scale.set(s, s, s);
        DUMMY.updateMatrix();
        mesh.setMatrixAt(i, DUMMY.matrix);
        mesh.setColorAt(i, colorFn(u, i));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    updateStream(
      intakeRef.current,
      streams.intake,
      running && visibleSubsystems.intake_turbo,
      1.0 + telemetry.mafGs / 140,
      Math.max(0.35, Math.min(1, telemetry.mafGs / 85)),
      () => COLOR_TMP.set('#7dd3fc')
    );

    const chokedVac = telemetry.actualThrottlePct > 55 && telemetry.mapKpa < 98;
    updateStream(
      boostRef.current,
      streams.boost,
      running && visibleSubsystems.intake_turbo,
      1.15,
      Math.max(0.35, 1 - faults.boostLeakRatio * 0.45),
      (u) => {
        if (u > 0.72 && chokedVac) return COLOR_TMP.set('#c084fc');
        if (u < 0.42) return COLOR_TMP.set('#f97316');
        return COLOR_TMP.set('#fbbf24');
      },
      0.038,
      (u) => (u > 0.65 ? Math.max(0.45, 1 - faults.boostLeakRatio * 0.65) : 1.0)
    );

    updateStream(
      leakRef.current,
      streams.leak,
      running && visibleSubsystems.intake_turbo && faults.boostLeakRatio > 0.15,
      1.85,
      faults.boostLeakRatio,
      (u) => COLOR_TMP.setRGB(1.0, 0.52 + u * 0.3, 0.12),
      0.085,
      (u) => 0.7 + u * 1.4
    );

    updateStream(
      fuelRef.current,
      streams.fuel,
      running && visibleSubsystems.fuel,
      1.25 * Math.max(0.35, 1 - faults.railLeakRatio * 0.6),
      Math.max(0.3, 1 - faults.railLeakRatio * 0.5),
      (u, idx) => {
        if (faults.airInFuelLine > 0.2 && u < 0.48 && idx % 3 === 0) return COLOR_TMP.set('#f8fafc');
        return COLOR_TMP.set('#4ade80');
      },
      0.02
    );

    const egrFlowRatio = Math.max(0, Math.min(1, telemetry.actualEgrFlowPct / 60));
    const egrBackpressure = faults.egrPassageClogRatio > 0.45 && telemetry.targetEgrPct > 35;
    updateStream(
      egrRef.current,
      streams.egr,
      running && visibleSubsystems.exhaust_dcat && (egrFlowRatio > 0.04 || egrBackpressure),
      egrBackpressure ? 0.32 : 0.85,
      egrBackpressure ? 0.42 : Math.max(0.25, egrFlowRatio),
      (u) => (egrBackpressure && u > 0.58 ? COLOR_TMP.set('#6b21a8') : COLOR_TMP.set('#c084fc')),
      0.028,
      (u) => (egrBackpressure && u > 0.58 ? 0.38 : 1.0)
    );

    const exhaustSlowdown = Math.max(0.32, 1 - faults.dpnrClogRatio * 0.65);
    const regenHot = telemetry.exhaustTempB1S2C >= 590;
    const smoky = faults.egrStuckOpen > 0.4 || faults.boostLeakRatio > 0.4;
    updateStream(
      exhaustRef.current,
      streams.exhaust,
      running && visibleSubsystems.exhaust_dcat,
      1.15 * exhaustSlowdown,
      0.92,
      (u) => {
        if (u > 0.88) return COLOR_TMP.set(smoky ? '#334155' : '#94a3b8'); // Exiting tailpipe plume!
        if (regenHot && u > 0.25 && u < 0.6) return COLOR_TMP.set('#fbbf24');
        if (u > 0.5) return COLOR_TMP.set('#94a3b8');
        return COLOR_TMP.set('#ef4444');
      },
      0.045,
      (u) => (u > 0.9 ? 1.0 + (u - 0.9) * 14 : 1.0)
    );

    // Coolant Flow (Advanced Mode)
    updateStream(
      coolantRef.current,
      streams.coolant,
      running && visibleSubsystems.cooling,
      0.75,
      0.9,
      (u) => (u > 0.45 && u < 0.85 ? COLOR_TMP.set('#fb7185') : COLOR_TMP.set('#22d3ee')),
      0.025
    );

    // Oil Flow (Advanced Mode)
    updateStream(
      oilRef.current,
      streams.oil,
      running && visibleSubsystems.lubrication,
      0.9,
      0.85,
      () => COLOR_TMP.set('#facc15'),
      0.02
    );

    // 12V Charging Bus
    const showElec =
      !hideBecauseTeardown &&
      visibleSubsystems.mechanical &&
      (uiMode === 'advanced' || telemetry.chargingFaultActive || realCaseMode) &&
      (running || telemetry.chargingFaultActive);
    updateStream(
      elecRef.current,
      streams.elec,
      showElec,
      telemetry.chargingFaultActive ? 0.25 : 1.3,
      telemetry.chargingFaultActive ? 0.45 : 0.9,
      () => COLOR_TMP.set(telemetry.chargingFaultActive ? '#ff2e4c' : '#22d3ee'),
      0.018
    );
  });

  return (
    <group>
      {[
        { ref: intakeRef, count: streams.intake.count },
        { ref: boostRef, count: streams.boost.count },
        { ref: leakRef, count: streams.leak.count },
        { ref: fuelRef, count: streams.fuel.count },
        { ref: egrRef, count: streams.egr.count },
        { ref: exhaustRef, count: streams.exhaust.count },
        { ref: coolantRef, count: streams.coolant.count },
        { ref: oilRef, count: streams.oil.count },
        { ref: elecRef, count: streams.elec.count },
      ].map((item, idx) => (
        <instancedMesh
          key={idx}
          ref={item.ref}
          args={[sphereGeo, undefined, item.count]}
          frustumCulled={false}
        >
          <meshBasicMaterial transparent opacity={0.86} depthWrite={false} clippingPlanes={clippingPlanes} />
        </instancedMesh>
      ))}
    </group>
  );
};
