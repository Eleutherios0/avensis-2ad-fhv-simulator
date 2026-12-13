import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { computeEngineKinematics } from '../engine/kinematics';
import { CYLINDER_X, DECK_Y, POS, RAIL_Y, RAIL_Z } from '../data/dimensions';
import { createFuelTankGeometry } from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface FuelSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

export const FuelSubsystem: React.FC<FuelSubsystemProps> = ({ clippingPlanes }) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.fuel);
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const faults = useSimulatorStore((s) => s.faults);

  const sprayRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const railScaleRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // Rear 60L Saddle Fuel Tank + Filler Neck + Underbody Supply/Return Lines (Advanced)
    const fuelTank = createFuelTankGeometry();
    const tankPickupRing = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
    const fillerNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelTank[0] - 1.25, POS.fuelTank[1] + 0.25, POS.fuelTank[2] - 0.1),
      new THREE.Vector3(POS.fuelTank[0] - 1.95, POS.fuelTank[1] + 1.05, POS.fuelTank[2] - 0.35),
      new THREE.Vector3(POS.fuelTank[0] - 2.15, POS.fuelTank[1] + 1.55, POS.fuelTank[2] - 0.4),
    ]);
    const fillerNeck = new THREE.TubeGeometry(fillerNeckCurve, 14, 0.085, 8, false);

    const underbodySupplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelTank[0], POS.fuelTank[1] + 0.45, POS.fuelTank[2] + 0.65),
      new THREE.Vector3(-2.45, -0.45, -6.8),
      new THREE.Vector3(-2.85, -0.42, -3.2),
      new THREE.Vector3(-3.1, 1.35, -1.2),
      new THREE.Vector3(POS.fuelFilter[0], POS.fuelFilter[1] + 0.3, POS.fuelFilter[2]),
    ]);
    const underbodySupply = new THREE.TubeGeometry(underbodySupplyCurve, 32, 0.036, 6, false);

    const underbodyReturnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.hpPumpScv[0] - 0.15, POS.hpPumpScv[1] - 0.22, POS.hpPumpScv[2] - 0.25),
      new THREE.Vector3(-2.65, -0.48, -1.6),
      new THREE.Vector3(-2.25, -0.5, -6.8),
      new THREE.Vector3(POS.fuelTank[0] + 0.22, POS.fuelTank[1] + 0.45, POS.fuelTank[2] + 0.65),
    ]);
    const underbodyReturn = new THREE.TubeGeometry(underbodyReturnCurve, 30, 0.028, 6, false);

    // Cylindrical Fuel Filter + Hand Primer Cap
    const filterCan = new THREE.CylinderGeometry(0.22, 0.2, 0.62, 14);
    const filterPrimer = new THREE.CylinderGeometry(0.14, 0.18, 0.14, 12);
    const lpLineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelFilter[0], POS.fuelFilter[1] - 0.28, POS.fuelFilter[2]),
      new THREE.Vector3(-2.75, 2.35, 0.55),
      new THREE.Vector3(POS.hpPumpScv[0] - 0.25, POS.hpPumpScv[1], POS.hpPumpScv[2] + 0.15),
    ]);
    const lpLine = new THREE.TubeGeometry(lpLineCurve, 20, 0.042, 6, false);

    // Denso HP3 Radial-Piston Supply Pump (cylindrical housing + 3 cam lobes + SCV solenoid)
    const pumpBody = new THREE.CylinderGeometry(0.28, 0.3, 0.52, 14);
    const pumpHead = new THREE.CylinderGeometry(0.16, 0.18, 0.28, 12);
    const scvSolenoid = new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12);
    const hpFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.hpPumpScv[0], POS.hpPumpScv[1] + 0.28, POS.hpPumpScv[2]),
      new THREE.Vector3(-1.55, 3.25, 1.05),
      new THREE.Vector3(-1.55, RAIL_Y, RAIL_Z),
    ]);
    const hpFeedPipe = new THREE.TubeGeometry(hpFeedCurve, 18, 0.046, 6, false);

    // Forged Common Rail + FRP Sensor + Pressure Discharge Valve
    const railTube = new THREE.CylinderGeometry(0.095, 0.095, 3.45, 12);
    const frpSensor = new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10);

    const hpPipes = CYLINDER_X.map((cx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, RAIL_Y, RAIL_Z - 0.08),
        new THREE.Vector3(cx, RAIL_Y + 0.28, 0.45),
        new THREE.Vector3(cx, 3.92, 0.0),
      ]);
      return new THREE.TubeGeometry(curve, 14, 0.032, 6, false);
    });

    const fifthFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.hpPumpScv[0] + 0.2, POS.hpPumpScv[1] + 0.25, POS.hpPumpScv[2] - 0.2),
      new THREE.Vector3(0.4, 3.95, -0.95),
      new THREE.Vector3(POS.fifthInjector[0], POS.fifthInjector[1] + 0.35, POS.fifthInjector[2]),
    ]);
    const fifthFeedPipe = new THREE.TubeGeometry(fifthFeedCurve, 24, 0.028, 6, false);

    // Denso Piezo Injector tapered silhouette
    const injectorUpper = new THREE.CylinderGeometry(0.085, 0.072, 0.72, 10);
    const injectorPiezoHead = new THREE.CylinderGeometry(0.11, 0.09, 0.22, 8);
    const injectorNozzle = new THREE.CylinderGeometry(0.055, 0.028, 0.56, 8);
    const sprayCone = new THREE.ConeGeometry(0.28, 0.48, 12, 1, true);

    return {
      fuelTank,
      tankPickupRing,
      fillerNeck,
      underbodySupply,
      underbodyReturn,
      filterCan,
      filterPrimer,
      lpLine,
      pumpBody,
      pumpHead,
      scvSolenoid,
      hpFeedPipe,
      railTube,
      frpSensor,
      hpPipes,
      fifthFeedPipe,
      injectorUpper,
      injectorPiezoHead,
      injectorNozzle,
      sprayCone,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { runtime, telemetry } = liveSim;
    const storeState = useSimulatorStore.getState();
    const f = storeState.faults;
    const postInjOn = storeState.controls.dpnrRegenActive || storeState.controls.tsbPluggedHoseRegenTest;
    const running = telemetry.rpm > 100;
    const kin = computeEngineKinematics(
      runtime.crankAngleDeg,
      telemetry.cylinderCombustionQuality,
      f.compressionLoss,
      running,
      postInjOn
    );

    if (railScaleRef.current) {
      const instability = f.scvSticking * 0.14 * Math.sin(t * 14) + f.railLeakRatio * -0.1;
      const pNorm = Math.min(1.18, Math.max(0.75, 0.92 + telemetry.actualRailPressureMpa / 650 + instability));
      railScaleRef.current.scale.set(1, pNorm, pNorm);
    }

    kin.cylinders.forEach((c, idx) => {
      const mesh = sprayRefs.current[idx];
      if (!mesh) return;
      const injFault = f.injectorFaults[idx];
      const railOk = telemetry.actualRailPressureMpa > 14;
      const active = railOk && (c.injectionActive || c.pilotInjectionActive || c.postInjectionActive);
      mesh.visible = active;
      if (active) {
        const isPilot = c.pilotInjectionActive && !c.injectionActive;
        const isPost = c.postInjectionActive && !c.injectionActive;
        const stageScale = isPilot ? 0.52 : isPost ? 0.68 : 1.0;
        const scaleMult = stageScale * Math.max(0.25, 1 - injFault * 0.65);
        mesh.scale.set(scaleMult, scaleMult, scaleMult);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.set(injFault > 0.35 ? '#f97316' : isPost ? '#fbbf24' : '#4ade80');
        mat.opacity = isPilot ? 0.5 : isPost ? 0.68 : 0.85;
      }
    });
  });

  if (!visible) return null;

  const pumpFault = Math.max(faults.scvSticking, faults.airInFuelLine * 0.7);
  const maxInjFault = Math.max(...faults.injectorFaults);

  return (
    <group>
      {/* 0. REAR 60L SADDLE DIESEL FUEL TANK & UNDERBODY LINES (ADVANCED MODE) */}
      {uiMode === 'advanced' && (
        <PartGroup partId="fuel_tank_lines" badgeOffset={[POS.fuelTank[0], POS.fuelTank[1] + 0.8, POS.fuelTank[2]]}>
          <WireMesh
            geometry={geos.fuelTank}
            position={POS.fuelTank}
            edgeColor="#22c55e"
            fillColor="#052e16"
            fillOpacity={0.22}
            selected={selectedPartId === 'fuel_tank_lines'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh
            geometry={geos.tankPickupRing}
            position={[POS.fuelTank[0], POS.fuelTank[1] + 0.45, POS.fuelTank[2]]}
            edgeColor="#86efac"
            fillOpacity={0.4}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.fillerNeck} edgeColor="#4ade80" fillOpacity={0.24} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.underbodySupply} edgeColor="#22c55e" fillOpacity={0.3} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.underbodyReturn} edgeColor="#15803d" fillOpacity={0.25} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 1. FUEL FILTER & LOW-PRESSURE LINE */}
      {(uiMode === 'advanced' || faults.airInFuelLine > 0.2) && (
        <PartGroup partId="fuel_filter" badgeOffset={[POS.fuelFilter[0], POS.fuelFilter[1] + 0.55, POS.fuelFilter[2]]}>
          <WireMesh
            geometry={geos.filterCan}
            position={POS.fuelFilter}
            edgeColor={faults.airInFuelLine > 0.25 ? '#f87171' : '#22c55e'}
            fillColor="#052e16"
            fillOpacity={0.28}
            faultLevel={faults.airInFuelLine}
            selected={selectedPartId === 'fuel_filter'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.filterPrimer} position={[POS.fuelFilter[0], POS.fuelFilter[1] + 0.36, POS.fuelFilter[2]]} edgeColor="#86efac" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.lpLine} edgeColor={faults.airInFuelLine > 0.25 ? '#fb923c' : '#4ade80'} fillOpacity={0.22} faultLevel={faults.airInFuelLine} clippingPlanes={clippingPlanes} />
        </PartGroup>
      )}

      {/* 2. DENSO HP3 SUPPLY PUMP & SCV */}
      <PartGroup
        partId="hp_pump_scv"
        badgeOffset={[POS.hpPumpScv[0], POS.hpPumpScv[1] + 0.62, POS.hpPumpScv[2]]}
        showBadgeWhenRealCase
        overrideFaultActive={pumpFault > 0.25}
      >
        <group position={POS.hpPumpScv}>
          <WireMesh
            geometry={geos.pumpBody}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#22c55e"
            fillColor="#064e3b"
            fillOpacity={0.3}
            faultLevel={pumpFault}
            verifiedHealthy={realCaseMode && pumpFault === 0}
            selected={selectedPartId === 'hp_pump_scv'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.pumpHead} position={[0, 0.26, 0]} edgeColor="#4ade80" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.pumpHead} position={[0, -0.14, 0.22]} rotation={[1.1, 0, 0]} edgeColor="#4ade80" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <WireMesh
            geometry={geos.scvSolenoid}
            position={[-0.35, 0.12, 0.2]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor={faults.scvSticking > 0.25 ? '#ff2e4c' : '#86efac'}
            fillColor="#14532d"
            fillOpacity={0.45}
            faultLevel={faults.scvSticking}
            clippingPlanes={clippingPlanes}
          />
        </group>
        <WireMesh geometry={geos.hpFeedPipe} edgeColor="#4ade80" fillOpacity={0.26} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.fifthFeedPipe} edgeColor="#34d399" fillOpacity={0.22} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 3. COMMON RAIL ACCUMULATOR & FRP SENSOR */}
      <PartGroup
        partId="common_rail"
        badgeOffset={[0, RAIL_Y + 0.45, RAIL_Z]}
        showBadgeWhenRealCase
        overrideFaultActive={faults.railLeakRatio > 0.25}
      >
        <group ref={railScaleRef} position={POS.commonRail}>
          <WireMesh
            geometry={geos.railTube}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor="#22c55e"
            fillColor="#065f46"
            fillOpacity={0.34}
            faultLevel={faults.railLeakRatio}
            verifiedHealthy={realCaseMode && faults.railLeakRatio === 0}
            selected={selectedPartId === 'common_rail'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.frpSensor} position={[-1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#a7f3d0" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.frpSensor} position={[1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor={faults.railLeakRatio > 0.25 ? '#ff2e4c' : '#fde047'} fillOpacity={0.42} faultLevel={faults.railLeakRatio} clippingPlanes={clippingPlanes} />
        </group>
        {geos.hpPipes.map((pipeGeo, idx) => (
          <WireMesh key={idx} geometry={pipeGeo} edgeColor="#4ade80" fillOpacity={0.25} faultLevel={faults.railLeakRatio * 0.7} clippingPlanes={clippingPlanes} />
        ))}
      </PartGroup>

      {/* 4. 4x DENSO PIEZOELECTRIC INJECTORS */}
      <PartGroup
        partId="piezo_injectors"
        badgeOffset={[0, 4.55, 0]}
        showBadgeWhenRealCase
        overrideFaultActive={maxInjFault > 0.25}
      >
        {CYLINDER_X.map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            <WireMesh geometry={geos.injectorPiezoHead} position={[0, 4.02, 0]} edgeColor={faults.injectorFaults[idx] > 0.25 ? '#ff2e4c' : '#22c55e'} fillColor="#065f46" fillOpacity={0.42} faultLevel={faults.injectorFaults[idx]} verifiedHealthy={realCaseMode && faults.injectorFaults[idx] === 0} selected={selectedPartId === 'piezo_injectors'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.injectorUpper} position={[0, 3.55, 0]} edgeColor="#4ade80" fillColor="#064e3b" fillOpacity={0.34} faultLevel={faults.injectorFaults[idx]} verifiedHealthy={realCaseMode && faults.injectorFaults[idx] === 0} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.injectorNozzle} position={[0, 2.86, 0]} edgeColor="#86efac" fillColor="#064e3b" fillOpacity={0.4} clippingPlanes={clippingPlanes} />
            <mesh ref={(el) => { sprayRefs.current[idx] = el; }} geometry={geos.sprayCone} position={[0, DECK_Y - 0.14, 0]} visible={false}>
              <meshBasicMaterial color="#4ade80" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        ))}
      </PartGroup>
    </group>
  );
};
