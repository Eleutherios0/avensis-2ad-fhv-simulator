import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import {
  CYLINDER_PHASE_OFFSETS_DEG,
  computeEngineKinematics,
} from '../engine/kinematics';
import {
  BORE_RADIUS,
  CAM_Y,
  CRANK_RADIUS,
  CYLINDER_X,
  DECK_Y,
  EXHAUST_CAM_Z,
  HEAD_TOP_Y,
  INTAKE_CAM_Z,
  PISTON_HEIGHT,
  POS,
  ROD_LENGTH,
  SCALE_M_TO_SCENE,
} from '../data/dimensions';
import {
  createCamLobeGeometry,
  createCrankCounterweightGeometry,
  createCylinderHeadGeometry,
  createSculptedBlockGeometry,
  createValveCoverGeometry,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface MechanicalSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

export const MechanicalSubsystem: React.FC<MechanicalSubsystemProps> = ({
  clippingPlanes,
}) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.mechanical);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const faults = useSimulatorStore((s) => s.faults);
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const chargingFaultActive = useSimulatorStore((s) => s.telemetry.chargingFaultActive);
  const batteryVoltageV = useSimulatorStore((s) => s.telemetry.batteryVoltageV);

  const crankRef = useRef<THREE.Group>(null);
  const balLeftRef = useRef<THREE.Group>(null);
  const balRightRef = useRef<THREE.Group>(null);
  const flywheelRef = useRef<THREE.Group>(null);
  const intakeCamRef = useRef<THREE.Group>(null);
  const exhaustCamRef = useRef<THREE.Group>(null);
  const altPulleyRef = useRef<THREE.Group>(null);

  const pistonRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const rodRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const combustionMeshRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const intakeValveRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const exhaustValveRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const glowTipRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const busPulseRef = useRef<THREE.Mesh>(null);

  const geos = useMemo(() => {
    const blockOuter = createSculptedBlockGeometry(4.05);
    const boreSleeve = new THREE.CylinderGeometry(BORE_RADIUS, BORE_RADIUS, 1.85, 20, 1, true);
    const headBox = createCylinderHeadGeometry(4.02);
    const valveCover = createValveCoverGeometry(3.92);
    const oilCap = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12);
    const pistonBody = new THREE.CylinderGeometry(BORE_RADIUS * 0.94, BORE_RADIUS * 0.94, PISTON_HEIGHT, 18);
    const pistonBowl = new THREE.CylinderGeometry(BORE_RADIUS * 0.52, BORE_RADIUS * 0.38, 0.14, 14);
    const rodGeo = new THREE.BoxGeometry(0.1, ROD_LENGTH, 0.14);
    const crankMain = new THREE.CylinderGeometry(0.16, 0.16, 4.3, 14);
    const crankThrow = new THREE.CylinderGeometry(0.125, 0.125, 0.36, 12);
    const crankWeb = createCrankCounterweightGeometry(0.1);
    const crankPulley = new THREE.CylinderGeometry(0.38, 0.38, 0.16, 18);
    const balShaft = new THREE.CylinderGeometry(0.11, 0.11, 3.6, 10);
    const flywheel = new THREE.CylinderGeometry(0.96, 0.96, 0.22, 24);
    const camShaft = new THREE.CylinderGeometry(0.085, 0.085, 4.15, 12);
    const camLobe = createCamLobeGeometry(0.1, 0.09, 0.085);
    const valveStem = new THREE.CylinderGeometry(0.028, 0.028, 0.56, 8);
    const valveHead = new THREE.CylinderGeometry(0.13, 0.11, 0.045, 10);
    const valveSpring = new THREE.CylinderGeometry(0.068, 0.068, 0.24, 10, 3, true);

    // 4x Ceramic Glow Plugs + M4 Top Terminal Nuts + Common Metal Power Busbar ("силовая шина" from c3ky4c_q1HA)
    const glowPlugBody = new THREE.CylinderGeometry(0.038, 0.032, 0.68, 8);
    const glowPlugTip = new THREE.CylinderGeometry(0.024, 0.018, 0.18, 8);
    const glowNut = new THREE.CylinderGeometry(0.052, 0.052, 0.05, 6);
    const glowBusbar = new THREE.BoxGeometry(3.08, 0.065, 0.028);
    const glowFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(CYLINDER_X[3] + 0.24, DECK_Y + 0.56, 0.42),
      new THREE.Vector3(2.45, 2.95, 0.68),
      new THREE.Vector3(POS.fuseRelayBox[0] - 0.22, POS.fuseRelayBox[1] + 0.18, POS.fuseRelayBox[2]),
    ]);
    const glowFeedWire = new THREE.TubeGeometry(glowFeedCurve, 14, 0.024, 6, false);

    const rodBigEnd = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 12);
    const sprocketBig = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16);
    const sprocketSmall = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14);
    const timingChainCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(POS.timingChainX, CAM_Y + 0.3, INTAKE_CAM_Z),
        new THREE.Vector3(POS.timingChainX, CAM_Y + 0.3, EXHAUST_CAM_Z),
        new THREE.Vector3(POS.timingChainX, CAM_Y - 0.1, EXHAUST_CAM_Z - 0.3),
        new THREE.Vector3(POS.timingChainX, -0.2, -0.18),
        new THREE.Vector3(POS.timingChainX, -0.2, 0.18),
        new THREE.Vector3(POS.timingChainX, CAM_Y - 0.1, INTAKE_CAM_Z + 0.3),
      ],
      true
    );
    const timingChain = new THREE.TubeGeometry(timingChainCurve, 36, 0.042, 6, true);
    const combustionDisk = new THREE.CylinderGeometry(BORE_RADIUS * 0.88, BORE_RADIUS * 0.88, 0.28, 16);

    // Finned Alternator (-X passenger belt side) & 12V Battery + B31 IB/THB Sensor (+X driver corner!)
    const altBody = new THREE.CylinderGeometry(0.42, 0.42, 0.62, 16);
    const altEndCap = new THREE.CylinderGeometry(0.34, 0.42, 0.14, 16);
    const altPulley = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14);
    const batteryBox = new THREE.BoxGeometry(0.95, 0.72, 0.64);
    const battPost = new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10);
    const b31CurrentSensor = new THREE.BoxGeometry(0.22, 0.16, 0.18);

    // 140A Charging Bus Harness routed realistically along front radiator apron from -X Alternator to +X Battery & Fuse Box!
    const busCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.alternator[0], POS.alternator[1] + 0.18, POS.alternator[2]),
      new THREE.Vector3(-2.15, 1.35, 3.25),
      new THREE.Vector3(0.0, 1.32, 3.45),
      new THREE.Vector3(2.45, 1.55, 3.15),
      new THREE.Vector3(POS.battery[0] - 0.28, POS.battery[1] + 0.42, POS.battery[2]),
      new THREE.Vector3(POS.fuseRelayBox[0], POS.fuseRelayBox[1] + 0.22, POS.fuseRelayBox[2]),
    ]);
    const busCable = new THREE.TubeGeometry(busCurve, 34, 0.042, 6, false);

    const beltCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.22, 0.22, 0.0),
        new THREE.Vector3(-2.22, POS.alternator[1] + 0.18, POS.alternator[2]),
        new THREE.Vector3(-2.22, POS.alternator[1] - 0.18, POS.alternator[2]),
        new THREE.Vector3(-2.22, -0.45, 1.42),
        new THREE.Vector3(-2.22, -0.22, 0.0),
      ],
      true
    );
    const driveBelt = new THREE.TubeGeometry(beltCurve, 30, 0.032, 6, true);

    return {
      blockOuter,
      boreSleeve,
      headBox,
      valveCover,
      oilCap,
      pistonBody,
      pistonBowl,
      rodGeo,
      crankMain,
      crankThrow,
      crankWeb,
      crankPulley,
      balShaft,
      flywheel,
      camShaft,
      camLobe,
      valveStem,
      valveHead,
      valveSpring,
      glowPlugBody,
      glowPlugTip,
      glowNut,
      glowBusbar,
      glowFeedWire,
      rodBigEnd,
      sprocketBig,
      sprocketSmall,
      timingChain,
      combustionDisk,
      altBody,
      altEndCap,
      altPulley,
      batteryBox,
      battPost,
      b31CurrentSensor,
      busCable,
      driveBelt,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { runtime, telemetry } = liveSim;
    const compLoss = useSimulatorStore.getState().faults.compressionLoss;
    const engineRunning = telemetry.rpm > 100;
    const kin = computeEngineKinematics(
      runtime.crankAngleDeg,
      telemetry.cylinderCombustionQuality,
      compLoss,
      engineRunning
    );

    if (crankRef.current) crankRef.current.rotation.x = kin.crankAngleRad;
    if (flywheelRef.current) flywheelRef.current.rotation.x = kin.crankAngleRad;
    if (balLeftRef.current) balLeftRef.current.rotation.x = kin.balanceShaftAngleRad;
    if (balRightRef.current) balRightRef.current.rotation.x = -kin.balanceShaftAngleRad;
    if (intakeCamRef.current) intakeCamRef.current.rotation.x = kin.camAngleRad;
    if (exhaustCamRef.current) exhaustCamRef.current.rotation.x = kin.camAngleRad;
    if (altPulleyRef.current) altPulleyRef.current.rotation.x = kin.crankAngleRad * 2.1;

    kin.cylinders.forEach((c, idx) => {
      const yScene = c.pistonY * SCALE_M_TO_SCENE;
      const pGrp = pistonRefs.current[idx];
      if (pGrp) pGrp.position.y = yScene;

      const rGrp = rodRefs.current[idx];
      if (rGrp) {
        const pinY = CRANK_RADIUS * Math.cos(c.crankPinAngleRad);
        const pinZ = CRANK_RADIUS * Math.sin(c.crankPinAngleRad);
        rGrp.position.set(CYLINDER_X[idx], (yScene + pinY) * 0.5, pinZ * 0.5);
        rGrp.rotation.x = -c.rodAngleRad;
      }

      const inValve = intakeValveRefs.current[idx];
      if (inValve) inValve.position.y = DECK_Y + 0.34 - (c.intakeValveLiftMm / 9.2) * 0.24;
      const exValve = exhaustValveRefs.current[idx];
      if (exValve) exValve.position.y = DECK_Y + 0.34 - (c.exhaustValveLiftMm / 9.2) * 0.24;

      const cMesh = combustionMeshRefs.current[idx];
      if (cMesh) {
        const mat = cMesh.material as THREE.MeshBasicMaterial;
        const glow = Math.max(c.compressionGlow * 0.55, c.combustionIntensity);
        cMesh.visible = glow > 0.04;
        if (c.combustionIntensity > 0.05) {
          const quality = telemetry.cylinderCombustionQuality[idx];
          mat.color.setRGB(
            1.0,
            0.3 + 0.68 * quality * c.combustionIntensity,
            0.1 + 0.72 * quality * Math.pow(c.combustionIntensity, 1.5)
          );
          mat.opacity = Math.min(0.85, c.combustionIntensity * 0.85);
          cMesh.position.y = Math.min(DECK_Y - 0.14, yScene + PISTON_HEIGHT * 0.5 + 0.14);
        } else {
          mat.color.setRGB(1.0, 0.78, 0.18);
          mat.opacity = c.compressionGlow * 0.42;
          cMesh.position.y = DECK_Y - 0.15;
        }
      }
      const glowTip = glowTipRefs.current[idx];
      if (glowTip) {
        const gMat = glowTip.material as THREE.MeshBasicMaterial;
        const gpPct = telemetry.glowPlugPowerPct / 100;
        if (gpPct > 0.05) {
          const pulse = 0.85 + 0.15 * Math.sin(t * 7 + idx);
          gMat.color.setRGB(1.0, 0.42 + 0.4 * gpPct * pulse, 0.12 * gpPct);
          gMat.opacity = 0.45 + 0.52 * gpPct;
        } else {
          gMat.color.setRGB(0.38, 0.45, 0.55);
          gMat.opacity = 0.35;
        }
      }
    });

    if (busPulseRef.current) {
      const mat = busPulseRef.current.material as THREE.MeshBasicMaterial;
      if (telemetry.chargingFaultActive) {
        const flash = 0.45 + 0.55 * Math.sin(t * 9.0);
        mat.color.setRGB(1.0, 0.12 * flash, 0.18 * flash);
        mat.opacity = 0.45 + 0.5 * flash;
      } else {
        const hum = 0.75 + 0.25 * Math.sin(t * 4.0);
        mat.color.setRGB(0.15, 0.88 * hum, 0.98);
        mat.opacity = 0.8;
      }
    }
  });

  if (!visible) return null;

  const altFaultLevel = chargingFaultActive ? 1.0 : faults.alternatorFailure;
  const maxCompLoss = Math.max(...faults.compressionLoss);
  const showChargingParts = uiMode === 'advanced' || chargingFaultActive || realCaseMode;

  return (
    <group>
      {/* 1. SCULPTED ALUMINUM ENGINE BLOCK & 4 CYLINDER BORE SLEEVES */}
      <PartGroup partId="engine_block" badgeOffset={[0, 2.55, 0]}>
        <WireMesh
          geometry={geos.blockOuter}
          position={[0, 0, 0]}
          edgeColor="#475569"
          fillColor="#0f172a"
          fillOpacity={0.14}
          selected={selectedPartId === 'engine_block'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        {CYLINDER_X.map((cx, i) => (
          <group key={i}>
            <WireMesh
              geometry={geos.boreSleeve}
              position={[cx, 1.45, 0]}
              edgeColor={faults.compressionLoss[i] > 0.35 ? '#ef4444' : '#38bdf8'}
              fillColor="#1e293b"
              fillOpacity={0.08}
              faultLevel={faults.compressionLoss[i]}
              selected={selectedPartId === 'engine_block'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
              thresholdAngle={32}
            />
            <mesh
              ref={(el) => {
                combustionMeshRefs.current[i] = el;
              }}
              geometry={geos.combustionDisk}
              position={[cx, DECK_Y - 0.16, 0]}
              visible={false}
            >
              <meshBasicMaterial
                color="#fef08a"
                transparent
                opacity={0.7}
                depthWrite={false}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          </group>
        ))}
      </PartGroup>

      {/* 2. ROTATING ASSEMBLY */}
      <PartGroup partId="rotating_assembly" badgeOffset={[0, -1.25, 0]}>
        <group ref={crankRef} position={[0, 0, 0]}>
          <WireMesh
            geometry={geos.crankMain}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.32}
            selected={selectedPartId === 'rotating_assembly'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {CYLINDER_X.map((cx, i) => {
            const dir = i === 0 || i === 3 ? 1 : -1;
            const webRotX = dir === 1 ? 0 : Math.PI;
            return (
              <group key={i} position={[cx, 0, 0]}>
                <WireMesh
                  geometry={geos.crankWeb}
                  position={[-0.22, 0, 0]}
                  rotation={[webRotX, 0, 0]}
                  edgeColor="#cbd5e1"
                  fillColor="#334155"
                  fillOpacity={0.35}
                  xrayMode={xrayMode}
                  clippingPlanes={clippingPlanes}
                />
                <WireMesh
                  geometry={geos.crankWeb}
                  position={[0.22, 0, 0]}
                  rotation={[webRotX, 0, 0]}
                  edgeColor="#cbd5e1"
                  fillColor="#334155"
                  fillOpacity={0.35}
                  xrayMode={xrayMode}
                  clippingPlanes={clippingPlanes}
                />
                <WireMesh
                  geometry={geos.crankThrow}
                  position={[0, dir * CRANK_RADIUS, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                  edgeColor="#f59e0b"
                  fillColor="#475569"
                  fillOpacity={0.42}
                  xrayMode={xrayMode}
                  clippingPlanes={clippingPlanes}
                />
              </group>
            );
          })}
          <WireMesh
            geometry={geos.crankPulley}
            position={[-2.22, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#38bdf8"
            fillColor="#1e293b"
            fillOpacity={0.36}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        </group>

        {CYLINDER_X.map((cx, i) => (
          <group key={i}>
            <group
              ref={(el) => {
                pistonRefs.current[i] = el;
              }}
              position={[cx, 1.5, 0]}
            >
              <WireMesh
                geometry={geos.pistonBody}
                edgeColor={faults.compressionLoss[i] > 0.35 ? '#f87171' : '#e2e8f0'}
                fillColor="#475569"
                fillOpacity={0.38}
                faultLevel={faults.compressionLoss[i]}
                selected={selectedPartId === 'rotating_assembly'}
                xrayMode={xrayMode}
                clippingPlanes={clippingPlanes}
              />
              <WireMesh
                geometry={geos.pistonBowl}
                position={[0, PISTON_HEIGHT * 0.4, 0]}
                edgeColor="#f59e0b"
                fillColor="#1e293b"
                fillOpacity={0.28}
                xrayMode={xrayMode}
                clippingPlanes={clippingPlanes}
              />
            </group>
            <group
              ref={(el) => {
                rodRefs.current[i] = el;
              }}
              position={[cx, 0.85, 0]}
            >
              <WireMesh
                geometry={geos.rodGeo}
                edgeColor="#cbd5e1"
                fillColor="#475569"
                fillOpacity={0.35}
                faultLevel={maxCompLoss > 0.35 && faults.compressionLoss[i] > 0.35 ? 0.8 : 0}
                xrayMode={xrayMode}
                clippingPlanes={clippingPlanes}
              />
              <WireMesh
                geometry={geos.rodBigEnd}
                position={[0, -ROD_LENGTH * 0.5, 0]}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor="#94a3b8"
                fillColor="#334155"
                fillOpacity={0.38}
                xrayMode={xrayMode}
                clippingPlanes={clippingPlanes}
              />
            </group>
          </group>
        ))}

        <group ref={balLeftRef} position={POS.balanceShaftLeft}>
          <WireMesh
            geometry={geos.balShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#64748b"
            fillColor="#1e293b"
            fillOpacity={0.28}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        </group>
        <group ref={balRightRef} position={POS.balanceShaftRight}>
          <WireMesh
            geometry={geos.balShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#64748b"
            fillColor="#1e293b"
            fillOpacity={0.28}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        </group>

        <group ref={flywheelRef} position={POS.flywheelPos}>
          <WireMesh
            geometry={geos.flywheel}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#1e293b"
            fillOpacity={0.28}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        </group>
      </PartGroup>

      {/* 3. SCULPTED 16V DOHC CYLINDER HEAD & TWIN-CAM VALVE COVER (Oil Filler Cap on Front-Left -X!) */}
      <PartGroup partId="cylinder_head" badgeOffset={[0, 3.4, 0]} showBadgeWhenRealCase>
        <WireMesh
          geometry={geos.headBox}
          position={[0, DECK_Y, 0]}
          edgeColor="#60a5fa"
          fillColor="#1e293b"
          fillOpacity={0.14}
          verifiedHealthy={realCaseMode}
          selected={selectedPartId === 'cylinder_head'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.valveCover}
          position={[0, HEAD_TOP_Y + 0.18, 0]}
          edgeColor="#38bdf8"
          fillColor="#0f172a"
          fillOpacity={0.12}
          selected={selectedPartId === 'cylinder_head'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.oilCap}
          position={[-0.95, HEAD_TOP_Y + 0.56, 0.34]}
          edgeColor="#facc15"
          fillColor="#422006"
          fillOpacity={0.55}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 3B. NEW REAL BAY PART: 4x CERAMIC GLOW PLUGS & SINGLE COMMON METAL POWER BUSBAR ("СИЛОВАЯ ШИНА" c3ky4c_q1HA) */}
      <PartGroup partId="glow_plugs_busbar" badgeOffset={[0.18, DECK_Y + 0.95, 0.52]}>
        {CYLINDER_X.map((cx, i) => (
          <group key={i} position={[cx + 0.18, DECK_Y + 0.26, 0.32]} rotation={[-0.38, 0, 0]}>
            <WireMesh
              geometry={geos.glowPlugBody}
              edgeColor="#cbd5e1"
              fillColor="#1e293b"
              fillOpacity={0.48}
              selected={selectedPartId === 'glow_plugs_busbar'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.glowNut}
              position={[0, 0.34, 0]}
              edgeColor="#fde047"
              fillColor="#713f12"
              fillOpacity={0.75}
              selected={selectedPartId === 'glow_plugs_busbar'}
              clippingPlanes={clippingPlanes}
            />
            <mesh
              ref={(el) => {
                glowTipRefs.current[i] = el;
              }}
              geometry={geos.glowPlugTip}
              position={[0, -0.38, 0]}
            >
              <meshBasicMaterial
                color="#64748b"
                transparent
                opacity={0.4}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          </group>
        ))}
        {/* Single Flat Copper/Steel Power Busbar linking all 4 Glow Plug Terminals */}
        <WireMesh
          geometry={geos.glowBusbar}
          position={[0.18, DECK_Y + 0.56, 0.44]}
          edgeColor="#f59e0b"
          fillColor="#92400e"
          fillOpacity={0.72}
          selected={selectedPartId === 'glow_plugs_busbar'}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.glowFeedWire}
          edgeColor="#fbbf24"
          fillColor="#78350f"
          fillOpacity={0.45}
          selected={selectedPartId === 'glow_plugs_busbar'}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 4. TWIN CAMSHAFTS & 16 VALVES */}
      <PartGroup partId="camshafts_valves" badgeOffset={[0, 4.1, 0]}>
        <group ref={intakeCamRef} position={[0, CAM_Y, INTAKE_CAM_Z]}>
          <WireMesh
            geometry={geos.camShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#38bdf8"
            fillColor="#1e3a5f"
            fillOpacity={0.35}
            selected={selectedPartId === 'camshafts_valves'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {CYLINDER_X.map((cx, i) => {
            const lobePhase = Math.PI - (((462 - CYLINDER_PHASE_OFFSETS_DEG[i]) * 0.5) * Math.PI) / 180;
            return (
              <group key={i}>
                <WireMesh geometry={geos.camLobe} position={[cx - 0.16, 0, 0]} rotation={[lobePhase, 0, 0]} edgeColor="#7dd3fc" fillColor="#0c4a6e" fillOpacity={0.42} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.camLobe} position={[cx + 0.16, 0, 0]} rotation={[lobePhase, 0, 0]} edgeColor="#7dd3fc" fillColor="#0c4a6e" fillOpacity={0.42} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
              </group>
            );
          })}
        </group>

        <group ref={exhaustCamRef} position={[0, CAM_Y, EXHAUST_CAM_Z]}>
          <WireMesh
            geometry={geos.camShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#fb923c"
            fillColor="#431407"
            fillOpacity={0.35}
            selected={selectedPartId === 'camshafts_valves'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {CYLINDER_X.map((cx, i) => {
            const lobePhase = Math.PI - (((261 - CYLINDER_PHASE_OFFSETS_DEG[i]) * 0.5) * Math.PI) / 180;
            return (
              <group key={i}>
                <WireMesh geometry={geos.camLobe} position={[cx - 0.16, 0, 0]} rotation={[lobePhase, 0, 0]} edgeColor="#fdba74" fillColor="#7c2d12" fillOpacity={0.42} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.camLobe} position={[cx + 0.16, 0, 0]} rotation={[lobePhase, 0, 0]} edgeColor="#fdba74" fillColor="#7c2d12" fillOpacity={0.42} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
              </group>
            );
          })}
        </group>

        {CYLINDER_X.map((cx, i) => (
          <group key={i}>
            {[-0.16, 0.16].map((dx) => (
              <group key={`sp-${dx}`}>
                <WireMesh geometry={geos.valveSpring} position={[cx + dx, DECK_Y + 0.42, INTAKE_CAM_Z * 0.72]} edgeColor="#38bdf8" fillOpacity={0.12} clippingPlanes={clippingPlanes} thresholdAngle={12} />
                <WireMesh geometry={geos.valveSpring} position={[cx + dx, DECK_Y + 0.42, EXHAUST_CAM_Z * 0.72]} edgeColor="#fb923c" fillOpacity={0.12} clippingPlanes={clippingPlanes} thresholdAngle={12} />
              </group>
            ))}
            <group
              ref={(el) => {
                intakeValveRefs.current[i] = el;
              }}
              position={[cx, DECK_Y + 0.34, INTAKE_CAM_Z * 0.72]}
            >
              {[-0.16, 0.16].map((dx) => (
                <group key={dx} position={[dx, 0, 0]}>
                  <WireMesh geometry={geos.valveStem} edgeColor="#38bdf8" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.valveHead} position={[0, -0.28, 0]} edgeColor="#7dd3fc" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
                </group>
              ))}
            </group>
            <group
              ref={(el) => {
                exhaustValveRefs.current[i] = el;
              }}
              position={[cx, DECK_Y + 0.34, EXHAUST_CAM_Z * 0.72]}
            >
              {[-0.16, 0.16].map((dx) => (
                <group key={dx} position={[dx, 0, 0]}>
                  <WireMesh geometry={geos.valveStem} edgeColor="#fb923c" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.valveHead} position={[0, -0.28, 0]} edgeColor="#fdba74" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
                </group>
              ))}
            </group>
          </group>
        ))}
      </PartGroup>

      {/* 5. TIMING CHAIN LOOP & SPROCKETS (-X PASSENGER SIDE) */}
      <PartGroup partId="timing_chain" badgeOffset={[POS.timingChainX, 3.8, 0]}>
        <WireMesh
          geometry={geos.timingChain}
          edgeColor="#facc15"
          fillColor="#422006"
          fillOpacity={0.28}
          selected={selectedPartId === 'timing_chain'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.sprocketBig} position={[POS.timingChainX, CAM_Y, INTAKE_CAM_Z]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.sprocketBig} position={[POS.timingChainX, CAM_Y, EXHAUST_CAM_Z]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.sprocketSmall} position={[POS.timingChainX, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 6. ALTERNATOR (-X PASSENGER BELT SIDE) & 12V BATTERY + B31 (+X DRIVER CORNER!) */}
      {showChargingParts && (
        <>
          <PartGroup
            partId="alternator"
            badgeOffset={[POS.alternator[0], POS.alternator[1] + 0.72, POS.alternator[2]]}
            showBadgeWhenRealCase
            overrideFaultActive={chargingFaultActive}
          >
            <WireMesh
              geometry={geos.altBody}
              position={POS.alternator}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor={chargingFaultActive ? '#ff2e4c' : '#22d3ee'}
              fillColor={chargingFaultActive ? '#7f1d1d' : '#164e63'}
              fillOpacity={chargingFaultActive ? 0.42 : 0.28}
              faultLevel={altFaultLevel}
              selected={selectedPartId === 'alternator'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.altEndCap}
              position={[POS.alternator[0] + 0.36, POS.alternator[1], POS.alternator[2]]}
              rotation={[0, 0, -Math.PI / 2]}
              edgeColor={chargingFaultActive ? '#ff2e4c' : '#38bdf8'}
              fillOpacity={0.35}
              clippingPlanes={clippingPlanes}
            />
            <group ref={altPulleyRef} position={[POS.alternator[0] - 0.36, POS.alternator[1], POS.alternator[2]]}>
              <WireMesh geometry={geos.altPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
            </group>
            <WireMesh geometry={geos.driveBelt} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.4} clippingPlanes={clippingPlanes} />
            {!activeMicroCutaway && chargingFaultActive && (
              <Html position={[POS.alternator[0], POS.alternator[1] - 0.62, POS.alternator[2] + 0.25]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
                <div style={{ background: 'rgba(153, 27, 27, 0.94)', border: '1px solid #f87171', color: '#fff', padding: '2px 6px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 800, whiteSpace: 'nowrap' }}>
                  ⚡ ALT {batteryVoltageV.toFixed(1)}V
                </div>
              </Html>
            )}
          </PartGroup>

          <PartGroup
            partId="battery_bus"
            badgeOffset={[POS.battery[0], POS.battery[1] + 0.68, POS.battery[2]]}
            showBadgeWhenRealCase
            overrideFaultActive={chargingFaultActive}
          >
            <WireMesh
              geometry={geos.batteryBox}
              position={POS.battery}
              edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'}
              fillColor="#0f172a"
              fillOpacity={0.34}
              faultLevel={altFaultLevel * 0.85}
              selected={selectedPartId === 'battery_bus'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.battPost} position={[POS.battery[0] - 0.28, POS.battery[1] + 0.42, POS.battery[2]]} edgeColor="#ef4444" fillColor="#ef4444" fillOpacity={0.75} clippingPlanes={clippingPlanes} />
            {/* B31 Hall-IC Battery Current (IB) & Temperature (THB) Sensor + 140A ALT Fuse Block */}
            <WireMesh
              geometry={geos.b31CurrentSensor}
              position={[POS.battery[0] - 0.28, POS.battery[1] + 0.52, POS.battery[2] + 0.1]}
              edgeColor="#fde047"
              fillColor="#713f12"
              fillOpacity={0.62}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.battPost} position={[POS.battery[0] + 0.28, POS.battery[1] + 0.42, POS.battery[2]]} edgeColor="#94a3b8" fillColor="#475569" fillOpacity={0.75} clippingPlanes={clippingPlanes} />
            <mesh ref={busPulseRef} geometry={geos.busCable}>
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.82} clippingPlanes={clippingPlanes} />
            </mesh>
          </PartGroup>
        </>
      )}
    </group>
  );
};
