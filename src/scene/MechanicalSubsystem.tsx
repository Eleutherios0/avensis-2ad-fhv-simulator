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
  createAlternatorHousingGeometry,
  createCamLobeGeometry,
  createCrankCounterweightGeometry,
  createCylinderHeadGeometry,
  createDieselPistonGeometry,
  createFlatSerpentineBeltGeometry,
  createForgedConnectingRodGeometry,
  createHelicalSpringGeometry,
  createRoundedBoxGeometry,
  createSculptedBlockGeometry,
  createSculptedRockerArmGeometry,
  createToothedGearGeometry,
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
  const chargingFaultActive = useSimulatorStore((s) => s.telemetry.chargingFaultActive);
  const batteryVoltageV = useSimulatorStore((s) => s.telemetry.batteryVoltageV);
  const telemetry = useSimulatorStore((s) => s.telemetry);

  const crankRef = useRef<THREE.Group>(null);
  const balLeftRef = useRef<THREE.Group>(null);
  const balRightRef = useRef<THREE.Group>(null);
  const flywheelRef = useRef<THREE.Group>(null);
  const starterBendixSlideRef = useRef<THREE.Group>(null);
  const starterPinionSpinRef = useRef<THREE.Group>(null);
  const intakeCamRef = useRef<THREE.Group>(null);
  const exhaustCamRef = useRef<THREE.Group>(null);
  const altPulleyRef = useRef<THREE.Group>(null);
  const tensionerPulleyRef = useRef<THREE.Group>(null);
  const pasPulleyRef = useRef<THREE.Group>(null);

  const pistonRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const rodRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const combustionMeshRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const intakeValveRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const exhaustValveRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const glowTipRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const busPulseRef = useRef<THREE.Mesh>(null);

  const geos = useMemo(() => {
    const blockOuter = createSculptedBlockGeometry(4.05);
    const blockCastRib = createRoundedBoxGeometry(0.085, 1.52, 1.82, 0.02);
    const boreSleeve = new THREE.CylinderGeometry(BORE_RADIUS, BORE_RADIUS, 1.85, 36, 1, true);
    const headBox = createCylinderHeadGeometry(4.02);
    const valveCover = createValveCoverGeometry(3.92);
    const oilCap = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24);
    const pistonBody = createDieselPistonGeometry(BORE_RADIUS, PISTON_HEIGHT);
    const pistonBowl = new THREE.TorusGeometry(BORE_RADIUS * 0.38, 0.032, 14, 32);
    pistonBowl.rotateX(Math.PI / 2);
    const rodGeo = createForgedConnectingRodGeometry(ROD_LENGTH);
    const crankMain = new THREE.CylinderGeometry(0.16, 0.16, 4.3, 28);
    const crankThrow = new THREE.CylinderGeometry(0.125, 0.125, 0.36, 24);
    const crankWeb = createCrankCounterweightGeometry(0.1);
    const crankNoseStub = new THREE.CylinderGeometry(0.12, 0.12, 0.56, 24);
    const crankPulley = new THREE.CylinderGeometry(0.38, 0.38, 0.15, 36);
    const balShaft = new THREE.CylinderGeometry(0.11, 0.11, 3.6, 24);
    // 48-Tooth LuK Dual-Mass Flywheel Ring Gear (R=0.96) + Inner Hub Disc!
    const flywheel = createToothedGearGeometry(0.96, 0.068, 48, 0.15, 0.72);
    const flywheelHubDisc = new THREE.CylinderGeometry(0.75, 0.75, 0.18, 36);
    // Denso 2.2 kW Starter Motor + Top Solenoid + Animated 10-Tooth Bendix Pinion Gear (R=0.17 -> exact mesh with R=0.96 Flywheel!)
    const starterBody = new THREE.CylinderGeometry(0.22, 0.22, 0.68, 32);
    const starterNoseCone = new THREE.CylinderGeometry(0.12, 0.21, 0.28, 28);
    const starterSolenoid = new THREE.CylinderGeometry(0.125, 0.125, 0.46, 28);
    const starterBendixShaft = new THREE.CylinderGeometry(0.055, 0.055, 0.56, 20);
    const starterPinionGear = createToothedGearGeometry(0.17, 0.068, 10, 0.16, 0.045);
    const starterPowerBus = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.battery[0] - 0.28, POS.battery[1] + 0.42, POS.battery[2]),
        new THREE.Vector3(3.15, 1.45, 2.05),
        new THREE.Vector3(POS.starterMotor[0] + 0.05, POS.starterMotor[1] + 0.26, POS.starterMotor[2] + 0.08),
      ]),
      36,
      0.036,
      18,
      false
    );
    const camShaft = new THREE.CylinderGeometry(0.085, 0.085, 4.15, 24);
    const camLobe = createCamLobeGeometry(0.1, 0.09, 0.085);
    const valveStem = new THREE.CylinderGeometry(0.028, 0.028, 0.56, 16);
    const valveHead = new THREE.CylinderGeometry(0.13, 0.11, 0.045, 24);
    // TRUE 3D Coiled Helical Valve Springs (replaces open cylinders!)
    const valveSpring = createHelicalSpringGeometry(0.068, 0.25, 5.5, 0.012);

    // 4x Ceramic Glow Plugs + M4 Top Terminal Nuts + Common Metal Power Busbar ("силовая шина" from c3ky4c_q1HA)
    const glowPlugBody = new THREE.CylinderGeometry(0.038, 0.032, 0.68, 18);
    const glowPlugTip = new THREE.CylinderGeometry(0.024, 0.018, 0.18, 16);
    const glowNut = new THREE.CylinderGeometry(0.052, 0.052, 0.05, 6);
    const glowBusbar = new THREE.BoxGeometry(3.08, 0.065, 0.028);

    // Group A: MLS Multi-Layer Steel Head Gasket + 16x Forged Roller Rockers + 16x Hydraulic Lash Adjusters (HLA)
    const mlsGasketPlate = new THREE.BoxGeometry(4.06, 0.032, 1.66);
    const mlsFireRing = new THREE.TorusGeometry(BORE_RADIUS + 0.02, 0.022, 12, 36);
    const rockerArm = createSculptedRockerArmGeometry();
    const hlaLifter = new THREE.CylinderGeometry(0.042, 0.042, 0.16, 16);

    // Group A: 2nd Lower Timing Chain, Hydraulic Tensioner, Nylon Guides & Translucent Timing Cover
    const lowerChainCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(POS.timingChainX - 0.12, 0.18, 0.0),
        new THREE.Vector3(POS.timingChainX - 0.12, -0.82, 0.44),
        new THREE.Vector3(POS.timingChainX - 0.12, -0.82, -0.44),
      ],
      true
    );
    const lowerTimingChain = new THREE.TubeGeometry(lowerChainCurve, 24, 0.036, 6, true);
    const chainGuideBar = new THREE.BoxGeometry(0.07, 2.35, 0.12);
    const chainTensioner = new THREE.CylinderGeometry(0.085, 0.085, 0.34, 10);
    const timingCoverPlate = new THREE.BoxGeometry(0.14, 4.1, 1.56);

    // Group A: 22mm Auto Belt Tensioner, Idler Pulley & Belt-Driven Hydraulic PAS Pump (-X side)
    const tensionerBody = new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12);
    const tensionerPulley = new THREE.CylinderGeometry(0.18, 0.18, 0.11, 14);
    const pasPumpBody = new THREE.CylinderGeometry(0.24, 0.22, 0.44, 14);
    const pasPumpPulley = new THREE.CylinderGeometry(0.26, 0.26, 0.11, 14);

    // Group A: Clean Engine-Bay Sensor Bodies (CKP, CMP, ECT, MAP, IAT2, Oil Press, E-VRV, ECBV VSV, Fuel Temp — ZERO loose cables!)
    const sensorCylBody = new THREE.CylinderGeometry(0.065, 0.055, 0.22, 10);
    const sensorHexFlange = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 6);
    const sensorBoxBody = new THREE.BoxGeometry(0.18, 0.14, 0.22);
    const vsvSolenoidBody = new THREE.CylinderGeometry(0.1, 0.1, 0.28, 10);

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
    const altBody = createAlternatorHousingGeometry();
    const altEndCap = new THREE.CylinderGeometry(0.34, 0.41, 0.14, 20);
    const altPulley = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18);
    const batteryBox = createRoundedBoxGeometry(0.95, 0.72, 0.64, 0.09);
    const battPost = new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10);
    const b31CurrentSensor = new THREE.BoxGeometry(0.22, 0.16, 0.18);

    // True Flat 6PK Multi-Ribbed Serpentine Belt Ribbon aligned at exact X = -2.60 pulley plane:
    // Wraps outer perimeters of Crank (0,0,R=0.38) -> A/C (-0.45,1.42,R=0.22) -> Alt (1.25,1.48,R=0.20)
    // -> Tensioner (0.96,0.98,R=0.18) -> Water Pump (0.35,0.72,R=0.21) -> PAS Pump (0.52,-0.78,R=0.26)!
    const driveBelt = createFlatSerpentineBeltGeometry(
      [
        [-0.37, 0.12],
        [-0.67, 1.42],
        [-0.45, 1.64],
        [1.25, 1.68],
        [1.45, 1.46],
        [0.82, 1.06],
        [0.78, 0.94],
        [0.56, 0.72],
        [0.78, -0.78],
        [0.52, -1.04],
        [0.26, -0.78],
        [-0.28, -0.26],
      ],
      -2.6,
      0.125,
      0.034
    );

    return {
      blockOuter,
      blockCastRib,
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
      crankNoseStub,
      crankPulley,
      balShaft,
      flywheel,
      flywheelHubDisc,
      starterBody,
      starterNoseCone,
      starterSolenoid,
      starterBendixShaft,
      starterPinionGear,
      starterPowerBus,
      camShaft,
      camLobe,
      valveStem,
      valveHead,
      valveSpring,
      glowPlugBody,
      glowPlugTip,
      glowNut,
      glowBusbar,
      mlsGasketPlate,
      mlsFireRing,
      rockerArm,
      hlaLifter,
      lowerTimingChain,
      chainGuideBar,
      chainTensioner,
      timingCoverPlate,
      tensionerBody,
      tensionerPulley,
      pasPumpBody,
      pasPumpPulley,
      sensorCylBody,
      sensorHexFlange,
      sensorBoxBody,
      vsvSolenoidBody,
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
      driveBelt,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { runtime, telemetry } = liveSim;
    const compLoss = useSimulatorStore.getState().faults.compressionLoss;
    const isSpinning = telemetry.rpm > 80;
    const isCombustionFiring = telemetry.ignitionState === 'running' && telemetry.rpm > 140;
    const kin = computeEngineKinematics(
      runtime.crankAngleDeg,
      telemetry.cylinderCombustionQuality,
      compLoss,
      isSpinning
    );

    if (crankRef.current) crankRef.current.rotation.x = kin.crankAngleRad;
    if (flywheelRef.current) flywheelRef.current.rotation.x = kin.crankAngleRad;
    // Animate Starter Bendix Pinion: slides +X from X=2.00 (retracted) into X=2.25 (meshed with Flywheel teeth!) during cranking!
    const bendixEng = telemetry.starterBendixEngagement ?? 0;
    if (starterBendixSlideRef.current) {
      starterBendixSlideRef.current.position.x = 2.00 + bendixEng * 0.25;
    }
    if (starterPinionSpinRef.current && bendixEng > 0.05) {
      // 48 / 10 = 4.8:1 reduction ratio in opposite rotation direction!
      starterPinionSpinRef.current.rotation.x = -kin.crankAngleRad * 4.8;
    }
    if (balLeftRef.current) balLeftRef.current.rotation.x = kin.balanceShaftAngleRad;
    if (balRightRef.current) balRightRef.current.rotation.x = -kin.balanceShaftAngleRad;
    if (intakeCamRef.current) intakeCamRef.current.rotation.x = kin.camAngleRad;
    if (exhaustCamRef.current) exhaustCamRef.current.rotation.x = kin.camAngleRad;
    if (altPulleyRef.current) altPulleyRef.current.rotation.x = kin.crankAngleRad * 2.1;
    if (tensionerPulleyRef.current) tensionerPulleyRef.current.rotation.x = -kin.crankAngleRad * 2.1;
    if (pasPulleyRef.current) pasPulleyRef.current.rotation.x = kin.crankAngleRad * 1.46;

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
        const combIntensity = isCombustionFiring ? c.combustionIntensity : 0;
        const glow = Math.max(c.compressionGlow * 0.64, combIntensity);
        cMesh.visible = glow > 0.04;
        if (combIntensity > 0.05) {
          const quality = telemetry.cylinderCombustionQuality[idx];
          mat.color.setRGB(
            1.0,
            0.3 + 0.68 * quality * combIntensity,
            0.1 + 0.72 * quality * Math.pow(combIntensity, 1.5)
          );
          mat.opacity = Math.min(0.88, combIntensity * 0.88);
          cMesh.position.y = Math.min(DECK_Y - 0.14, yScene + PISTON_HEIGHT * 0.5 + 0.14);
        } else {
          // 15.8:1 Diesel Compression Heating (~580°C hot golden-orange compressed air at TDC even during starter cranking!)
          mat.color.setRGB(1.0, 0.72, 0.16);
          mat.opacity = c.compressionGlow * 0.54;
          cMesh.position.y = DECK_Y - 0.15;
        }
      }
      const glowTip = glowTipRefs.current[idx];
      if (glowTip) {
        const gMat = glowTip.material as THREE.MeshBasicMaterial;
        const tipTemp = telemetry.glowPlugTipTempC ?? 25;
        const tipHeat = Math.max(0, Math.min(1, (tipTemp - 140) / 800));
        if (tipHeat > 0.02) {
          const pulse = 0.88 + 0.12 * Math.sin(t * 7 + idx);
          gMat.color.setRGB(
            1.0,
            0.32 + 0.62 * tipHeat * pulse,
            0.08 + 0.48 * Math.pow(tipHeat, 2)
          );
          gMat.opacity = 0.52 + 0.46 * tipHeat;
          glowTip.scale.setScalar(1 + tipHeat * 0.35);
        } else {
          gMat.color.setRGB(0.38, 0.45, 0.55);
          gMat.opacity = 0.35;
          glowTip.scale.setScalar(1);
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
  // Always show Battery, Starter & Alternator in BOTH Basic & Advanced modes so the user clearly sees what starts & powers the engine!
  const showChargingParts = true;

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
          tempC={telemetry.coolantTempC}
          selected={selectedPartId === 'engine_block'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        {/* Exterior Cast-Aluminum Stiffening Bulkhead Ribs between Cylinders */}
        {[-1.92, -0.96, 0.0, 0.96, 1.92].map((rx) => (
          <WireMesh key={`rib-${rx}`} geometry={geos.blockCastRib} position={[rx, 0.92, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.12} tempC={telemetry.coolantTempC} clippingPlanes={clippingPlanes} />
        ))}
        {CYLINDER_X.map((cx, i) => (
          <group key={i}>
            <WireMesh
              geometry={geos.boreSleeve}
              position={[cx, 1.45, 0]}
              edgeColor={faults.compressionLoss[i] > 0.35 ? '#ef4444' : '#38bdf8'}
              fillColor="#1e293b"
              fillOpacity={0.08}
              tempC={telemetry.cylinderWallTempC}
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
            geometry={geos.crankNoseStub}
            position={[-2.35, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.55}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.crankPulley}
            position={[-2.6, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#38bdf8"
            fillColor="#1e293b"
            fillOpacity={0.52}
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
                tempC={telemetry.cylinderWallTempC}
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

        {/* Counter-Rotating 2x-Speed Twin Balance Shafts + Pre-Loaded Anti-Backlash Scissor Gear ("разрезная шестерня") & M6 Locking Pin Boss (f_RyUEq8aPs / 0L3dQgq8eP8) */}
        <group ref={balLeftRef} position={POS.balanceShaftLeft}>
          <WireMesh
            geometry={geos.balShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#64748b"
            fillColor="#1e293b"
            fillOpacity={0.32}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.sprocketSmall}
            position={[-1.45, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#f59e0b"
            fillColor="#78350f"
            fillOpacity={0.62}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.sprocketSmall}
            position={[-1.56, 0, 0]}
            rotation={[0.08, 0, Math.PI / 2]}
            edgeColor="#fde047"
            fillColor="#a16207"
            fillOpacity={0.52}
            clippingPlanes={clippingPlanes}
          />
        </group>
        <group ref={balRightRef} position={POS.balanceShaftRight}>
          <WireMesh
            geometry={geos.balShaft}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#64748b"
            fillColor="#1e293b"
            fillOpacity={0.32}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.sprocketSmall}
            position={[-1.45, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#38bdf8"
            fillColor="#0c4a6e"
            fillOpacity={0.62}
            clippingPlanes={clippingPlanes}
          />
        </group>

        <group ref={flywheelRef} position={POS.flywheelPos}>
          <WireMesh
            geometry={geos.flywheel}
            edgeColor={telemetry.crankingActive ? '#fbbf24' : '#cbd5e1'}
            fillColor={telemetry.crankingActive ? '#78350f' : '#334155'}
            fillOpacity={0.55}
            tempC={telemetry.coolantTempC + 10}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.flywheelHubDisc}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#1e293b"
            fillOpacity={0.34}
            tempC={telemetry.coolantTempC + 10}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        </group>
      </PartGroup>

      {/* 2B. DENSO 2.2 kW STARTER MOTOR, SOLENOID & ANIMATED 10-TOOTH BENDIX PINION GEAR (ALWAYS VISIBLE!) */}
      <PartGroup partId="starter_motor" badgeOffset={[POS.starterMotor[0], POS.starterMotor[1] + 0.65, POS.starterMotor[2] + 0.35]}>
        <group position={POS.starterMotor}>
          <WireMesh
            geometry={geos.starterBody}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor={telemetry.crankingActive ? '#fde047' : '#94a3b8'}
            fillColor={telemetry.crankingActive ? '#854d0e' : '#334155'}
            fillOpacity={0.58}
            tempC={telemetry.crankingActive ? 75 : 32}
            selected={selectedPartId === 'starter_motor'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.starterNoseCone}
            position={[0.45, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            edgeColor="#cbd5e1"
            fillColor="#475569"
            fillOpacity={0.46}
            selected={selectedPartId === 'starter_motor'}
            clippingPlanes={clippingPlanes}
          />
          {/* Top Electromagnetic Starter Solenoid (pulls Bendix fork forward when START is pressed!) */}
          <WireMesh
            geometry={geos.starterSolenoid}
            position={[0.06, 0.27, 0.08]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor={telemetry.crankingActive ? '#22d3ee' : '#facc15'}
            fillColor={telemetry.crankingActive ? '#0284c7' : '#713f12'}
            fillOpacity={telemetry.crankingActive ? 0.88 : 0.62}
            selected={selectedPartId === 'starter_motor'}
            clippingPlanes={clippingPlanes}
          />
        </group>

        {/* Sliding Bendix Pinion Shaft & 10-Tooth Spur Gear: X = 2.00 (Retracted) -> X = 2.25 (Meshed into Flywheel teeth!) */}
        <group ref={starterBendixSlideRef} position={[2.0, POS.starterMotor[1], POS.starterMotor[2]]}>
          <WireMesh
            geometry={geos.starterBendixShaft}
            position={[-0.18, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#e2e8f0"
            fillColor="#64748b"
            fillOpacity={0.72}
            clippingPlanes={clippingPlanes}
          />
          <group ref={starterPinionSpinRef}>
            <WireMesh
              geometry={geos.starterPinionGear}
              edgeColor={telemetry.crankingActive ? '#fde047' : '#38bdf8'}
              fillColor={telemetry.crankingActive ? '#eab308' : '#0284c7'}
              fillOpacity={0.86}
              selected={selectedPartId === 'starter_motor'}
              clippingPlanes={clippingPlanes}
            />
          </group>
        </group>

        {/* Heavy 12V Battery (+) to Starter Solenoid Power Bus (lights up bright cyan/amber at 185A during cranking!) */}
        <WireMesh
          geometry={geos.starterPowerBus}
          edgeColor={telemetry.crankingActive ? '#fde047' : '#ef4444'}
          fillColor={telemetry.crankingActive ? '#f59e0b' : '#7f1d1d'}
          fillOpacity={telemetry.crankingActive ? 0.92 : 0.36}
          clippingPlanes={clippingPlanes}
        />

        {!activeMicroCutaway && (telemetry.crankingActive || telemetry.ignitionState === 'glow_preheat') && (
          <Html
            position={[2.25, -0.32, 1.48]}
            center
            zIndexRange={[6, 0]}
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            <div
              style={{
                background: telemetry.crankingActive ? 'rgba(120, 53, 15, 0.95)' : 'rgba(154, 52, 18, 0.95)',
                border: '1px solid #fbbf24',
                color: '#fef3c7',
                padding: '3px 8px',
                borderRadius: 5,
                fontSize: 10,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 10px rgba(0,0,0,0.7)',
              }}
            >
              {telemetry.crankingActive
                ? `⚡ STARTER BENDİX → NAZİMÇARX (${telemetry.rpm} RPM • ${telemetry.starterCurrentA}A)`
                : `🔥 ŞAMLAR KÖZƏRİR: ${telemetry.glowPlugTipTempC}°C`}
            </div>
          </Html>
        )}
      </PartGroup>

      {/* 3. SCULPTED 16V DOHC CYLINDER HEAD & TWIN-CAM VALVE COVER (Oil Filler Cap on Front-Left -X!) */}
      <PartGroup partId="cylinder_head" badgeOffset={[0, 3.4, 0]} showBadgeWhenRealCase>
        <WireMesh
          geometry={geos.headBox}
          position={[0, DECK_Y, 0]}
          edgeColor="#60a5fa"
          fillColor="#1e293b"
          fillOpacity={0.14}
          tempC={telemetry.coolantTempC + 6}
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
          tempC={telemetry.coolantTempC}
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
        {/* Single Flat Copper/Steel Power Busbar linking all 4 Glow Plug Terminals (no messy cables!) */}
        <WireMesh
          geometry={geos.glowBusbar}
          position={[0.18, DECK_Y + 0.56, 0.44]}
          edgeColor="#f59e0b"
          fillColor="#92400e"
          fillOpacity={0.72}
          selected={selectedPartId === 'glow_plugs_busbar'}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 3C. GROUP A: MLS MULTI-LAYER STEEL HEAD GASKET + 16x ROLLER ROCKERS + 16x HLAs */}
      <PartGroup partId="mls_head_gasket_rockers" badgeOffset={[0, DECK_Y + 0.18, 0.92]} showBadgeWhenRealCase>
        <WireMesh
          geometry={geos.mlsGasketPlate}
          position={[0, DECK_Y, 0]}
          edgeColor="#fb923c"
          fillColor="#9a3412"
          fillOpacity={0.48}
          verifiedHealthy={realCaseMode}
          selected={selectedPartId === 'mls_head_gasket_rockers'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        {CYLINDER_X.map((cx, i) => (
          <group key={i}>
            <WireMesh
              geometry={geos.mlsFireRing}
              position={[cx, DECK_Y + 0.015, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeColor="#fde047"
              fillColor="#b45309"
              fillOpacity={0.68}
              clippingPlanes={clippingPlanes}
            />
            {[-0.16, 0.16].map((dx) => (
              <group key={dx}>
                {/* Intake & Exhaust Needle-Roller Rockers + HLAs */}
                <WireMesh geometry={geos.rockerArm} position={[cx + dx, CAM_Y - 0.18, INTAKE_CAM_Z * 0.85]} edgeColor="#93c5fd" fillColor="#1e3a8a" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.hlaLifter} position={[cx + dx, CAM_Y - 0.3, INTAKE_CAM_Z * 1.15]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.rockerArm} position={[cx + dx, CAM_Y - 0.18, EXHAUST_CAM_Z * 0.85]} edgeColor="#fdba74" fillColor="#7c2d12" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.hlaLifter} position={[cx + dx, CAM_Y - 0.3, EXHAUST_CAM_Z * 1.15]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
              </group>
            ))}
          </group>
        ))}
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

      {/* 5. DUAL TIMING CHAINS, HYDRAULIC TENSIONER, GUIDES & TRANSLUCENT FRONT COVER (-X PASSENGER SIDE) */}
      <PartGroup partId="timing_chain" badgeOffset={[POS.timingChainX, 3.8, 0]}>
        <WireMesh
          geometry={geos.timingChain}
          edgeColor="#facc15"
          fillColor="#422006"
          fillOpacity={0.45}
          selected={selectedPartId === 'timing_chain'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.lowerTimingChain}
          edgeColor="#fbbf24"
          fillColor="#713f12"
          fillOpacity={0.48}
          selected={selectedPartId === 'timing_chain'}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.chainGuideBar} position={[POS.timingChainX, 1.72, 0.48]} rotation={[0.08, 0, 0]} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.chainGuideBar} position={[POS.timingChainX, 1.72, -0.48]} rotation={[-0.08, 0, 0]} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.chainTensioner} position={[POS.timingChainX, 1.95, -0.68]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.timingCoverPlate} position={[POS.timingChainX - 0.22, 1.45, 0]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.1} selected={selectedPartId === 'timing_chain'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.sprocketBig} position={[POS.timingChainX, CAM_Y, INTAKE_CAM_Z]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.sprocketBig} position={[POS.timingChainX, CAM_Y, EXHAUST_CAM_Z]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.sprocketSmall} position={[POS.timingChainX, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 5B. GROUP A: 22mm AUTO BELT TENSIONER, IDLER PULLEY & BELT-DRIVEN HYDRAULIC PAS PUMP (-X, PULLEYS ALIGNED AT X=-2.60) */}
      <PartGroup partId="belt_tensioner_pas_pump" badgeOffset={[POS.pasPump[0] - 0.3, POS.pasPump[1] + 0.55, POS.pasPump[2]]}>
        <group position={POS.beltTensioner}>
          <WireMesh geometry={geos.tensionerBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} selected={selectedPartId === 'belt_tensioner_pas_pump'} clippingPlanes={clippingPlanes} />
          <group ref={tensionerPulleyRef} position={[-2.6 - POS.beltTensioner[0], 0.18, 0.03]}>
            <WireMesh geometry={geos.tensionerPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillColor="#1e293b" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
          </group>
        </group>
        <group position={POS.pasPump}>
          <WireMesh geometry={geos.pasPumpBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0f172a" fillOpacity={0.55} selected={selectedPartId === 'belt_tensioner_pas_pump'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <group ref={pasPulleyRef} position={[-2.6 - POS.pasPump[0], 0, 0]}>
            <WireMesh geometry={geos.pasPumpPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
          </group>
        </group>
      </PartGroup>

      {/* 5C. GROUP A: ALL 9 ENGINE-BAY OPERATION SENSORS & VACUUM SOLENOIDS (CLEAN BODIES, ZERO WIRING CLUTTER!) */}
      <PartGroup partId="engine_bay_sensors" badgeOffset={[POS.mapSensor[0], POS.mapSensor[1] + 0.45, POS.mapSensor[2]]}>
        {/* 1. CKP (Crankshaft Position Sensor — lower -X block near crank pulsar gear) */}
        <group position={POS.ckpSensor} rotation={[Math.PI / 2, 0, 0]}>
          <WireMesh geometry={geos.sensorCylBody} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.sensorHexFlange} position={[0, 0.08, 0]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>
        {/* 2. CMP (Camshaft Position Sensor — +X rear cylinder head) */}
        <group position={POS.cmpSensor}>
          <WireMesh geometry={geos.sensorCylBody} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.sensorHexFlange} position={[0, 0.08, 0]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>
        {/* 3. ECT (Engine Coolant Temperature Sensor — -X water outlet) */}
        <group position={POS.ectSensor} rotation={[0, 0, Math.PI / 2]}>
          <WireMesh geometry={geos.sensorCylBody} edgeColor="#fb7185" fillColor="#881337" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.sensorHexFlange} position={[0, 0.08, 0]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>
        {/* 4. MAP (Manifold Absolute Pressure / Boost Sensor — top of intake manifold) */}
        <WireMesh geometry={geos.sensorBoxBody} position={POS.mapSensor} edgeColor="#38bdf8" fillColor="#0369a1" fillOpacity={0.8} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
        {/* 5. IAT #2 (Post-Intercooler Intake Air Temp Sensor — intake manifold inlet) */}
        <WireMesh geometry={geos.sensorCylBody} position={POS.iat2Sensor} edgeColor="#7dd3fc" fillColor="#0284c7" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
        {/* 6. Oil Pressure Switch (lower -X oil gallery near oil cooler) */}
        <WireMesh geometry={geos.sensorCylBody} position={POS.oilPressureSwitch} rotation={[Math.PI / 2, 0, 0]} edgeColor="#facc15" fillColor="#a16207" fillOpacity={0.82} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
        {/* 7. Fuel Temperature Sensor (on HP3 pump body) */}
        <WireMesh geometry={geos.sensorCylBody} position={POS.fuelTempSensor} edgeColor="#4ade80" fillColor="#15803d" fillOpacity={0.82} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
        {/* 8. E-VRV VNT Turbo Vacuum Control Solenoid (+X rear strut tower) */}
        <WireMesh geometry={geos.vsvSolenoidBody} position={POS.evrvTurboSolenoid} edgeColor="#fb923c" fillColor="#9a3412" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
        {/* 9. ECBV EGR Cooler Bypass Vacuum Solenoid VSV (-X rear near EGR cooler) */}
        <WireMesh geometry={geos.vsvSolenoidBody} position={POS.ecbvEgrVsv} edgeColor="#c084fc" fillColor="#6b21a8" fillOpacity={0.78} selected={selectedPartId === 'engine_bay_sensors'} clippingPlanes={clippingPlanes} />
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
            <group ref={altPulleyRef} position={[-2.6, POS.alternator[1], POS.alternator[2]]}>
              <WireMesh geometry={geos.altPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillColor="#334155" fillOpacity={0.58} clippingPlanes={clippingPlanes} />
            </group>
            <WireMesh geometry={geos.driveBelt} edgeColor="#94a3b8" fillColor="#0f172a" fillOpacity={0.72} clippingPlanes={clippingPlanes} />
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
          </PartGroup>
        </>
      )}
    </group>
  );
};
