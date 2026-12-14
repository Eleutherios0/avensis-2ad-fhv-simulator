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
 * Powertrain, Semi-Transparent EA60 Twin-Output-Shaft 6-Speed Transaxle & Ghost Front Wheels:
 * 1. Lubrication System: Oil Sump Pan, Oil Filter & Water-to-Oil Cooler, Turbo Oil Feed (Advanced Mode)
 * 2. Semi-Transparent EA60 6-Speed Gearbox (NCF288E p.1221):
 *    - Translucent bellhousing & case revealing LuK DMF + 240mm 10,800N SAC Clutch
 *    - Input Shaft (cyan), Output Shaft No.1 (amber, gears 1–4, final 3.777), Output Shaft No.2 (purple, gears 5–6–R, final 3.238)
 *    - Front Differential Ring Gear & Carrier spinning at exact engaged gear ratio
 * 3. CV Half-Shafts (Left short + Right long w/ 64 N·m intermediate block bearing) & Semi-Transparent Ghost Front Wheels (205/55 R16):
 *    - Translucent tire tread + 12 directional tread chevrons + 5-twin-spoke alloy wheel + ventilated brake disc + stationary red brake caliper
 *      so wheel rotation speed (km/h) and forward/reverse direction are crystal-clear!
 * 4. Auxiliaries (Advanced Mode): ECM + Piezo EDU, Starter, A/C Compressor, Cam-Driven Vacuum Pump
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
    // 1. Lubrication
    const oilSump = createOilSumpGeometry();
    const oilFilter = new THREE.CylinderGeometry(0.2, 0.2, 0.48, 14);
    const oilCooler = new THREE.BoxGeometry(0.45, 0.24, 0.45);
    const turboOilFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.oilFilterCooler[0], POS.oilFilterCooler[1] + 0.2, POS.oilFilterCooler[2]),
      new THREE.Vector3(-1.35, 1.35, 0.65),
      new THREE.Vector3(-0.65, 2.05, -1.2),
      new THREE.Vector3(POS.turboCenter[0], POS.turboCenter[1] + 0.25, POS.turboCenter[2]),
    ]);
    const turboOilFeed = new THREE.TubeGeometry(turboOilFeedCurve, 22, 0.032, 6, false);

    // 2. EA60 Semi-Transparent Gearbox & Internal Twin Output Shafts
    const gearboxShell = createGearboxGeometry();
    const diffHousing = new THREE.CylinderGeometry(0.5, 0.5, 0.82, 16);
    const shiftTower = new THREE.CylinderGeometry(0.14, 0.18, 0.38, 10);
    const sacClutchCover = new THREE.CylinderGeometry(0.84, 0.78, 0.16, 20);
    const shaftCore = new THREE.CylinderGeometry(0.065, 0.065, 1.38, 10);
    const gearWheels = [0.16, 0.21, 0.26, 0.31, 0.28, 0.34].map(
      (r) => new THREE.CylinderGeometry(r, r, 0.09, 14)
    );
    const diffRingGear = new THREE.TorusGeometry(0.38, 0.055, 8, 22);
    const diffCarrier = new THREE.CylinderGeometry(0.24, 0.24, 0.48, 12);

    // 3. CV Driveshafts & Semi-Transparent Ghost Front Wheels (205/55 R16 -> Outer R = 1.56, Width = 0.78)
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

    // 4. Auxiliaries
    const starterBody = new THREE.CylinderGeometry(0.18, 0.18, 0.72, 12);
    const starterSolenoid = new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10);
    const acBody = new THREE.CylinderGeometry(0.32, 0.32, 0.56, 14);
    const acPulley = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    const vacuumPump = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12);
    const brakeVacCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumPump[0], POS.vacuumPump[1], POS.vacuumPump[2]),
      new THREE.Vector3(2.35, 3.35, -1.8),
      new THREE.Vector3(2.45, 2.85, -3.45),
    ]);
    const brakeVacLine = new THREE.TubeGeometry(brakeVacCurve, 14, 0.036, 6, false);
    const brakeBoosterDrum = new THREE.CylinderGeometry(0.55, 0.55, 0.28, 18);
    const ecuHousing = new THREE.BoxGeometry(0.26, 0.78, 0.68);
    const eduHousing = new THREE.BoxGeometry(0.22, 0.55, 0.52);

    return {
      oilSump,
      oilFilter,
      oilCooler,
      turboOilFeed,
      gearboxShell,
      diffHousing,
      shiftTower,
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
      ecuHousing,
      eduHousing,
    };
  }, []);

  // Animate internal EA60 shafts, differential, CV axles, and ghost front wheels at 60 FPS!
  useFrame(() => {
    const { runtime } = liveSim;
    const state = useSimulatorStore.getState();
    const crankRad = (runtime.crankAngleDeg * Math.PI) / 180;
    const clutchFactor = Math.max(0, 1 - (state.controls.clutchPedalPct ?? 0));
    const inputAngle = crankRad * clutchFactor;
    const gear = state.controls.selectedGear ?? 0;
    const spec = EA60_GEARS[gear] ?? EA60_GEARS[0];
    const wheelAngle = runtime.wheelAngleRad;

    if (inputShaftRef.current) {
      inputShaftRef.current.rotation.x = inputAngle;
    }
    if (outShaft1Ref.current) {
      const ratio1 = spec.shaft === 1 && spec.gearRatio !== 0 ? spec.gearRatio : 1.913;
      outShaft1Ref.current.rotation.x = -inputAngle / ratio1;
    }
    if (outShaft2Ref.current) {
      const ratio2 = spec.shaft === 2 && spec.gearRatio !== 0 ? spec.gearRatio : 0.79;
      outShaft2Ref.current.rotation.x = -inputAngle / ratio2;
    }
    // Looking from +X toward -X: rotating around X by +wheelAngle rolls top of wheel (+Y) toward +Z (Forward)!
    if (diffRingRef.current) {
      diffRingRef.current.rotation.x = wheelAngle;
    }
    if (leftAxleRef.current) {
      leftAxleRef.current.rotation.x = wheelAngle;
    }
    if (rightAxleRef.current) {
      rightAxleRef.current.rotation.x = wheelAngle;
    }
    if (leftWheelSpinRef.current) {
      leftWheelSpinRef.current.rotation.x = wheelAngle;
    }
    if (rightWheelSpinRef.current) {
      rightWheelSpinRef.current.rotation.x = wheelAngle;
    }
  });

  const activeGear = telemetry.selectedGear;
  const shaft1Active = telemetry.activeOutputShaft === 1;
  const shaft2Active = telemetry.activeOutputShaft === 2;

  const renderGhostWheel = (side: 'left' | 'right', spinRef: React.RefObject<THREE.Group>) => {
    const pos = side === 'left' ? POS.leftFrontWheel : POS.rightFrontWheel;
    const inwardSign = side === 'left' ? -1 : 1; // brake disc & caliper sit on inboard side of wheel

    return (
      <group position={pos}>
        {/* Stationary Red/Amber Brake Caliper (anchors visual reference so disc/wheel rotation pops!) */}
        <WireMesh
          geometry={geos.brakeCaliper}
          position={[inwardSign * 0.22, 0.34, 0.56]}
          rotation={[-0.45, 0, 0]}
          edgeColor="#f87171"
          fillColor="#991b1b"
          fillOpacity={0.55}
          clippingPlanes={clippingPlanes}
        />

        {/* Rotating Wheel, Translucent Tire, 12 Tread Bars, 5-Twin-Spoke Alloy Rim & Ventilated Brake Disc */}
        <group ref={spinRef}>
          {/* Ghost Translucent Tire Outer Band */}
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
          {/* Translucent Sidewalls */}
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

          {/* 12 Directional Tread Bars around tire circumference so rotation speed & direction are unmistakable! */}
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

          {/* Alloy Rim Barrel & Hub */}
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

          {/* 5 Twin-Spokes (Avensis T25 D-CAT Alloy Style) */}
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

          {/* Ventilated Front Brake Rotor */}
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
      {/* 1. LUBRICATION SYSTEM (OIL SUMP, FILTER, COOLER, TURBO OIL LINE — ADVANCED MODE) */}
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

      {/* 2. SEMI-TRANSPARENT EA60 TWIN-OUTPUT-SHAFT 6-SPEED MANUAL TRANSAXLE & LuK DMF/SAC CLUTCH */}
      {showDrivetrain && (
        <PartGroup partId="gearbox_transaxle" badgeOffset={[POS.gearbox[0], 1.25, 0]}>
          <group position={[2.25, 0, 0]}>
            {/* Ultra-clear Glass-Wireframe Gearbox Housing so internal shafts & gears are clearly visible! */}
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

            {/* LuK 240mm Self-Adjusting SAC Clutch Cover (10,800 N) */}
            <WireMesh
              geometry={geos.sacClutchCover}
              position={[0.14, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
              edgeColor="#fb923c"
              fillColor="#431407"
              fillOpacity={0.28}
              clippingPlanes={clippingPlanes}
            />

            {/* INTERNAL SHAFT 0: Input Shaft (coaxial with crankshaft Y=0, Z=0) */}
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

          {/* Compact Live EA60 Gear & Speed Pill */}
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
          {/* Left (Driver) Short CV Half-Shaft */}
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

          {/* Right (Passenger) Long Intermediate Shaft + 64 N·m Block Support Bearing + CV Half-Shaft */}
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

          {/* Left & Right Semi-Transparent Ghost Front Wheels */}
          {renderGhostWheel('left', leftWheelSpinRef)}
          {renderGhostWheel('right', rightWheelSpinRef)}
        </PartGroup>
      )}

      {/* 4. ECU, PIEZO EDU, STARTER, A/C COMPRESSOR, VACUUM PUMP & BRAKE BOOSTER (ADVANCED MODE) */}
      {showDrivetrain && uiMode === 'advanced' && (
        <PartGroup partId="ecu_edu_auxiliaries" badgeOffset={[POS.ecuBox[0], POS.ecuBox[1] + 0.65, POS.ecuBox[2]]}>
          <group position={POS.ecuBox}>
            <WireMesh
              geometry={geos.ecuHousing}
              edgeColor={chargingFaultActive ? '#f87171' : '#38bdf8'}
              fillColor="#0f172a"
              fillOpacity={0.38}
              faultLevel={chargingFaultActive ? 0.55 : 0}
              selected={selectedPartId === 'ecu_edu_auxiliaries'}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.eduHousing}
              position={[0.38, -0.1, 0]}
              edgeColor="#4ade80"
              fillColor="#064e3b"
              fillOpacity={0.38}
              clippingPlanes={clippingPlanes}
            />
          </group>

          <group position={POS.starterMotor}>
            <WireMesh geometry={geos.starterBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.starterSolenoid} position={[0.05, 0.24, 0.08]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          </group>

          <group position={POS.acCompressor}>
            <WireMesh geometry={geos.acBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.acPulley} position={[-0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillOpacity={0.4} clippingPlanes={clippingPlanes} />
          </group>

          <WireMesh geometry={geos.vacuumPump} position={POS.vacuumPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#a855f7" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeVacLine} edgeColor="#c084fc" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeBoosterDrum} position={[2.45, 2.85, -3.55]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}
    </group>
  );
};
