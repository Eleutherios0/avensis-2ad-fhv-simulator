import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { FRONT_AXLE_Z, POS, REAR_AXLE_Z } from '../data/dimensions';
import {
  createDoubleShearClevisGeometry,
  createFirewallBulkheadGeometry,
  createRearTrunkFloorGeometry,
  createRoundedBoxGeometry,
  createSpringCupDomeGeometry,
  createStampedFloorpanGeometry,
  createStrutTowerDomeGeometry,
  createSweptBoxRailGeometry,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface UnibodyChassisSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * True 1:100mm Scale Toyota Avensis T25 (ADT251) Body-in-White (BIW) Structural Unibody Chassis (NO Cabin Interior!):
 * Visually answers "what does EVERY mechanical component physically bolt onto?":
 * 1. FRONT UNIBODY CAGE (`unibody_front_frame`):
 *    - Front Crash Beam + Crush Cans + Radiator Core Support ("Televizor")
 *    - Left & Right Box-Section Front Lonjerons (X = ±4.92) sweeping down under Firewall into Underbody Floor Rails
 *    - Sculpted Left & Right Front MacPherson Strut Shock Towers ("Stakanlar") seated EXACTLY over Strut Top Mounts (X=±5.92, Y=3.88, Z=-0.55)
 *    - Upper Fender Apron Rails + Diagonal Strut-Tower Gussets + Welded Engine/Gearbox Mount Pedestals
 *    - Stamped Steel Firewall / Engine-Bay Bulkhead (Z = -3.35) with DPNR Tunnel Arch + Upper Cowl Plenum Beam
 * 2. UNDERBODY FLOORPAN, EXHAUST TUNNEL & ROCKER SILLS (`unibody_floor_sills`):
 *    - Stamped Main Floorpan (Z = -3.4 .. -20.6) with Raised Central Exhaust/Cable Tunnel
 *    - Left & Right Heavy Box-Section Rocker Sills ("Poroqlar" X = ±7.85) + Pinch Welds + 4 Jacking Pads
 *    - 3 Transverse Floor Crossmembers + Rear Seat Step-Up Heelboard (Z = -20.6)
 *    - Outrigger Torque-Box Braces + Welded Double-Shear Rear Trailing-Arm Pockets (X=±6.55, Y=-0.62, Z=-23.27)
 * 3. REAR UNIBODY STRUCTURE, SPRING DOMES, SHOCK TOWERS & SPARE WELL (`unibody_rear_structure`):
 *    - Left & Right Swept Rear Lonjerons (X = ±4.55) arching over 60L Tank & Rear Double-Wishbone IRS
 *    - 4 Rear Subframe Drop-Boss Mounting Columns bolting into Rear Subframe Bushings (X=±4.15, Z=REAR_AXLE_Z±1.48)
 *    - Welded Rear Upper Coil-Spring Cup Domes (X=±5.25, Y=1.35, Z=-27.37) & Rear Shock Towers (X=±5.88, Y=2.38, Z=-28.08)
 *    - Rear Inner Wheelhouse Arches + Trunk Floor Deck + Circular Spare-Wheel Well ("Zapaska") + Rear Crash Beam
 *    - Twin Steel 60L Fuel Tank Retention Straps + 3 Rubber Exhaust Isolator Hangers
 */
export const UnibodyChassisSubsystem: React.FC<UnibodyChassisSubsystemProps> = React.memo(({
  clippingPlanes,
}) => {
  const showChassisFrame = useSimulatorStore((s) => s.showChassisFrame);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);

  const geos = useMemo(() => {
    // --- 1. FRONT UNIBODY STRUCTURE (CRASH BEAM, RADIATOR SUPPORT, LONJERONS, STRUT TOWERS, FIREWALL) ---
    const frontCrashBeam = createSweptBoxRailGeometry(
      [
        [-6.25, 0.55, 6.85],
        [-3.5, 0.55, 7.28],
        [0.0, 0.55, 7.42],
        [3.5, 0.55, 7.28],
        [6.25, 0.55, 6.85],
      ],
      0.52,
      0.66,
      28,
      0.06
    );
    const frontCrushCan = createRoundedBoxGeometry(0.56, 0.64, 1.38, 0.06);

    // Radiator Core Support ("Televizor") at Z = +5.38
    const radSupportTopBar = createSweptBoxRailGeometry(
      [
        [-5.65, 3.62, 5.25],
        [-2.8, 3.74, 5.42],
        [0.0, 3.78, 5.48],
        [2.8, 3.74, 5.42],
        [5.65, 3.62, 5.25],
      ],
      0.38,
      0.34,
      24,
      0.04
    );
    const radSupportBottomBar = createSweptBoxRailGeometry(
      [
        [-5.15, -1.55, 5.28],
        [0.0, -1.55, 5.38],
        [5.15, -1.55, 5.28],
      ],
      0.38,
      0.36,
      18,
      0.04
    );
    const radSupportSideUpright = createRoundedBoxGeometry(0.34, 5.25, 0.36, 0.04);
    const radSupportCenterPost = createRoundedBoxGeometry(0.24, 5.25, 0.24, 0.04);

    // Continuous Left (+X) & Right (-X) Main Longitudinal Frame Rails (Front Lonjeron -> Floor Rail -> Rear Lonjeron!)
    const makeMainLonjeron = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 4.92, 0.55, 6.25],    // Front crush-can flange
          [sign * 4.92, 0.55, 2.2],     // Front subframe forward mount zone
          [sign * 4.92, 0.55, -0.55],   // Beside Strut Tower & Engine Mount
          [sign * 4.92, 0.22, -2.55],   // Approaching Firewall toe-board
          [sign * 4.55, -1.18, -4.15],  // Diving smoothly under Firewall
          [sign * 4.35, -1.72, -6.4],   // Main underbody floor rail front
          [sign * 4.35, -1.72, -14.5],  // Main underbody floor rail mid
          [sign * 4.35, -1.72, -20.6],  // Rear heelboard kick-up start
          [sign * 4.52, -0.55, -23.2],  // Sweeping up over 60L fuel tank
          [sign * 4.55, 0.72, -25.8],   // Above Rear Subframe Front Mount
          [sign * 4.55, 0.92, -29.2],   // Above Rear Subframe Rear Mount
          [sign * 4.48, 0.92, -35.85],  // Rear Crash Beam flange
        ],
        0.58,
        0.64,
        72,
        0.055
      );
    const mainLonjeronLeft = makeMainLonjeron(1);
    const mainLonjeronRight = makeMainLonjeron(-1);

    // Upper Fender Apron Rails (Radiator Support Top -> Strut Tower Crown -> A-Pillar / Firewall Bulkhead!)
    const makeUpperApronRail = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 5.42, 3.62, 5.25],
          [sign * 6.08, 3.92, 2.45],
          [sign * 6.28, 4.02, FRONT_AXLE_Z],
          [sign * 7.25, 4.42, -3.35],
        ],
        0.34,
        0.38,
        28,
        0.04
      );
    const upperApronLeft = makeUpperApronRail(1);
    const upperApronRight = makeUpperApronRail(-1);

    // Sculpted Front MacPherson Strut Shock Towers ("Stakanlar") + Inner Gusset Webs
    const strutTowerDome = createStrutTowerDomeGeometry();
    const strutTowerGusset = createRoundedBoxGeometry(0.95, 0.34, 0.38, 0.04);
    const firewallBulkhead = createFirewallBulkheadGeometry();
    const cowlPlenumBeam = createSweptBoxRailGeometry(
      [
        [-7.55, 4.78, -3.35],
        [0.0, 4.92, -3.35],
        [7.55, 4.78, -3.35],
      ],
      0.55,
      0.46,
      20,
      0.05
    );
    const frontEngineMountPedestal = createRoundedBoxGeometry(0.68, 0.56, 0.82, 0.06);

    // --- 2. MAIN UNDERBODY FLOORPAN, ROCKER SILLS ("POROQLAR"), CROSSMEMBERS & TRAILING ARM POCKETS ---
    const mainFloorpan = createStampedFloorpanGeometry();

    const makeRockerSill = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 7.72, -1.68, -3.15],
          [sign * 7.82, -1.72, -13.8],
          [sign * 7.72, -1.62, -24.15],
        ],
        0.72,
        0.84,
        28,
        0.07
      );
    const rockerSillLeft = makeRockerSill(1);
    const rockerSillRight = makeRockerSill(-1);
    const jackingPad = createRoundedBoxGeometry(0.28, 0.22, 0.68, 0.03);

    // Outrigger Torque-Box Braces connecting Lonjeron Floor Rails (X=±4.35) to Rocker Sills (X=±7.82)
    const outriggerBeam = createRoundedBoxGeometry(3.45, 0.42, 0.56, 0.05);
    // Transverse Underbody Floor Crossmembers (span X=-7.6..+7.6, stepped cleanly around central tunnel!)
    const floorCrossHalf = createRoundedBoxGeometry(6.15, 0.34, 0.48, 0.04);
    // Rear Seat Step-Up Heelboard Bulkhead (Z = -20.6, lifts floor from Y=-1.42 up to Y=+0.45 ahead of 60L tank!)
    const rearHeelboard = createRoundedBoxGeometry(15.2, 1.92, 0.28, 0.05);
    // Underbody Rear Trailing-Arm Double-Shear Chassis Pocket (EXACT anchor at X=±6.55, Y=-0.62, Z=-23.27!)
    const trailingArmPocket = createDoubleShearClevisGeometry(0.64, 0.68, 0.64);
    const trailingArmGusset = createRoundedBoxGeometry(1.45, 0.38, 0.62, 0.04);

    // --- 3. REAR UNIBODY STRUCTURE (SPRING DOMES, SHOCK TOWERS, WHEELHOUSES, TRUNK FLOOR, SPARE WELL, CRASH BEAM) ---
    const rearSubframeDropBoss = new THREE.CylinderGeometry(0.32, 0.38, 1.56, 16);
    const rearSpringCupDome = createSpringCupDomeGeometry(0.66, 0.42);
    const rearSpringArmBrace = createRoundedBoxGeometry(1.12, 0.38, 0.68, 0.05);
    const rearShockTowerCup = createSpringCupDomeGeometry(0.46, 0.52);

    // Sculpted Rear Inner Wheelhouse Structural Arch connecting Rear Lonjeron -> Coaxial Rear Coil-Over Tower -> Rocker Sill!
    const makeRearWheelhouseArch = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 6.55, -0.45, REAR_AXLE_Z + 4.15],
          [sign * 6.08, 1.55, REAR_AXLE_Z + 2.25],
          [sign * 5.65, 2.52, REAR_AXLE_Z], // Exact Coaxial Rear Coil-Over Tower Top Crown!
          [sign * 6.02, 1.75, REAR_AXLE_Z - 3.15],
          [sign * 5.45, 0.92, REAR_AXLE_Z - 5.2],
        ],
        0.54,
        0.4,
        32,
        0.05
      );
    const rearWheelhouseArchLeft = makeRearWheelhouseArch(1);
    const rearWheelhouseArchRight = makeRearWheelhouseArch(-1);

    // Rear Crossbeams bridging Left & Right Rear Lonjerons (above Rear Subframe & at Rear Trunk)
    const rearUpperCrossbeam = createRoundedBoxGeometry(9.4, 0.42, 0.52, 0.05);
    const rearTrunkFloor = createRearTrunkFloorGeometry();
    // Recessed Circular Spare-Wheel Well Tub ("Zapaska Çuxuru") hanging cleanly under trunk deck
    const spareWheelTubWall = new THREE.CylinderGeometry(2.56, 2.38, 0.92, 32, 1, true);
    const spareWheelTubFloor = new THREE.CylinderGeometry(2.38, 2.38, 0.12, 32);

    const rearCrashBeam = createSweptBoxRailGeometry(
      [
        [-5.95, 0.92, -36.05],
        [-3.2, 0.92, -36.42],
        [0.0, 0.92, -36.55],
        [3.2, 0.92, -36.42],
        [5.95, 0.92, -36.05],
      ],
      0.48,
      0.62,
      26,
      0.06
    );
    const rearCrushCan = createRoundedBoxGeometry(0.52, 0.58, 0.95, 0.05);

    // Twin Steel 60L Saddle Fuel Tank Retention Straps wrapping under Tank (Z = -22.8) up to Heelboard & Rear Crossbeam!
    const makeTankStrap = (xOffset: number) =>
      createSweptBoxRailGeometry(
        [
          [POS.fuelTank[0] + xOffset, 0.18, POS.fuelTank[2] + 1.05],
          [POS.fuelTank[0] + xOffset, -0.78, POS.fuelTank[2] + 0.68],
          [POS.fuelTank[0] + xOffset, -0.82, POS.fuelTank[2] - 0.68],
          [POS.fuelTank[0] + xOffset, 0.18, POS.fuelTank[2] - 1.05],
        ],
        0.14,
        0.045,
        20,
        0.01
      );
    const tankStrapLeft = makeTankStrap(0.82);
    const tankStrapRight = makeTankStrap(-0.82);

    // Rubber Exhaust Isolator Hangers (physically suspending DOC, Resonator & Rear Muffler from chassis!)
    const exhaustHangerRod = new THREE.CylinderGeometry(0.036, 0.036, 0.65, 8);
    const exhaustHangerRubber = createRoundedBoxGeometry(0.18, 0.24, 0.14, 0.04);

    // --- 4. UPPER BIW STRUCTURAL GREENHOUSE & STEEL ROOF SAFETY CAGE (A/B/C/D PILLARS + CANTRAILS + 4 ROOF BOWS) ---
    // Seated 8–12 mm cleanly inside the outer AvensisWagonBody sheet metal so even with Kuzov OFF, the car has a 100% solid steel roof skeleton!
    const makeBiwAPillarAndCantrail = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 7.45, 4.76, -3.35],   // Welded directly to Firewall Cowl Plenum Corner!
          [sign * 7.12, 6.95, -5.85],   // A-pillar mid
          [sign * 6.45, 8.95, -8.35],   // A-pillar upper
          [sign * 5.96, 10.22, -10.55], // Front Windshield Roof Header node
          [sign * 5.96, 10.56, -14.2],  // Above Front Door / B-pillar
          [sign * 5.94, 10.64, -19.6],  // Roof Cantrail peak
          [sign * 5.86, 10.54, -25.2],  // Above C-pillar
          [sign * 5.64, 10.28, -30.6],  // Above Quarter Window
          [sign * 5.36, 9.96, -34.35],  // Rear Tailgate D-Pillar Header node!
        ],
        0.32,
        0.34,
        44,
        0.04
      );
    const biwCantrailLeft = makeBiwAPillarAndCantrail(1);
    const biwCantrailRight = makeBiwAPillarAndCantrail(-1);

    const biwFrontRoofHeader = createSweptBoxRailGeometry(
      [
        [-5.96, 10.22, -10.55],
        [-3.0, 10.46, -10.42],
        [0.0, 10.55, -10.36],
        [3.0, 10.46, -10.42],
        [5.96, 10.22, -10.55],
      ],
      0.34,
      0.26,
      20,
      0.04
    );

    const biwRearRoofHeader = createSweptBoxRailGeometry(
      [
        [-5.36, 9.96, -34.35],
        [-2.7, 10.18, -34.48],
        [0.0, 10.26, -34.52],
        [2.7, 10.18, -34.48],
        [5.36, 9.96, -34.35],
      ],
      0.38,
      0.3,
      20,
      0.04
    );

    // 4 Stamped Transverse Crowned Steel Roof Bows welding Left & Right Roof Cantrails together!
    const roofBowSpecs: Array<{ z: number; ySide: number; wSide: number }> = [
      { z: -14.8, ySide: 10.56, wSide: 5.95 },
      { z: -19.8, ySide: 10.64, wSide: 5.93 },
      { z: -24.8, ySide: 10.54, wSide: 5.86 },
      { z: -29.8, ySide: 10.32, wSide: 5.68 },
    ];
    const biwRoofBows = roofBowSpecs.map(({ z, ySide, wSide }) =>
      createSweptBoxRailGeometry(
        [
          [-wSide, ySide, z],
          [-wSide * 0.5, ySide + 0.24, z],
          [0.0, ySide + 0.32, z],
          [wSide * 0.5, ySide + 0.24, z],
          [wSide, ySide, z],
        ],
        0.28,
        0.18,
        18,
        0.03
      )
    );

    // Center Longitudinal Roof Stiffener Spine tying all 4 Roof Bows & Front/Rear Headers into a rigid torsion grid
    const biwRoofCenterSpine = createSweptBoxRailGeometry(
      [
        [0.0, 10.54, -10.42],
        [0.0, 10.88, -14.8],
        [0.0, 10.96, -19.8],
        [0.0, 10.86, -24.8],
        [0.0, 10.64, -29.8],
        [0.0, 10.25, -34.48],
      ],
      0.26,
      0.14,
      24,
      0.025
    );

    // Box-Section B-Pillars (Rocker Sill Y=-1.68 -> Beltline -> Roof Cantrail at Z=-15.45!)
    const makeBiwBPillar = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 7.72, -1.58, -15.45],
          [sign * 8.08, 2.15, -15.45],
          [sign * 7.98, 5.65, -15.45],
          [sign * 6.95, 8.35, -15.65],
          [sign * 5.95, 10.56, -15.82],
        ],
        0.38,
        0.32,
        22,
        0.04
      );
    const biwBPillarLeft = makeBiwBPillar(1);
    const biwBPillarRight = makeBiwBPillar(-1);

    // Box-Section C-Pillars (Rear Rocker / Wheelhouse Arch Z=-24.15 -> Roof Cantrail!)
    const makeBiwCPillar = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 7.52, -1.45, -24.15],
          [sign * 7.96, 2.45, -24.35],
          [sign * 7.92, 5.92, -24.45],
          [sign * 6.86, 8.45, -24.12],
          [sign * 5.88, 10.54, -23.85],
        ],
        0.4,
        0.32,
        22,
        0.04
      );
    const biwCPillarLeft = makeBiwCPillar(1);
    const biwCPillarRight = makeBiwCPillar(-1);

    // Box-Section Rear Wagon D-Pillars (Rear Lonjeron / Crash Corner Z=-35.8 -> Rear Roof Header Z=-34.35!)
    const makeBiwDPillar = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 4.55, 0.92, -35.65],
          [sign * 6.75, 2.65, -36.15],
          [sign * 7.05, 5.48, -35.85],
          [sign * 6.18, 7.95, -35.05],
          [sign * 5.36, 9.96, -34.35],
        ],
        0.38,
        0.34,
        22,
        0.04
      );
    const biwDPillarLeft = makeBiwDPillar(1);
    const biwDPillarRight = makeBiwDPillar(-1);

    // Front A-Pillar Vertical Hinge Pillars tying Firewall Cowl Corner down into Rocker Sill Front Torque Box (Z=-3.35)!
    const makeBiwHingePillar = (sign: 1 | -1) =>
      createSweptBoxRailGeometry(
        [
          [sign * 7.68, -1.65, -3.25],
          [sign * 7.82, 1.55, -3.32],
          [sign * 7.45, 4.76, -3.35],
        ],
        0.38,
        0.36,
        14,
        0.04
      );
    const biwHingePillarLeft = makeBiwHingePillar(1);
    const biwHingePillarRight = makeBiwHingePillar(-1);

    return {
      frontCrashBeam,
      frontCrushCan,
      radSupportTopBar,
      radSupportBottomBar,
      radSupportSideUpright,
      radSupportCenterPost,
      mainLonjeronLeft,
      mainLonjeronRight,
      upperApronLeft,
      upperApronRight,
      strutTowerDome,
      strutTowerGusset,
      firewallBulkhead,
      cowlPlenumBeam,
      frontEngineMountPedestal,
      mainFloorpan,
      rockerSillLeft,
      rockerSillRight,
      jackingPad,
      outriggerBeam,
      floorCrossHalf,
      rearHeelboard,
      trailingArmPocket,
      trailingArmGusset,
      rearSubframeDropBoss,
      rearSpringCupDome,
      rearSpringArmBrace,
      rearShockTowerCup,
      rearWheelhouseArchLeft,
      rearWheelhouseArchRight,
      rearUpperCrossbeam,
      rearTrunkFloor,
      spareWheelTubWall,
      spareWheelTubFloor,
      rearCrashBeam,
      rearCrushCan,
      tankStrapLeft,
      tankStrapRight,
      exhaustHangerRod,
      exhaustHangerRubber,
      biwCantrailLeft,
      biwCantrailRight,
      biwFrontRoofHeader,
      biwRearRoofHeader,
      biwRoofBows,
      biwRoofCenterSpine,
      biwBPillarLeft,
      biwBPillarRight,
      biwCPillarLeft,
      biwCPillarRight,
      biwDPillarLeft,
      biwDPillarRight,
      biwHingePillarLeft,
      biwHingePillarRight,
    };
  }, []);

  if (!showChassisFrame) return null;

  return (
    <group name="avensis-t25-biw-unibody-chassis">
      {/* =====================================================================
          1. FRONT UNIBODY STRUCTURE: CRASH BEAM, RADIATOR SUPPORT, LONJERONS, STRUT TOWERS & FIREWALL
         ===================================================================== */}
      <PartGroup partId="unibody_front_frame" badgeOffset={[0, 4.35, 2.2]}>
        {/* Front Bumper Crash Beam + Crush Cans */}
        <WireMesh geometry={geos.frontCrashBeam} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} selected={selectedPartId === 'unibody_front_frame'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <WireMesh key={`fcc-${sign}`} geometry={geos.frontCrushCan} position={[sign * 4.92, 0.55, 6.45]} edgeColor="#cbd5e1" fillColor="#1e293b" fillOpacity={0.72} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
        ))}

        {/* Radiator Core Support ("Televizor") cradling A/C Condenser, Radiator & Intercooler */}
        <WireMesh geometry={geos.radSupportTopBar} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.62} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.radSupportBottomBar} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.62} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.radSupportCenterPost} position={[0, 1.08, 5.42]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <WireMesh key={`rsu-${sign}`} geometry={geos.radSupportSideUpright} position={[sign * 5.28, 1.08, 5.3]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.64} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
        ))}

        {/* Continuous Left (+X) & Right (-X) Box-Section Main Lonjerons (Front -> Floor -> Rear!) */}
        <WireMesh geometry={geos.mainLonjeronLeft} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.58} selected={selectedPartId === 'unibody_front_frame'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.mainLonjeronRight} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.58} selected={selectedPartId === 'unibody_front_frame'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />

        {/* Upper Fender Apron Rails */}
        <WireMesh geometry={geos.upperApronLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.56} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.upperApronRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.56} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />

        {/* Sculpted Front MacPherson Strut Shock Towers ("Stakanlar") — EXACTLY seated over Strut Top Mounts (X=±5.92, Y=3.88, Z=-0.55)! */}
        {([-1, 1] as const).map((sign) => (
          <group key={`st-${sign}`}>
            <WireMesh
              geometry={geos.strutTowerDome}
              position={[sign * 5.92, 3.88, FRONT_AXLE_Z]}
              edgeColor="#e2e8f0"
              fillColor="#334155"
              fillOpacity={0.34}
              selected={selectedPartId === 'unibody_front_frame'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            {/* Steel Gusset Rib tying Strut Tower inner wall directly to Front Lonjeron (X=±4.92) */}
            <WireMesh
              geometry={geos.strutTowerGusset}
              position={[sign * 5.25, 1.05, FRONT_AXLE_Z]}
              edgeColor="#94a3b8"
              fillColor="#1e293b"
              fillOpacity={0.72}
              clippingPlanes={clippingPlanes}
            />
            {/* Welded Steel Engine/Gearbox Mount Pedestal on top of Front Lonjeron (Z = 0) */}
            <WireMesh
              geometry={geos.frontEngineMountPedestal}
              position={[sign * 4.92, 0.92, 0.0]}
              edgeColor="#fbbf24"
              fillColor="#334155"
              fillOpacity={0.78}
              clippingPlanes={clippingPlanes}
            />
          </group>
        ))}

        {/* Stamped Steel Firewall / Engine-Bay Bulkhead (Motor Şiti, Z = -3.35) + Cowl Windshield Beam */}
        <WireMesh
          geometry={geos.firewallBulkhead}
          position={[0, 0, -3.35]}
          edgeColor="#64748b"
          fillColor="#0f172a"
          fillOpacity={0.18}
          selected={selectedPartId === 'unibody_front_frame'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.cowlPlenumBeam} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.52} selected={selectedPartId === 'unibody_front_frame'} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* =====================================================================
          2. STAMPED FLOORPAN, CENTRAL EXHAUST TUNNEL, ROCKER SILLS ("POROQLAR") & CROSSMEMBERS
         ===================================================================== */}
      <PartGroup partId="unibody_floor_sills" badgeOffset={[0, -0.35, -12.5]}>
        {/* Main Stamped Cabin Floorpan with Raised Central Exhaust & Handbrake Tunnel (Semi-transparent so underbody lines stay visible!) */}
        <WireMesh
          geometry={geos.mainFloorpan}
          edgeColor="#475569"
          fillColor="#0f172a"
          fillOpacity={0.14}
          selected={selectedPartId === 'unibody_floor_sills'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />

        {/* Heavy Box-Section Left & Right Rocker Sills ("Poroqlar") + 4 Reinforced Jacking Pads */}
        <WireMesh geometry={geos.rockerSillLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.58} selected={selectedPartId === 'unibody_floor_sills'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rockerSillRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.58} selected={selectedPartId === 'unibody_floor_sills'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <group key={`sill-extras-${sign}`}>
            {/* Front & Rear Jacking Pads along lower Rocker Pinch Weld */}
            <WireMesh geometry={geos.jackingPad} position={[sign * 7.76, -2.14, -5.2]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.jackingPad} position={[sign * 7.76, -2.14, -22.2]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.84} clippingPlanes={clippingPlanes} />

            {/* Front & Rear Floor-to-Sill Outrigger Torque-Box Braces */}
            <WireMesh geometry={geos.outriggerBeam} position={[sign * 6.08, -1.72, -4.8]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.66} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.outriggerBeam} position={[sign * 6.08, -1.72, -20.5]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.66} clippingPlanes={clippingPlanes} />

            {/* Transverse Structural Floor Crossmembers (Z = -8.2 & Z = -14.8, split around central tunnel) */}
            <WireMesh geometry={geos.floorCrossHalf} position={[sign * 4.55, -1.32, -8.2]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.48} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.floorCrossHalf} position={[sign * 4.55, -1.32, -14.8]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.48} clippingPlanes={clippingPlanes} />

            {/* EXACT Welded Underbody Double-Shear Trailing-Arm Pocket Bracket (X=±6.55, Y=-0.62, Z=-23.27)! */}
            <group position={[sign * 6.55, -0.38, REAR_AXLE_Z + 4.28]}>
              <WireMesh geometry={geos.trailingArmPocket} edgeColor="#fb923c" fillColor="#431407" fillOpacity={0.86} selected={selectedPartId === 'unibody_floor_sills'} clippingPlanes={clippingPlanes} />
              {/* Steel Gusset Arm welding Trailing-Arm Pocket solidly into Rocker Sill & Rear Heelboard */}
              <WireMesh geometry={geos.trailingArmGusset} position={[sign * 0.65, 0.24, 0]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.76} clippingPlanes={clippingPlanes} />
            </group>
          </group>
        ))}

        {/* Rear Seat Step-Up Heelboard Structural Bulkhead (Z = -20.6, ahead of 60L Saddle Fuel Tank!) */}
        <WireMesh geometry={geos.rearHeelboard} position={[0, -0.52, -20.6]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.28} selected={selectedPartId === 'unibody_floor_sills'} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* =====================================================================
          3. REAR UNIBODY STRUCTURE: SUBFRAME MOUNT BOSSES, REAR SPRING DOMES, SHOCK TOWERS,
             WHEELHOUSE ARCHES, TRUNK FLOOR + SPARE WELL, TANK STRAPS, EXHAUST HANGERS & REAR CRASH BEAM
         ===================================================================== */}
      <PartGroup partId="unibody_rear_structure" badgeOffset={[0, 2.25, -31.5]}>
        {/* Rear Upper Crossbeams bridging Left & Right Rear Lonjerons over Rear Double-Wishbone IRS */}
        <WireMesh geometry={geos.rearUpperCrossbeam} position={[0, 0.85, REAR_AXLE_Z + 1.48]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} selected={selectedPartId === 'unibody_rear_structure'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearUpperCrossbeam} position={[0, 0.92, REAR_AXLE_Z - 1.48]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} selected={selectedPartId === 'unibody_rear_structure'} clippingPlanes={clippingPlanes} />

        {/* Rear Inner Wheelhouse Structural Arches */}
        <WireMesh geometry={geos.rearWheelhouseArchLeft} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.58} selected={selectedPartId === 'unibody_rear_structure'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearWheelhouseArchRight} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.58} selected={selectedPartId === 'unibody_rear_structure'} clippingPlanes={clippingPlanes} />

        {([-1, 1] as const).map((sign) => (
          <group key={`rear-mounts-${sign}`}>
            {/* Front & Rear Vertical Subframe Mounting Drop Columns (Rear Lonjeron Y=+0.78 -> Rear Subframe Bushings Y=-0.78!) */}
            <WireMesh geometry={geos.rearSubframeDropBoss} position={[sign * 4.15, -0.02, REAR_AXLE_Z + 1.48]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.rearSubframeDropBoss} position={[sign * 4.15, 0.05, REAR_AXLE_Z - 1.48]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />

            {/* EXACT Welded Unibody Coaxial Rear Coil-Over Shock & Spring Tower Dome (X=±5.65, Y=2.38, Z=REAR_AXLE_Z)! */}
            <WireMesh
              geometry={geos.rearSpringCupDome}
              position={[sign * 5.65, 2.38, REAR_AXLE_Z]}
              edgeColor="#38bdf8"
              fillColor="#1e293b"
              fillOpacity={0.8}
              selected={selectedPartId === 'unibody_rear_structure'}
              clippingPlanes={clippingPlanes}
            />
            {/* Heavy Steel Gusset Brace tying Coaxial Rear Strut Tower solidly into Rear Lonjeron (X=±4.55) */}
            <WireMesh
              geometry={geos.rearSpringArmBrace}
              position={[sign * 5.08, 1.88, REAR_AXLE_Z]}
              rotation={[0, 0, sign * 0.65]}
              edgeColor="#94a3b8"
              fillColor="#334155"
              fillOpacity={0.78}
              clippingPlanes={clippingPlanes}
            />
          </group>
        ))}

        {/* Rear Trunk Floor Deck + Recessed Circular Spare-Wheel Well ("Zapaska Çuxuru") */}
        <WireMesh
          geometry={geos.rearTrunkFloor}
          position={[0, 0.92, 0]}
          edgeColor="#475569"
          fillColor="#0f172a"
          fillOpacity={0.18}
          selected={selectedPartId === 'unibody_rear_structure'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.spareWheelTubWall}
          position={[-0.55, 0.46, -32.6]}
          edgeColor="#64748b"
          fillColor="#1e293b"
          fillOpacity={0.22}
          selected={selectedPartId === 'unibody_rear_structure'}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.spareWheelTubFloor}
          position={[-0.55, 0.0, -32.6]}
          edgeColor="#64748b"
          fillColor="#0f172a"
          fillOpacity={0.24}
          clippingPlanes={clippingPlanes}
        />

        {/* Rear Bumper Crash Beam + Twin Rear Crush Cans */}
        <WireMesh geometry={geos.rearCrashBeam} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.62} selected={selectedPartId === 'unibody_rear_structure'} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <WireMesh key={`rcc-${sign}`} geometry={geos.rearCrushCan} position={[sign * 4.48, 0.92, -35.85]} edgeColor="#cbd5e1" fillColor="#1e293b" fillOpacity={0.72} clippingPlanes={clippingPlanes} />
        ))}

        {/* Twin Steel Fuel Tank Retention Straps cradling 60L Saddle Fuel Tank */}
        <WireMesh geometry={geos.tankStrapLeft} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.tankStrapRight} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.84} clippingPlanes={clippingPlanes} />

        {/* 3 Rubber Exhaust Isolator Hangers suspending DOC, Center Resonator & Rear Oval Muffler */}
        {([
          [POS.docCatalyst[0] + 0.35, -0.45, POS.docCatalyst[2]],
          [POS.resonator[0] + 0.35, -0.52, POS.resonator[2]],
          [POS.rearMuffler[0], 0.22, POS.rearMuffler[2]],
        ] as Array<[number, number, number]>).map((hp, idx) => (
          <group key={`eh-${idx}`} position={hp}>
            <WireMesh geometry={geos.exhaustHangerRod} edgeColor="#cbd5e1" fillColor="#64748b" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.exhaustHangerRubber} position={[0, 0.12, 0]} edgeColor="#f87171" fillColor="#1e293b" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
          </group>
        ))}
      </PartGroup>

      {/* =====================================================================
          4. UPPER BIW GREENHOUSE & STEEL ROOF SAFETY CAGE (A/B/C/D PILLARS + CANTRAILS + 4 TRANSVERSE ROOF BOWS)
         ===================================================================== */}
      <PartGroup partId="unibody_roof_cage" badgeOffset={[0, 11.15, -19.8]}>
        <WireMesh geometry={geos.biwCantrailLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwCantrailRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwFrontRoofHeader} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.56} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwRearRoofHeader} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.56} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwRoofCenterSpine} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.42} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        {geos.biwRoofBows.map((bowGeo, idx) => (
          <WireMesh key={`rbow-${idx}`} geometry={bowGeo} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.52} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        ))}
        <WireMesh geometry={geos.biwHingePillarLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.5} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwHingePillarRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.5} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwBPillarLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwBPillarRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwCPillarLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwCPillarRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.48} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwDPillarLeft} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.5} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.biwDPillarRight} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.5} selected={selectedPartId === 'unibody_roof_cage'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
});
