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
  createBrakeCaliperGeometry,
  createContouredRadialTireGeometry,
  createFlushTreadMarkerGeometry,
  createRibbedCvBootGeometry,
  createRoundedBoxGeometry,
  createSubframeLoopGeometry,
  createWishboneArmGeometry,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface ChassisSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * True 1:100mm Scale Toyota Avensis T25 (ADT251) Full Underbody & Chassis Mechanicals (Group B):
 * - Wheelbase: 2,700 mm (Front Z = -0.55 -> Rear Z = -27.55), Track: 1,516 mm (±7.58), Tires: 205/55 R16 (R = 3.16)
 * 1. Front Steel Subframe (Подрамник), MacPherson Struts, Lower Control Arms & Front Anti-Roll Sway Bar
 * 2. Driver-Side (+X) Steering Column, Hydraulic Steering Rack & Pinion, Tie Rods & PAS Hydraulic Lines
 * 3. Signature Avensis T25 Independent Rear Double-Wishbone Suspension, Rear Subframe, Handbrake Cables & Rotating Free-Rolling FWD Rear Wheels
 * 4. Master Cylinder, ABS/VSC Hydraulic Actuator Block (+X Rear Bay) & Rigid 4-Wheel Brake Lines
 */
export const ChassisSubsystem: React.FC<ChassisSubsystemProps> = ({ clippingPlanes }) => {
  const showDrivetrain = useSimulatorStore((s) => s.visibleSubsystems.drivetrain_aux);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const telemetry = useSimulatorStore((s) => s.telemetry);

  const rearLeftWheelRef = useRef<THREE.Group>(null);
  const rearRightWheelRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // Helper for clean helical coil spring geometry
    const makeCoilSpring = (radius: number, height: number, turns: number, wireR: number) => {
      const pts: THREE.Vector3[] = [];
      const steps = turns * 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = t * turns * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(ang) * radius, (t - 0.5) * height, Math.sin(ang) * radius));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, wireR, 12, false);
    };

    // 1. Hydroformed Curved Front Steel Subframe, V-Shaped Tubular Wishbones, MacPherson Struts & Front Sway Bar
    const frontSubframeLoop = createSubframeLoopGeometry(4.15, 1.95, 0.2);
    const lowerWishboneRight = createWishboneArmGeometry(-3.15, 1.95, 0.125);
    const lowerWishboneLeft = createWishboneArmGeometry(3.15, 1.95, 0.125);
    const macPhersonDamper = new THREE.CylinderGeometry(0.18, 0.22, 4.35, 16);
    const macPhersonSpring = makeCoilSpring(0.56, 2.35, 5, 0.068);
    const strutTopMount = new THREE.CylinderGeometry(0.52, 0.58, 0.24, 18);
    const steeringKnuckle = createRoundedBoxGeometry(0.46, 1.32, 0.72, 0.14);
    const frontSwayBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-TRACK_HALF + 0.9, AXLE_Y - 0.5, FRONT_AXLE_Z - 0.15),
        new THREE.Vector3(-4.2, -1.65, FRONT_AXLE_Z - 1.35),
        new THREE.Vector3(4.2, -1.65, FRONT_AXLE_Z - 1.35),
        new THREE.Vector3(TRACK_HALF - 0.9, AXLE_Y - 0.5, FRONT_AXLE_Z - 0.15),
      ]),
      28,
      0.095,
      14,
      false
    );

    // 2. Hydraulic Steering Column, Rack & Pinion, Ribbed Steering Rack Boots, Tie Rods & PAS Lines
    const rackHousing = new THREE.CylinderGeometry(0.2, 0.2, 7.6, 16);
    const rackBoot = createRibbedCvBootGeometry(0.23, 0.13, 0.95, 5);
    const tieRod = new THREE.CylinderGeometry(0.065, 0.065, 2.65, 8);
    const pinionHousing = new THREE.CylinderGeometry(0.22, 0.22, 0.65, 12);
    const steeringColumn = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.25, POS.steeringRack[1] + 0.25, POS.steeringRack[2]),
        new THREE.Vector3(3.35, 2.15, -4.45),
        new THREE.Vector3(3.45, 5.15, -7.85),
      ]),
      18,
      0.11,
      8,
      false
    );
    const steeringWheelRim = new THREE.TorusGeometry(1.75, 0.14, 10, 28);
    const pasPressureLine = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.pasPump[0], POS.pasPump[1] - 0.18, POS.pasPump[2]),
        new THREE.Vector3(-2.35, -0.78, -1.95),
        new THREE.Vector3(2.85, POS.steeringRack[1] + 0.18, POS.steeringRack[2]),
      ]),
      22,
      0.036,
      6,
      false
    );

    // 3. Hydroformed Rear Subframe, Double-Wishbone Curved Arms, Handbrake Cables & Rotating Rear Ghost Wheels
    const rearSubframeLoop = createSubframeLoopGeometry(4.35, 1.65, 0.21);
    const rearLowerWishboneRight = createWishboneArmGeometry(-3.25, 1.65, 0.12);
    const rearLowerWishboneLeft = createWishboneArmGeometry(3.25, 1.65, 0.12);
    const rearUpperWishboneRight = createWishboneArmGeometry(-2.75, 1.15, 0.095);
    const rearUpperWishboneLeft = createWishboneArmGeometry(2.75, 1.15, 0.095);
    const rearCoilSpring = makeCoilSpring(0.52, 2.15, 5, 0.068);
    const rearShock = new THREE.CylinderGeometry(0.16, 0.18, 3.65, 12);
    const rearSwayBar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-TRACK_HALF + 0.95, AXLE_Y - 0.45, REAR_AXLE_Z + 0.4),
        new THREE.Vector3(-4.2, -1.25, REAR_AXLE_Z + 1.45),
        new THREE.Vector3(4.2, -1.25, REAR_AXLE_Z + 1.45),
        new THREE.Vector3(TRACK_HALF - 0.95, AXLE_Y - 0.45, REAR_AXLE_Z + 0.4),
      ]),
      24,
      0.085,
      8,
      false
    );
    const handbrakeLeft = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.15, 0.15, -11.5),
        new THREE.Vector3(0.45, -0.75, -18.5),
        new THREE.Vector3(3.8, -0.82, -25.2),
        new THREE.Vector3(TRACK_HALF - 0.55, AXLE_Y - 0.1, REAR_AXLE_Z),
      ]),
      24,
      0.032,
      6,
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
      6,
      false
    );

    // True-Scale Rear Sculpted Wheels (205/55 R16 Lathe-Contoured Tire + 5-Twin-Spoke Avensis Alloy Rim + 5 Lug Nuts + 280mm Rear Disc)
    const contouredTire = createContouredRadialTireGeometry(TIRE_RADIUS, RIM_RADIUS, TIRE_WIDTH);
    const treadMarker = createFlushTreadMarkerGeometry(TIRE_WIDTH);
    const rimBarrel = createAlloyRimBarrelGeometry(RIM_RADIUS, TIRE_WIDTH);
    const rimFace = createAvensisAlloyRimFaceGeometry(RIM_RADIUS);
    const wheelHub = new THREE.CylinderGeometry(0.62, 0.66, 0.24, 20);
    const lugNut = new THREE.CylinderGeometry(0.065, 0.065, 0.12, 6);
    const rearBrakeDisc = new THREE.CylinderGeometry(1.4, 1.4, 0.12, 28);
    const rearDrumHat = new THREE.CylinderGeometry(0.86, 0.86, 0.34, 20);
    const rearBrakeCaliper = createBrakeCaliperGeometry(1.4, 0.36);

    // 4. Master Cylinder, Filleted ABS/VSC Hydraulic Actuator Block & 4-Wheel Rigid Brake Lines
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
      frontSubframeLoop,
      lowerWishboneRight,
      lowerWishboneLeft,
      macPhersonDamper,
      macPhersonSpring,
      strutTopMount,
      steeringKnuckle,
      frontSwayBar,
      rackHousing,
      rackBoot,
      tieRod,
      pinionHousing,
      steeringColumn,
      steeringWheelRim,
      pasPressureLine,
      rearSubframeLoop,
      rearLowerWishboneRight,
      rearLowerWishboneLeft,
      rearUpperWishboneRight,
      rearUpperWishboneLeft,
      rearCoilSpring,
      rearShock,
      rearSwayBar,
      handbrakeLeft,
      handbrakeRight,
      contouredTire,
      treadMarker,
      rimBarrel,
      rimFace,
      wheelHub,
      lugNut,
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

  // Rear FWD wheels free-roll via road friction at the EXACT same linear speed as the pulling front wheels!
  useFrame(() => {
    const wheelAngle = liveSim.runtime.wheelAngleRad;
    if (rearLeftWheelRef.current) rearLeftWheelRef.current.rotation.x = wheelAngle;
    if (rearRightWheelRef.current) rearRightWheelRef.current.rotation.x = wheelAngle;
  });

  if (!showDrivetrain) return null;

  const activeGear = telemetry.selectedGear;

  const renderRearGhostWheel = (side: 'left' | 'right', spinRef: React.RefObject<THREE.Group>) => {
    const pos = side === 'left' ? POS.leftRearWheel : POS.rightRearWheel;
    const inwardSign = side === 'left' ? -1 : 1;

    return (
      <group position={pos}>
        {/* Stationary Curved C-Shaped Red Rear Brake Caliper hugging rotor */}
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
          {/* Lathe-Contoured 205/55 R16 Radial Tire (bulging sidewalls, rounded shoulders & 4 rain grooves) */}
          <WireMesh
            geometry={geos.contouredTire}
            edgeColor="#64748b"
            fillColor="#0f172a"
            fillOpacity={0.22}
            edgeOpacity={0.18}
            thresholdAngle={36}
            selected={selectedPartId === 'rear_suspension_wheels'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />

          {/* Flush-Inset Tread Motion Sipes (ZERO protruding blocks; smooth silhouette + instant rotation feedback!) */}
          {Array.from({ length: 12 }).map((_, idx) => {
            const ang = (idx / 12) * Math.PI * 2;
            return (
              <group key={idx} rotation={[ang, 0, 0]}>
                <WireMesh
                  geometry={geos.treadMarker}
                  position={[0, TIRE_RADIUS - 0.014, 0]}
                  edgeColor={activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#38bdf8'}
                  fillColor={activeGear === -1 ? '#7f1d1d' : '#1e3a5f'}
                  fillOpacity={0.34}
                  clippingPlanes={clippingPlanes}
                />
              </group>
            );
          })}

          {/* Sculpted 5-Twin-Spoke Toyota Avensis T25 Alloy Rim Face + Drop-Center Barrel + 5x114.3 Lug Nuts */}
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
            selected={selectedPartId === 'rear_suspension_wheels'}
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

          {/* 280mm Rear Disc + Internal Drum-in-Hat Parking Brake Hub */}
          <WireMesh geometry={geos.rearBrakeDisc} position={[inwardSign * 0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#cbd5e1" fillColor="#64748b" fillOpacity={0.44} tempC={telemetry.brakeRotorTempC} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.rearDrumHat} position={[inwardSign * 0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fbbf24" fillColor="#78350f" fillOpacity={0.52} tempC={telemetry.brakeRotorTempC * 0.85} clippingPlanes={clippingPlanes} />
        </group>
      </group>
    );
  };

  return (
    <group>
      {/* 1. HYDROFORMED FRONT STEEL SUBFRAME, MACPHERSON STRUTS, V-SHAPED WISHBONES & FRONT SWAY BAR */}
      <PartGroup partId="front_suspension_subframe" badgeOffset={[0, -2.35, -0.85]}>
        <WireMesh geometry={geos.frontSubframeLoop} position={[0, -1.88, -0.6]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.62} selected={selectedPartId === 'front_suspension_subframe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.frontSwayBar} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.62} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />

        {/* Left (+X) & Right (-X) Front V-Shaped Lower Control Arms, Knuckles & MacPherson Coil-Over Struts */}
        {([-1, 1] as const).map((sign) => (
          <group key={sign}>
            <WireMesh
              geometry={sign === 1 ? geos.lowerWishboneLeft : geos.lowerWishboneRight}
              position={[sign * 3.85, -1.62, FRONT_AXLE_Z]}
              edgeColor="#94a3b8"
              fillColor="#334155"
              fillOpacity={0.68}
              selected={selectedPartId === 'front_suspension_subframe'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.steeringKnuckle} position={[sign * (TRACK_HALF - 0.85), AXLE_Y, FRONT_AXLE_Z]} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
            <group position={[sign * (TRACK_HALF - 1.15), 1.65, FRONT_AXLE_Z]} rotation={[0, 0, sign * 0.14]}>
              <WireMesh geometry={geos.macPhersonDamper} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.62} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.macPhersonSpring} position={[0, 0.55, 0]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.75} selected={selectedPartId === 'front_suspension_subframe'} clippingPlanes={clippingPlanes} />
              <WireMesh geometry={geos.strutTopMount} position={[0, 2.25, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
            </group>
          </group>
        ))}
      </PartGroup>

      {/* 2. STEERING COLUMN, HYDRAULIC RACK & PINION, TIE RODS & PAS LINES */}
      <PartGroup partId="steering_system" badgeOffset={[0, POS.steeringRack[1] + 0.65, POS.steeringRack[2]]}>
        <WireMesh geometry={geos.rackHousing} position={POS.steeringRack} rotation={[0, 0, Math.PI / 2]} edgeColor="#fbbf24" fillColor="#78350f" fillOpacity={0.68} selected={selectedPartId === 'steering_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.pinionHousing} position={[3.25, POS.steeringRack[1] + 0.18, POS.steeringRack[2]]} rotation={[0.45, 0, 0]} edgeColor="#fde047" fillColor="#713f12" fillOpacity={0.72} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.steeringColumn} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.62} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.steeringWheelRim} position={[3.45, 5.25, -7.95]} rotation={[0.38, 0, 0]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
        {([-1, 1] as const).map((sign) => (
          <group key={sign}>
            <WireMesh geometry={geos.rackBoot} position={[sign * 4.15, POS.steeringRack[1], POS.steeringRack[2]]} rotation={[0, 0, sign * (Math.PI / 2)]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.tieRod} position={[sign * 5.65, -0.78, -1.45]} rotation={[0, sign * 0.42, Math.PI / 2]} edgeColor="#fde047" fillColor="#a16207" fillOpacity={0.72} selected={selectedPartId === 'steering_system'} clippingPlanes={clippingPlanes} />
          </group>
        ))}
        <WireMesh geometry={geos.pasPressureLine} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 3. HYDROFORMED REAR SUBFRAME, DOUBLE-WISHBONE SUSPENSION, HANDBRAKE CABLES & FREE-ROLLING FWD REAR WHEELS */}
      <PartGroup partId="rear_suspension_wheels" badgeOffset={[0, 1.55, REAR_AXLE_Z]}>
        <WireMesh geometry={geos.rearSubframeLoop} position={[0, -0.95, REAR_AXLE_Z]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.62} selected={selectedPartId === 'rear_suspension_wheels'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearSwayBar} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.62} clippingPlanes={clippingPlanes} />

        {/* Twin Parking-Brake (Handbrake) Cables from Cabin Tunnel to Rear Drum-in-Hat Hubs */}
        <WireMesh geometry={geos.handbrakeLeft} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.handbrakeRight} edgeColor="#f59e0b" fillColor="#78350f" fillOpacity={0.6} clippingPlanes={clippingPlanes} />

        {/* Left & Right Curved Double-Wishbone Upper/Lower Arms, Rear Coil Springs & Dampers */}
        {([-1, 1] as const).map((sign) => (
          <group key={sign}>
            <WireMesh geometry={sign === 1 ? geos.rearLowerWishboneLeft : geos.rearLowerWishboneRight} position={[sign * 3.95, -1.08, REAR_AXLE_Z]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.68} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={sign === 1 ? geos.rearUpperWishboneLeft : geos.rearUpperWishboneRight} position={[sign * 4.25, 0.12, REAR_AXLE_Z - 0.15]} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.65} selected={selectedPartId === 'rear_suspension_wheels'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.rearCoilSpring} position={[sign * 5.55, 0.35, REAR_AXLE_Z + 0.35]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.75} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.rearShock} position={[sign * 6.05, 0.82, REAR_AXLE_Z - 0.45]} rotation={[0, 0, sign * 0.12]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          </group>
        ))}

        {showGhostWheels && (
          <>
            {renderRearGhostWheel('left', rearLeftWheelRef)}
            {renderRearGhostWheel('right', rearRightWheelRef)}
          </>
        )}

        {/* Clear Honest FWD Road-Motion Explanation Badge on Rear Axle */}
        {!activeMicroCutaway && (
          <Html position={[0, 0.85, REAR_AXLE_Z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            <div style={{ background: 'rgba(11, 19, 32, 0.92)', border: '1px solid #38bdf8', color: '#bae6fd', padding: '2px 8px', borderRadius: '5px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              FWD • Kardan yoxdur (Arxa təkərlər yolla fırlanır • {telemetry.vehicleSpeedKmh.toFixed(0)} km/h)
            </div>
          </Html>
        )}
      </PartGroup>

      {/* 4. MASTER CYLINDER, ABS/VSC HYDRAULIC ACTUATOR BLOCK & 4-WHEEL BRAKE LINES */}
      <PartGroup partId="hydraulic_brake_system" badgeOffset={[POS.absHydraulicBlock[0], POS.absHydraulicBlock[1] + 0.65, POS.absHydraulicBlock[2]]}>
        {/* Tandem Brake Master Cylinder bolted to front of Driver-Side (+X) Vacuum Booster */}
        <WireMesh
          geometry={geos.masterCylinder}
          position={[POS.brakeBooster[0], POS.brakeBooster[1], POS.brakeBooster[2] + 0.45]}
          rotation={[Math.PI / 2, 0, 0]}
          edgeColor="#f87171"
          fillColor="#7f1d1d"
          fillOpacity={0.72}
          selected={selectedPartId === 'hydraulic_brake_system'}
          clippingPlanes={clippingPlanes}
        />
        {/* ABS/VSC Hydraulic Actuator Block (+X Driver-Rear Engine Bay) */}
        <group position={POS.absHydraulicBlock}>
          <WireMesh geometry={geos.absBlockBody} edgeColor="#ef4444" fillColor="#7f1d1d" fillOpacity={0.65} selected={selectedPartId === 'hydraulic_brake_system'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.absMotorCan} position={[0, 0, -0.52]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.7} clippingPlanes={clippingPlanes} />
        </group>
        {/* 4 Rigid Steel Hydraulic Brake Lines to Front & Rear Calipers */}
        <WireMesh geometry={geos.brakeLineFL} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineFR} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineRL} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.brakeLineRR} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.62} selected={selectedPartId === 'hydraulic_brake_system'} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
};
