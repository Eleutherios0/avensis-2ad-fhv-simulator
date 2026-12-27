import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import {
  AXLE_Y,
  FRONT_AXLE_Z,
  POS,
  REAR_AXLE_Z,
  RIM_RADIUS,
  TIRE_RADIUS,
  TIRE_WIDTH,
  TRACK_HALF,
} from '../data/dimensions';
import {
  createAlloyRimBarrelGeometry,
  createAvensisAlloyRimFaceGeometry,
  createAvensisSteeringWheelCoreGeometry,
  createBrakeCaliperGeometry,
  createCardanUJointGeometry,
  createContouredRadialTireGeometry,
  createDoubleShearClevisGeometry,
  createFlushTreadMarkerGeometry,
  createForgedSteeringArmGeometry,
  createRearHubCarrierGeometry,
  createRearLowerSpringArmGeometry,
  createRearTrailingArmGeometry,
  createRearUpperCamberArmGeometry,
  createRibbedCvBootGeometry,
  createRoundedBoxGeometry,
  createStampedFrontControlArmGeometry,
  createSteeringKnuckleGeometry,
  createSweptBoxRailGeometry,
  createToothedGearGeometry,
  createToothedSteeringRackBarGeometry,
  createVentilatedBrakeDiscGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface ChassisSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

// Exact geometric constants ensuring 0.00 mm bolted closure to UnibodyChassisSubsystem!
const FRONT_STRUT_TOP_X = 5.92;
const FRONT_STRUT_TOP_Y = 3.88;
const FRONT_STRUT_TILT_RAD = Math.atan2(6.62 - FRONT_STRUT_TOP_X, FRONT_STRUT_TOP_Y - 0.35); // 0.1957 rad (11.2°)
// Photo-verified Avensis T25 Coaxial Rear Coil-Over Shock+Spring Unit:
// Top bolts flush into Rear Wheelhouse Tower [±5.65, +2.38, REAR_AXLE_Z], passes cleanly through U-shaped Upper Wishbone,
// and bottom eye bolts flush into clevis on Lower Transverse Arm [±6.14, -1.04, REAR_AXLE_Z] (L = 3.455)!
const REAR_SHOCK_TOP_X = 5.65;
const REAR_SHOCK_TOP_Y = 2.38;
const REAR_SHOCK_Z = REAR_AXLE_Z;
const REAR_SHOCK_TILT_RAD = Math.atan2(6.14 - REAR_SHOCK_TOP_X, REAR_SHOCK_TOP_Y - -1.04); // 0.1423 rad (8.15°)

// Pre-allocated zero-GC 3D vectors & quaternions for 60 FPS Ackermann tie-rod & shaft kinematics
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const TMP_P_IN = new THREE.Vector3();
const TMP_P_OUT = new THREE.Vector3();
const TMP_DIR = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();

// Exact Steering Column 3D Node Coordinates (LHD Driver Side +X)
const WHEEL_HUB_POS: [number, number, number] = [3.38, 5.25, -7.95];
const UPPER_UJOINT_POS: [number, number, number] = [3.35, 2.35, -4.55];
const LOWER_UJOINT_POS: [number, number, number] = [3.26, -0.52, -2.18];
const PINION_VALVE_POS: [number, number, number] = [3.25, -0.98, -2.05];

function computeSegmentTransform(a: [number, number, number], b: [number, number, number]) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return {
    mid: [mid.x, mid.y, mid.z] as [number, number, number],
    rot: [e.x, e.y, e.z] as [number, number, number],
    len,
  };
}

const UPPER_COL_SEG = computeSegmentTransform(UPPER_UJOINT_POS, WHEEL_HUB_POS);
const INTERM_COL_SEG = computeSegmentTransform(LOWER_UJOINT_POS, UPPER_UJOINT_POS);
const PINION_STUB_SEG = computeSegmentTransform(PINION_VALVE_POS, LOWER_UJOINT_POS);

/**
 * True 1:100mm Scale Toyota Avensis T25 (ADT251) Bolted Suspension, Subframes, Steering & Brakes:
 * ZERO floating parts — every single mount, strut top hat, coil spring, shock absorber, subframe tower,
 * double-shear clevis, and trailing-arm bushing bolts directly into `UnibodyChassisSubsystem`!
 */
const Steering3DBadge: React.FC = () => {
  const st = useSimulatorStore((s) => s.telemetry.steering);
  if (!st) return null;
  return (
    <Html position={[1.4, -0.42, -2.05]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
      <div style={{ background: 'rgba(11, 19, 32, 0.94)', border: '1px solid #fbbf24', color: '#fef3c7', padding: '3px 8px', borderRadius: '5px', fontSize: '9.5px', fontWeight: 800, fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap' }}>
        SÜKAN {st.steeringWheelDeg > 0 ? `+${st.steeringWheelDeg.toFixed(0)}°` : `${st.steeringWheelDeg.toFixed(0)}°`} • Reyka {st.rackDisplacementMm >= 0 ? '+' : ''}{st.rackDisplacementMm.toFixed(0)}mm • Ackermann Sol {st.steerLeftDeg.toFixed(1)}° / Sağ {st.steerRightDeg.toFixed(1)}° • PAS {st.pasFluidPressureBar.toFixed(0)} bar
      </div>
    </Html>
  );
};

export const ChassisSubsystem: React.FC<ChassisSubsystemProps> = React.memo(({ clippingPlanes }) => {
  const showDrivetrain = useSimulatorStore((s) => s.visibleSubsystems.drivetrain_aux);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const solidWheel = worldMode === 'open_world' && !xrayMode;
  // Fine-grained quantized selectors eliminate 8 Hz React re-renders of 100+ chassis WireMeshes during normal driving!
  const activeGear = useSimulatorStore((s) => s.telemetry.selectedGear);
  const brakeRotorTempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.brakeRotorTempC >= 275
      ? Math.round(s.telemetry.brakeRotorTempC / 8) * 8
      : 25
  );

  // Live Articulating Front MacPherson Refs
  const frontLcaLRef = useRef<THREE.Group>(null);
  const frontLcaRRef = useRef<THREE.Group>(null);
  const frontKnuckleLRef = useRef<THREE.Group>(null);
  const frontKnuckleRRef = useRef<THREE.Group>(null);
  const frontSpringLRef = useRef<THREE.Group>(null);
  const frontSpringRRef = useRef<THREE.Group>(null);
  const frontDamperLRef = useRef<THREE.Group>(null);
  const frontDamperRRef = useRef<THREE.Group>(null);
  const frontTieRodLRef = useRef<THREE.Group>(null);
  const frontTieRodRRef = useRef<THREE.Group>(null);
  const frontTieShaftLRef = useRef<THREE.Group>(null);
  const frontTieShaftRRef = useRef<THREE.Group>(null);
  const frontTieSleeveLRef = useRef<THREE.Group>(null);
  const frontTieSleeveRRef = useRef<THREE.Group>(null);
  const outerTieEndLRef = useRef<THREE.Group>(null);
  const outerTieEndRRef = useRef<THREE.Group>(null);

  // Live Articulating Steering Wheel, Column Shafts, U-Joints, Pinion & Sliding Rack Refs
  const steeringWheelSpinRef = useRef<THREE.Group>(null);
  const upperShaftSpinRef = useRef<THREE.Group>(null);
  const upperUJointSpinRef = useRef<THREE.Group>(null);
  const intermShaftSpinRef = useRef<THREE.Group>(null);
  const lowerUJointSpinRef = useRef<THREE.Group>(null);
  const pinionSpinRef = useRef<THREE.Group>(null);
  const rackBarSlideRef = useRef<THREE.Group>(null);
  const rackBootLRef = useRef<THREE.Group>(null);
  const rackBootRRef = useRef<THREE.Group>(null);

  // Live Articulating Rear 4-Link Double-Wishbone Refs
  const rearLowerLRef = useRef<THREE.Group>(null);
  const rearLowerRRef = useRef<THREE.Group>(null);
  const rearUpperLRef = useRef<THREE.Group>(null);
  const rearUpperRRef = useRef<THREE.Group>(null);
  const rearToeLRef = useRef<THREE.Group>(null);
  const rearToeRRef = useRef<THREE.Group>(null);
  const rearTrailLRef = useRef<THREE.Group>(null);
  const rearTrailRRef = useRef<THREE.Group>(null);
  const rearSpringLRef = useRef<THREE.Group>(null);
  const rearSpringRRef = useRef<THREE.Group>(null);
  const rearShockLowerLRef = useRef<THREE.Group>(null);
  const rearShockLowerRRef = useRef<THREE.Group>(null);
  const rearHubLRef = useRef<THREE.Group>(null);
  const rearHubRRef = useRef<THREE.Group>(null);
  const rearWheelPosLRef = useRef<THREE.Group>(null);
  const rearWheelPosRRef = useRef<THREE.Group>(null);
  const rearLeftWheelRef = useRef<THREE.Group>(null);
  const rearRightWheelRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const makeTopAnchoredCoilSpring = (radius: number, height: number, turns: number, wireR: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = Math.round(turns * 16);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = t * turns * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(ang) * radius, -t * height, Math.sin(ang) * radius));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, wireR, 12, false);
    };

    // =====================================================================
    // 1. TRUE BOX-SECTION FRONT H-SUBFRAME ("ПОДРАМНИК") + CENTER TORQUE SPINE + MOUNTING TOWERS
    // =====================================================================
    const frontSubFrontBeam = createSweptBoxRailGeometry(
      [
        [-4.92, -1.85, 1.85],
        [-2.5, -1.85, 1.92],
        [0.0, -1.85, 1.95],
        [2.5, -1.85, 1.92],
        [4.92, -1.85, 1.85],
      ],
      0.46,
      0.38,
      20,
      0.045
    );
    const frontSubRearBeam = createSweptBoxRailGeometry(
      [
        [-4.92, -1.85, -2.25],
        [-2.5, -1.85, -2.18],
        [0.0, -1.85, -2.15],
        [2.5, -1.85, -2.18],
        [4.92, -1.85, -2.25],
      ],
      0.52,
      0.42,
      20,
      0.045
    );
    const makeFrontSubSideRail = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 4.92, -1.85, 1.85],
          [sign * 3.85, -1.62, 0.85],
          [sign * 3.85, -1.62, -1.25],
          [sign * 4.92, -1.85, -2.25],
        ],
        0.44,
        0.4,
        18,
        0.04
      );
    const frontSubSideLeft = makeFrontSubSideRail(1);
    const frontSubSideRight = makeFrontSubSideRail(-1);
    // Center Longitudinal Engine-Torque Spine Beam (supports Front & Rear Engine Roll-Stoppers!)
    const frontSubCenterSpine = createSweptBoxRailGeometry(
      [
        [0.12, -1.82, 1.92],
        [0.15, -1.82, 0.0],
        [0.2, -1.82, -2.12],
      ],
      0.42,
      0.34,
      12,
      0.04
    );
    // Vertical Subframe Front & Rear Mounting Columns bolting UP into Front Lonjerons (Y=-1.85 -> Y=+0.30!)
    const frontSubMountTowerFwd = new THREE.CylinderGeometry(0.28, 0.34, 2.15, 16);
    const frontSubMountTowerRear = new THREE.CylinderGeometry(0.3, 0.36, 1.9, 16);
    const subframeBushing = new THREE.CylinderGeometry(0.34, 0.34, 0.36, 16);
    const lcaClevisBracket = createDoubleShearClevisGeometry(0.54, 0.56, 0.46);
    const rackClampSaddle = createRoundedBoxGeometry(0.36, 0.68, 0.42, 0.05);

    // Front Stamped L-Shaped Lower Control Arms, Knuckles & Top-Anchored MacPherson Struts
    const frontLcaLeft = createStampedFrontControlArmGeometry(1);
    const frontLcaRight = createStampedFrontControlArmGeometry(-1);
    const lcaFrontBushing = new THREE.CylinderGeometry(0.19, 0.19, 0.44, 14);
    const lcaRearComplianceBushing = new THREE.CylinderGeometry(0.3, 0.3, 0.3, 16);
    const ballJointStud = new THREE.CylinderGeometry(0.13, 0.18, 0.28, 12);
    const steeringKnuckleLeft = createSteeringKnuckleGeometry(1);
    const steeringKnuckleRight = createSteeringKnuckleGeometry(-1);
    const steeringArmLeft = createForgedSteeringArmGeometry(1);
    const steeringArmRight = createForgedSteeringArmGeometry(-1);
    const absWheelSensor = new THREE.CylinderGeometry(0.055, 0.065, 0.34, 10);

    // Top-Anchored MacPherson Strut (Y=0 at Strut Tower Dome, Y=-3.60 at Steering Knuckle Clevis!)
    const strutTopMount = new THREE.CylinderGeometry(0.58, 0.62, 0.22, 22);
    const strutTopStud = new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8);
    const strutCenterNut = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 6);
    const macPhersonSpringPerch = new THREE.CylinderGeometry(0.62, 0.42, 0.14, 22);
    const macPhersonSpring = makeTopAnchoredCoilSpring(0.55, 1.98, 6.5, 0.072);
    const macPhersonPistonRod = new THREE.CylinderGeometry(0.095, 0.095, 2.25, 14);
    const macPhersonBumpStop = new THREE.CylinderGeometry(0.17, 0.15, 0.52, 14);
    const macPhersonLowerTube = new THREE.CylinderGeometry(0.24, 0.25, 1.68, 20);
    const strutFootClevis = createDoubleShearClevisGeometry(0.56, 0.58, 0.48);
    const strutClevisBolt = new THREE.CylinderGeometry(0.072, 0.072, 0.62, 10);

    // Front Anti-Roll Stabilizer Bar (clamped on Rear Subframe Beam at Z=-1.93, tips meet Drop-Link Ball Joints at X=±6.38, Y=-0.85!)
    const frontSwayBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-6.38, -0.85, FRONT_AXLE_Z - 0.14),
        new THREE.Vector3(-4.15, -1.62, FRONT_AXLE_Z - 1.38),
        new THREE.Vector3(4.15, -1.62, FRONT_AXLE_Z - 1.38),
        new THREE.Vector3(6.38, -0.85, FRONT_AXLE_Z - 0.14),
      ]),
      36,
      0.105,
      14,
      false
    );
    const swayDBushing = createRoundedBoxGeometry(0.36, 0.34, 0.38, 0.06);
    const swayEndLinkRod = new THREE.CylinderGeometry(0.048, 0.048, 2.45, 10);
    const swayEndLinkJoint = new THREE.SphereGeometry(0.098, 10, 10);

    // =====================================================================
    // 2. COMPLETE LIVE HYDRAULIC STEERING SYSTEM: 3-SPOKE AVENSIS WHEEL, ROTATING SHAFTS,
    //    CARDAN U-JOINTS, PINION GEAR, TRANSLATING TOOTHED RACK BAR, ACCORDION BOOTS & TIE RODS
    // =====================================================================
    const rackHousing = new THREE.CylinderGeometry(0.22, 0.22, 7.16, 20);
    const toothedRackBar = createToothedSteeringRackBarGeometry();
    const rackBoot = createRibbedCvBootGeometry(0.23, 0.125, 0.84, 6);
    // Unit-length tie-rod shaft anchored at Y=0..1 so scale.y matches exact live 3D inner-to-outer distance!
    const tieRodBar = new THREE.CylinderGeometry(0.068, 0.068, 1.0, 12);
    tieRodBar.translate(0, 0.5, 0);
    const tieRodTurnbuckle = new THREE.CylinderGeometry(0.112, 0.112, 0.62, 6);
    const tieRodEndBody = new THREE.CylinderGeometry(0.135, 0.145, 0.24, 14);
    const tieRodEndStud = new THREE.CylinderGeometry(0.058, 0.072, 0.32, 12);
    const tieRodDustBoot = new THREE.SphereGeometry(0.125, 12, 10);
    tieRodDustBoot.scale(1, 0.72, 1);

    const pinionHousing = new THREE.CylinderGeometry(0.24, 0.25, 0.78, 16);
    const pinionHelicalGear = createToothedGearGeometry(0.155, 0.046, 12, 0.24, 0.055);
    pinionHelicalGear.rotateZ(Math.PI / 2); // Align gear spin axis with local Y!

    const cardanUJoint = createCardanUJointGeometry();
    const upperColShaft = new THREE.CylinderGeometry(0.088, 0.088, UPPER_COL_SEG.len - 0.32, 14);
    const upperColOuterTube = new THREE.CylinderGeometry(0.165, 0.15, UPPER_COL_SEG.len * 0.62, 16);
    const intermColShaft = new THREE.CylinderGeometry(0.082, 0.095, INTERM_COL_SEG.len - 0.34, 14);
    const pinionStubShaft = new THREE.CylinderGeometry(0.078, 0.078, PINION_STUB_SEG.len, 12);
    const firewallColumnBoot = createRibbedCvBootGeometry(0.32, 0.16, 0.42, 3);

    // Sculpted 3-Spoke 2007 Avensis T25 Steering Wheel + Center Airbag + Chrome Toyota Badge + Stalks
    const steeringWheelRim = new THREE.TorusGeometry(1.72, 0.135, 14, 40);
    const steeringCenterStripe = new THREE.TorusGeometry(1.72, 0.144, 12, 12, 0.16);
    steeringCenterStripe.rotateZ(Math.PI * 0.5 - 0.08); // Top 12-o'clock center marker!
    const steeringWheelCore = createAvensisSteeringWheelCoreGeometry(1.72);
    const steeringBadgeOuter = new THREE.TorusGeometry(0.18, 0.018, 8, 22);
    steeringBadgeOuter.scale(1.35, 0.92, 1);
    const columnClamshell = createRoundedBoxGeometry(0.62, 0.54, 0.78, 0.12);
    const columnStalk = new THREE.CylinderGeometry(0.036, 0.048, 0.95, 10);
    const ignitionKeyBarrel = new THREE.CylinderGeometry(0.085, 0.095, 0.24, 14);

    // Twin Rigid Steel Hydraulic Cylinder Transfer Hard-Lines on Rack Body + High-Pressure PAS Feed & Return Lines
    const rackTransferLine1 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.08, -1.02, -1.86),
        new THREE.Vector3(1.45, -0.96, -1.86),
        new THREE.Vector3(-0.65, -0.98, -1.88),
      ]),
      18,
      0.024,
      8,
      false
    );
    const rackTransferLine2 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.18, -1.24, -1.86),
        new THREE.Vector3(0.85, -1.34, -1.86),
        new THREE.Vector3(-2.35, -1.28, -1.9),
      ]),
      20,
      0.024,
      8,
      false
    );
    const pasPressureLine = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.pasPump[0], POS.pasPump[1] - 0.18, POS.pasPump[2]),
        new THREE.Vector3(-2.35, -0.92, -1.95),
        new THREE.Vector3(3.05, -0.88, -2.02),
      ]),
      24,
      0.038,
      8,
      false
    );
    const pasReturnLine = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.12, -0.78, -2.14),
        new THREE.Vector3(0.25, -0.75, -2.22),
        new THREE.Vector3(-2.55, 0.65, 0.45),
        new THREE.Vector3(POS.pasReservoir[0] + 0.08, POS.pasReservoir[1] - 0.22, POS.pasReservoir[2] - 0.08),
      ]),
      28,
      0.034,
      8,
      false
    );

    // =====================================================================
    // 3. TRUE BOX-SECTION REAR DOUBLE-WISHBONE SUBFRAME + 4-LINK IRS (EXACT 0mm CLOSURE!)
    // =====================================================================
    const rearSubFrontBeam = createSweptBoxRailGeometry(
      [
        [-4.22, -1.02, REAR_AXLE_Z + 1.48],
        [0.0, -1.06, REAR_AXLE_Z + 1.54],
        [4.22, -1.02, REAR_AXLE_Z + 1.48],
      ],
      0.44,
      0.38,
      18,
      0.045
    );
    const rearSubRearBeam = createSweptBoxRailGeometry(
      [
        [-4.22, -1.02, REAR_AXLE_Z - 1.48],
        [0.0, -1.06, REAR_AXLE_Z - 1.54],
        [4.22, -1.02, REAR_AXLE_Z - 1.48],
      ],
      0.44,
      0.38,
      18,
      0.045
    );
    const makeRearSubSideBridge = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 4.15, -1.02, REAR_AXLE_Z + 1.48],
          [sign * 3.82, -0.42, REAR_AXLE_Z + 0.55],
          [sign * 3.92, 0.18, REAR_AXLE_Z - 0.08], // Upper Camber Wishbone Mount Tower!
          [sign * 3.82, -0.42, REAR_AXLE_Z - 0.72],
          [sign * 4.15, -1.02, REAR_AXLE_Z - 1.48],
        ],
        0.46,
        0.44,
        24,
        0.045
      );
    const rearSubSideLeft = makeRearSubSideBridge(1);
    const rearSubSideRight = makeRearSubSideBridge(-1);

    const rearLowerArmLeft = createRearLowerSpringArmGeometry(1);
    const rearLowerArmRight = createRearLowerSpringArmGeometry(-1);
    const rearUpperArmLeft = createRearUpperCamberArmGeometry(1);
    const rearUpperArmRight = createRearUpperCamberArmGeometry(-1);
    const rearToeLinkBar = new THREE.CylinderGeometry(0.068, 0.068, 3.02, 10);
    // Authentic Hexagonal Turnbuckle Adjustment Sleeve & Outer Ball Joint on T25 Rear Toe Link (photo yt_7lwrEhDm2BQ_1!)
    const rearToeTurnbuckle = new THREE.CylinderGeometry(0.115, 0.115, 0.92, 6);
    const rearToeBallJoint = new THREE.CylinderGeometry(0.13, 0.14, 0.28, 12);
    const rearTrailingArm = createRearTrailingArmGeometry();
    const rearHubCarrier = createRearHubCarrierGeometry();
    const rearSealedBearing = new THREE.CylinderGeometry(0.42, 0.46, 0.34, 18);
    const eccentricCamBolt = new THREE.CylinderGeometry(0.14, 0.14, 0.38, 12);

    // Photo-Verified Coaxial Rear Coil-Over Spring (7.5 turns wrapped AROUND Rear Shock, H = 2.15 inside strut axis!)
    const rearCoilSpring = makeTopAnchoredCoilSpring(0.46, 2.15, 7.5, 0.068);
    const rearSpringPad = new THREE.CylinderGeometry(0.54, 0.48, 0.14, 20);

    // Coaxial Rear Gas Shock Absorber (Top in Unibody Tower Y=0, Lower Spring Perch at Y=-2.28, Bottom Eye at Y=-3.45!)
    const rearShockUpperRod = new THREE.CylinderGeometry(0.075, 0.075, 2.05, 12);
    const rearShockDustBoot = createRibbedCvBootGeometry(0.18, 0.13, 1.05, 6);
    const rearShockLowerTube = new THREE.CylinderGeometry(0.19, 0.2, 1.85, 18);
    const rearShockLowerPerch = new THREE.CylinderGeometry(0.52, 0.34, 0.14, 20);
    const rearShockEye = new THREE.CylinderGeometry(0.16, 0.16, 0.3, 14);

    const rearSwayBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-5.95, -1.16, REAR_AXLE_Z + 0.65),
        new THREE.Vector3(-3.95, -1.24, REAR_AXLE_Z + 1.52),
        new THREE.Vector3(3.95, -1.24, REAR_AXLE_Z + 1.52),
        new THREE.Vector3(5.95, -1.16, REAR_AXLE_Z + 0.65),
      ]),
      32,
      0.09,
      12,
      false
    );
    const rearEndLinkRod = new THREE.CylinderGeometry(0.044, 0.044, 0.58, 8);
    const handbrakeLeft = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.15, 0.15, -11.5),
        new THREE.Vector3(0.45, -0.75, -18.5),
        new THREE.Vector3(3.8, -0.82, -25.2),
        new THREE.Vector3(TRACK_HALF - 0.55, AXLE_Y - 0.1, REAR_AXLE_Z),
      ]),
      24,
      0.032,
      8,
      false
    );
    const handbrakeRight = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.15, 0.15, -11.5),
        new THREE.Vector3(-0.45, -0.75, -18.5),
        new THREE.Vector3(-3.8, -0.82, -25.2),
        new THREE.Vector3(-TRACK_HALF + 0.55, AXLE_Y - 0.1, REAR_AXLE_Z),
      ]),
      24,
      0.032,
      8,
      false
    );

    // True-Scale Rear Sculpted Wheels (Merged static tread ring & 5-lug pattern -> saves 34 WireMeshes / 68 draw calls!)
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

    const rearBrakeDisc = createVentilatedBrakeDiscGeometry(1.4, 0.84, 0.13);
    const rearDrumHat = new THREE.CylinderGeometry(0.86, 0.86, 0.34, 20);
    const rearBrakeCaliper = createBrakeCaliperGeometry(1.4, 0.36);

    // 4. MASTER CYLINDER, ABS/VSC BLOCK & 4-WHEEL BRAKE LINES
    const masterCylinder = new THREE.CylinderGeometry(0.16, 0.16, 0.68, 12);
    const absBlockBody = createRoundedBoxGeometry(0.68, 0.62, 0.72, 0.1);
    const absMotorCan = new THREE.CylinderGeometry(0.24, 0.24, 0.46, 14);
    const brakeLineFL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.absHydraulicBlock[0], POS.absHydraulicBlock[1], POS.absHydraulicBlock[2]),
        new THREE.Vector3(5.85, 1.45, FRONT_AXLE_Z),
        new THREE.Vector3(TRACK_HALF - 0.55, AXLE_Y + 0.55, FRONT_AXLE_Z + 0.95),
      ]),
      18,
      0.026,
      12,
      false
    );
    const brakeLineFR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.absHydraulicBlock[0] - 0.32, POS.absHydraulicBlock[1], POS.absHydraulicBlock[2]),
        new THREE.Vector3(0.0, 2.25, -2.55),
        new THREE.Vector3(-5.85, 1.45, FRONT_AXLE_Z),
        new THREE.Vector3(-TRACK_HALF + 0.55, AXLE_Y + 0.55, FRONT_AXLE_Z + 0.95),
      ]),
      24,
      0.026,
      12,
      false
    );
    const brakeLineRL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.absHydraulicBlock[0], POS.absHydraulicBlock[1] - 0.32, POS.absHydraulicBlock[2]),
        new THREE.Vector3(3.35, -0.88, -5.5),
        new THREE.Vector3(3.35, -0.88, -24.5),
        new THREE.Vector3(TRACK_HALF - 0.55, AXLE_Y + 0.48, REAR_AXLE_Z + 0.85),
      ]),
      28,
      0.026,
      12,
      false
    );
    const brakeLineRR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.absHydraulicBlock[0] - 0.14, POS.absHydraulicBlock[1] - 0.32, POS.absHydraulicBlock[2]),
        new THREE.Vector3(3.15, -0.94, -5.5),
        new THREE.Vector3(3.15, -0.94, -24.5),
        new THREE.Vector3(-TRACK_HALF + 0.55, AXLE_Y + 0.48, REAR_AXLE_Z + 0.85),
      ]),
      30,
      0.026,
      12,
      false
    );

    return {
      frontSubFrontBeam,
      frontSubRearBeam,
      frontSubSideLeft,
      frontSubSideRight,
      frontSubCenterSpine,
      frontSubMountTowerFwd,
      frontSubMountTowerRear,
      subframeBushing,
      lcaClevisBracket,
      rackClampSaddle,
      frontLcaLeft,
      frontLcaRight,
      lcaFrontBushing,
      lcaRearComplianceBushing,
      ballJointStud,
      steeringKnuckleLeft,
      steeringKnuckleRight,
      steeringArmLeft,
      steeringArmRight,
      absWheelSensor,
      strutTopMount,
      strutTopStud,
      strutCenterNut,
      macPhersonSpringPerch,
      macPhersonSpring,
      macPhersonPistonRod,
      macPhersonBumpStop,
      macPhersonLowerTube,
      strutFootClevis,
      strutClevisBolt,
      frontSwayBar,
      swayDBushing,
      swayEndLinkRod,
      swayEndLinkJoint,
      rackHousing,
      toothedRackBar,
      rackBoot,
      tieRodBar,
      tieRodTurnbuckle,
      tieRodEndBody,
      tieRodEndStud,
      tieRodDustBoot,
      pinionHousing,
      pinionHelicalGear,
      cardanUJoint,
      upperColShaft,
      upperColOuterTube,
      intermColShaft,
      pinionStubShaft,
      firewallColumnBoot,
      steeringWheelRim,
      steeringCenterStripe,
      steeringWheelCore,
      steeringBadgeOuter,
      columnClamshell,
      columnStalk,
      ignitionKeyBarrel,
      rackTransferLine1,
      rackTransferLine2,
      pasPressureLine,
      pasReturnLine,
      rearSubFrontBeam,
      rearSubRearBeam,
      rearSubSideLeft,
      rearSubSideRight,
      rearLowerArmLeft,
      rearLowerArmRight,
      rearUpperArmLeft,
      rearUpperArmRight,
      rearToeLinkBar,
      rearToeTurnbuckle,
      rearToeBallJoint,
      rearTrailingArm,
      rearHubCarrier,
      rearSealedBearing,
      eccentricCamBolt,
      rearCoilSpring,
      rearSpringPad,
      rearShockUpperRod,
      rearShockDustBoot,
      rearShockLowerTube,
      rearShockLowerPerch,
      rearShockEye,
      rearSwayBar,
      rearEndLinkRod,
      handbrakeLeft,
      handbrakeRight,
      contouredTire,
      mergedTreadRing,
      rimBarrel,
      rimFace,
      wheelHub,
      mergedLugNuts,
      rearBrakeDisc,
      rearDrumHat,
      rearBrakeCaliper,
      masterCylinder,
      absBlockBody,
      absMotorCan,
      brakeLineFL,
      brakeLineFR,
      brakeLineRL,
      brakeLineRR,
    };
  }, []);

  useFrame(() => {
    const wheelAngle = liveSim.runtime.wheelAngleRad;
    const tel = liveSim.telemetry;
    const st = tel.steering;
    const flCompU = (st ? st.flSuspCompMm : tel.frontSuspCompMm) / 100;
    const frCompU = (st ? st.frSuspCompMm : tel.frontSuspCompMm) / 100;
    const rlCompU = (st ? st.rlSuspCompMm : tel.rearSuspCompMm) / 100;
    const rrCompU = (st ? st.rrSuspCompMm : tel.rearSuspCompMm) / 100;

    const steerL = st?.steerLeftRad ?? 0;
    const steerR = st?.steerRightRad ?? 0;
    const wheelSpinRad = (st?.steeringInput ?? 0) * Math.PI * 3; // ±540° (1.5 turns each way)
    const rackSlideU = (st?.rackDisplacementMm ?? 0) / 100; // ±0.68 scene units (±68 mm)

    // 1. Front MacPherson Struts, Asymmetric Roll Compression & Live Kingpin Steering Pivot!
    if (frontLcaLRef.current) frontLcaLRef.current.rotation.z = Math.atan2(flCompU, 2.95);
    if (frontLcaRRef.current) frontLcaRRef.current.rotation.z = -Math.atan2(frCompU, 2.95);

    if (frontKnuckleLRef.current) {
      frontKnuckleLRef.current.position.y = AXLE_Y + flCompU;
      frontKnuckleLRef.current.rotation.y = steerL;
    }
    if (frontKnuckleRRef.current) {
      frontKnuckleRRef.current.position.y = AXLE_Y + frCompU;
      frontKnuckleRRef.current.rotation.y = steerR;
    }

    const flAlongStrut = flCompU / Math.cos(FRONT_STRUT_TILT_RAD);
    const frAlongStrut = frCompU / Math.cos(FRONT_STRUT_TILT_RAD);
    if (frontSpringLRef.current) {
      frontSpringLRef.current.scale.y = Math.max(0.42, Math.min(1.52, (1.98 - flAlongStrut) / 1.98));
    }
    if (frontSpringRRef.current) {
      frontSpringRRef.current.scale.y = Math.max(0.42, Math.min(1.52, (1.98 - frAlongStrut) / 1.98));
    }
    if (frontDamperLRef.current) {
      frontDamperLRef.current.position.y = -2.76 + flAlongStrut;
      frontDamperLRef.current.rotation.y = steerL; // Lower damper swivels on MacPherson strut top bearing!
    }
    if (frontDamperRRef.current) {
      frontDamperRRef.current.position.y = -2.76 + frAlongStrut;
      frontDamperRRef.current.rotation.y = steerR;
    }

    // 1B. Full Live Mechanical Steering Chain: Wheel -> Column -> 2 U-Joints -> Pinion -> Sliding Rack -> Boots -> Tie-Rods!
    if (steeringWheelSpinRef.current) steeringWheelSpinRef.current.rotation.z = wheelSpinRad;
    if (upperShaftSpinRef.current) upperShaftSpinRef.current.rotation.y = wheelSpinRad;
    if (upperUJointSpinRef.current) upperUJointSpinRef.current.rotation.y = wheelSpinRad;
    if (intermShaftSpinRef.current) intermShaftSpinRef.current.rotation.y = wheelSpinRad;
    if (lowerUJointSpinRef.current) lowerUJointSpinRef.current.rotation.y = wheelSpinRad;
    if (pinionSpinRef.current) pinionSpinRef.current.rotation.y = wheelSpinRad;
    if (rackBarSlideRef.current) rackBarSlideRef.current.position.x = rackSlideU;

    // Stretch/Compress Left (+X) & Right (-X) Accordion Rubber Rack Boots between Housing (±3.58) & Inner Ball Joint (±4.42 + rackSlideU)
    const innerXLeft = 4.42 + rackSlideU;
    const innerXRight = -4.42 + rackSlideU;
    if (rackBootLRef.current) {
      const lenL = Math.max(0.24, innerXLeft - 3.58);
      rackBootLRef.current.position.x = (3.58 + innerXLeft) * 0.5;
      rackBootLRef.current.scale.set(1, lenL / 0.84, 1);
    }
    if (rackBootRRef.current) {
      const lenR = Math.max(0.24, -3.58 - innerXRight);
      rackBootRRef.current.position.x = (-3.58 + innerXRight) * 0.5;
      rackBootRRef.current.scale.set(1, lenR / 0.84, 1);
    }

    // Exact 0.00 mm 3D Vector-Solved Tie-Rods connecting Sliding Rack Inner Ball Joints to Pivoting Knuckle Steering Arms!
    const updateTieRodSide = (
      sign: 1 | -1,
      innerX: number,
      compU: number,
      steerRad: number,
      tieGrp: THREE.Group | null,
      shaftGrp: THREE.Group | null,
      sleeveGrp: THREE.Group | null,
      outerEndGrp: THREE.Group | null
    ) => {
      if (!tieGrp || !shaftGrp || !sleeveGrp || !outerEndGrp) return;
      TMP_P_IN.set(innerX, -1.16, -2.05);
      // Forged knuckle steering arm eye local offset: [-sign * 0.24, -0.38, -1.16]
      const lx = -sign * 0.24;
      const ly = -0.38;
      const lz = -1.16;
      const cosS = Math.cos(steerRad);
      const sinS = Math.sin(steerRad);
      const wx = sign * 6.72 + (lx * cosS + lz * sinS);
      const wy = AXLE_Y + compU + ly;
      const wz = FRONT_AXLE_Z + (-lx * sinS + lz * cosS);
      TMP_P_OUT.set(wx, wy, wz);

      TMP_DIR.subVectors(TMP_P_OUT, TMP_P_IN);
      const dist = Math.max(0.2, TMP_DIR.length());
      TMP_DIR.divideScalar(dist);
      TMP_QUAT.setFromUnitVectors(UP_AXIS, TMP_DIR);

      tieGrp.position.copy(TMP_P_IN);
      tieGrp.quaternion.copy(TMP_QUAT);
      shaftGrp.scale.set(1, dist, 1);
      sleeveGrp.position.set(0, dist * 0.54, 0);

      outerEndGrp.position.copy(TMP_P_OUT);
      outerEndGrp.rotation.set(0, steerRad, 0);
    };

    updateTieRodSide(
      1,
      innerXLeft,
      flCompU,
      steerL,
      frontTieRodLRef.current,
      frontTieShaftLRef.current,
      frontTieSleeveLRef.current,
      outerTieEndLRef.current
    );
    updateTieRodSide(
      -1,
      innerXRight,
      frCompU,
      steerR,
      frontTieRodRRef.current,
      frontTieShaftRRef.current,
      frontTieSleeveRRef.current,
      outerTieEndRRef.current
    );

    // 2. Rear Double-Wishbone IRS Asymmetric Roll & Heave Articulation
    if (rearLowerLRef.current) rearLowerLRef.current.rotation.z = Math.atan2(rlCompU, 3.15);
    if (rearLowerRRef.current) rearLowerRRef.current.rotation.z = -Math.atan2(rrCompU, 3.15);
    if (rearUpperLRef.current) rearUpperLRef.current.rotation.z = Math.atan2(rlCompU, 2.75);
    if (rearUpperRRef.current) rearUpperRRef.current.rotation.z = -Math.atan2(rrCompU, 2.75);
    if (rearToeLRef.current) rearToeLRef.current.rotation.z = Math.atan2(rlCompU, 3.15);
    if (rearToeRRef.current) rearToeRRef.current.rotation.z = -Math.atan2(rrCompU, 3.15);
    if (rearTrailLRef.current) rearTrailLRef.current.rotation.x = Math.atan2(rlCompU, 4.25);
    if (rearTrailRRef.current) rearTrailRRef.current.rotation.x = Math.atan2(rrCompU, 4.25);

    const rlAlongShock = rlCompU / Math.cos(REAR_SHOCK_TILT_RAD);
    const rrAlongShock = rrCompU / Math.cos(REAR_SHOCK_TILT_RAD);
    if (rearSpringLRef.current) {
      rearSpringLRef.current.scale.y = Math.max(0.42, Math.min(1.52, (2.15 - rlAlongShock) / 2.15));
    }
    if (rearSpringRRef.current) {
      rearSpringRRef.current.scale.y = Math.max(0.42, Math.min(1.52, (2.15 - rrAlongShock) / 2.15));
    }
    if (rearShockLowerLRef.current) rearShockLowerLRef.current.position.y = -2.52 + rlAlongShock;
    if (rearShockLowerRRef.current) rearShockLowerRRef.current.position.y = -2.52 + rrAlongShock;

    if (rearHubLRef.current) rearHubLRef.current.position.y = AXLE_Y + rlCompU;
    if (rearHubRRef.current) rearHubRRef.current.position.y = AXLE_Y + rrCompU;
    if (rearWheelPosLRef.current) rearWheelPosLRef.current.position.y = AXLE_Y + rlCompU;
    if (rearWheelPosRRef.current) rearWheelPosRRef.current.position.y = AXLE_Y + rrCompU;

    if (rearLeftWheelRef.current) rearLeftWheelRef.current.rotation.x = wheelAngle;
    if (rearRightWheelRef.current) rearRightWheelRef.current.rotation.x = wheelAngle;
  });

  if (!showDrivetrain) return null;

  const renderRearGhostWheel = (
    side: 'left' | 'right',
    posRef: React.RefObject<THREE.Group>,
    spinRef: React.RefObject<THREE.Group>
  ) => {
    const pos = side === 'left' ? POS.leftRearWheel : POS.rightRearWheel;
    const inwardSign = side === 'left' ? -1 : 1;

    return (
      <group ref={posRef} position={pos}>
        <WireMesh
          geometry={geos.rearBrakeCaliper}
          position={[inwardSign * 0.42, 0, 0]}
          rotation={[0.42, 0, 0]}
          edgeColor="#f87171"
          fillColor="#991b1b"
          fillOpacity={0.76}
          clippingPlanes={clippingPlanes}
        />
        <group ref={spinRef}>
          <WireMesh
            geometry={geos.contouredTire}
            edgeColor={solidWheel ? '#1e293b' : '#64748b'}
            fillColor={solidWheel ? '#161b22' : '#0f172a'}
            fillOpacity={solidWheel ? 0.98 : 0.22}
            edgeOpacity={solidWheel ? 0.14 : 0.18}
            thresholdAngle={36}
            selected={selectedPartId === 'rear_suspension_wheels'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.mergedTreadRing}
            edgeColor={solidWheel ? '#27303f' : activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#38bdf8'}
            fillColor={solidWheel ? '#1f2630' : activeGear === -1 ? '#7f1d1d' : '#1e3a5f'}
            fillOpacity={solidWheel ? 0.85 : 0.34}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.rimBarrel} edgeColor="#94a3b8" fillColor={solidWheel ? '#64748b' : '#334155'} fillOpacity={solidWheel ? 0.92 : 0.28} thresholdAngle={34} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.rimFace} position={[-inwardSign * 0.62, 0, 0]} edgeColor="#f1f5f9" fillColor={solidWheel ? '#cbd5e1' : '#94a3b8'} fillOpacity={solidWheel ? 0.96 : 0.58} thresholdAngle={28} selected={selectedPartId === 'rear_suspension_wheels'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.wheelHub} position={[-inwardSign * 0.36, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#f8fafc" fillColor={solidWheel ? '#94a3b8' : '#64748b'} fillOpacity={solidWheel ? 0.94 : 0.62} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.mergedLugNuts} position={[-inwardSign * 0.76, 0, 0]} edgeColor="#f8fafc" fillColor="#e2e8f0" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.rearBrakeDisc} position={[inwardSign * 0.42, 0, 0]} edgeColor="#cbd5e1" fillColor="#64748b" fillOpacity={solidWheel ? 0.88 : 0.5} tempC={brakeRotorTempC} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.rearDrumHat} position={[inwardSign * 0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fbbf24" fillColor="#78350f" fillOpacity={solidWheel ? 0.86 : 0.52} tempC={brakeRotorTempC * 0.85} clippingPlanes={clippingPlanes} />
        </group>
      </group>
    );
  };

  return (
    <group>
      {/* =====================================================================
          1. FRONT BOX-SECTION H-SUBFRAME (BOLTED TO FRONT LONJERONS!), STAMPED L-ARMS,
             EXACT TOP-ANCHORED MACPHERSON STRUTS (BOLTED INTO STRUT TOWERS!) & SWAY BAR
         ===================================================================== */}
      <PartGroup partId="front_suspension_subframe" badgeOffset={[0, -2.35, -0.85]}>
        {/* Box-Section Front Steel Subframe H-Frame + Center Longitudinal Engine-Torque Spine */}
        <WireMesh geometry={geos.frontSubFrontBeam} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.76} selected={selectedPartId === 'front_suspension_subframe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.frontSubRearBeam} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.76} selected={selectedPartId === 'front_suspension_subframe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.frontSubSideLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.76} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.frontSubSideRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.76} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.frontSubCenterSpine} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.82} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />

        {/* 4 Vertical Subframe Mounting Columns & Rubber Bushings bolting FLUSH UP into Front Lonjerons (X=±4.92)! */}
        {([-1, 1] as const).map((sign) => (
          <group key={`fsm-${sign}`}>
            {/* Front Column: Subframe Y=-1.85 -> Lonjeron Bottom Y=+0.25 at Z=+1.85 */}
            <WireMesh geometry={geos.frontSubMountTowerFwd} position={[sign * 4.92, -0.78, 1.85]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.subframeBushing} position={[sign * 4.92, 0.18, 1.85]} edgeColor="#f59e0b" fillColor="#451a03" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
            {/* Rear Column: Subframe Y=-1.85 -> Lonjeron Bottom Y=-0.05 at Z=-2.25 */}
            <WireMesh geometry={geos.frontSubMountTowerRear} position={[sign * 4.92, -0.9, -2.25]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.subframeBushing} position={[sign * 4.92, -0.05, -2.25]} edgeColor="#f59e0b" fillColor="#451a03" fillOpacity={0.88} clippingPlanes={clippingPlanes} />

            {/* Welded Double-Shear Subframe Clevis Brackets holding Front & Rear LCA Bushings! */}
            <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 3.85, -1.48, FRONT_AXLE_Z + 0.82]} rotation={[0, Math.PI / 2, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 4.02, -1.48, FRONT_AXLE_Z - 1.28]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />

            {/* Steering Rack Clamping Saddles bolted to Rear Subframe Crossmember */}
            <WireMesh geometry={geos.rackClampSaddle} position={[sign * 2.55, -1.46, -2.05]} edgeColor="#fbbf24" fillColor="#334155" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
          </group>
        ))}

        {/* Front Anti-Roll Stabilizer Bar + 2 Subframe Rubber D-Bushings */}
        <WireMesh geometry={geos.frontSwayBar} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.78} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <WireMesh key={`fdb-${sign}`} geometry={geos.swayDBushing} position={[sign * 3.15, -1.62, FRONT_AXLE_Z - 1.38]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
        ))}

        {/* Left (+X) & Right (-X) Front Stamped L-Arms, Knuckles & Exact Top-Anchored MacPherson Struts */}
        {([-1, 1] as const).map((sign) => {
          const isLeft = sign === 1;
          const lcaRef = isLeft ? frontLcaLRef : frontLcaRRef;
          const knuckleRef = isLeft ? frontKnuckleLRef : frontKnuckleRRef;
          const springRef = isLeft ? frontSpringLRef : frontSpringRRef;
          const damperRef = isLeft ? frontDamperLRef : frontDamperRRef;

          return (
            <group key={sign}>
              {/* Stamped L-Shaped Lower Control Arm pivoting directly inside Subframe Clevises (X=±3.85) */}
              <group ref={lcaRef} position={[sign * 3.82, -1.48, FRONT_AXLE_Z]}>
                <WireMesh geometry={isLeft ? geos.frontLcaLeft : geos.frontLcaRight} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.8} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.lcaFrontBushing} position={[0, 0, 0.82]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.lcaRearComplianceBushing} position={[sign * 0.22, 0, -1.28]} edgeColor="#fb923c" fillColor="#7c2d12" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                {/* Outer Lower Ball Joint ("Şarovoy") seating directly into Steering Knuckle Lower Socket */}
                <WireMesh geometry={geos.ballJointStud} position={[sign * 2.92, 0.14, 0]} edgeColor="#fde047" fillColor="#0f172a" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
              </group>

              {/* Cast-Iron Steering Knuckle ("Kulak") + Forged Rear Steering Arm + 2-Bolt MacPherson Clevis + ABS Sensor (Pivots ±36.5° around Y!) */}
              <group ref={knuckleRef} position={[sign * 6.72, AXLE_Y, FRONT_AXLE_Z]}>
                <WireMesh geometry={isLeft ? geos.steeringKnuckleLeft : geos.steeringKnuckleRight} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.76} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={isLeft ? geos.steeringArmLeft : geos.steeringArmRight} edgeColor="#fde047" fillColor="#334155" fillOpacity={0.86} selected={selectedPartId === 'steering_system' || selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.strutClevisBolt} position={[-sign * 0.1, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.strutClevisBolt} position={[-sign * 0.1, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.absWheelSensor} position={[-sign * 0.18, 0.28, -0.34]} rotation={[0.55, 0, 0]} edgeColor="#22d3ee" fillColor="#083344" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
              </group>

              {/* EXACT TOP-ANCHORED MacPherson Strut bolted FLUSH into Steel Strut Tower Dome [±5.92, 3.88, -0.55]! */}
              <group position={[sign * FRONT_STRUT_TOP_X, FRONT_STRUT_TOP_Y, FRONT_AXLE_Z]} rotation={[0, 0, sign * FRONT_STRUT_TILT_RAD]}>
                {/* Strut Top Mount + 3 Gold Studs & Center Nut protruding visibly THROUGH the Steel Strut Tower Dome! */}
                <WireMesh geometry={geos.strutTopMount} position={[0, -0.05, 0]} edgeColor="#e2e8f0" fillColor="#1e293b" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.strutCenterNut} position={[0, 0.16, 0]} edgeColor="#f8fafc" fillColor="#cbd5e1" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                {[0, 1, 2].map((si) => {
                  const a = (si / 3) * Math.PI * 2;
                  return (
                    <WireMesh key={si} geometry={geos.strutTopStud} position={[Math.cos(a) * 0.42, 0.12, Math.sin(a) * 0.42]} edgeColor="#fde047" fillColor="#ca8a04" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
                  );
                })}
                {/* Upper Spring Seat + Chrome Piston Rod + Yellow Bump Stop */}
                <WireMesh geometry={geos.macPhersonSpringPerch} position={[0, -0.18, 0]} rotation={[Math.PI, 0, 0]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.macPhersonPistonRod} position={[0, -1.25, 0]} edgeColor="#f8fafc" fillColor="#e2e8f0" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.macPhersonBumpStop} position={[0, -0.56, 0]} edgeColor="#fde047" fillColor="#ca8a04" fillOpacity={0.88} clippingPlanes={clippingPlanes} />

                {/* Live Compressing 6.5-Turn Progressive Helical Coil Spring (Y = -0.18 .. -2.16) */}
                <group ref={springRef} position={[0, -0.18, 0]}>
                  <WireMesh geometry={geos.macPhersonSpring} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.86} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
                </group>

                {/* Sliding Lower MacPherson Damper Body (spans Y=-1.92 .. -3.60 -> 0.00 mm closure to Knuckle Clevis!) */}
                <group ref={damperRef} position={[0, -2.76, 0]}>
                  <WireMesh geometry={geos.macPhersonLowerTube} edgeColor="#94a3b8" fillColor="#0f172a" fillOpacity={0.84} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.macPhersonSpringPerch} position={[0, 0.6, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
                  {/* Welded Lower Knuckle Clamp Clevis */}
                  <WireMesh geometry={geos.strutFootClevis} position={[0, -0.82, 0]} rotation={[0, Math.PI / 2, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                  {/* Vertical Ball-Joint Stabilizer Drop Link ("Stoyka") reaching cleanly down to Sway Bar Tip! */}
                  <WireMesh geometry={geos.swayEndLinkRod} position={[-sign * 0.34, -0.88, -0.14]} rotation={[0, 0, -sign * FRONT_STRUT_TILT_RAD]} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.swayEndLinkJoint} position={[-sign * 0.28, 0.25, -0.14]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.swayEndLinkJoint} position={[-sign * 0.42, -2.02, -0.14]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                </group>
              </group>
            </group>
          );
        })}
      </PartGroup>

      {/* =====================================================================
          2. COMPLETE LIVE HYDRAULIC STEERING SYSTEM (3-SPOKE AVENSIS WHEEL, ROTATING SHAFTS,
             CARDAN U-JOINTS, PINION GEAR, TRANSLATING TOOTHED RACK, ACCORDION BOOTS & TIE RODS!)
         ===================================================================== */}
      <PartGroup partId="steering_system" badgeOffset={[3.25, -0.15, -2.05]}>
        {/* Translucent Hydraulic Rack Cylinder Housing (reveals translating toothed chrome rack bar & pinion gear mesh inside!) */}
        <WireMesh geometry={geos.rackHousing} position={[0, -1.16, -2.05]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fbbf24" fillColor="#451a03" fillOpacity={0.34} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        {/* Twin Rigid Hydraulic Assist Cylinder Transfer Tubes along Rack Body */}
        <WireMesh geometry={geos.rackTransferLine1} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.86} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rackTransferLine2} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.86} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />

        {/* Translating Toothed Chrome Steel Rack Bar (slides ±68 mm left/right with inner tie-rod ball-joint cups!) */}
        <group ref={rackBarSlideRef} position={[0, -1.16, -2.05]}>
          <WireMesh geometry={geos.toothedRackBar} edgeColor="#f8fafc" fillColor="#94a3b8" fillOpacity={0.9} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
        </group>

        {/* Rotary Hydraulic Control Valve Tower + Spinning Helical Pinion Gear meshing into Rack Teeth */}
        <WireMesh geometry={geos.pinionHousing} position={PINION_VALVE_POS} rotation={[0.28, 0, 0]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.5} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <group position={PINION_STUB_SEG.mid} rotation={PINION_STUB_SEG.rot}>
          <group ref={pinionSpinRef}>
            <WireMesh geometry={geos.pinionStubShaft} edgeColor="#e2e8f0" fillColor="#64748b" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.pinionHelicalGear} position={[0, -PINION_STUB_SEG.len * 0.45, 0]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.9} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        </group>

        {/* Lower & Upper Rotating Forged Cardan Universal Joints (U-Joints) + Intermediate Telescopic Shaft + Firewall Boot */}
        <group position={LOWER_UJOINT_POS} rotation={INTERM_COL_SEG.rot}>
          <group ref={lowerUJointSpinRef}>
            <WireMesh geometry={geos.cardanUJoint} edgeColor="#fde047" fillColor="#475569" fillOpacity={0.9} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        </group>
        <group position={INTERM_COL_SEG.mid} rotation={INTERM_COL_SEG.rot}>
          <group ref={intermShaftSpinRef}>
            <WireMesh geometry={geos.intermColShaft} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.84} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        </group>
        <WireMesh geometry={geos.firewallColumnBoot} position={[3.32, 1.38, -3.35]} rotation={[0.68, 0, 0]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />

        <group position={UPPER_UJOINT_POS} rotation={UPPER_COL_SEG.rot}>
          <group ref={upperUJointSpinRef}>
            <WireMesh geometry={geos.cardanUJoint} edgeColor="#fde047" fillColor="#475569" fillOpacity={0.9} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        </group>

        {/* Upper Column Outer Jacket Tube + Spinning Inner Steering Shaft */}
        <group position={UPPER_COL_SEG.mid} rotation={UPPER_COL_SEG.rot}>
          <WireMesh geometry={geos.upperColOuterTube} position={[0, UPPER_COL_SEG.len * 0.14, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.42} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <group ref={upperShaftSpinRef}>
            <WireMesh geometry={geos.upperColShaft} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.86} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        </group>

        {/* Stationary Steering Column Shroud, Right Ignition Key Cylinder & Left/Right Turn-Signal/Wiper Stalks */}
        <group position={[3.38, 4.95, -7.42]} rotation={[0.42, 0, 0]}>
          <WireMesh geometry={geos.columnClamshell} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.ignitionKeyBarrel} position={[-0.36, -0.04, 0.08]} rotation={[0, 0, Math.PI / 2]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.columnStalk} position={[0.58, 0.12, -0.18]} rotation={[0, 0, -1.32]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.columnStalk} position={[-0.58, 0.12, -0.18]} rotation={[0, 0, 1.32]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>

        {/* Live Rotating (±540°) 3-Spoke 2007 Toyota Avensis T25 Steering Wheel + SRS Airbag Hub + Chrome Badge + Cruise Stalk */}
        <group position={WHEEL_HUB_POS} rotation={[0.42, 0, 0]}>
          <group ref={steeringWheelSpinRef}>
            <WireMesh geometry={geos.steeringWheelRim} edgeColor="#cbd5e1" fillColor="#0f172a" fillOpacity={0.72} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.steeringCenterStripe} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.95} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.steeringWheelCore} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.68} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.steeringBadgeOuter} position={[0, 0.04, -0.11]} edgeColor="#f8fafc" fillColor="#e2e8f0" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
            {/* Iconic Toyota Lower-Right Cruise Control Mini-Stalk rotating with the wheel! */}
            <WireMesh geometry={geos.columnStalk} position={[-0.52, -0.34, 0.14]} rotation={[0, 0, 1.95]} scale={[0.75, 0.58, 0.75]} edgeColor="#4ade80" fillColor="#14532d" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
          </group>
        </group>

        {/* Left & Right Stretching/Compressing Accordion Rack Boots + 0.00 mm Vector-Locked Tie-Rods + Outer Ball Joints */}
        <group ref={rackBootLRef} position={[4.0, -1.16, -2.05]}>
          <WireMesh geometry={geos.rackBoot} rotation={[0, 0, Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>
        <group ref={rackBootRRef} position={[-4.0, -1.16, -2.05]}>
          <WireMesh geometry={geos.rackBoot} rotation={[0, 0, -Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
        </group>

        {([-1, 1] as const).map((sign) => {
          const isLeft = sign === 1;
          const tieRef = isLeft ? frontTieRodLRef : frontTieRodRRef;
          const shaftRef = isLeft ? frontTieShaftLRef : frontTieShaftRRef;
          const sleeveRef = isLeft ? frontTieSleeveLRef : frontTieSleeveRRef;
          const outerRef = isLeft ? outerTieEndLRef : outerTieEndRRef;
          return (
            <React.Fragment key={`tr-${sign}`}>
              <group ref={tieRef}>
                <group ref={shaftRef}>
                  <WireMesh geometry={geos.tieRodBar} edgeColor="#fde047" fillColor="#475569" fillOpacity={0.86} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
                </group>
                <group ref={sleeveRef}>
                  <WireMesh geometry={geos.tieRodTurnbuckle} edgeColor="#fbbf24" fillColor="#a16207" fillOpacity={0.92} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
                </group>
              </group>
              <group ref={outerRef}>
                <WireMesh geometry={geos.tieRodEndBody} position={[0, -0.14, 0]} edgeColor="#f8fafc" fillColor="#334155" fillOpacity={0.9} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.tieRodDustBoot} position={[0, -0.03, 0]} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.tieRodEndStud} position={[0, 0.06, 0]} edgeColor="#fde047" fillColor="#ca8a04" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
              </group>
            </React.Fragment>
          );
        })}

        {/* Hydraulic PAS Vane Pump High-Pressure Supply Line & Low-Pressure Reservoir Return Line */}
        <WireMesh geometry={geos.pasPressureLine} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.68} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.pasReturnLine} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.48} clippingPlanes={clippingPlanes} />

        {(show3DBadges || selectedPartId === 'steering_system') && !activeMicroCutaway && (
          <Steering3DBadge />
        )}
      </PartGroup>

      {/* =====================================================================
          3. TRUE BOX-SECTION REAR SUBFRAME (BOLTED TO REAR LONJERON DROP BOSSES!)
             & EXACT 4-LINK DOUBLE-WISHBONE IRS (0.00mm CLOSURE TO SPRING DOMES, SHOCK TOWERS & TRAILING POCKETS!)
         ===================================================================== */}
      <PartGroup partId="rear_suspension_wheels" badgeOffset={[0, 1.85, REAR_AXLE_Z]}>
        {/* Box-Section Rear Steel Subframe Crossbeams + Sculpted Side Clevis Bridges */}
        <WireMesh geometry={geos.rearSubFrontBeam} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.78} selected={selectedPartId === 'rear_suspension_wheels'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearSubRearBeam} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.78} selected={selectedPartId === 'rear_suspension_wheels'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearSubSideLeft} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.8} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearSubSideRight} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.8} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />

        {/* 4 Large Rubber Rear Subframe Isolator Bushings mating FLUSH to the 4 Unibody Rear Lonjeron Drop Columns! */}
        {([
          [-4.15, -0.82, REAR_AXLE_Z + 1.48],
          [4.15, -0.82, REAR_AXLE_Z + 1.48],
          [-4.15, -0.82, REAR_AXLE_Z - 1.48],
          [4.15, -0.82, REAR_AXLE_Z - 1.48],
        ] as Array<[number, number, number]>).map((p, idx) => (
          <WireMesh key={`rsb-${idx}`} geometry={geos.subframeBushing} position={p} edgeColor="#f59e0b" fillColor="#451a03" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
        ))}

        {/* Rear Anti-Roll Sway Bar + Subframe D-Bushings */}
        <WireMesh geometry={geos.rearSwayBar} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <WireMesh key={`rdb-${sign}`} geometry={geos.swayDBushing} position={[sign * 3.1, -1.24, REAR_AXLE_Z + 1.52]} edgeColor="#fbbf24" fillColor="#1e293b" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
        ))}

        {/* Twin Parking-Brake Cables */}
        <WireMesh geometry={geos.handbrakeLeft} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.64} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.handbrakeRight} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.64} clippingPlanes={clippingPlanes} />

        {/* Left (+X) & Right (-X) Complete 4-Link Double-Wishbone IRS */}
        {([-1, 1] as const).map((sign) => {
          const isLeft = sign === 1;
          const lowerRef = isLeft ? rearLowerLRef : rearLowerRRef;
          const upperRef = isLeft ? rearUpperLRef : rearUpperRRef;
          const toeRef = isLeft ? rearToeLRef : rearToeRRef;
          const trailRef = isLeft ? rearTrailLRef : rearTrailRRef;
          const springRef = isLeft ? rearSpringLRef : rearSpringRRef;
          const shockRef = isLeft ? rearShockLowerLRef : rearShockLowerRRef;
          const hubRef = isLeft ? rearHubLRef : rearHubRRef;

          return (
            <group key={sign}>
              {/* Welded Subframe Clevis Brackets for all 3 Rear Lateral Arms (including twin wide U-arm upper ears)! */}
              <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 3.68, -1.12, REAR_AXLE_Z]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 3.72, -1.02, REAR_AXLE_Z - 0.9]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 3.92, 0.18, REAR_AXLE_Z + 0.88]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 3.92, 0.18, REAR_AXLE_Z - 0.88]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />

              {/* 3A. Photo-Verified Straight Tapered Lower Transverse Arm + Eccentric Camber Bolt + Shock Lower Clevis! */}
              <group ref={lowerRef} position={[sign * 3.68, -1.12, REAR_AXLE_Z]}>
                <WireMesh geometry={isLeft ? geos.rearLowerArmLeft : geos.rearLowerArmRight} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.82} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.eccentricCamBolt} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
                {/* Welded Double-Shear Clevis Pocket on outer arm holding Coaxial Rear Coil-Over Shock Eye (X=±6.14)! */}
                <WireMesh geometry={geos.lcaClevisBracket} position={[sign * 2.46, 0.08, 0]} rotation={[Math.PI, 0, 0]} edgeColor="#fde047" fillColor="#334155" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
              </group>

              {/* 3B. Photo-Verified Rear Toe-Adjusting Link with Hex Turnbuckle Sleeve & Outer Ball Joint (yt_7lwrEhDm2BQ_1)! */}
              <group ref={toeRef} position={[sign * 3.72, -1.02, REAR_AXLE_Z - 0.9]}>
                <WireMesh geometry={geos.rearToeLinkBar} position={[sign * 1.48, 0.05, 0.12]} rotation={[0, -sign * 0.08, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.86} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.rearToeTurnbuckle} position={[sign * 1.48, 0.05, 0.12]} rotation={[0, -sign * 0.08, Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.rearToeBallJoint} position={[sign * 2.92, 0.09, 0.24]} edgeColor="#e2e8f0" fillColor="#1e293b" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.eccentricCamBolt} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
              </group>

              {/* 3C. Photo-Verified Wide U-Shaped Upper Camber Wishbone straddling AROUND Coaxial Coil-Over (yt_eYfNpWpvAQA_1)! */}
              <group ref={upperRef} position={[sign * 3.92, 0.18, REAR_AXLE_Z]}>
                <WireMesh geometry={isLeft ? geos.rearUpperArmLeft : geos.rearUpperArmRight} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.82} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
              </group>

              {/* 3D. Forward Longitudinal Trailing Arm seated FLUSH inside Unibody Trailing-Arm Steel Pocket [±6.55, -0.62, -23.27]! */}
              <group ref={trailRef} position={[sign * 6.55, -0.62, REAR_AXLE_Z + 4.28]}>
                <WireMesh geometry={geos.rearTrailingArm} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.84} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.lcaFrontBushing} position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fb923c" fillColor="#7c2d12" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
              </group>

              {/* 3E/3F. PHOTO-VERIFIED COAXIAL REAR COIL-OVER SHOCK + 7.5-TURN HELICAL SPRING ASSEMBLY!
                  Top bolted FLUSH inside Unibody Wheelhouse Tower [±5.65, 2.38, REAR_AXLE_Z], passes straight through the U-shaped Upper Wishbone,
                  and Bottom Eye bolts FLUSH into Lower Control Arm Clevis [±6.14, -1.04, REAR_AXLE_Z]! */}
              <group position={[sign * REAR_SHOCK_TOP_X, REAR_SHOCK_TOP_Y, REAR_SHOCK_Z]} rotation={[0, 0, sign * REAR_SHOCK_TILT_RAD]}>
                {/* Top Hat Mount + Ribbed Rubber Isolator + Center Top Nut */}
                <WireMesh geometry={geos.rearSpringPad} position={[0, -0.06, 0]} edgeColor="#f59e0b" fillColor="#0f172a" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.strutCenterNut} position={[0, 0.44, 0]} edgeColor="#fde047" fillColor="#ca8a04" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
                {/* Chrome Piston Rod + Ribbed Dust Boot inside Coaxial Spring */}
                <WireMesh geometry={geos.rearShockUpperRod} position={[0, -1.02, 0]} edgeColor="#f8fafc" fillColor="#e2e8f0" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.rearShockDustBoot} position={[0, -0.68, 0]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.78} clippingPlanes={clippingPlanes} />

                {/* Coaxial 7.5-Turn Helical Rear Coil Spring (live compressing around the shock absorber!) */}
                <group ref={springRef} position={[0, -0.12, 0]}>
                  <WireMesh geometry={geos.rearCoilSpring} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.86} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                </group>

                {/* Sliding Lower Gas Damper Body + Welded Lower Spring Perch + Lower Mounting Eye */}
                <group ref={shockRef} position={[0, -2.52, 0]}>
                  <WireMesh geometry={geos.rearShockLowerTube} edgeColor="#94a3b8" fillColor="#0f172a" fillOpacity={0.86} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.rearShockLowerPerch} position={[0, 0.25, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
                  <WireMesh geometry={geos.rearShockEye} position={[0, -0.92, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
                </group>
              </group>

              {/* Vertical Dual-Ball-Joint Rear Sway Bar Drop Link ("Stoyka", matches yt_7lwrEhDm2BQ_1!) */}
              <WireMesh geometry={geos.rearEndLinkRod} position={[sign * 5.95, -1.12, REAR_AXLE_Z + 0.52]} rotation={[0.45, 0, 0]} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.swayEndLinkJoint} position={[sign * 5.95, -1.16, REAR_AXLE_Z + 0.65]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.swayEndLinkJoint} position={[sign * 5.95, -1.08, REAR_AXLE_Z + 0.24]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.92} clippingPlanes={clippingPlanes} />

              {/* 3G. Sculpted Rear Hub Carrier ("Sapfa") + Sealed FWD Bearing Unit + Rear ABS Sensor */}
              <group ref={hubRef} position={[sign * 6.72, AXLE_Y, REAR_AXLE_Z]}>
                <WireMesh geometry={geos.rearHubCarrier} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.78} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.rearSealedBearing} position={[sign * 0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#f8fafc" fillColor="#334155" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.absWheelSensor} position={[-sign * 0.16, 0.25, -0.25]} rotation={[0.5, 0, 0]} edgeColor="#22d3ee" fillColor="#083344" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          );
        })}

        {showGhostWheels && (
          <>
            {renderRearGhostWheel('left', rearWheelPosLRef, rearLeftWheelRef)}
            {renderRearGhostWheel('right', rearWheelPosRRef, rearRightWheelRef)}
          </>
        )}

        {show3DBadges && !activeMicroCutaway && (
          <Html position={[0, 1.05, REAR_AXLE_Z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            <div style={{ background: 'rgba(11, 19, 32, 0.94)', border: '1px solid #38bdf8', color: '#bae6fd', padding: '2px 8px', borderRadius: '5px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              FWD Arxa • Diferensial/Kardan yoxdur (Sərbəst IRS)
            </div>
          </Html>
        )}
      </PartGroup>

      {/* =====================================================================
          4. MASTER CYLINDER, ABS/VSC HYDRAULIC ACTUATOR BLOCK & 4-WHEEL BRAKE LINES
         ===================================================================== */}
      <PartGroup partId="hydraulic_brake_system" badgeOffset={[POS.absHydraulicBlock[0], POS.absHydraulicBlock[1] + 0.65, POS.absHydraulicBlock[2]]}>
        <WireMesh geometry={geos.masterCylinder} position={[POS.brakeBooster[0], POS.brakeBooster[1], POS.brakeBooster[2] + 0.45]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#f87171" fillColor="#7f1d1d" fillOpacity={0.72} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <group position={POS.absHydraulicBlock}>
          <WireMesh geometry={geos.absBlockBody} edgeColor="#ef4444" fillColor="#7f1d1d" fillOpacity={0.65} selected={selectedPartId === 'hydraulic_brake_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.absMotorCan} position={[0, 0, -0.52]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.7} clippingPlanes={clippingPlanes} />
        </group>
        <WireMesh geometry={geos.brakeLineFL} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineFR} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineRL} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineRR} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
});
