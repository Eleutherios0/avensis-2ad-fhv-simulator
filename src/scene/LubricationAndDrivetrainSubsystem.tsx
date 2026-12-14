import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { EA60_GEARS } from '../engine/kinematics';
import { POS } from '../data/dimensions';
import { createGearboxGeometry, createOilSumpGeometry } from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface LubricationAndDrivetrainSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Verified LHD Avensis T25 2.2 D-CAT Powertrain, Lubrication, EA60 6-Speed Transaxle & Open-Hood Landmarks:
 * 1. Lubrication System: Oil Sump Pan + Square Front Oil Level Sensor + Cartridge Filter + Water-to-Oil Cooler
 * 2. Front-Passenger (-X) Open-Hood Landmarks: Power Steering (PAS) Fluid Reservoir & Yellow-Ring Engine Oil Dipstick
 * 3. Semi-Transparent EA60 6-Speed Gearbox (+X Driver Side) + Verified 24 mm Right Drain & Front Fill Plugs (mVaLlxMe2Dc)
 * 4. CV Half-Shafts & Semi-Transparent Ghost Front Wheels (205/55 R16)
 * 5. Split Real Electronics & Auxiliaries:
 *    - Driver Side (+X): Engine-Room Fuse/Relay Box, Cam-Driven Vacuum Pump, Brake Booster & White Brake Fluid Reservoir, Front Bellhousing Starter
 *    - Passenger Side (-X): Finned Aluminum Piezo EDU Driver (inner fender), Cabin ECM (glovebox), Belt-Driven A/C Compressor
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
  const outShaft1Ref = useRef<THREE.Group>(null);
  const outShaft2Ref = useRef<THREE.Group>(null);
  const diffRingRef = useRef<THREE.Group>(null);
  const leftAxleRef = useRef<THREE.Group>(null);
  const rightAxleRef = useRef<THREE.Group>(null);
  const leftWheelSpinRef = useRef<THREE.Group>(null);
  const rightWheelSpinRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // 1. Lubrication + Front Sump Oil Level Sensor (mb_avensis_t25_fuel_filter_bay_location.jpg!)
    const oilSump = createOilSumpGeometry();
    const oilLevelSensorBox = new THREE.BoxGeometry(0.24, 0.24, 0.14);
    const oilFilter = new THREE.CylinderGeometry(0.2, 0.2, 0.48, 14);
    const oilCooler = new THREE.BoxGeometry(0.45, 0.24, 0.45);
    const turboOilFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1] + 0.2, POS.oilFilterCooler[2]),
      new THREE.Vector3(-1.15, 1.35, 0.55),
      new THREE.Vector3(-0.25, 2.05, -1.15),
      new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.24, POS.turboCenter[2]),
    ]);
    const turboOilFeed = new THREE.TubeGeometry(turboOilFeedCurve, 22, 0.032, 6, false);

    // 1B. Front-Passenger (-X) Power Steering (PAS) Reservoir & Yellow-Ring Engine Oil Dipstick
    const pasBottle = new THREE.CylinderGeometry(0.26, 0.25, 0.46, 14);
    const pasCap = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12);
    const pasHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pasReservoir[0], POS.pasReservoir[1] - 0.22, POS.pasReservoir[2]),
      new THREE.Vector3(-2.65, 1.25, 1.85),
      new THREE.Vector3(-2.35, 0.35, 1.35),
    ]);
    const pasHose = new THREE.TubeGeometry(pasHoseCurve, 16, 0.038, 6, false);

    const dipstickCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.42, -0.55, 0.76),
      new THREE.Vector3(-1.62, 1.15, 1.12),
      new THREE.Vector3(POS.oilDipstickTop[0], POS.oilDipstickTop[1] - 0.12, POS.oilDipstickTop[2]),
    ]);
    const dipstickTube = new THREE.TubeGeometry(dipstickCurve, 18, 0.028, 6, false);
    const dipstickRing = new THREE.TorusGeometry(0.085, 0.024, 8, 16);

    // 2. EA60 Semi-Transparent Gearbox + 24mm Right Drain & Front Fill Hex Plugs (mVaLlxMe2Dc)
    const gearboxShell = createGearboxGeometry();
    const diffHousing = new THREE.CylinderGeometry(0.5, 0.5, 0.82, 16);
    const shiftTower = new THREE.CylinderGeometry(0.14, 0.18, 0.38, 10);
    const hexPlug24mm = new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6);
    const sacClutchCover = new THREE.CylinderGeometry(0.84, 0.78, 0.16, 20);
    const shaftCore = new THREE.CylinderGeometry(0.065, 0.065, 1.38, 10);
    const gearWheels = [0.16, 0.21, 0.26, 0.31, 0.28, 0.34].map(
      (r) => new THREE.CylinderGeometry(r, r, 0.09, 14)
    );
    const diffRingGear = new THREE.TorusGeometry(0.38, 0.055, 8, 22);
    const diffCarrier = new THREE.CylinderGeometry(0.24, 0.24, 0.48, 12);

    // 3. CV Driveshafts & Semi-Transparent Ghost Front Wheels (205/55 R16)
    const leftShortShaft = new THREE.CylinderGeometry(0.07, 0.07, 1.95, 8);
    const rightLongShaft = new THREE.CylinderGeometry(0.07, 0.07, 7.95, 8);
    const cvBoot = new THREE.CylinderGeometry(0.16, 0.09, 0.28, 10);
    const carrierBearingBracket = new THREE.BoxGeometry(0.28, 0.34, 0.32);

    const tireOuter = new THREE.CylinderGeometry(1.56, 1.56, 0.78, 28, 1, true);
    const tireSidewall = new THREE.RingGeometry(1.04, 1.56, 28);
    const treadChevron = new THREE.BoxGeometry(0.68, 0.045, 0.12);
    const rimBarrel = new THREE.CylinderGeometry(1.04, 1.04, 0.68, 24, 1, true);
    const rimSpoke = new THREE.BoxGeometry(0.12, 0.86, 0.11);
    const wheelHub = new THREE.CylinderGeometry(0.26, 0.26, 0.72, 14);
    const brakeDisc = new THREE.CylinderGeometry(0.82, 0.82, 0.09, 22);
    const brakeCaliper = new THREE.BoxGeometry(0.26, 0.44, 0.32);

    // 4. Auxiliaries & Split Electronics (+X Fuse Box & Brake Reservoir vs -X EDU & Cabin ECM)
    const starterBody = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 12);
    const starterSolenoid = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10);
    const acBody = new THREE.CylinderGeometry(0.32, 0.32, 0.56, 14);
    const acPulley = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    const vacuumPump = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12);
    const brakeVacCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumPump[0], POS.vacuumPump[1], POS.vacuumPump[2]),
      new THREE.Vector3(2.48, 3.28, -1.65),
      new THREE.Vector3(POS.brakeBooster[0], POS.brakeBooster[1] + 0.12, POS.brakeBooster[2] + 0.14),
    ]);
    const brakeVacLine = new THREE.TubeGeometry(brakeVacCurve, 14, 0.036, 6, false);
    const brakeBoosterDrum = new THREE.CylinderGeometry(0.54, 0.54, 0.28, 18);
    const brakeFluidReservoir = new THREE.BoxGeometry(0.28, 0.26, 0.38);
    const brakeFluidCap = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12);
    const fuseRelayBox = new THREE.BoxGeometry(0.48, 0.42, 0.88);
    const ecuHousing = new THREE.BoxGeometry(0.26, 0.74, 0.66);
    const eduHousing = new THREE.BoxGeometry(0.24, 0.56, 0.54);

    return {
      oilSump,
      oilLevelSensorBox,
      oilFilter,
      oilCooler,
      turboOilFeed,
      pasBottle,
      pasCap,
      pasHose,
      dipstickTube,
      dipstickRing,
      gearboxShell,
      diffHousing,
      shiftTower,
      hexPlug24mm,
      sacClutchCover,
      shaftCore,
      gearWheels,
      diffRingGear,
      diffCarrier,
      leftShortShaft,
      rightLongShaft,
      cvBoot,
      carrierBearingBracket,
      tireOuter,
      tireSidewall,
      treadChevron,
      rimBarrel,
      rimSpoke,
      wheelHub,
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
    const clutchFactor = Math.max(0, 1 - (state.controls.clutchPedalPct ?? 0));
    const inputAngle = crankRad * clutchFactor;
    const gear = state.controls.selectedGear ?? 0;
    const spec = EA60_GEARS[gear] ?? EA60_GEARS[0];
    const wheelAngle = runtime.wheelAngleRad;

    if (inputShaftRef.current) inputShaftRef.current.rotation.x = inputAngle;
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
    if (rightAxleRef.current) rightAxleRef.current.rotation.x = wheelAngle;
    if (leftWheelSpinRef.current) leftWheelSpinRef.current.rotation.x = wheelAngle;
    if (rightWheelSpinRef.current) rightWheelSpinRef.current.rotation.x = wheelAngle;
  });

  const activeGear = telemetry.selectedGear;
  const shaft1Active = telemetry.activeOutputShaft === 1;
  const shaft2Active = telemetry.activeOutputShaft === 2;

  const renderGhostWheel = (side: 'left' | 'right', spinRef: React.RefObject<THREE.Group>) => {
    const pos = side === 'left' ? POS.leftFrontWheel : POS.rightFrontWheel;
    const inwardSign = side === 'left' ? -1 : 1;

    return (
      <group position={pos}>
        <WireMesh
          geometry={geos.brakeCaliper}
          position={[inwardSign * 0.22, 0.34, 0.56]}
          rotation={[-0.45, 0, 0]}
          edgeColor="#f87171"
          fillColor="#991b1b"
          fillOpacity={0.55}
          clippingPlanes={clippingPlanes}
        />

        <group ref={spinRef}>
          <WireMesh
            geometry={geos.tireOuter}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#38bdf8"
            fillColor="#0f172a"
            fillOpacity={0.07}
            edgeOpacity={0.42}
            selected={selectedPartId === 'front_wheels_axles'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {[-0.39, 0.39].map((dx, i) => (
            <mesh key={i} geometry={geos.tireSidewall} position={[dx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <meshBasicMaterial
                color="#38bdf8"
                transparent
                opacity={0.045}
                side={THREE.DoubleSide}
                depthWrite={false}
                clippingPlanes={clippingPlanes}
              />
            </mesh>
          ))}

          {Array.from({ length: 12 }).map((_, idx) => {
            const ang = (idx / 12) * Math.PI * 2;
            return (
              <group key={idx} rotation={[ang, 0, 0]}>
                <WireMesh
                  geometry={geos.treadChevron}
                  position={[0, 1.56, 0]}
                  edgeColor={activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#22d3ee'}
                  fillColor={activeGear === -1 ? '#7f1d1d' : '#0e7490'}
                  fillOpacity={0.26}
                  edgeOpacity={0.7}
                  clippingPlanes={clippingPlanes}
                />
              </group>
            );
          })}

          <WireMesh
            geometry={geos.rimBarrel}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#1e293b"
            fillOpacity={0.14}
            edgeOpacity={0.55}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.wheelHub}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#e2e8f0"
            fillColor="#334155"
            fillOpacity={0.32}
            clippingPlanes={clippingPlanes}
          />

          {Array.from({ length: 5 }).map((_, idx) => {
            const ang = (idx / 5) * Math.PI * 2;
            return (
              <group key={idx} rotation={[ang, 0, 0]}>
                <WireMesh
                  geometry={geos.rimSpoke}
                  position={[-inwardSign * 0.18, 0.56, 0.08]}
                  edgeColor="#cbd5e1"
                  fillColor="#334155"
                  fillOpacity={0.28}
                  clippingPlanes={clippingPlanes}
                />
                <WireMesh
                  geometry={geos.rimSpoke}
                  position={[-inwardSign * 0.18, 0.56, -0.08]}
                  edgeColor="#cbd5e1"
                  fillColor="#334155"
                  fillOpacity={0.28}
                  clippingPlanes={clippingPlanes}
                />
              </group>
            );
          })}

          <WireMesh
            geometry={geos.brakeDisc}
            position={[inwardSign * 0.22, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#94a3b8"
            fillColor="#475569"
            fillOpacity={0.24}
            clippingPlanes={clippingPlanes}
          />
        </group>
      </group>
    );
  };

  return (
    <group>
      {/* 1. LUBRICATION SYSTEM (OIL SUMP, FRONT OIL LEVEL SENSOR, CARTRIDGE FILTER, COOLER, TURBO OIL LINE) */}
      {showLubrication && (
        <PartGroup partId="lubrication_system" badgeOffset={[0, -1.65, 0]}>
          <WireMesh
            geometry={geos.oilSump}
            position={[0, -0.58, 0]}
            edgeColor="#eab308"
            fillColor="#422006"
            fillOpacity={0.22}
            selected={selectedPartId === 'lubrication_system'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {/* Square 2-bolt Oil Level Sensor on front face of Oil Sump (mb_avensis_t25_fuel_filter_bay_location.jpg) */}
          <WireMesh
            geometry={geos.oilLevelSensorBox}
            position={POS.oilLevelSensor}
            edgeColor="#fde047"
            fillColor="#713f12"
            fillOpacity={0.62}
            selected={selectedPartId === 'lubrication_system'}
            clippingPlanes={clippingPlanes}
          />
          <group position={POS.oilFilterCooler}>
            <WireMesh
              geometry={geos.oilFilter}
              edgeColor="#facc15"
              fillColor="#713f12"
              fillOpacity={0.34}
              selected={selectedPartId === 'lubrication_system'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.oilCooler}
              position={[0, 0.32, 0]}
              edgeColor="#fbbf24"
              fillOpacity={0.3}
              clippingPlanes={clippingPlanes}
            />
          </group>
          <WireMesh geometry={geos.turboOilFeed} edgeColor="#facc15" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 1B. NEW REAL OPEN-HOOD LANDMARK: POWER STEERING (PAS) FLUID RESERVOIR & YELLOW OIL DIPSTICK (-X PASSENGER FRONT) */}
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
              fillOpacity={0.42}
              selected={selectedPartId === 'pas_reservoir_dipstick'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.pasCap}
              position={[0, 0.26, 0]}
              edgeColor="#cbd5e1"
              fillColor="#1e293b"
              fillOpacity={0.65}
              selected={selectedPartId === 'pas_reservoir_dipstick'}
              clippingPlanes={clippingPlanes}
            />
          </group>
          <WireMesh geometry={geos.pasHose} edgeColor="#64748b" fillOpacity={0.3} clippingPlanes={clippingPlanes} />
          {/* Yellow-Ring Engine Oil Dipstick right beside PAS Reservoir */}
          <WireMesh
            geometry={geos.dipstickTube}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.4}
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

      {/* 2. SEMI-TRANSPARENT EA60 TWIN-OUTPUT-SHAFT 6-SPEED MANUAL TRANSAXLE + 24mm RIGHT DRAIN & FRONT FILL PLUGS */}
      {showDrivetrain && (
        <PartGroup partId="gearbox_transaxle" badgeOffset={[POS.gearbox[0], 1.25, 0]}>
          <group position={[2.25, 0, 0]}>
            <WireMesh
              geometry={geos.gearboxShell}
              edgeColor="#7dd3fc"
              fillColor="#0f172a"
              fillOpacity={0.1}
              edgeOpacity={0.52}
              selected={selectedPartId === 'gearbox_transaxle'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.diffHousing}
              position={[0.75, -0.55, -0.55]}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#94a3b8"
              fillColor="#0f172a"
              fillOpacity={0.09}
              edgeOpacity={0.45}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.shiftTower}
              position={[1.05, 0.85, 0.15]}
              edgeColor="#38bdf8"
              fillOpacity={0.28}
              clippingPlanes={clippingPlanes}
            />
            {/* Verified EA60 6MT 24mm Hex Oil Plugs: Drain Plug on Right/Lower Wall + Fill Plug on Front (+Z) Face! */}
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

            <WireMesh
              geometry={geos.sacClutchCover}
              position={[0.14, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#fb923c"
              fillColor="#431407"
              fillOpacity={0.28}
              clippingPlanes={clippingPlanes}
            />

            {/* INTERNAL SHAFT 0: Input Shaft */}
            <group ref={inputShaftRef} position={[0.98, 0, 0]}>
              <WireMesh
                geometry={geos.shaftCore}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor="#38bdf8"
                fillColor="#0284c7"
                fillOpacity={0.55}
                clippingPlanes={clippingPlanes}
              />
              {[-0.48, -0.28, -0.08, 0.12, 0.32, 0.5].map((gx, idx) => (
                <WireMesh
                  key={idx}
                  geometry={geos.gearWheels[idx]}
                  position={[gx, 0, 0]}
                  rotation={[0, 0, Math.PI / 2]}
                  edgeColor="#7dd3fc"
                  fillColor="#0369a1"
                  fillOpacity={0.42}
                  clippingPlanes={clippingPlanes}
                />
              ))}
            </group>

            {/* INTERNAL SHAFT 1: Output Shaft No.1 (1st–4th Gears, Final 3.777) */}
            <group ref={outShaft1Ref} position={[0.98, -0.28, -0.26]}>
              <WireMesh
                geometry={geos.shaftCore}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor={shaft1Active ? '#fde047' : '#64748b'}
                fillColor={shaft1Active ? '#ca8a04' : '#334155'}
                fillOpacity={shaft1Active ? 0.65 : 0.3}
                clippingPlanes={clippingPlanes}
              />
              {[1, 2, 3, 4].map((gNum, idx) => {
                const isEngaged = activeGear === gNum;
                return (
                  <WireMesh
                    key={gNum}
                    geometry={geos.gearWheels[5 - idx]}
                    position={[-0.48 + idx * 0.2, 0, 0]}
                    rotation={[0, 0, Math.PI / 2]}
                    edgeColor={isEngaged ? '#4ade80' : shaft1Active ? '#fbbf24' : '#64748b'}
                    fillColor={isEngaged ? '#16a34a' : '#422006'}
                    fillOpacity={isEngaged ? 0.78 : 0.32}
                    clippingPlanes={clippingPlanes}
                  />
                );
              })}
            </group>

            {/* INTERNAL SHAFT 2: Output Shaft No.2 (5th, 6th & Reverse Gears, Final 3.238) */}
            <group ref={outShaft2Ref} position={[0.98, 0.24, -0.32]}>
              <WireMesh
                geometry={geos.shaftCore}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor={shaft2Active ? '#e879f9' : '#64748b'}
                fillColor={shaft2Active ? '#9333ea' : '#334155'}
                fillOpacity={shaft2Active ? 0.65 : 0.3}
                clippingPlanes={clippingPlanes}
              />
              {([5, 6, -1] as const).map((gNum, idx) => {
                const isEngaged = activeGear === gNum;
                return (
                  <WireMesh
                    key={gNum}
                    geometry={geos.gearWheels[idx + 1]}
                    position={[0.12 + idx * 0.2, 0, 0]}
                    rotation={[0, 0, Math.PI / 2]}
                    edgeColor={isEngaged ? (gNum === -1 ? '#f87171' : '#4ade80') : shaft2Active ? '#c084fc' : '#64748b'}
                    fillColor={isEngaged ? (gNum === -1 ? '#dc2626' : '#16a34a') : '#3b0764'}
                    fillOpacity={isEngaged ? 0.78 : 0.32}
                    clippingPlanes={clippingPlanes}
                  />
                );
              })}
            </group>

            {/* Front Differential Ring Gear & Carrier */}
            <group ref={diffRingRef} position={[0.75, -0.55, -0.55]}>
              <WireMesh
                geometry={geos.diffRingGear}
                rotation={[0, Math.PI / 2, 0]}
                edgeColor="#22d3ee"
                fillColor="#0e7490"
                fillOpacity={0.5}
                clippingPlanes={clippingPlanes}
              />
              <WireMesh
                geometry={geos.diffCarrier}
                rotation={[0, 0, Math.PI / 2]}
                edgeColor="#cbd5e1"
                fillColor="#1e293b"
                fillOpacity={0.42}
                clippingPlanes={clippingPlanes}
              />
            </group>
          </group>

          {!activeMicroCutaway && (
            <Html
              position={[3.25, 1.38, -0.15]}
              center
              zIndexRange={[4, 0]}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              <div
                style={{
                  background: 'rgba(11, 19, 32, 0.9)',
                  border: `1px solid ${activeGear === -1 ? '#f87171' : activeGear === 0 ? '#64748b' : '#38bdf8'}`,
                  color: '#e2e8f0',
                  padding: '2px 7px',
                  borderRadius: '4px',
                  fontSize: '9.5px',
                  fontWeight: 800,
                  fontFamily: 'Consolas, monospace',
                  whiteSpace: 'nowrap',
                }}
              >
                EA60 [{telemetry.gearLabel}] • {telemetry.vehicleSpeedKmh.toFixed(0)} km/h
              </div>
            </Html>
          )}
        </PartGroup>
      )}

      {/* 3. CV DRIVESHAFTS & SEMI-TRANSPARENT GHOST FRONT WHEELS (205/55 R16) */}
      {showDrivetrain && showGhostWheels && (
        <PartGroup partId="front_wheels_axles" badgeOffset={[POS.leftFrontWheel[0], 1.3, POS.leftFrontWheel[2]]}>
          <group ref={leftAxleRef} position={[4.28, -0.55, -0.55]}>
            <WireMesh
              geometry={geos.leftShortShaft}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#38bdf8"
              fillColor="#0c4a6e"
              fillOpacity={0.42}
              selected={selectedPartId === 'front_wheels_axles'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.cvBoot} position={[-0.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[0.82, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
          </group>

          <WireMesh
            geometry={geos.carrierBearingBracket}
            position={[0.55, -0.55, -0.55]}
            edgeColor="#94a3b8"
            fillColor="#334155"
            fillOpacity={0.38}
            clippingPlanes={clippingPlanes}
          />
          <group ref={rightAxleRef} position={[-1.28, -0.55, -0.55]}>
            <WireMesh
              geometry={geos.rightLongShaft}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#38bdf8"
              fillColor="#0c4a6e"
              fillOpacity={0.42}
              selected={selectedPartId === 'front_wheels_axles'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.cvBoot} position={[1.7, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.cvBoot} position={[-3.75, 0, 0]} rotation={[0, 0, -Math.PI / 2]} edgeColor="#64748b" fillColor="#0f172a" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
          </group>

          {renderGhostWheel('left', leftWheelSpinRef)}
          {renderGhostWheel('right', rightWheelSpinRef)}
        </PartGroup>
      )}

      {/* 4. REAL SPLIT ELECTRONICS & AUXILIARIES (+X FUSE BOX & BRAKE RESERVOIR, -X PIEZO EDU & CABIN ECM, STARTER, A/C, VAC PUMP) */}
      {showDrivetrain && uiMode === 'advanced' && (
        <PartGroup partId="ecu_edu_auxiliaries" badgeOffset={[POS.eduModule[0], POS.eduModule[1] + 0.65, POS.eduModule[2]]}>
          {/* Driver-Side (+X) Engine-Room Fuse & Relay Box right beside Airbox & Battery (mb_avensis_t25_top_bay_piezo_rail.jpg) */}
          <WireMesh
            geometry={geos.fuseRelayBox}
            position={POS.fuseRelayBox}
            edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'}
            fillColor="#0f172a"
            fillOpacity={0.42}
            faultLevel={chargingFaultActive ? 0.5 : 0}
            selected={selectedPartId === 'ecu_edu_auxiliaries'}
            clippingPlanes={clippingPlanes}
          />

          {/* Passenger-Side (-X) Finned Aluminum Piezo EDU High-Voltage Driver on Inner Fender */}
          <WireMesh
            geometry={geos.eduHousing}
            position={POS.eduModule}
            edgeColor="#4ade80"
            fillColor="#064e3b"
            fillOpacity={0.42}
            selected={selectedPartId === 'ecu_edu_auxiliaries'}
            clippingPlanes={clippingPlanes}
          />

          {/* Passenger Cabin (-X, -Z) Engine ECM behind Glovebox */}
          <WireMesh
            geometry={geos.ecuHousing}
            position={POS.ecuBox}
            edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'}
            fillColor="#0f172a"
            fillOpacity={0.38}
            faultLevel={chargingFaultActive ? 0.55 : 0}
            selected={selectedPartId === 'ecu_edu_auxiliaries'}
            clippingPlanes={clippingPlanes}
          />

          {/* Front Bellhousing Starter Motor (+X, +Z behind Coolant Tank per Bildeler.no EGtDR7JFO2Y) */}
          <group position={POS.starterMotor}>
            <WireMesh geometry={geos.starterBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.starterSolenoid} position={[0.05, 0.24, 0.08]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          </group>

          {/* Passenger-Side (-X) Belt-Driven A/C Compressor below Alternator */}
          <group position={POS.acCompressor}>
            <WireMesh geometry={geos.acBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.acPulley} position={[-0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillOpacity={0.4} clippingPlanes={clippingPlanes} />
          </group>

          {/* Driver-Side (+X) Exhaust-Cam Vacuum Pump -> Brake Booster & White Translucent Brake Fluid Reservoir */}
          <WireMesh geometry={geos.vacuumPump} position={POS.vacuumPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#a855f7" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeVacLine} edgeColor="#c084fc" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeBoosterDrum} position={POS.brakeBooster} rotation={[Math.PI / 2, 0, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
          <WireMesh
            geometry={geos.brakeFluidReservoir}
            position={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.36, POS.brakeBooster[2] + 0.32]}
            edgeColor="#e2e8f0"
            fillColor="#f8fafc"
            fillOpacity={0.28}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.brakeFluidCap}
            position={[POS.brakeBooster[0], POS.brakeBooster[1] + 0.52, POS.brakeBooster[2] + 0.32]}
            edgeColor="#1e293b"
            fillColor="#0f172a"
            fillOpacity={0.8}
            clippingPlanes={clippingPlanes}
          />
        </PartGroup>
      )}
    </group>
  );
};
