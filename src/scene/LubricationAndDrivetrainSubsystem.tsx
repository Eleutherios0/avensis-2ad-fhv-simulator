import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { POS } from '../data/dimensions';
import { createGearboxGeometry, createOilSumpGeometry } from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface LubricationAndDrivetrainSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Advanced-Mode Complete Powertrain & Vehicle Mechanical Systems (excluding wheels & body):
 * 1. Lubrication System: Sculpted Oil Sump Pan, Oil Pickup, Oil Filter & Water-to-Oil Cooler, Turbo Oil Feed
 * 2. Drivetrain: 6-Speed Manual Transaxle Gearbox (EA60) + Clutch Bellhousing + Differential Output Cups
 * 3. Auxiliaries & Electronics: Engine ECU + Piezo EDU Driver Box, Starter Motor, A/C Compressor, Cam-Driven Vacuum Pump
 */
export const LubricationAndDrivetrainSubsystem: React.FC<
  LubricationAndDrivetrainSubsystemProps
> = ({ clippingPlanes }) => {
  const showLubrication = useSimulatorStore((s) => s.visibleSubsystems.lubrication);
  const showDrivetrain = useSimulatorStore((s) => s.visibleSubsystems.drivetrain_aux);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const chargingFaultActive = useSimulatorStore((s) => s.telemetry.chargingFaultActive);

  const geos = useMemo(() => {
    // 1. Lubrication: Oil Sump + Oil Filter Cartridge + Oil Cooler + Oil Gallery/Turbo Feed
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

    // 2. 6-Speed Transaxle Gearbox + Half-Shaft Differential Output Flanges
    const gearboxShell = createGearboxGeometry();
    const diffHousing = new THREE.CylinderGeometry(0.46, 0.46, 0.85, 14);
    const shiftTower = new THREE.CylinderGeometry(0.16, 0.2, 0.42, 10);

    // 3. Starter Motor, A/C Compressor, Cam-Driven Brake Vacuum Pump, ECU + Piezo EDU Box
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

  return (
    <group>
      {/* 1. LUBRICATION SYSTEM (OIL SUMP, FILTER, COOLER, TURBO OIL LINE) */}
      {showLubrication && (
        <PartGroup partId="lubrication_system" badgeOffset={[0, -1.65, 0]}>
          <WireMesh
            geometry={geos.oilSump}
            position={[0, -0.58, 0]}
            edgeColor="#eab308"
            fillColor="#422006"
            fillOpacity={0.24}
            selected={selectedPartId === 'lubrication_system'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <group position={POS.oilFilterCooler}>
            <WireMesh geometry={geos.oilFilter} edgeColor="#facc15" fillColor="#713f12" fillOpacity={0.36} selected={selectedPartId === 'lubrication_system'} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.oilCooler} position={[0, 0.32, 0]} edgeColor="#fbbf24" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
          </group>
          <WireMesh geometry={geos.turboOilFeed} edgeColor="#facc15" fillOpacity={0.3} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 2. 6-SPEED MANUAL TRANSAXLE GEARBOX + CLUTCH */}
      {showDrivetrain && (
        <PartGroup partId="gearbox_transaxle" badgeOffset={[POS.gearbox[0], 1.15, 0]}>
          <group position={[2.25, 0, 0]}>
            <WireMesh
              geometry={geos.gearboxShell}
              edgeColor="#94a3b8"
              fillColor="#1e293b"
              fillOpacity={0.22}
              selected={selectedPartId === 'gearbox_transaxle'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.diffHousing}
              position={[0.75, -0.55, -0.55]}
              rotation={[Math.PI / 2, 0, 0]}
              edgeColor="#cbd5e1"
              fillOpacity={0.28}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh
              geometry={geos.shiftTower}
              position={[1.05, 0.85, 0.15]}
              edgeColor="#38bdf8"
              fillOpacity={0.35}
              clippingPlanes={clippingPlanes}
            />
          </group>
        </PartGroup>
      )}

      {/* 3. ECU, PIEZO EDU, STARTER, A/C COMPRESSOR, VACUUM PUMP & BRAKE BOOSTER */}
      {showDrivetrain && (
        <PartGroup partId="ecu_edu_auxiliaries" badgeOffset={[POS.ecuBox[0], POS.ecuBox[1] + 0.65, POS.ecuBox[2]]}>
          {/* Engine ECU & High-Voltage Piezo EDU Driver */}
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

          {/* Starter Motor (engages flywheel ring gear) */}
          <group position={POS.starterMotor}>
            <WireMesh geometry={geos.starterBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.starterSolenoid} position={[0.05, 0.24, 0.08]} rotation={[0, 0, Math.PI / 2]} edgeColor="#fde047" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          </group>

          {/* Belt-Driven A/C Compressor */}
          <group position={POS.acCompressor}>
            <WireMesh geometry={geos.acBody} rotation={[0, 0, Math.PI / 2]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.acPulley} position={[-0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#94a3b8" fillOpacity={0.4} clippingPlanes={clippingPlanes} />
          </group>

          {/* Cam-Driven Vacuum Pump + Brake Booster Servo */}
          <WireMesh geometry={geos.vacuumPump} position={POS.vacuumPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#a855f7" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeVacLine} edgeColor="#c084fc" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.brakeBoosterDrum} position={[2.45, 2.85, -3.55]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}
    </group>
  );
};
