import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { CYLINDER_X, POS } from '../data/dimensions';
import {
  createAirboxGeometry,
  createPortedManifoldFlangeGeometry,
  createRoundedBoxGeometry,
  createTurboVoluteGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

interface IntakeTurboSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

const ThrottleChokeBadge: React.FC = () => {
  const actualThrottlePct = useSimulatorStore((s) => s.telemetry.actualThrottlePct);
  const mapKpa = useSimulatorStore((s) => s.telemetry.mapKpa);
  return (
    <Html position={[POS.dieselThrottle[0], POS.dieselThrottle[1] + 0.52, POS.dieselThrottle[2] + 0.2]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div style={{ background: 'rgba(120, 53, 15, 0.94)', border: '1px solid #fbbf24', color: '#fef3c7', padding: '2px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
        THR {actualThrottlePct.toFixed(0)}% • MAP {mapKpa.toFixed(0)} kPa
      </div>
    </Html>
  );
};

export const IntakeTurboSubsystem: React.FC<IntakeTurboSubsystemProps> = React.memo(({
  clippingPlanes,
}) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.intake_turbo);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const faults = useSimulatorStore((s) => s.faults);
  const isThrottleChoking = useSimulatorStore((s) => s.telemetry.actualThrottlePct > 55);
  const preIcTempC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.intakePreIcTempC / 5) * 5 : 42
  );
  const postIcTempC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.intakePostIcTempC / 4) * 4 : 30
  );

  const compressorWheelRef = useRef<THREE.Group>(null);
  const throttleButterflyRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // 1. Driver-Side (+X) Front Cold-Air Intake Snorkel -> Airbox -> Pleated Filter Element
    const snorkelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.intakeSnorkel[0] - 0.35, POS.intakeSnorkel[1], POS.intakeSnorkel[2] + 0.32),
      new THREE.Vector3(POS.intakeSnorkel[0], POS.intakeSnorkel[1] - 0.04, POS.intakeSnorkel[2] - 0.35),
      new THREE.Vector3(POS.airbox[0] + 0.12, POS.airbox[1] + 0.06, POS.airbox[2] + 0.48),
    ]);
    const snorkelTube = new THREE.TubeGeometry(snorkelCurve, 36, 0.14, 24, false);
    const airbox = createAirboxGeometry();
    const filterElement = new THREE.BoxGeometry(0.76, 0.16, 0.72);
    const mafBody = new THREE.CylinderGeometry(0.21, 0.21, 0.46, 28);
    const mafConnector = new THREE.BoxGeometry(0.18, 0.22, 0.18);

    // Short Airbox outlet neck into MAF sensor (+X side)
    const airboxToMafCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.airbox[0] - 0.36, POS.airbox[1] + 0.1, POS.airbox[2] - 0.35),
      new THREE.Vector3(POS.mafSensor[0], POS.mafSensor[1], POS.mafSensor[2]),
    ]);
    const airboxToMafPipe = new THREE.TubeGeometry(airboxToMafCurve, 24, 0.16, 24, false);

    // 2. High-Poly Corrugated Airbox-to-Turbo Duct (D0I-a1nDVKE) + Rubber Sleeve Seal + PCV Crankcase Breather Hose (vwCZ5cuhlKo)
    const preTurboCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.mafSensor[0], POS.mafSensor[1], POS.mafSensor[2]),
      new THREE.Vector3(2.26, 2.66, -0.88),
      new THREE.Vector3(1.68, 2.54, -1.56),
      new THREE.Vector3(POS.turboCenter[0] + 0.56, POS.turboCenter[1] + 0.06, POS.turboCenter[2]),
    ]);
    const preTurboPipe = new THREE.TubeGeometry(preTurboCurve, 52, 0.155, 24, false);
    const singleCorrugation = new THREE.TorusGeometry(0.17, 0.024, 12, 28);
    const corrClones = [0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78].map((u) => {
      const pt = preTurboCurve.getPointAt(u);
      const tan = preTurboCurve.getTangentAt(u);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      const m = new THREE.Matrix4().compose(pt, q, new THREE.Vector3(1, 1, 1));
      const c = singleCorrugation.clone();
      c.applyMatrix4(m);
      return c;
    });
    const mergedCorrugations = mergeStaticGeometries(corrClones);
    singleCorrugation.dispose();
    corrClones.forEach((c) => c.dispose());

    const turboRubberSleeve = new THREE.CylinderGeometry(0.185, 0.185, 0.24, 28);
    const pcvCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pcvBreatherPort[0], POS.pcvBreatherPort[1], POS.pcvBreatherPort[2]),
      new THREE.Vector3(2.04, 3.16, -0.74),
      new THREE.Vector3(2.14, 2.74, -0.94),
    ]);
    const pcvBreatherHose = new THREE.TubeGeometry(pcvCurve, 30, 0.052, 20, false);
    const hoseClamp = new THREE.TorusGeometry(0.062, 0.014, 10, 22);

    // 3. High-Poly Snail-Shell VNT Compressor Volute (+X side of turbo) & Merged 10-Blade Impeller!
    const compVolute = createTurboVoluteGeometry(0.36, 0.155);
    const compHub = new THREE.CylinderGeometry(0.08, 0.24, 0.22, 28);
    compHub.rotateZ(-Math.PI / 2);
    const singleCompBlade = new THREE.BoxGeometry(0.18, 0.13, 0.018);
    const bladeParts = Array.from({ length: 10 }, (_, bi) => {
      const a = (bi / 10) * Math.PI * 2;
      const b = singleCompBlade.clone();
      b.rotateX(a - 0.35);
      b.translate(-0.02, Math.cos(a) * 0.145, Math.sin(a) * 0.145);
      return b;
    });
    const mergedCompBlades = mergeStaticGeometries(bladeParts);
    singleCompBlade.dispose();
    bladeParts.forEach((p) => p.dispose());

    const intakeHeadFlange = createPortedManifoldFlangeGeometry(3.52, 0.38, 0.08, CYLINDER_X, 0.115);
    const singleInBolt = new THREE.CylinderGeometry(0.038, 0.038, 0.055, 6);
    singleInBolt.rotateX(Math.PI / 2);
    const inBoltParts: THREE.BufferGeometry[] = [];
    CYLINDER_X.forEach((cx) => {
      const b1 = singleInBolt.clone();
      b1.translate(cx - 0.22, POS.intakeManifold[1] + 0.08, 0.69);
      inBoltParts.push(b1);
      const b2 = singleInBolt.clone();
      b2.translate(cx + 0.22, POS.intakeManifold[1] - 0.16, 0.69);
      inBoltParts.push(b2);
    });
    const mergedIntakeBolts = mergeStaticGeometries(inBoltParts);
    singleInBolt.dispose();
    inBoltParts.forEach((p) => p.dispose());

    // 4. High-Poly Hot Charge Pipe: Compressor (+X) -> Under Oil Sump & Subframe -> Intercooler (+X end-tank)
    const hotChargeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.turboCenter[0] + 0.42, POS.turboCenter[1] - 0.34, POS.turboCenter[2] + 0.16),
      new THREE.Vector3(1.18, -0.95, -1.65),
      new THREE.Vector3(1.42, -1.42, 0.45),
      new THREE.Vector3(1.62, -0.62, 2.55),
      new THREE.Vector3(POS.intercooler[0] + 1.38, POS.intercooler[1], POS.intercooler[2]),
    ]);
    const hotChargePipe = new THREE.TubeGeometry(hotChargeCurve, 64, 0.135, 24, false);

    // Finned Front-Mount Intercooler with tapered cast end tanks & merged cooling fin bars
    const icCore = createRoundedBoxGeometry(2.6, 0.62, 0.26, 0.055);
    const singleIcFin = new THREE.BoxGeometry(2.56, 0.028, 0.27);
    const icFinParts = [-0.2, -0.06, 0.08, 0.22].map((dy) => {
      const f = singleIcFin.clone();
      f.translate(POS.intercooler[0], POS.intercooler[1] + dy, POS.intercooler[2]);
      return f;
    });
    const mergedIcFins = mergeStaticGeometries(icFinParts);
    singleIcFin.dispose();
    icFinParts.forEach((p) => p.dispose());
    const icEndTank = new THREE.CylinderGeometry(0.18, 0.24, 0.68, 28);

    // 5. High-Poly Cold Charge Pipe: Intercooler (-X) -> Up Front-Left -> Diesel Throttle -> Intake Manifold (-X inlet!)
    const coldChargeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.intercooler[0] - 1.38, POS.intercooler[1], POS.intercooler[2]),
      new THREE.Vector3(-1.72, 0.62, 3.12),
      new THREE.Vector3(-1.74, 1.72, 2.48),
      new THREE.Vector3(POS.dieselThrottle[0], POS.dieselThrottle[1], POS.dieselThrottle[2]),
      new THREE.Vector3(-1.38, POS.intakeManifold[1], POS.intakeManifold[2] + 0.16),
    ]);
    const coldChargePipe = new THREE.TubeGeometry(coldChargeCurve, 60, 0.135, 24, false);

    // Diesel Throttle Shutter housing + actuator motor + TWO electrical plugs (side + hidden bottom P0488 plug!)
    const throttleHousing = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 32);
    const throttleActuator = new THREE.CylinderGeometry(0.14, 0.14, 0.3, 24);
    const throttlePlug = createRoundedBoxGeometry(0.13, 0.11, 0.16, 0.02);
    const butterflyPlate = new THREE.CylinderGeometry(0.2, 0.2, 0.035, 28);

    // 6. High-Poly Sculpted Tubular Intake Plenum + 4 Curved Intake Runners + Carbon Soot Crust
    const plenum = new THREE.CylinderGeometry(0.25, 0.21, 3.55, 32);
    const runnerCurves = CYLINDER_X.map(
      (cx) =>
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(cx, POS.intakeManifold[1], POS.intakeManifold[2]),
          new THREE.Vector3(cx, POS.intakeManifold[1] + 0.08, POS.intakeManifold[2] - 0.22),
          new THREE.Vector3(cx, POS.intakeManifold[1] - 0.04, 0.72),
        ])
    );
    const runners = runnerCurves.map((c) => new THREE.TubeGeometry(c, 28, 0.135, 22, false));
    const sootCrust = new THREE.CylinderGeometry(0.115, 0.115, 0.62, 16);

    return {
      snorkelCurve,
      snorkelTube,
      airbox,
      filterElement,
      mafBody,
      mafConnector,
      airboxToMafCurve,
      airboxToMafPipe,
      preTurboCurve,
      preTurboPipe,
      mergedCorrugations,
      turboRubberSleeve,
      pcvBreatherHose,
      hoseClamp,
      compVolute,
      compHub,
      mergedCompBlades,
      intakeHeadFlange,
      mergedIntakeBolts,
      hotChargeCurve,
      hotChargePipe,
      icCore,
      mergedIcFins,
      icEndTank,
      coldChargeCurve,
      coldChargePipe,
      throttleHousing,
      throttleActuator,
      throttlePlug,
      butterflyPlate,
      plenum,
      runners,
      sootCrust,
    };
  }, []);

  useFrame((_, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry } = liveSim;
    const spinSpeed = (telemetry.rpm / 600) * 14 * Math.max(0.25, state.timeScale * 5);
    if (compressorWheelRef.current && !state.paused) {
      compressorWheelRef.current.rotation.x += spinSpeed * dt;
    }
    if (throttleButterflyRef.current) {
      const closedRad = (telemetry.actualThrottlePct / 100) * (Math.PI * 0.48);
      throttleButterflyRef.current.rotation.z = THREE.MathUtils.lerp(
        throttleButterflyRef.current.rotation.z,
        closedRad,
        0.18
      );
    }
  });

  if (!visible) return null;

  const sootHeavy = faults.intakeManifoldSootMm > 3.0;
  const sootScale = Math.min(1, Math.max(0, (faults.intakeManifoldSootMm - 1.0) / 6.0));
  const vntFault = faults.vntVaneStuckPosition !== null ? 0.85 : 0;

  return (
    <group>
      {/* 1. DRIVER-SIDE (+X) COLD-AIR SNORKEL, SCULPTED AIRBOX & PLEATED FILTER */}
      <PartGroup partId="airbox_filter" badgeOffset={[POS.airbox[0], POS.airbox[1] + 0.68, POS.airbox[2]]}>
        <WireMesh geometry={geos.snorkelTube} edgeColor="#7dd3fc" fillColor="#0c4a6e" fillOpacity={0.2} tempC={21} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh
          geometry={geos.airbox}
          position={POS.airbox}
          edgeColor="#38bdf8"
          fillColor="#0c4a6e"
          fillOpacity={0.18}
          tempC={21}
          selected={selectedPartId === 'airbox_filter'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.filterElement} position={[POS.airbox[0], POS.airbox[1] + 0.04, POS.airbox[2]]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.32} tempC={21} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.airboxToMafPipe} edgeColor="#7dd3fc" fillColor="#0c4a6e" fillOpacity={0.16} tempC={21} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.snorkelCurve} pipeRadius={0.14} style="clamp" color="#94a3b8" clippingPlanes={clippingPlanes} endOnly />
        <PipeEndFittings curve={geos.airboxToMafCurve} pipeRadius={0.16} style="clamp" color="#94a3b8" clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 2. HOT-WIRE MAF SENSOR (+X AIRBOX OUTLET) */}
      <PartGroup partId="maf_sensor" badgeOffset={[POS.mafSensor[0], POS.mafSensor[1] + 0.55, POS.mafSensor[2]]}>
        <group position={POS.mafSensor} rotation={[0, -0.65, Math.PI / 2]}>
          <WireMesh
            geometry={geos.mafBody}
            edgeColor={sootHeavy ? '#fbbf24' : '#38bdf8'}
            fillColor="#0e7490"
            fillOpacity={0.34}
            selected={selectedPartId === 'maf_sensor'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.mafConnector} position={[0, 0.24, 0]} edgeColor="#fde047" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
        </group>
      </PartGroup>

      {/* 2B. NEW REAL BAY PART: CORRUGATED AIRBOX-TO-TURBO DUCT, RUBBER SLEEVE SEAL & PCV CRANKCASE BREATHER HOSE */}
      <PartGroup partId="pcv_turbo_duct" badgeOffset={[2.08, 3.18, -0.85]}>
        <WireMesh
          geometry={geos.preTurboPipe}
          edgeColor="#38bdf8"
          fillColor="#0f172a"
          fillOpacity={0.22}
          tempC={22}
          selected={selectedPartId === 'pcv_turbo_duct'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.mergedCorrugations}
          edgeColor="#7dd3fc"
          fillColor="#0c4a6e"
          fillOpacity={0.32}
          selected={selectedPartId === 'pcv_turbo_duct'}
          clippingPlanes={clippingPlanes}
        />
        {/* Soft inner rubber coupler gasket ("проставка" from D0I-a1nDVKE) at turbo compressor mouth */}
        <WireMesh
          geometry={geos.turboRubberSleeve}
          position={POS.turboDuctSeal}
          rotation={[0, 0, Math.PI / 2]}
          edgeColor="#fb923c"
          fillColor="#7c2d12"
          fillOpacity={0.48}
          selected={selectedPartId === 'pcv_turbo_duct'}
          clippingPlanes={clippingPlanes}
        />
        {/* Short rear-right PCV Crankcase Breather Hose ("сапун" from vwCZ5cuhlKo) */}
        <WireMesh
          geometry={geos.pcvBreatherHose}
          edgeColor="#facc15"
          fillColor="#422006"
          fillOpacity={0.42}
          selected={selectedPartId === 'pcv_turbo_duct'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.hoseClamp} position={POS.pcvBreatherPort} rotation={[0, Math.PI / 4, 0]} edgeColor="#fde047" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.hoseClamp} position={[2.14, 2.74, -0.94]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.preTurboCurve} pipeRadius={0.155} style="clamp" color="#cbd5e1" clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 3. VNT TURBO COMPRESSOR VOLUTE (+X SIDE FACING AIRBOX DUCT!) */}
      <PartGroup
        partId="vnt_turbo"
        badgeOffset={[POS.turboCenter[0] + 0.45, POS.turboCenter[1] + 0.72, POS.turboCenter[2]]}
        showBadgeWhenRealCase
        overrideFaultActive={vntFault > 0}
      >
        <group position={[POS.turboCenter[0] + 0.42, POS.turboCenter[1], POS.turboCenter[2]]}>
          <WireMesh
            geometry={geos.compVolute}
            edgeColor="#f59e0b"
            fillColor="#78350f"
            fillOpacity={0.24}
            tempC={preIcTempC}
            faultLevel={vntFault}
            verifiedHealthy={realCaseMode && vntFault === 0}
            selected={selectedPartId === 'vnt_turbo'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <group ref={compressorWheelRef}>
            <WireMesh geometry={geos.compHub} edgeColor="#fde047" fillColor="#92400e" fillOpacity={0.52} tempC={preIcTempC} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.mergedCompBlades} edgeColor="#fef08a" fillColor="#f59e0b" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
          </group>
        </group>
      </PartGroup>

      {/* 4. FINNED FRONT-MOUNT INTERCOOLER & CHARGE PIPES (+X HOT INLET -> -X COLD OUTLET) */}
      <PartGroup
        partId="intercooler"
        badgeOffset={[POS.intercooler[0], POS.intercooler[1] + 0.62, POS.intercooler[2]]}
        showBadgeWhenRealCase
        overrideFaultActive={faults.boostLeakRatio > 0.25}
      >
        <WireMesh geometry={geos.hotChargePipe} edgeColor="#f97316" fillColor="#7c2d12" fillOpacity={0.2} tempC={preIcTempC} faultLevel={faults.boostLeakRatio} verifiedHealthy={realCaseMode && faults.boostLeakRatio === 0} selected={selectedPartId === 'intercooler'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.icCore} position={POS.intercooler} edgeColor="#fb923c" fillColor="#431407" fillOpacity={0.2} tempC={(preIcTempC + postIcTempC) * 0.5} faultLevel={faults.boostLeakRatio} verifiedHealthy={realCaseMode && faults.boostLeakRatio === 0} selected={selectedPartId === 'intercooler'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.mergedIcFins} edgeColor="#fdba74" fillOpacity={0.16} tempC={(preIcTempC + postIcTempC) * 0.5} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.icEndTank} position={[POS.intercooler[0] + 1.4, POS.intercooler[1], POS.intercooler[2]]} edgeColor="#f97316" fillOpacity={0.34} tempC={preIcTempC} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.icEndTank} position={[POS.intercooler[0] - 1.4, POS.intercooler[1], POS.intercooler[2]]} edgeColor="#38bdf8" fillOpacity={0.34} tempC={postIcTempC} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.coldChargePipe} edgeColor={isThrottleChoking ? '#a855f7' : '#fbbf24'} fillColor="#451a03" fillOpacity={0.18} tempC={postIcTempC} faultLevel={faults.boostLeakRatio} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.hotChargeCurve} pipeRadius={0.135} style="clamp" color="#f97316" clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.coldChargeCurve} pipeRadius={0.135} style="clamp" color="#38bdf8" clippingPlanes={clippingPlanes} />
        {show3DBadges && !activeMicroCutaway && faults.boostLeakRatio > 0.25 && (
          <Html position={[-1.55, 1.55, 2.55]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div style={{ background: 'rgba(154, 52, 18, 0.92)', border: '1px solid #fb923c', color: '#ffedd5', padding: '2px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              💨 BOOST LEAK {Math.round(faults.boostLeakRatio * 100)}%
            </div>
          </Html>
        )}
      </PartGroup>

      {/* 5. DIESEL THROTTLE SHUTTER (-X FRONT-LEFT INLET + SIDE PLUG + HIDDEN BOTTOM P0488 PLUG!) */}
      <PartGroup partId="diesel_throttle" badgeOffset={[POS.dieselThrottle[0], POS.dieselThrottle[1] + 0.56, POS.dieselThrottle[2]]}>
        <group position={POS.dieselThrottle}>
          <WireMesh geometry={geos.throttleHousing} rotation={[Math.PI / 2, 0, 0]} edgeColor={isThrottleChoking ? '#f59e0b' : '#38bdf8'} fillColor={isThrottleChoking ? '#78350f' : '#0f172a'} fillOpacity={0.28} tempC={postIcTempC} faultLevel={isThrottleChoking ? 0.65 : 0} selected={selectedPartId === 'diesel_throttle'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.throttleActuator} position={[-0.26, 0.12, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
          {/* Plug #1: Visible Side Actuator Plug */}
          <WireMesh geometry={geos.throttlePlug} position={[-0.36, 0.16, 0.08]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
          {/* Plug #2: Hidden Underneath Position Sensor Plug (causes P0488 & 2000 RPM limp if forgotten!) */}
          <WireMesh geometry={geos.throttlePlug} position={[0.04, -0.28, -0.04]} edgeColor="#facc15" fillColor="#713f12" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
          <group ref={throttleButterflyRef}>
            <WireMesh geometry={geos.butterflyPlate} edgeColor={isThrottleChoking ? '#ff2e4c' : '#fde047'} fillColor={isThrottleChoking ? '#ef4444' : '#fbbf24'} fillOpacity={0.72} clippingPlanes={clippingPlanes} />
          </group>
        </group>
        {show3DBadges && !activeMicroCutaway && isThrottleChoking && <ThrottleChokeBadge />}
      </PartGroup>

      {/* 6. SCULPTED TUBULAR INTAKE MANIFOLD & CURVED RUNNERS */}
      <PartGroup
        partId="intake_manifold"
        badgeOffset={[0, POS.intakeManifold[1] + 0.58, POS.intakeManifold[2]]}
        showBadgeWhenRealCase
        overrideFaultActive={sootHeavy}
      >
        <WireMesh
          geometry={geos.plenum}
          position={POS.intakeManifold}
          rotation={[0, 0, Math.PI / 2]}
          edgeColor={sootHeavy ? '#ef4444' : '#fbbf24'}
          fillColor={sootHeavy ? '#1c1917' : '#1e293b'}
          fillOpacity={sootHeavy ? 0.36 : 0.2}
          tempC={postIcTempC + 6}
          faultLevel={sootHeavy ? 0.78 : 0}
          selected={selectedPartId === 'intake_manifold'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        {/* Cast Intake Manifold Cylinder-Head Mounting Flange + Merged 8 Hex Stud Bolts */}
        <WireMesh geometry={geos.intakeHeadFlange} position={[0, POS.intakeManifold[1] - 0.04, 0.64]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.52} tempC={postIcTempC + 10} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.mergedIntakeBolts} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
        {geos.runners.map((rGeo, i) => (
          <group key={i}>
            <WireMesh geometry={rGeo} edgeColor={sootHeavy ? '#f87171' : '#fbbf24'} fillOpacity={0.18} tempC={postIcTempC + 10} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
            {sootScale > 0.1 && (
              <mesh
                geometry={geos.sootCrust}
                position={[CYLINDER_X[i], POS.intakeManifold[1], POS.intakeManifold[2] - 0.35]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[0.45 + 0.55 * sootScale, 1, 0.45 + 0.55 * sootScale]}
              >
                <meshStandardMaterial color="#181210" roughness={0.95} transparent opacity={0.5 + 0.4 * sootScale} clippingPlanes={clippingPlanes} />
              </mesh>
            )}
          </group>
        ))}
      </PartGroup>
    </group>
  );
});
