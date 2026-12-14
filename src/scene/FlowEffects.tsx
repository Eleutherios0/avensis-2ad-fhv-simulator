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
 * High-performance InstancedMesh particle streams aligned 100% with verified LHD Avensis T25 2.2 D-CAT routing:
 * - Light Blue: Driver-side (+X) Snorkel -> Airbox -> MAF -> Corrugated Duct -> +X Turbo Compressor
 * - Orange/Amber: +X Compressor -> +X Intercooler -> -X Intercooler -> -X Diesel Throttle -> Intake Manifold
 * - Bright Green: +X Fuel Filter -> Intake-Cam HP3+SCV -> +X end of Common Rail -> Cylinders 4..1
 * - Purple: Rear-Left Exhaust -> Rear-Left EGR Cooler -> -X Stainless Pipe -> Front-Left EGR Valve -> Intake Manifold
 * - Dark Red -> Gray: Exhaust Manifold -> -X VNT Turbine -> NSR+DPNR -> DOC -> Resonator -> Muffler -> Tailpipe!
 * - Teal/Rose: Radiator Bottom -> -X Thermostat & Water Pump -> Block -> Front-Left Head Outlet -> Radiator Top
 * - Gold: Oil Sump -> -X Oil Filter/Cooler -> VNT Turbo Bearing
 * - Cyan/Red: -X Alternator -> Front Apron Harness -> +X Battery/B31 -> +X Fuse/Relay Box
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
        new THREE.Vector3(POS.intakeSnorkel[0] - 0.35, POS.intakeSnorkel[1], POS.intakeSnorkel[2] + 0.3),
        new THREE.Vector3(POS.airbox[0], POS.airbox[1] + 0.08, POS.airbox[2]),
        new THREE.Vector3(POS.mafSensor[0], POS.mafSensor[1], POS.mafSensor[2]),
        new THREE.Vector3(2.22, 2.52, -0.88),
        new THREE.Vector3(1.62, 2.34, -1.58),
        new THREE.Vector3(POS.turboCenter[0] + 0.52, POS.turboCenter[1], POS.turboCenter[2]),
      ]),
      count: 28,
      baseSize: 0.052,
    };

    const boost: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.turboCenter[0] + 0.42, POS.turboCenter[1] - 0.34, POS.turboCenter[2] + 0.16),
        new THREE.Vector3(1.52, 0.58, -0.65),
        new THREE.Vector3(1.72, 0.28, 1.85),
        new THREE.Vector3(POS.intercooler[0] + 1.35, POS.intercooler[1], POS.intercooler[2]),
        new THREE.Vector3(POS.intercooler[0] - 1.35, POS.intercooler[1], POS.intercooler[2]),
        new THREE.Vector3(-1.72, 0.62, 3.12),
        new THREE.Vector3(-1.74, 1.72, 2.48),
        new THREE.Vector3(POS.dieselThrottle[0], POS.dieselThrottle[1], POS.dieselThrottle[2]),
        new THREE.Vector3(POS.intakeManifold[0] - 1.2, POS.intakeManifold[1], POS.intakeManifold[2]),
        new THREE.Vector3(POS.intakeManifold[0] + 1.2, POS.intakeManifold[1], POS.intakeManifold[2]),
      ]),
      count: 46,
      baseSize: 0.055,
    };

    const leak: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.72, 1.55, 2.55),
        new THREE.Vector3(-2.15, 1.95, 3.05),
        new THREE.Vector3(-2.55, 2.45, 3.65),
      ]),
      count: 20,
      baseSize: 0.068,
    };

    const fuel: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.fuelFilter[0], POS.fuelFilter[1] + 0.32, POS.fuelFilter[2]),
        new THREE.Vector3(2.42, 3.05, -0.62),
        new THREE.Vector3(POS.hpPumpScv[0], POS.hpPumpScv[1], POS.hpPumpScv[2]),
        new THREE.Vector3(1.88, 3.68, 0.72),
        new THREE.Vector3(1.55, RAIL_Y, RAIL_Z),
        new THREE.Vector3(0.0, RAIL_Y, RAIL_Z),
        new THREE.Vector3(-1.44, RAIL_Y, RAIL_Z),
      ]),
      count: 30,
      baseSize: 0.044,
    };

    const egr: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.15, POS.exhaustManifold[1] - 0.08, -1.05),
        new THREE.Vector3(POS.egrCooler[0] + 0.4, POS.egrCooler[1], POS.egrCooler[2]),
        new THREE.Vector3(POS.egrCooler[0] - 0.55, POS.egrCooler[1], POS.egrCooler[2]),
        new THREE.Vector3(-2.12, 2.58, -0.55),
        new THREE.Vector3(-2.12, 2.92, 0.85),
        new THREE.Vector3(POS.egrValve[0], POS.egrValve[1], POS.egrValve[2]),
        new THREE.Vector3(-1.05, POS.intakeManifold[1], POS.intakeManifold[2]),
        new THREE.Vector3(0.2, POS.intakeManifold[1], POS.intakeManifold[2]),
      ]),
      count: 28,
      baseSize: 0.052,
    };

    const exhaust: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.16, 2.28, -1.62),
        new THREE.Vector3(POS.turboCenter[0] - 0.38, POS.turboCenter[1], POS.turboCenter[2]),
        new THREE.Vector3(0.36, 1.12, -2.42),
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

    const coolant: StreamDef = {
      curve: new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(1.65, 0.78, POS.radiator[2] - 0.12),
          new THREE.Vector3(-0.65, 0.62, 3.25),
          new THREE.Vector3(POS.thermostat[0], POS.thermostat[1], POS.thermostat[2]),
          new THREE.Vector3(POS.waterPump[0], POS.waterPump[1], POS.waterPump[2]),
          new THREE.Vector3(0, 1.65, 0.3),
          new THREE.Vector3(-1.58, 2.45, 0.88),
          new THREE.Vector3(-1.62, 2.15, POS.radiator[2] - 0.12),
          new THREE.Vector3(0.2, 1.45, POS.radiator[2] - 0.12),
        ],
        true
      ),
      count: 34,
      baseSize: 0.048,
    };

    const oil: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -1.1, 0),
        new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1], POS.oilFilterCooler[2]),
        new THREE.Vector3(-1.15, 1.35, 0.55),
        new THREE.Vector3(-0.25, 2.05, -1.15),
        new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.24, POS.turboCenter[2]),
      ]),
      count: 20,
      baseSize: 0.04,
    };

    const elec: StreamDef = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.alternator[0], POS.alternator[1] + 0.18, POS.alternator[2]),
        new THREE.Vector3(-2.15, 1.35, 3.25),
        new THREE.Vector3(0.0, 1.32, 3.45),
        new THREE.Vector3(2.45, 1.55, 3.15),
        new THREE.Vector3(POS.battery[0] - 0.28, POS.battery[1] + 0.42, POS.battery[2]),
        new THREE.Vector3(POS.fuseRelayBox[0], POS.fuseRelayBox[1] + 0.22, POS.fuseRelayBox[2]),
      ]),
      count: 24,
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
      (u) => (egrBackpressure && u > 0.68 ? COLOR_TMP.set('#6b21a8') : COLOR_TMP.set('#c084fc')),
      0.028,
      (u) => (egrBackpressure && u > 0.68 ? 0.38 : 1.0)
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
        if (u > 0.88) return COLOR_TMP.set(smoky ? '#334155' : '#94a3b8');
        if (regenHot && u > 0.25 && u < 0.6) return COLOR_TMP.set('#fbbf24');
        if (u > 0.5) return COLOR_TMP.set('#94a3b8');
        return COLOR_TMP.set('#ef4444');
      },
      0.045,
      (u) => (u > 0.9 ? 1.0 + (u - 0.9) * 14 : 1.0)
    );

    updateStream(
      coolantRef.current,
      streams.coolant,
      running && visibleSubsystems.cooling,
      0.75,
      0.9,
      (u) => (u > 0.52 && u < 0.9 ? COLOR_TMP.set('#fb7185') : COLOR_TMP.set('#22d3ee')),
      0.025
    );

    updateStream(
      oilRef.current,
      streams.oil,
      running && visibleSubsystems.lubrication,
      0.9,
      0.85,
      () => COLOR_TMP.set('#facc15'),
      0.02
    );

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
