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
  createBrakeMasterReservoirGeometry,
  createContouredRadialTireGeometry,
  createFinnedEduModuleGeometry,
  createFlushTreadMarkerGeometry,
  createFuseRelayBoxGeometry,
  createGearboxGeometry,
  createOilSumpGeometry,
  createOuterCvBellGeometry,
  createRibbedCvBootGeometry,
  createRibbedPulleyGeometry,
  createRoundedBoxGeometry,
  createSteppedBrakeBoosterGeometry,
  createSweptBoxRailGeometry,
  createToothedGearGeometry,
  createTripodTulipGeometry,
  createVentilatedBrakeDiscGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

interface LubricationAndDrivetrainSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

const KINGPIN_X = 6.72;
const HUB_SCRUB_OFFSET_X = TRACK_HALF - KINGPIN_X; // 0.86 units (86 mm) -> world X = ±7.58 at 0° steer!
const POS_X_AXIS = new THREE.Vector3(1, 0, 0);
const NEG_X_AXIS = new THREE.Vector3(-1, 0, 0);
const TMP_CV_IN = new THREE.Vector3();
const TMP_CV_OUT = new THREE.Vector3();
const TMP_CV_DIR = new THREE.Vector3();
const TMP_CV_QUAT = new THREE.Quaternion();

/**
 * Verified LHD Avensis T25 2.2 D-CAT Powertrain, Lubrication, EA60 6-Speed Transaxle & True 1:100mm Scale Front Wheels:
 * 1. Lubrication System: Oil Sump, Front Oil Level Sensor, Trochoid Oil Pump + Pickup Strainer, 4x Piston Oil Cooling Jets, Filter & Oil Cooler
 * 2. Front-Passenger (-X) Open-Hood Landmarks: PAS Fluid Reservoir & Yellow Engine Oil Dipstick
 * 3. Semi-Transparent EA60 6-Speed Gearbox (+X Driver Side) + 24mm Right Drain & Front Fill Plugs
 * 4. Group A: 4x Engine/Gearbox Mounts, Concentric Hydraulic Clutch Slave (CSC) & Twin Mechanical Shift Cables
 * 5. True-Scale CV Half-Shafts (1,516 mm front track) & Rotating Ghost Front Wheels (205/55 R16: R=3.16, W=2.05)
 * 6. Split Real Electronics & Auxiliaries (NO messy loose cables!)
 */
const Gearbox3DBadge: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const activeGear = telemetry.selectedGear;
  return (
    <Html position={[3.25, 1.38, -0.15]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
      <div style={{ background: 'rgba(11, 19, 32, 0.92)', border: `1px solid ${activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#38bdf8'}`, color: '#e2e8f0', padding: '2px 7px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 800, fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap' }}>
        EA60 [{telemetry.gearLabel}] + ÖN DİFERENSİAL • {telemetry.wheelTorqueNm > 0 ? `${telemetry.wheelTorqueNm} Nm → Ön Təkər` : `${telemetry.vehicleSpeedKmh.toFixed(0)} km/h`}
      </div>
    </Html>
  );
};

export const LubricationAndDrivetrainSubsystem: React.FC<
  LubricationAndDrivetrainSubsystemProps
> = React.memo(({ clippingPlanes }) => {
  const showLubrication = useSimulatorStore((s) => s.visibleSubsystems.lubrication);
  const showDrivetrain = useSimulatorStore((s) => s.visibleSubsystems.drivetrain_aux);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const solidWheel = worldMode === 'open_world' && !xrayMode;
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  // Primitive/quantized selectors prevent 8 Hz React re-renders of all gearbox, wheel & lubrication meshes!
  const chargingFaultActive = useSimulatorStore((s) => s.telemetry.chargingFaultActive);
  const activeGear = useSimulatorStore((s) => s.telemetry.selectedGear);
  const activeOutputShaft = useSimulatorStore((s) => s.telemetry.activeOutputShaft);
  const brakeRotorTempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.brakeRotorTempC >= 275
      ? Math.round(s.telemetry.brakeRotorTempC / 8) * 8
      : 25
  );
  const oilThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.oilTempC / 4) * 4 : 45
  );

  const inputShaftRef = useRef<THREE.Group>(null);
  const clutchPressurePlateRef = useRef<THREE.Group>(null);
  const cscSlaveSlideRef = useRef<THREE.Group>(null);
  const synchro1SlideRef = useRef<THREE.Group>(null);
  const synchro2SlideRef = useRef<THREE.Group>(null);
  const outShaft1Ref = useRef<THREE.Group>(null);
  const outShaft2Ref = useRef<THREE.Group>(null);
  const diffRingRef = useRef<THREE.Group>(null);
  const diffSpiderTopRef = useRef<THREE.Group>(null);
  const diffSpiderBotRef = useRef<THREE.Group>(null);
  const leftAxleTiltRef = useRef<THREE.Group>(null);
  const leftAxleRef = useRef<THREE.Group>(null);
  const leftShaftBarRef = useRef<THREE.Group>(null);
  const rightInnerAxleRef = useRef<THREE.Group>(null);
  const rightOuterAxleTiltRef = useRef<THREE.Group>(null);
  const rightOuterAxleRef = useRef<THREE.Group>(null);
  const rightOuterShaftBarRef = useRef<THREE.Group>(null);
  const leftWheelPosRef = useRef<THREE.Group>(null);
  const rightWheelPosRef = useRef<THREE.Group>(null);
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
    const diffCrossPin = new THREE.CylinderGeometry(0.036, 0.036, 0.44, 10);
    const diffBearingRace = new THREE.TorusGeometry(0.27, 0.045, 10, 20);

    // 2B. Group A: 4x Bolted Hydraulic Engine/Gearbox Mounts + Cast-Aluminum Structural Mounting Arms -> Front Lonjerons & Subframe Spine!
    const mountCylinder = new THREE.CylinderGeometry(0.28, 0.32, 0.38, 16);
    const rightMountArm = createSweptBoxRailGeometry(
      [
        [-2.05, 1.55, 0.0],
        [-3.45, 1.48, 0.0],
        [-4.92, 1.38, 0.0], // Bolts straight onto Right Front Lonjeron Pedestal (X=-4.92, Y=1.20)!
      ],
      0.34,
      0.24,
      12,
      0.04
    );
    const leftMountArm = createSweptBoxRailGeometry(
      [
        [3.65, 1.05, 0.0],
        [4.35, 1.25, 0.0],
        [4.92, 1.38, 0.0], // Bolts straight onto Left Front Lonjeron Pedestal (X=+4.92, Y=1.20)!
      ],
      0.36,
      0.24,
      12,
      0.04
    );
    const frontTorqueStrut = createSweptBoxRailGeometry(
      [
        [0.12, -0.58, 0.88],  // Engine block front lower boss
        [0.12, -1.35, 1.85],  // Front Hydraulic Torque Mount
        [0.12, -1.78, 1.85],  // Bolted down to Front Subframe Center Spine!
      ],
      0.26,
      0.22,
      12,
      0.03
    );
    const rearTorqueStrut = createSweptBoxRailGeometry(
      [
        [0.2, -0.58, -0.88],  // Block/EA60 rear lower boss
        [0.2, -1.35, -1.95],  // Rear Hydraulic Torque Mount
        [0.2, -1.78, -1.95],  // Bolted down to Front Subframe Center Spine!
      ],
      0.26,
      0.22,
      12,
      0.03
    );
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

    // 3. True 1:100mm Scale 2-Piece Equal-Length Right Intermediate Shaft + Left CV Half-Shaft + 3-Lobe Tripod Tulips + Steered Outer Rzeppa CV Bells!
    const rightInnerLen = 3.0 - 0.45; // 2.55 (Diff X=3.0 -> Engine-Block Carrier Bearing X=0.45)
    // Unit-length CV axle shafts anchored at X=0..+1 (Left) and X=0..-1 (Right) so live 3D plunging length is exact!
    const leftShortShaft = new THREE.CylinderGeometry(0.1, 0.1, 1.0, 16);
    leftShortShaft.rotateZ(Math.PI / 2);
    leftShortShaft.translate(0.5, 0, 0);
    const rightInnerShaft = new THREE.CylinderGeometry(0.112, 0.112, rightInnerLen - 0.28, 16);
    const rightOuterShaft = new THREE.CylinderGeometry(0.1, 0.1, 1.0, 16);
    rightOuterShaft.rotateZ(Math.PI / 2);
    rightOuterShaft.translate(-0.5, 0, 0);

    const cvBoot = createRibbedCvBootGeometry(0.26, 0.115, 0.52, 5);
    const cvTulipCup = createTripodTulipGeometry();
    const outerCvBell = createOuterCvBellGeometry();
    const carrierBearingBracket = createRoundedBoxGeometry(0.42, 0.54, 0.48, 0.08);
    const carrierBearingRing = new THREE.TorusGeometry(0.22, 0.065, 10, 20);

    const contouredTire = createContouredRadialTireGeometry(TIRE_RADIUS, RIM_RADIUS, TIRE_WIDTH);
    const singleTread = createFlushTreadMarkerGeometry(TIRE_WIDTH);
    const treadParts = Array.from({ length: 12 }, (_, idx) => {
      const ang = (idx / 12) * Math.PI * 2;
      const c = singleTread.clone();
      c.translate(0, TIRE_RADIUS - 0.014, 0);
      c.rotateX(ang);
      return c;
    });
    const mergedTreadRing = mergeStaticGeometries(treadParts);
    singleTread.dispose();
    treadParts.forEach((p) => p.dispose());

    const rimBarrel = createAlloyRimBarrelGeometry(RIM_RADIUS, TIRE_WIDTH);
    const rimFace = createAvensisAlloyRimFaceGeometry(RIM_RADIUS);
    const wheelHub = new THREE.CylinderGeometry(0.62, 0.66, 0.24, 20);
    const singleLug = new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6);
    singleLug.rotateZ(Math.PI / 2);
    const lugParts = Array.from({ length: 5 }, (_, idx) => {
      const ang = (idx / 5) * Math.PI * 2;
      const c = singleLug.clone();
      c.translate(0, Math.cos(ang) * 0.42, Math.sin(ang) * 0.42);
      return c;
    });
    const mergedLugNuts = mergeStaticGeometries(lugParts);
    singleLug.dispose();
    lugParts.forEach((p) => p.dispose());

    const brakeDisc = createVentilatedBrakeDiscGeometry(1.48, 0.82, 0.16); // 295 mm ventilated front rotor with cooling vanes!
    const brakeCaliper = createBrakeCaliperGeometry(1.48, 0.42);

    // 4. Auxiliaries & Split Electronics
    const starterBody = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 12);
    const starterSolenoid = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10);
    const acBody = new THREE.CylinderGeometry(0.32, 0.32, 0.56, 18);
    const acPulley = createRibbedPulleyGeometry(0.22, 0.13, 5);
    const vacuumPump = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 16);
    const brakeVacCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumPump[0], POS.vacuumPump[1], POS.vacuumPump[2]),
      new THREE.Vector3(2.82, 3.42, -1.78),
      new THREE.Vector3(POS.brakeBooster[0], POS.brakeBooster[1] + 0.12, POS.brakeBooster[2] + 0.14),
    ]);
    const brakeVacLine = new THREE.TubeGeometry(brakeVacCurve, 22, 0.036, 12, false);
    const brakeBoosterDrum = createSteppedBrakeBoosterGeometry();
    const brakeFluidReservoir = createBrakeMasterReservoirGeometry();
    const brakeFluidCap = new THREE.CylinderGeometry(0.145, 0.145, 0.06, 20);
    const fuseRelayBox = createFuseRelayBoxGeometry(0.64, 0.56, 1.08);
    const ecuHousing = createRoundedBoxGeometry(0.28, 0.78, 0.72, 0.06);
    const eduHousing = createFinnedEduModuleGeometry();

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
      diffCrossPin,
      diffBearingRace,
      mountCylinder,
      rightMountArm,
      leftMountArm,
      frontTorqueStrut,
      rearTorqueStrut,
      shiftCable1,
      shiftCable2,
      leftShortShaft,
      rightInnerShaft,
      rightOuterShaft,
      cvBoot,
      cvTulipCup,
      outerCvBell,
      carrierBearingBracket,
      carrierBearingRing,
      contouredTire,
      mergedTreadRing,
      rimBarrel,
      rimFace,
      wheelHub,
      mergedLugNuts,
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
    const frontWheelAngle = liveSim.runtime.frontWheelAngleRad;
    const leftWheelAngle = liveSim.runtime.leftFrontWheelAngleRad ?? frontWheelAngle;
    const rightWheelAngle = liveSim.runtime.rightFrontWheelAngleRad ?? frontWheelAngle;
    const spiderAngle = liveSim.runtime.diffSpiderAngleRad ?? 0;

    if (diffRingRef.current) diffRingRef.current.rotation.x = frontWheelAngle;
    if (diffSpiderTopRef.current) diffSpiderTopRef.current.rotation.y = spiderAngle;
    if (diffSpiderBotRef.current) diffSpiderBotRef.current.rotation.y = -spiderAngle;

    if (leftAxleRef.current) leftAxleRef.current.rotation.x = leftWheelAngle;
    if (rightInnerAxleRef.current) rightInnerAxleRef.current.rotation.x = frontWheelAngle;
    if (rightOuterAxleRef.current) rightOuterAxleRef.current.rotation.x = rightWheelAngle;
    if (leftWheelSpinRef.current) leftWheelSpinRef.current.rotation.x = leftWheelAngle;
    if (rightWheelSpinRef.current) rightWheelSpinRef.current.rotation.x = rightWheelAngle;

    // Live Front CV Half-Shaft 3D Plunge/Articulation + Synchronized Ackermann Kingpin Steering Pivot!
    const tel = liveSim.telemetry;
    const st = tel.steering;
    const flCompU = (st ? st.flSuspCompMm : tel.frontSuspCompMm) / 100;
    const frCompU = (st ? st.frSuspCompMm : tel.frontSuspCompMm) / 100;
    const steerL = st?.steerLeftRad ?? 0;
    const steerR = st?.steerRightRad ?? 0;

    if (leftWheelPosRef.current) {
      leftWheelPosRef.current.position.y = AXLE_Y + flCompU;
      leftWheelPosRef.current.rotation.y = steerL;
    }
    if (rightWheelPosRef.current) {
      rightWheelPosRef.current.position.y = AXLE_Y + frCompU;
      rightWheelPosRef.current.rotation.y = steerR;
    }

    // Aim Left CV Shaft from Gearbox Inner Tripod [3.0, AXLE_Y, FRONT_AXLE_Z] to Live Steered Outer Rzeppa CV Center!
    if (leftAxleTiltRef.current && leftShaftBarRef.current) {
      TMP_CV_IN.set(3.26, AXLE_Y, FRONT_AXLE_Z);
      const outLx = KINGPIN_X + 0.16 * Math.cos(steerL);
      const outLz = FRONT_AXLE_Z - 0.16 * Math.sin(steerL);
      TMP_CV_OUT.set(outLx, AXLE_Y + flCompU, outLz);
      TMP_CV_DIR.subVectors(TMP_CV_OUT, TMP_CV_IN);
      const distL = Math.max(0.5, TMP_CV_DIR.length());
      TMP_CV_DIR.divideScalar(distL);
      TMP_CV_QUAT.setFromUnitVectors(POS_X_AXIS, TMP_CV_DIR);
      leftAxleTiltRef.current.quaternion.copy(TMP_CV_QUAT);
      leftShaftBarRef.current.scale.set(Math.max(0.4, distL - 0.35), 1, 1);
    }

    // Aim Right Outer CV Shaft from Block Carrier Bearing [0.45, AXLE_Y, FRONT_AXLE_Z] to Live Steered Right Rzeppa CV Center!
    if (rightOuterAxleTiltRef.current && rightOuterShaftBarRef.current) {
      TMP_CV_IN.set(0.18, AXLE_Y, FRONT_AXLE_Z);
      const outRx = -KINGPIN_X - 0.16 * Math.cos(steerR);
      const outRz = FRONT_AXLE_Z + 0.16 * Math.sin(steerR);
      TMP_CV_OUT.set(outRx, AXLE_Y + frCompU, outRz);
      TMP_CV_DIR.subVectors(TMP_CV_OUT, TMP_CV_IN);
      const distR = Math.max(0.5, TMP_CV_DIR.length());
      TMP_CV_DIR.divideScalar(distR);
      TMP_CV_QUAT.setFromUnitVectors(NEG_X_AXIS, TMP_CV_DIR);
      rightOuterAxleTiltRef.current.quaternion.copy(TMP_CV_QUAT);
      rightOuterShaftBarRef.current.scale.set(Math.max(0.4, distR - 0.35), 1, 1);
    }
  });

  const shaft1Active = activeOutputShaft === 1;
  const shaft2Active = activeOutputShaft === 2;

  const renderFrontGhostWheel = (
    side: 'left' | 'right',
    posRef: React.RefObject<THREE.Group>,
    spinRef: React.RefObject<THREE.Group>
  ) => {
    const sign = side === 'left' ? 1 : -1;
    const inwardSign = -sign;

    // Pivot around the EXACT Kingpin / Knuckle Axis [±6.72, AXLE_Y, FRONT_AXLE_Z] so Knuckle, Caliper, Rotor,
    // Outer Rzeppa CV Joint Bell & Tire turn Left/Right together with 0.000 mm drift!
    return (
      <group ref={posRef} position={[sign * KINGPIN_X, AXLE_Y, FRONT_AXLE_Z]}>
        <group position={[sign * HUB_SCRUB_OFFSET_X, 0, 0]}>
          {/* Stationary Curved C-Shaped Red Front Brake Caliper pivoting with the Steering Knuckle! */}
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
            {/* Steered & Spinning Outer Rzeppa/Birfield CV Joint Bell + ABS Tone Ring + 30mm Axle Nut + Ribbed Outer CV Boot */}
            <WireMesh
              geometry={geos.outerCvBell}
              position={[inwardSign * 0.58, 0, 0]}
              rotation={[0, side === 'right' ? Math.PI : 0, 0]}
              edgeColor="#fde047"
              fillColor="#334155"
              fillOpacity={0.86}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.cvBoot}
              position={[inwardSign * 0.96, 0, 0]}
              rotation={[0, 0, -sign * (Math.PI / 2)]}
              edgeColor="#64748b"
              fillColor="#0f172a"
              fillOpacity={0.84}
              clippingPlanes={clippingPlanes}
            />

            {/* Lathe-Contoured 205/55 R16 Radial Front Tire */}
            <WireMesh
              geometry={geos.contouredTire}
              edgeColor={solidWheel ? '#1e293b' : '#38bdf8'}
              fillColor={solidWheel ? '#161b22' : '#0f172a'}
              fillOpacity={solidWheel ? 0.98 : 0.22}
              edgeOpacity={solidWheel ? 0.14 : 0.2}
              thresholdAngle={36}
              selected={selectedPartId === 'front_wheels_axles'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />

            {/* Merged 12-Sipe Directional Tread Motion Ring (1 draw call instead of 12!) */}
            <WireMesh
              geometry={geos.mergedTreadRing}
              edgeColor={solidWheel ? '#27303f' : activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#22d3ee'}
              fillColor={solidWheel ? '#1f2630' : activeGear === -1 ? '#7f1d1d' : '#0e7490'}
              fillOpacity={solidWheel ? 0.85 : 0.38}
              clippingPlanes={clippingPlanes}
            />

            {/* Sculpted 5-Twin-Spoke Toyota Avensis T25 Alloy Rim Face + Stepped Barrel + Merged 5x114.3 Lug Nuts */}
            <WireMesh
              geometry={geos.rimBarrel}
              edgeColor="#94a3b8"
              fillColor={solidWheel ? '#64748b' : '#334155'}
              fillOpacity={solidWheel ? 0.92 : 0.28}
              thresholdAngle={34}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.rimFace}
              position={[-inwardSign * 0.62, 0, 0]}
              edgeColor="#f1f5f9"
              fillColor={solidWheel ? '#cbd5e1' : '#94a3b8'}
              fillOpacity={solidWheel ? 0.96 : 0.58}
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
              fillColor={solidWheel ? '#94a3b8' : '#64748b'}
              fillOpacity={solidWheel ? 0.94 : 0.62}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.mergedLugNuts}
              position={[-inwardSign * 0.76, 0, 0]}
              edgeColor="#f8fafc"
              fillColor="#e2e8f0"
              fillOpacity={0.94}
              clippingPlanes={clippingPlanes}
            />

            {/* True-Scale 295 mm Ventilated Front Brake Rotor with Radial Cooling Vanes! */}
            <WireMesh
              geometry={geos.brakeDisc}
              position={[inwardSign * 0.42, 0, 0]}
              edgeColor="#cbd5e1"
              fillColor="#64748b"
              fillOpacity={0.52}
              tempC={brakeRotorTempC}
              clippingPlanes={clippingPlanes}
            />
          </group>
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
            tempC={oilThermalC}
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

            {/* 42-Tooth Helical Differential Ring Gear + Carrier + Cross-Pin + Internal Bevel Side & Spider Gears + Tapered Bearings! */}
            <group ref={diffRingRef} position={[0.75, AXLE_Y, FRONT_AXLE_Z]}>
              <WireMesh geometry={geos.diffRingGear} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.72} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffCarrier} rotation={[0, 0, Math.PI / 2]} edgeColor="#cbd5e1" fillColor="#1e293b" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
              {/* Tapered Roller Carrier Bearing Races */}
              <WireMesh geometry={geos.diffBearingRace} position={[-0.3, 0, 0]} rotation={[0, Math.PI / 2, 0]} edgeColor="#f8fafc" fillColor="#475569" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffBearingRace} position={[0.3, 0, 0]} rotation={[0, Math.PI / 2, 0]} edgeColor="#f8fafc" fillColor="#475569" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
              {/* Central Differential Spider Cross-Pin Shaft */}
              <WireMesh geometry={geos.diffCrossPin} edgeColor="#f8fafc" fillColor="#94a3b8" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
              {/* Left/Right Bevel Side Gears (splined to axles) & Live-Differentiating Top/Bottom Spider Pinions inside Differential Cage */}
              <WireMesh geometry={geos.diffSpiderBevel} position={[-0.14, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.diffSpiderBevel} position={[0.14, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
              <group ref={diffSpiderTopRef} position={[0, 0.14, 0]}>
                <WireMesh geometry={geos.diffSpiderBevel} rotation={[Math.PI, 0, 0]} edgeColor="#38bdf8" fillColor="#0369a1" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
              </group>
              <group ref={diffSpiderBotRef} position={[0, -0.14, 0]}>
                <WireMesh geometry={geos.diffSpiderBevel} edgeColor="#38bdf8" fillColor="#0369a1" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          </group>

          {show3DBadges && !activeMicroCutaway && <Gearbox3DBadge />}
        </PartGroup>
      )}

      {/* 2B. GROUP A: 4x BOLTED ENGINE/EA60 HYDRAULIC MOUNTS + CAST-ALUMINUM ARMS TO LONJERONS & SUBFRAME SPINE! */}
      {showDrivetrain && (
        <PartGroup partId="engine_mounts_shift_cables" badgeOffset={[4.92, 1.85, 0]}>
          {/* Right (-X) & Left (+X) Hydraulic Mounts sitting directly on Front Lonjeron Pedestals (X=±4.92, Y=1.24)! */}
          <WireMesh geometry={geos.mountCylinder} position={[-4.92, 1.24, 0.0]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.mountCylinder} position={[4.92, 1.24, 0.0]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          {/* Front & Rear Roll-Stopper Torque Mounts bolted directly onto Front Subframe Center Spine! */}
          <WireMesh geometry={geos.mountCylinder} position={[0.12, -1.52, 1.85]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.mountCylinder} position={[0.2, -1.52, -1.95]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          {/* Sculpted Cast-Aluminum Mounting Arms physically bolting 2AD-FHV Block & EA60 Gearbox onto all 4 Mounts! */}
          <WireMesh geometry={geos.rightMountArm} edgeColor="#e2e8f0" fillColor="#64748b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.leftMountArm} edgeColor="#e2e8f0" fillColor="#64748b" fillOpacity={0.86} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.frontTorqueStrut} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.84} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.rearTorqueStrut} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.84} selected={selectedPartId === 'engine_mounts_shift_cables'} clippingPlanes={clippingPlanes} />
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
          {/* Left (Driver +X) Short Articulating CV Half-Shaft: 3-Lobe Inner Tripod Tulip (X=3.26) -> Plunging Splined Bar -> Steered Outer Rzeppa CV Bell */}
          <group ref={leftAxleTiltRef} position={[3.26, AXLE_Y, FRONT_AXLE_Z]}>
            <group ref={leftAxleRef}>
              <WireMesh geometry={geos.cvTulipCup} position={[0, 0, 0]} edgeColor="#4ade80" fillColor="#14532d" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.cvBoot} position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
              <group ref={leftShaftBarRef} position={[0.35, 0, 0]}>
                <WireMesh geometry={geos.leftShortShaft} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.76} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          </group>

          {/* Right (Passenger -X) 2-Piece Equal-Length Intermediate Shaft (Diff X=3.0 -> Block Carrier Bearing X=0.45) + 3D Articulating Outer CV Half-Shaft */}
          <group position={[0.45, AXLE_Y, FRONT_AXLE_Z]}>
            <WireMesh geometry={geos.carrierBearingBracket} position={[0, 0.16, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.carrierBearingRing} rotation={[0, Math.PI / 2, 0]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
          </group>
          <group ref={rightInnerAxleRef} position={[(3.0 + 0.45) * 0.5, AXLE_Y, FRONT_AXLE_Z]}>
            <WireMesh geometry={geos.rightInnerShaft} rotation={[0, 0, Math.PI / 2]} edgeColor="#7dd3fc" fillColor="#1e3a8a" fillOpacity={0.78} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
          </group>
          <group ref={rightOuterAxleTiltRef} position={[0.18, AXLE_Y, FRONT_AXLE_Z]}>
            <group ref={rightOuterAxleRef}>
              <WireMesh geometry={geos.cvTulipCup} position={[0, 0, 0]} edgeColor="#4ade80" fillColor="#14532d" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.cvBoot} position={[-0.42, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
              <group ref={rightOuterShaftBarRef} position={[-0.35, 0, 0]}>
                <WireMesh geometry={geos.rightOuterShaft} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.76} selected={selectedPartId === 'front_wheels_axles'} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          </group>

          {renderFrontGhostWheel('left', leftWheelPosRef, leftWheelSpinRef)}
          {renderFrontGhostWheel('right', rightWheelPosRef, rightWheelSpinRef)}
        </PartGroup>
      )}

      {/* 4A. MECHANICAL AUXILIARIES & REAL UNDER-HOOD ELECTRONIC MODULES (ALWAYS VISIBLE!) */}
      {showDrivetrain && (
        <>
          <PartGroup partId="ecu_edu_auxiliaries" badgeOffset={[POS.eduModule[0], POS.eduModule[1] + 0.62, POS.eduModule[2]]}>
            {/* Engine Room Relay & Fuse Box No. 1 (82720-05xxx, +X Driver Fender beside Battery!) */}
            <WireMesh geometry={geos.fuseRelayBox} position={POS.fuseRelayBox} edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'} fillColor="#0f172a" fillOpacity={0.72} faultLevel={chargingFaultActive ? 0.5 : 0} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
            {/* Finned Die-Cast Aluminum EDU Piezo Driver (89871-20080, -X Passenger Firewall Apron!) */}
            <WireMesh geometry={geos.eduHousing} position={POS.eduModule} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.76} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
            {/* Engine Control Module ECM (89661-05A60, Denso) */}
            <WireMesh geometry={geos.ecuHousing} position={POS.ecuBox} edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'} fillColor="#1e293b" fillOpacity={0.62} faultLevel={chargingFaultActive ? 0.55 : 0} selected={selectedPartId === 'ecu_edu_auxiliaries'} clippingPlanes={clippingPlanes} />
          </PartGroup>

          <PartGroup partId="brake_master_reservoir" badgeOffset={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.78, POS.brakeBooster[2] + 0.4]}>
            <group position={POS.acCompressor}>
              <WireMesh geometry={geos.acBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.48} clippingPlanes={clippingPlanes} />
              <group ref={acPulleyRef} position={[-2.6 - POS.acCompressor[0], 0, 0]}>
                <WireMesh geometry={geos.acPulley} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
              </group>
            </group>

            <WireMesh geometry={geos.vacuumPump} position={POS.vacuumPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#a855f7" fillOpacity={0.52} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.brakeVacLine} edgeColor="#c084fc" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.brakeBoosterDrum} position={POS.brakeBooster} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.55} selected={selectedPartId === 'brake_master_reservoir'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.brakeFluidReservoir} position={POS.brakeFluidReservoir} edgeColor="#e2e8f0" fillColor="#f8fafc" fillOpacity={0.48} selected={selectedPartId === 'brake_master_reservoir'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.brakeFluidCap} position={[POS.brakeFluidReservoir[0], POS.brakeFluidReservoir[1] + 0.32, POS.brakeFluidReservoir[2] + 0.06]} edgeColor="#334155" fillColor="#0f172a" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
          </PartGroup>
        </>
      )}
    </group>
  );
});
