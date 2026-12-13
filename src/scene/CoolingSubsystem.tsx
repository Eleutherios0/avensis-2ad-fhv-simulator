import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { POS } from '../data/dimensions';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface CoolingSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Complete Toyota 2AD-FHV Cooling System (visible in Advanced Mode):
 * - Front Finned Aluminum Radiator + Dual Electric Cooling Fans (spin when ECT > 84°C!)
 * - Upper Hot Return Hose & Lower Cold Supply Hose
 * - Pressurized Coolant Expansion Reservoir Tank (with pink Toyota SLLC fluid level)
 * - Belt-Driven Water Pump & Wax Thermostat Housing
 * - Cabin Heater Core & EGR Cooler Coolant Loop
 */
export const CoolingSubsystem: React.FC<CoolingSubsystemProps> = ({ clippingPlanes }) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.cooling);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);

  const fanLeftRef = useRef<THREE.Group>(null);
  const fanRightRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // Front Cross-Flow Finned Radiator Core + Left/Right End Tanks + Dual Shroud Rings
    const radCore = new THREE.BoxGeometry(3.55, 1.55, 0.18);
    const radEndTank = new THREE.CylinderGeometry(0.14, 0.14, 1.62, 10);
    const radFinLine = new THREE.BoxGeometry(3.52, 0.025, 0.2);
    const fanShroud = new THREE.TorusGeometry(0.56, 0.045, 8, 20);
    const fanHub = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12);
    const fanBlade = new THREE.BoxGeometry(0.46, 0.09, 0.02);

    // Upper Hot Coolant Hose (Thermostat -> Top of Radiator)
    const upperHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.thermostat[0], POS.thermostat[1], POS.thermostat[2]),
      new THREE.Vector3(2.25, 2.35, 2.45),
      new THREE.Vector3(1.82, 2.15, POS.radiator[2] - 0.12),
    ]);
    const upperHose = new THREE.TubeGeometry(upperHoseCurve, 22, 0.095, 8, false);

    // Lower Cold Coolant Hose (Bottom of Radiator -> Belt-Driven Water Pump)
    const lowerHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.82, 0.82, POS.radiator[2] - 0.12),
      new THREE.Vector3(-2.35, 0.55, 2.65),
      new THREE.Vector3(POS.waterPump[0], POS.waterPump[1], POS.waterPump[2]),
    ]);
    const lowerHose = new THREE.TubeGeometry(lowerHoseCurve, 22, 0.095, 8, false);

    // Heater Core & EGR Cooler Coolant Loop
    const heaterLoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.thermostat[0], POS.thermostat[1] + 0.1, POS.thermostat[2] - 0.4),
      new THREE.Vector3(1.95, 2.75, -1.35), // EGR cooler jacket
      new THREE.Vector3(POS.heaterCore[0] + 0.45, POS.heaterCore[1], POS.heaterCore[2]),
      new THREE.Vector3(POS.heaterCore[0] - 0.45, POS.heaterCore[1], POS.heaterCore[2]),
      new THREE.Vector3(-1.65, 1.95, -1.1),
      new THREE.Vector3(POS.waterPump[0], POS.waterPump[1] + 0.15, POS.waterPump[2] - 0.25),
    ]);
    const heaterLoop = new THREE.TubeGeometry(heaterLoopCurve, 28, 0.052, 6, false);

    // Translucent Coolant Expansion Tank (spherical/cylindrical pressurized bottle)
    const tankBottle = new THREE.CylinderGeometry(0.32, 0.28, 0.56, 14);
    const tankCap = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12);
    const tankFluid = new THREE.CylinderGeometry(0.28, 0.25, 0.3, 12);
    const overflowHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.coolantTank[0], POS.coolantTank[1] - 0.28, POS.coolantTank[2]),
      new THREE.Vector3(-2.45, 2.25, 3.65),
      new THREE.Vector3(-1.75, 2.15, POS.radiator[2] - 0.1),
    ]);
    const overflowHose = new THREE.TubeGeometry(overflowHoseCurve, 14, 0.032, 6, false);

    // Water Pump housing + Thermostat housing + Heater Core
    const waterPump = new THREE.CylinderGeometry(0.22, 0.25, 0.28, 12);
    const thermostat = new THREE.CylinderGeometry(0.18, 0.2, 0.34, 12);
    const heaterCore = new THREE.BoxGeometry(1.05, 0.55, 0.24);

    return {
      radCore,
      radEndTank,
      radFinLine,
      fanShroud,
      fanHub,
      fanBlade,
      upperHose,
      lowerHose,
      heaterLoop,
      tankBottle,
      tankCap,
      tankFluid,
      overflowHose,
      waterPump,
      thermostat,
      heaterCore,
    };
  }, []);

  useFrame((_, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry } = liveSim;
    if (state.paused || telemetry.rpm < 100) return;
    // Fans spin smoothly at low speed when warm, fast when ECT >= 85°C
    const fanSpeed = telemetry.coolantTempC >= 85 ? 11.5 : 2.5;
    if (fanLeftRef.current) fanLeftRef.current.rotation.z -= fanSpeed * dt;
    if (fanRightRef.current) fanRightRef.current.rotation.z -= fanSpeed * dt;
  });

  if (!visible) return null;

  return (
    <group>
      {/* 1. FRONT ALUMINUM RADIATOR & DUAL ELECTRIC COOLING FANS */}
      <PartGroup
        partId="radiator_fans"
        badgeOffset={[POS.radiator[0], POS.radiator[1] + 1.0, POS.radiator[2]]}
        showBadgeWhenRealCase
      >
        <group position={POS.radiator}>
          <WireMesh
            geometry={geos.radCore}
            edgeColor="#2dd4bf"
            fillColor="#0f2f2e"
            fillOpacity={0.2}
            verifiedHealthy={realCaseMode}
            selected={selectedPartId === 'radiator_fans'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {[-0.55, -0.25, 0.05, 0.35, 0.62].map((dy) => (
            <WireMesh key={dy} geometry={geos.radFinLine} position={[0, dy, 0]} edgeColor="#5eead4" fillOpacity={0.14} clippingPlanes={clippingPlanes} />
          ))}
          <WireMesh geometry={geos.radEndTank} position={[-1.82, 0, 0]} edgeColor="#06b6d4" fillOpacity={0.34} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.radEndTank} position={[1.82, 0, 0]} edgeColor="#f43f5e" fillOpacity={0.34} clippingPlanes={clippingPlanes} />

          {/* Dual Electric Cooling Fans mounted behind radiator */}
          {([-0.86, 0.86] as const).map((fx, fi) => (
            <group key={fi} position={[fx, 0, -0.2]}>
              <WireMesh geometry={geos.fanShroud} edgeColor="#64748b" fillOpacity={0.25} clippingPlanes={clippingPlanes} />
              <group ref={fi === 0 ? fanLeftRef : fanRightRef}>
                <WireMesh geometry={geos.fanHub} rotation={[Math.PI / 2, 0, 0]} edgeColor="#94a3b8" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
                {[0, 1, 2, 3, 4, 5].map((b) => {
                  const a = (b / 6) * Math.PI * 2;
                  return (
                    <group key={b} rotation={[0, 0, a]}>
                      <WireMesh geometry={geos.fanBlade} position={[0.28, 0, 0]} rotation={[0.35, 0, 0]} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
                    </group>
                  );
                })}
              </group>
            </group>
          ))}
        </group>
      </PartGroup>

      {/* 2. WATER PUMP, THERMOSTAT, EXPANSION TANK & CABIN HEATER CORE */}
      <PartGroup
        partId="coolant_pump_thermostat"
        badgeOffset={[POS.coolantTank[0], POS.coolantTank[1] + 0.55, POS.coolantTank[2]]}
        showBadgeWhenRealCase
      >
        <WireMesh geometry={geos.upperHose} edgeColor="#fb7185" fillColor="#881337" fillOpacity={0.28} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.lowerHose} edgeColor="#22d3ee" fillColor="#164e63" fillOpacity={0.28} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.heaterLoop} edgeColor="#2dd4bf" fillOpacity={0.24} clippingPlanes={clippingPlanes} />

        {/* Expansion Tank + Pink Toyota Super Long Life Coolant */}
        <group position={POS.coolantTank}>
          <WireMesh geometry={geos.tankBottle} edgeColor="#e2e8f0" fillColor="#1e293b" fillOpacity={0.18} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.tankCap} position={[0, 0.32, 0]} edgeColor="#facc15" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
          <mesh geometry={geos.tankFluid} position={[0, -0.1, 0]}>
            <meshBasicMaterial color="#f43f5e" transparent opacity={0.45} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
        <WireMesh geometry={geos.overflowHose} edgeColor="#fda4af" fillOpacity={0.25} clippingPlanes={clippingPlanes} />

        {/* Water Pump, Thermostat & Cabin Heater Core */}
        <WireMesh geometry={geos.waterPump} position={POS.waterPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#22d3ee" fillColor="#164e63" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.thermostat} position={POS.thermostat} edgeColor="#fb7185" fillColor="#4c0519" fillOpacity={0.38} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.heaterCore} position={POS.heaterCore} edgeColor="#2dd4bf" fillColor="#134e4a" fillOpacity={0.26} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
};
