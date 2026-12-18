import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { EA60_GEARS } from '../engine/kinematics';
import {
  AXLE_Y,
  CYLINDER_X,
  FRONT_AXLE_Z,
  POS,
  RIM_RADIUS,
  TIRE_RADIUS,
  TIRE_WIDTH,
  TRACK_HALF,
} from '../data/dimensions';
import {
  createAlloyRimBarrelGeometry,
  createAvensisAlloyRimFaceGeometry,
  createBrakeCaliperGeometry,
  createContouredRadialTireGeometry,
  createFlushTreadMarkerGeometry,
  createGearboxGeometry,
  createOilSumpGeometry,
  createRibbedCvBootGeometry,
  createRoundedBoxGeometry,
  createToothedGearGeometry,
} from './SculptedGeometries';
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

interface LubricationAndDrivetrainSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Verified LHD Avensis T25 2.2 D-CAT Powertrain, Lubrication, EA60 6-Speed Transaxle & True 1:100mm Scale Front Wheels:
 * 1. Lubrication System: Oil Sump, Front Oil Level Sensor, Trochoid Oil Pump + Pickup Strainer, 4x Piston Oil Cooling Jets, Filter & Oil Cooler
 * 2. Front-Passenger (-X) Open-Hood Landmarks: PAS Fluid Reservoir & Yellow Engine Oil Dipstick
 * 3. Semi-Transparent EA60 6-Speed Gearbox (+X Driver Side) + 24mm Right Drain & Front Fill Plugs
 * 4. Group A: 4x Engine/Gearbox Mounts, Concentric Hydraulic Clutch Slave (CSC) & Twin Mechanical Shift Cables
 * 5. True-Scale CV Half-Shafts (1,516 mm front track) & Rotating Ghost Front Wheels (205/55 R16: R=3.16, W=2.05)
 * 6. Split Real Electronics & Auxiliaries (NO messy loose cables!)
 */
export const LubricationAndDrivetrainSubsystem: React.FC<
  LubricationAndDrivetrainSubsystemProps
> = ({ clippingPlanes }) => {
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const showLubrication = useSimulatorStore((s) => s.visibleSubsystems.lubrication);
  const showDrivetrain = useSimulatorStore((s) => s.visibleSubsystems.drivetrain_aux);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const chargingFaultActive = telemetry.chargingFaultActive;

  const inputShaftRef = useRef<THREE.Group>(null);
  const clutchPressurePlateRef = useRef<THREE.Group>(null);
  const cscSlaveSlideRef = useRef<THREE.Group>(null);
  const synchro1SlideRef = useRef<THREE.Group>(null);
  const synchro2SlideRef = useRef<THREE.Group>(null);
  const outShaft1Ref = useRef<THREE.Group>(null);
  const outShaft2Ref = useRef<THREE.Group>(null);
  const diffRingRef = useRef<THREE.Group>(null);
  const leftAxleRef = useRef<THREE.Group>(null);
  const rightInnerAxleRef = useRef<THREE.Group>(null);
  const rightOuterAxleRef = useRef<THREE.Group>(null);
  const leftWheelSpinRef = useRef<THREE.Group>(null);
  const rightWheelSpinRef = useRef<THREE.Group>(null);
  const acPulleyRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // 1. Lubrication + Sump Oil Pump, Pickup Strainer & 4x Piston Oil Cooling Jets (ad_oil_jet.png)
    const oilSump = createOilSumpGeometry();
    const oilLevelSensorBox = new THREE.BoxGeometry(0.24, 0.24, 0.14);
    const oilPumpHousing = new THREE.CylinderGeometry(0.26, 0.26, 0.22, 14);
    const oilPickupBell = new THREE.CylinderGeometry(0.18, 0.24, 0.14, 12);
    const oilPickupTube = new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8);
    const oilCoolingJet = new THREE.CylinderGeometry(0.026, 0.026, 0.22, 6);
    const oilFilter = new THREE.CylinderGeometry(0.2, 0.2, 0.48, 16);
    const oilCooler = createRoundedBoxGeometry(0.46, 0.26, 0.46, 0.08);
    const turboOilFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1] + 0.24, POS.oilFilterCooler[2]),
      new THREE.Vector3(-2.65, 0.35, 0.72),
      new THREE.Vector3(-2.45, 1.72, -1.22),
      new THREE.Vector3(-0.55, 2.58, -1.92),
      new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.36, POS.turboCenter[2]),
    ]);
    const turboOilFeed = new THREE.TubeGeometry(turboOilFeedCurve, 34, 0.032, 12, false);

    // 1B. Front-Passenger (-X) PAS Reservoir & Yellow Engine Oil Dipstick (routed cleanly OUTSIDE -X belt plane!)
    const pasBottle = new THREE.CylinderGeometry(0.26, 0.25, 0.46, 16);
    const pasCap = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14);
    const pasHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pasReservoir[0], POS.pasReservoir[1] - 0.22, POS.pasReservoir[2]),
      new THREE.Vector3(-2.82, 1.42, 1.35),
      new THREE.Vector3(-2.82, 0.68, -0.68),
      new THREE.Vector3(POS.pasPump[0] - 0.08, POS.pasPump[1] + 0.18, POS.pasPump[2]),
    ]);
    const pasHose = new THREE.TubeGeometry(pasHoseCurve, 24, 0.038, 12, false);

    const dipstickCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.42, -0.55, 0.76),
      new THREE.Vector3(-1.62, 1.15, 1.12),
      new THREE.Vector3(POS.oilDipstickTop[0], POS.oilDipstickTop[1] - 0.12, POS.oilDipstickTop[2]),
    ]);
    const dipstickTube = new THREE.TubeGeometry(dipstickCurve, 22, 0.028, 12, false);
    const dipstickRing = new THREE.TorusGeometry(0.085, 0.024, 8, 16);

    // 2. EA60 Semi-Transparent Gearbox + LuK 240mm Friction Clutch Disc + Toothed Gears + Synchronizer Sleeves + Differential!
    const gearboxShell = createGearboxGeometry();
    const diffHousing = new THREE.CylinderGeometry(0.54, 0.54, 0.84, 18);
    const shiftTower = new THREE.CylinderGeometry(0.14, 0.18, 0.38, 12);
    const hexPlug24mm = new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6);
    const clutchFrictionDisc = new THREE.CylinderGeometry(0.74, 0.74, 0.055, 24);
    const clutchDamperSpring = new THREE.CylinderGeometry(0.048, 0.048, 0.16, 8);
    const sacClutchCover = new THREE.CylinderGeometry(0.84, 0.76, 0.14, 22);
    const cscSlaveRing = new THREE.TorusGeometry(0.24, 0.06, 10, 18);
    const shaftCore = new THREE.CylinderGeometry(0.065, 0.065, 1.48, 12);
    const gearWheels = [
      createToothedGearGeometry(0.16, 0.036, 14, 0.085, 0.065),
      createToothedGearGeometry(0.21, 0.038, 18, 0.085, 0.065),
      createToothedGearGeometry(0.26, 0.04, 22, 0.085, 0.065),
      createToothedGearGeometry(0.31, 0.042, 26, 0.085, 0.065),
      createToothedGearGeometry(0.28, 0.04, 24, 0.085, 0.065),
      createToothedGearGeometry(0.34, 0.042, 28, 0.085, 0.065),
    ];
    const synchroSleeve = createToothedGearGeometry(0.135, 0.028, 16, 0.11, 0.065);
    const finalPinionGear = createToothedGearGeometry(0.165, 0.038, 15, 0.12, 0.062);
    const diffRingGear = createToothedGearGeometry(0.45, 0.048, 42, 0.13, 0.28);
    const diffCarrier = new THREE.CylinderGeometry(0.27, 0.27, 0.52, 16);
    const diffSpiderBevel = new THREE.ConeGeometry(0.115, 0.1, 12);

    // 2B. Group A: 4x Rubber-Hydraulic Engine/Gearbox Mounts & Twin Mechanical Shift Cables
    const mountCylinder = new THREE.CylinderGeometry(0.24, 0.26, 0.32, 14);
    const shiftCable1 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.32, 0.92, 0.18),
        new THREE.Vector3(2.85, 0.95, -2.5),
        new THREE.Vector3(1.25, -0.35, -6.2),
        new THREE.Vector3(0.05, 0.25, -9.8),
      ]),
      28,
      0.032,
      12,
      false
    );
    const shiftCable2 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.22, 0.92, 0.06),
        new THREE.Vector3(2.72, 0.88, -2.6),
        new THREE.Vector3(1.12, -0.42, -6.2),
        new THREE.Vector3(-0.08, 0.25, -9.8),
      ]),
      28,
      0.032,
      12,
      false
    );

    // 3. True 1:100mm Scale 2-Piece Right Intermediate Shaft + Left CV Half-Shaft + 5-Ribbed Accordion CV Boots!
    const leftLen = TRACK_HALF - 3.0; // 4.58 (X = 3.0 .. +7.58)
    const rightInnerLen = 3.0 - 0.45; // 2.55 (Diff X=3.0 -> Engine-Block Carrier Bearing X=0.45)
    const rightOuterLen = 0.45 + TRACK_HALF; // 8.03 (Carrier Bearing X=0.45 -> Right Hub X=-7.58)
    const leftShortShaft = new THREE.CylinderGeometry(0.095, 0.095, leftLen - 0.55, 14);
    const rightInnerShaft = new THREE.CylinderGeometry(0.105, 0.105, rightInnerLen - 0.2, 14);
    const rightOuterShaft = new THREE.CylinderGeometry(0.095, 0.095, rightOuterLen - 0.55, 14);
    const cvBoot = createRibbedCvBootGeometry(0.25, 0.11, 0.46, 4);
    const cvTulipCup = new THREE.CylinderGeometry(0.22, 0.2, 0.26, 14);
    const carrierBearingBracket = createRoundedBoxGeometry(0.36, 0.44, 0.42, 0.07);

    const contouredTire = createContouredRadialTireGeometry(TIRE_RADIUS, RIM_RADIUS, TIRE_WIDTH);
    const treadMarker = createFlushTreadMarkerGeometry(TIRE_WIDTH);
    const rimBarrel = createAlloyRimBarrelGeometry(RIM_RADIUS, TIRE_WIDTH);
    const rimFace = createAvensisAlloyRimFaceGeometry(RIM_RADIUS);
    const wheelHub = new THREE.CylinderGeometry(0.62, 0.66, 0.24, 20);
    const lugNut = new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6);
    const brakeDisc = new THREE.CylinderGeometry(1.48, 1.48, 0.15, 28); // 295 mm front ventilated rotor!
    const brakeCaliper = createBrakeCaliperGeometry(1.48, 0.42);

    // 4. Auxiliaries & Split Electronics
    const starterBody = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 12);
    const starterSolenoid = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10);
    const acBody = new THREE.CylinderGeometry(0.32, 0.32, 0.56, 14);
    const acPulley = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    const vacuumPump = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12);
    const brakeVacCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumPump[0], POS.vacuumPump[1], POS.vacuumPump[2]),
      new THREE.Vector3(2.82, 3.42, -1.78),
      new THREE.Vector3(POS.brakeBooster[0], POS.brakeBooster[1] + 0.12, POS.brakeBooster[2] + 0.14),
    ]);
    const brakeVacLine = new THREE.TubeGeometry(brakeVacCurve, 22, 0.036, 12, false);
    const brakeBoosterDrum = new THREE.CylinderGeometry(0.58, 0.58, 0.3, 18);
    const brakeFluidReservoir = new THREE.BoxGeometry(0.3, 0.28, 0.42);
    const brakeFluidCap = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12);
    const fuseRelayBox = createRoundedBoxGeometry(0.52, 0.44, 0.92, 0.09);
    const ecuHousing = createRoundedBoxGeometry(0.26, 0.74, 0.66, 0.06);
    const eduHousing = createRoundedBoxGeometry(0.24, 0.56, 0.54, 0.06);

    return {
      oilSump,
      oilLevelSensorBox,
      oilPumpHousing,
      oilPickupBell,
      oilPickupTube,
      oilCoolingJet,
      oilFilter,
      oilCooler,
      turboOilFeedCurve,
      turboOilFeed,
      pasBottle,
      pasCap,
      pasHoseCurve,
      pasHose,
      dipstickTube,
      dipstickRing,
      gearboxShell,
      diffHousing,
      shiftTower,
      hexPlug24mm,
      clutchFrictionDisc,
      clutchDamperSpring,
      sacClutchCover,
      cscSlaveRing,
      shaftCore,
      gearWheels,
      synchroSleeve,
      finalPinionGear,
      diffRingGear,
      diffCarrier,
      diffSpiderBevel,
      mountCylinder,
      shiftCable1,
      shiftCable2,
      leftShortShaft,
      rightInnerShaft,
      rightOuterShaft,
      cvBoot,
      cvTulipCup,
      carrierBearingBracket,
      contouredTire,
      treadMarker,
      rimBarrel,
      rimFace,
      wheelHub,
      lugNut,
      brakeDisc,
      brakeCaliper,
      starterBody,
      starterSolenoid,
      acBody,
      acPulley,
      vacuumPump,
      brakeVacLine,
      brakeBoosterDrum,
      brakeFluidReservoir,
      brakeFluidCap,
      fuseRelayBox,
      ecuHousing,
      eduHousing,
    };
  }, []);

  useFrame(() => {
    const { runtime } = liveSim;
    const state = useSimulatorStore.getState();
    const crankRad = (runtime.crankAngleDeg * Math.PI) / 180;
    const clutchPedal = state.controls.clutchPedalPct ?? 0;
    const clutchFactor = Math.max(0, 1 - clutchPedal);
    const inputAngle = crankRad * clutchFactor;
    const gear = state.controls.selectedGear ?? 0;
    const spec = EA60_GEARS[gear] ?? EA60_GEARS[0];
    const wheelAngle = runtime.wheelAngleRad;

    if (acPulleyRef.current) acPulleyRef.current.rotation.x = crankRad * 1.72;
    if (inputShaftRef.current) inputShaftRef.current.rotation.x = inputAngle;
    // Animate Clutch Disengagement: CSC pushes forward (-X) while Diaphragm Pressure Plate pulls back (+X) off the friction disc!
    if (clutchPressurePlateRef.current) {
      clutchPressurePlateRef.current.position.x = 0.17 + clutchPedal * 0.095;
      clutchPressurePlateRef.current.rotation.x = crankRad;
    }
    if (cscSlaveSlideRef.current) {
      cscSlaveSlideRef.current.position.x = 2.58 - clutchPedal * 0.085;
    }

    // Animate Synchronizer Shift Sleeves sliding along Shaft #1 (Gears 1-4) & Shaft #2 (Gears 5, 6, R)
    if (synchro1SlideRef.current) {
      const targetX1 =
        gear === 1 ? -0.48 : gear === 2 ? -0.28 : gear === 3 ? -0.08 : gear === 4 ? 0.12 : -0.18;
      synchro1SlideRef.current.position.x = THREE.MathUtils.lerp(synchro1SlideRef.current.position.x, targetX1, 0.25);
    }
    if (synchro2SlideRef.current) {
      const targetX2 = gear === 5 ? 0.12 : gear === 6 ? 0.32 : gear === -1 ? 0.52 : 0.22;
      synchro2SlideRef.current.position.x = THREE.MathUtils.lerp(synchro2SlideRef.current.position.x, targetX2, 0.25);
    }

    if (outShaft1Ref.current) {
      const ratio1 = spec.shaft === 1 && spec.gearRatio !== 0 ? spec.gearRatio : 1.913;
      outShaft1Ref.current.rotation.x = -inputAngle / ratio1;
    }
    if (outShaft2Ref.current) {
      const ratio2 = spec.shaft === 2 && spec.gearRatio !== 0 ? spec.gearRatio : 0.79;
      outShaft2Ref.current.rotation.x = -inputAngle / ratio2;
    }
    if (diffRingRef.current) diffRingRef.current.rotation.x = wheelAngle;
    if (leftAxleRef.current) leftAxleRef.current.rotation.x = wheelAngle;
    if (rightInnerAxleRef.current) rightInnerAxleRef.current.rotation.x = wheelAngle;
    if (rightOuterAxleRef.current) rightOuterAxleRef.current.rotation.x = wheelAngle;
    if (leftWheelSpinRef.current) leftWheelSpinRef.current.rotation.x = wheelAngle;
    if (rightWheelSpinRef.current) rightWheelSpinRef.current.rotation.x = wheelAngle;
  });

  const activeGear = telemetry.selectedGear;
  const shaft1Active = telemetry.activeOutputShaft === 1;
  const shaft2Active = telemetry.activeOutputShaft === 2;

  const renderFrontGhostWheel = (side: 'left' | 'right', spinRef: React.RefObject<THREE.Group>) => {
    const pos = side === 'left' ? POS.leftFrontWheel : POS.rightFrontWheel;
    const inwardSign = side === 'left' ? -1 : 1;

    return (
      <group position={pos}>
        {/* Stationary Curved C-Shaped Red Front Brake Caliper hugging 295mm rotor */}
        <WireMesh
          geometry={geos.brakeCaliper}
          position={[inwardSign * 0.42, 0, 0]}
          rotation={[0.42, 0, 0]}
          edgeColor="#f87171"
          fillColor="#991b1b"
          fillOpacity={0.76}
          clippingPlanes={clippingPlanes}
        />

        <group ref={spinRef}>
          {/* Lathe-Contoured 205/55 R16 Radial Front Tire (bulging sidewalls, rounded shoulders & 4 rain grooves) */}
          <WireMesh
            geometry={geos.contouredTire}
            edgeColor="#38bdf8"
            fillColor="#0f172a"
            fillOpacity={0.22}
            edgeOpacity={0.2}
            thresholdAngle={36}
            selected={selectedPartId === 'front_wheels_axles'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />

          {/* 12 Flush-Inset Directional Tread Sipes (smooth tire silhouette + unmistakable speed & FWD rotation!) */}
          {Array.from({ length: 12 }).map((_, idx) => {
            const ang = (idx / 12) * Math.PI * 2;
            return (
              <group key={idx} rotation={[ang, 0, 0]}>
                <WireMesh
                  geometry={geos.treadMarker}
                  position={[0, TIRE_RADIUS - 0.014, 0]}
                  edgeColor={activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#22d3ee'}
                  fillColor={activeGear === -1 ? '#7f1d1d' : '#0e7490'}
                  fillOpacity={0.38}
                  clippingPlanes={clippingPlanes}
                />
              </group>
            );
          })}

          {/* Sculpted 5-Twin-Spoke Toyota Avensis T25 Alloy Rim Face + Stepped Barrel + 5x114.3 Lug Nuts */}
          <WireMesh
            geometry={geos.rimBarrel}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.28}
            thresholdAngle={34}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.rimFace}
            position={[-inwardSign * 0.62, 0, 0]}
            edgeColor="#e2e8f0"
            fillColor="#94a3b8"
            fillOpacity={0.58}
            thresholdAngle={28}
            selected={selectedPartId === 'front_wheels_axles'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.wheelHub}
            position={[-inwardSign * 0.36, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#f8fafc"
            fillColor="#64748b"
            fillOpacity={0.62}
            clippingPlanes={clippingPlanes}
          />
          {Array.from({ length: 5 }).map((_, idx) => {
            const ang = (idx / 5) * Math.PI * 2;
            return (
              <WireMesh
                key={idx}
                geometry={geos.lugNut}
                position={[-inwardSign * 0.76, Math.cos(ang) * 0.42, Math.sin(ang) * 0.42]}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor="#f8fafc"
                fillColor="#cbd5e1"
                fillOpacity={0.85}
                clippingPlanes={clippingPlanes}
              />
            );
          })}

          {/* True-Scale 295 mm Ventilated Front Brake Rotor */}
          <WireMesh
            geometry={geos.brakeDisc}
            position={[inwardSign * 0.42, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#cbd5e1"
            fillColor="#64748b"
            fillOpacity={0.44}
            tempC={telemetry.brakeRotorTempC}
            clippingPlanes={clippingPlanes}
          />
        </group>
      </group>
    );
  };

  return (
    <group>
      {/* 1. LUBRICATION SYSTEM (OIL SUMP, LEVEL SENSOR, TROCHOID PUMP, PICKUP STRAINER, 4x PISTON OIL JETS, FILTER & COOLER) */}
      {showLubrication && (
        <PartGroup partId="lubrication_system" badgeOffset={[0, -1.75, 0]}>
          <WireMesh
            geometry={geos.oilSump}
            position={[0, -0.58, 0]}
            edgeColor="#eab308"
            fillColor="#422006"
            fillOpacity={0.2}
            tempC={telemetry.oilTempC}
            selected={selectedPartId === 'lubrication_system'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.oilLevelSensorBox}
            position={POS.oilLevelSensor}
            edgeColor="#fde047"
            fillColor="#713f12"
            fillOpacity={0.72}
            selected={selectedPartId === 'lubrication_system'}
            clippingPlanes={clippingPlanes}
          />
          {/* Group A: Trochoid Oil Pump + Sump Pickup Strainer + 4x Piston Under-Crown Oil Cooling Jets */}
          <WireMesh geometry={geos.oilPumpHousing} position={[-1.92, -0.22, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#facc15" fillColor="#a16207" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.oilPickupTube} position={[-0.78, -0.92, 0]} rotation={[0, 0, 0.65]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.oilPickupBell} position={[-0.48, -1.32, 0]} edgeColor="#facc15" fillColor="#a16207" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
          {CYLINDER_X.map((cx, i) => (
            <WireMesh
              key={i}
              geometry={geos.oilCoolingJet}
              position={[cx, 0.56, -0.34]}
              rotation={[0.35, 0, 0]}
              edgeColor="#fde047"
              fillColor="#ca8a04"
              fillOpacity={0.75}
              clippingPlanes={clippingPlanes}
            />
          ))}
          <group position={POS.oilFilterCooler}>
            <WireMesh
              geometry={geos.oilFilter}
              edgeColor="#facc15"
              fillColor="#713f12"
              fillOpacity={0.44}
              selected={selectedPartId === 'lubrication_system'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.oilCooler}
              position={[0, 0.32, 0]}
              edgeColor="#fbbf24"
              fillOpacity={0.4}
              clippingPlanes={clippingPlanes}
            />
          </group>
          <WireMesh geometry={geos.turboOilFeed} edgeColor="#facc15" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
          <PipeEndFittings curve={geos.turboOilFeedCurve} pipeRadius={0.032} style="hex_nut" color="#fde047" clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 1B. FRONT-PASSENGER (-X) OPEN-HOOD LANDMARKS: PAS RESERVOIR & YELLOW OIL DIPSTICK */}
      {showDrivetrain && (
        <PartGroup
          partId="pas_reservoir_dipstick"
          badgeOffset={[POS.pasReservoir[0], POS.pasReservoir[1] + 0.56, POS.pasReservoir[2]]}
        >
          <group position={POS.pasReservoir}>
            <WireMesh
              geometry={geos.pasBottle}
              edgeColor="#94a3b8"
              fillColor="#0f172a"
              fillOpacity={0.45}
              selected={selectedPartId === 'pas_reservoir_dipstick'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.pasCap}
              position={[0, 0.26, 0]}
              edgeColor="#cbd5e1"
              fillColor="#1e293b"
              fillOpacity={0.7}
              selected={selectedPartId === 'pas_reservoir_dipstick'}
              clippingPlanes={clippingPlanes}
            />
          </group>
          <WireMesh geometry={geos.pasHose} edgeColor="#64748b" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <PipeEndFittings curve={geos.pasHoseCurve} pipeRadius={0.038} style="clamp" color="#cbd5e1" clippingPlanes={clippingPlanes} />
          <WireMesh
            geometry={geos.dipstickTube}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.45}
            selected={selectedPartId === 'pas_reservoir_dipstick'}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.dipstickRing}
            position={POS.oilDipstickTop}
            edgeColor="#facc15"
            fillColor="#eab308"
            fillOpacity={0.85}
            selected={selectedPartId === 'pas_reservoir_dipstick'}
            clippingPlanes={clippingPlanes}
          />
        </PartGroup>
      )}

      {/* 2. SEMI-TRANSPARENT EA60 6-SPEED MANUAL TRANSAXLE + 24mm RIGHT DRAIN & FRONT FILL PLUGS */}
      {showDrivetrain && (
        <PartGroup partId="gearbox_transaxle" badgeOffset={[POS.gearbox[0], 1.25, 0]}>
          <group position={[2.25, 0, 0]}>
            <WireMesh
              geometry={geos.gearboxShell}
              edgeColor="#7dd3fc"
              fillColor="#0f172a"
              fillOpacity={0.12}
              edgeOpacity={0.35}
              selected={selectedPartId === 'gearbox_transaxle'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.diffHousing}
              position={[0.75, AXLE_Y, FRONT_AXLE_Z]}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#94a3b8"
              fillColor="#0f172a"
              fillOpacity={0.11}
              edgeOpacity={0.32}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.shiftTower}
              position={[1.05, 0.85, 0.15]}
              edgeColor="#38bdf8"
              fillOpacity={0.38}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.hexPlug24mm}
              position={[1.55, -0.62, -0.25]}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#facc15"
              fillColor="#a16207"
              fillOpacity={0.85}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.hexPlug24mm}
              position={[1.18, -0.05, 0.72]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeColor="#4ade80"
              fillColor="#15803d"
              fillOpacity={0.85}
              clippingPlanes={clippingPlanes}
            />
            {/* Animated LuK SAC Diaphragm Pressure Plate (spins with Flywheel & physically pulls back +X when Clutch is pressed!) */}
            <group ref={clutchPressurePlateRef} position={[0.17, 0, 0]}>
              <WireMesh
                geometry={geos.sacClutchCover}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor="#fb923c"
                fillColor="#431407"
                fillOpacity={0.38}
                clippingPlanes={clippingPlanes}
              />
            </group>

            <group ref={inputShaftRef} position={[0.98, 0, 0]}>
              {/* Splined 240mm Friction Clutch Disc + 6 Torsional Damper Springs on Input Shaft Nose (X = -0.89 -> world X = 2.34, flush against Flywheel!) */}
              <group position={[-0.89, 0, 0]}>
                <WireMesh
                  geometry={geos.clutchFrictionDisc}
                  rotation={[0, 0, Math.PI / 2]}
                  edgeColor="#facc15"
                  fillColor="#78350f"
                  fillOpacity={0.72}
                  clippingPlanes={clippingPlanes}
                />
                {[0, 1, 2, 3, 4, 5].map((si) => {
                  const a = (si / 6) * Math.PI * 2;
                  return (
                    <WireMesh
                      key={si}
                      geometry={geos.clutchDamperSpring}
                      position={[0.02, Math.cos(a) * 0.36, Math.sin(a) * 0.36]}
                      rotation={[a + Math.PI / 2, 0, 0]}
                      edgeColor="#fde047"
                      fillColor="#ea580c"
                      fillOpacity={0.88}
                      clippingPlanes={clippingPlanes}
                    />
                  );
                })}
              </group>
              <WireMesh geometry={geos.shaftCore} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
              {[-0.48, -0.28, -0.08, 0.12, 0.32, 0.5].map((gx, idx) => (
                <WireMesh key={idx} geometry={geos.gearWheels[idx]} position={[gx, 0, 0]} edgeColor="#7dd3fc" fillColor="#0369a1" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
              ))}
            </group>

            <group ref={outShaft1Ref} position={[0.98, -0.28, -0.26]}>
              <WireMesh geometry={geos.shaftCore} rotation={[0, 0, Math.PI / 2]} edgeColor={shaft1Active ? '#fde047' : '#64748b'} fillColor={shaft1Active ? '#ca8a04' : '#334155'} fillOpacity={shaft1Active ? 0.68 : 0.35} clippingPlanes={clippingPlanes} />
              {/* Final-Drive Output Pinion #1 meshing directly into 42-Tooth Differential Ring Gear! */}
              <WireMesh geometry={geos.finalPinionGear} position={[-0.23, 0, 0]} edgeColor="#22d3ee" fillColor="#0284c7" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
              {/* Sliding Synchronizer Shift Sleeve #1 */}
              <group ref={synchro1SlideRef} position={[-0.18, 0, 0]}>
                <WireMesh geometry={geos.synchroSleeve} edgeColor={shaft1Active ? '#4ade80' : '#94a3b8'} fillColor={shaft1Active ? '#15803d' : '#334155'} fillOpacity={0.86} clippingPlanes={clippingPlanes} />
              </group>
              {[1, 2, 3, 4].map((gNum, idx) => {
                const isEngaged = activeGear === gNum;
                return (
                  <WireMesh key={gNum} geometry={geos.gearWheels[5 - idx]} position={[-0.48 + idx * 0.2, 0, 0]} edgeColor={isEngaged ? '#4ade80' : shaft1Active ? '#fbbf24' : '#64748b'} fillColor={isEngaged ? '#16a34a' : '#422006'} fillOpacity={isEngaged ? 0.85 : 0.42} clippingPlanes={clippingPlanes} />
                );
              })}
            </group>

            <group ref={outShaft2Ref} position={[0.98, 0.24, -0.32]}>
              <WireMesh geometry={geos.shaftCore} rotation={[0, 0, Math.PI / 2]} edgeColor={shaft2Active ? '#e879f9' : '#64748b'} fillColor={shaft2Active ? '#9333ea' : '#334155'} fillOpacity={shaft2Active ? 0.68 : 0.35} clippingPlanes={clippingPlanes} />
              {/* Final-Drive Output Pinion #2 meshing directly into 42-Tooth Differential Ring Gear! */}
              <WireMesh geometry={geos.finalPinionGear} position={[-0.23, 0, 0]} edgeColor="#22d3ee" fillColor="#0284c7" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
              {/* Sliding Synchronizer Shift Sleeve #2 */}
              <group ref={synchro2SlideRef} position={[0.22, 0, 0]}>
                <WireMesh geometry={geos.synchroSleeve} edgeColor={shaft2Active ? '#4ade80' : '#94a3b8'} fillColor={shaft2Active ? '#15803d' : '#334155'} fillOpacity={0.86} clippingPlanes={clippingPlanes} />
              </group>
              {([5, 6, -1] as const).map((gNum, idx) => {
                const isEngaged = activeGear === gNum;
                return (
                  <WireMesh key={gNum} geometry={geos.gearWheels[idx + 1]} position={[0.12 + idx * 0.2, 0, 0]} edgeColor={isEngaged ? (gNum === -1 ? '#f87171' : '#4ade80') : shaft2Active ? '#c084fc' : '#64748b'} fillColor={isEngaged ? (gNum === -1 ? '#dc2626' : '#16a34a') : '#3b0764'} fillOpacity={isEngaged ? 0.85 : 0.42} clippingPlanes={clippingPlanes} />
                );
              })}
            </group>

            {/* 42-Tooth Helical Differential Ring Gear + Carrier + Internal Bevel Side & Spider Gears! */}
            <group ref={diffRingRef} position={[0.75, AXLE_Y, FRONT_AXLE_Z]}>
              <WireMesh geometry={geos.diffRingGear} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffCarrier} rotation={[0, 0, Math.PI / 2]} edgeColor="#cbd5e1" fillColor="#1e293b" fillOpacity={0.34} clippingPlanes={clippingPlanes} />
              {/* Left/Right Bevel Side Gears & Top/Bottom Spider Pinions inside Differential Cage */}
              <WireMesh geometry={geos.diffSpiderBevel} position={[-0.14, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffSpiderBevel} position={[0.14, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffSpiderBevel} position={[0, 0.14, 0]} rotation={[Math.PI, 0, 0]} edgeColor="#38bdf8" fillColor="#0369a1" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffSpiderBevel} position={[0, -0.14, 0]} edgeColor="#38bdf8" fillColor="#0369a1" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
            </group>
          </group>

          {!activeMicroCutaway && (
            <Html position={[3.25, 1.38, -0.15]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
              <div style={{ background: 'rgba(11, 19, 32, 0.9)', border: `1px solid ${activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#38bdf8'}`, color: '#e2e8f0', padding: '2px 7px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 800, fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap' }}>
                EA60 [{telemetry.gearLabel}] • {telemetry.vehicleSpeedKmh.toFixed(0)} km/h
              </div>
            </Html>
          )}
        </PartGroup>
      )}

      {/* 2B. GROUP A: 4x ENGINE/EA60 MOUNTS, CONCENTRIC CLUTCH SLAVE CYLINDER (CSC) & SHIFT CABLES */}
      {showDrivetrain && (
        <PartGroup partId="engine_mounts_shift_cables" badgeOffset={[POS.mountLeft[0], POS.mountLeft[1] + 0.55, 0]}>
          {[POS.mountFront, POS.mountRear, POS.mountRight, POS.mountLeft].map((mp, idx) => (
            <WireMesh
              key={idx}
              geometry={geos.mountCylinder}
              position={mp}
              edgeColor="#94a3b8"
              fillColor="#1e293b"
              fillOpacity={0.65}
              selected={selectedPartId === 'engine_mounts_shift_cables'}
              clippingPlanes={clippingPlanes}
            />
          ))}
          {/* Animated Concentric Hydraulic Clutch Slave Cylinder (CSC) pushing forward (-X) when Clutch is pressed! */}
          <group ref={cscSlaveSlideRef} position={[2.58, 0, 0]}>
            <WireMesh
              geometry={geos.cscSlaveRing}
              rotation={[0, Math.PI / 2, 0]}
              edgeColor="#fb923c"
              fillColor="#9a3412"
              fillOpacity={0.76}
              selected={selectedPartId === 'engine_mounts_shift_cables'}
              clippingPlanes={clippingPlanes}
            />
          </group>
          <WireMesh geometry={geos.shiftCable1} edgeColor="#64748b" fillColor="#334155" fillOpacity={0.55} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.shiftCable2} edgeColor="#64748b" fillColor="#334155" fillOpacity={0.55} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 3. TRUE 1:100mm SCALE CV DRIVESHAFTS (1,516 mm TRACK) & GHOST FRONT WHEELS (205/55 R16) */}
      {showDrivetrain && showGhostWheels && (
        <PartGroup partId="front_wheels_axles" badgeOffset={[POS.leftFrontWheel[0], TIRE_RADIUS + 0.25, FRONT_AXLE_Z]}>
          {/* Left (Driver +X) Short CV Half-Shaft: Diff Tulip (X=3.0) -> Ribbed Boots -> Wheel Hub (X=+7.58) */}
          <group ref={leftAxleRef} position={[(3.0 + TRACK_HALF) * 0.5, AXLE_Y, FRONT_AXLE_Z]}>
            <WireMesh geometry={geos.leftShortShaft} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.62} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvTulipCup} position={[-2.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#4ade80" fillColor="#14532d" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[-1.72, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[1.72, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
          </group>

          {/* Right (Passenger -X) 2-Piece Intermediate Shaft (Diff X=3.0 -> Block Carrier Bearing X=0.45) + Outer CV Half-Shaft (X=0.45 -> -7.58) */}
          <WireMesh geometry={geos.carrierBearingBracket} position={[0.45, AXLE_Y, FRONT_AXLE_Z]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          <group ref={rightInnerAxleRef} position={[(3.0 + 0.45) * 0.5, AXLE_Y, FRONT_AXLE_Z]}>
            <WireMesh geometry={geos.rightInnerShaft} rotation={[0, 0, Math.PI / 2]} edgeColor="#7dd3fc" fillColor="#1e3a8a" fillOpacity={0.66} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
          </group>
          <group ref={rightOuterAxleRef} position={[(0.45 - TRACK_HALF) * 0.5, AXLE_Y, FRONT_AXLE_Z]}>
            <WireMesh geometry={geos.rightOuterShaft} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.62} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvTulipCup} position={[3.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#4ade80" fillColor="#14532d" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[3.45, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[-3.45, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
          </group>

          {renderFrontGhostWheel('left', leftWheelSpinRef)}
          {renderFrontGhostWheel('right', rightWheelSpinRef)}
        </PartGroup>
      )}

      {/* 4A. MECHANICAL AUXILIARIES: A/C COMPRESSOR (SPINNING PULLEY AT X=-2.60), CAM VACUUM PUMP & BRAKE BOOSTER (ALWAYS VISIBLE!) */}
      {showDrivetrain && (
        <PartGroup partId="ecu_edu_auxiliaries" badgeOffset={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.72, POS.brakeBooster[2]]}>
          {uiMode === 'advanced' && (
            <>
              <WireMesh geometry={geos.fuseRelayBox} position={POS.fuseRelayBox} edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'} fillColor="#0f172a" fillOpacity={0.5} faultLevel={chargingFaultActive ? 0.5 : 0} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.eduHousing} position={POS.eduModule} edgeColor="#4ade80" fillColor="#064e3b" fillOpacity={0.5} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.ecuHousing} position={POS.ecuBox} edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'} fillColor="#0f172a" fillOpacity={0.46} faultLevel={chargingFaultActive ? 0.55 : 0} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
            </>
          )}

          <group position={POS.acCompressor}>
            <WireMesh geometry={geos.acBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
            <group ref={acPulleyRef} position={[-2.6 - POS.acCompressor[0], 0, 0]}>
              <WireMesh geometry={geos.acPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
            </group>
          </group>

          <WireMesh geometry={geos.vacuumPump} position={POS.vacuumPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#a855f7" fillOpacity={0.48} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeVacLine} edgeColor="#c084fc" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeBoosterDrum} position={POS.brakeBooster} rotation={[Math.PI / 2, 0, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeFluidReservoir} position={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.38, POS.brakeBooster[2] + 0.34]} edgeColor="#e2e8f0" fillColor="#f8fafc" fillOpacity={0.36} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeFluidCap} position={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.55, POS.brakeBooster[2] + 0.34]} edgeColor="#1e293b" fillColor="#0f172a" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}
    </group>
  );
};
