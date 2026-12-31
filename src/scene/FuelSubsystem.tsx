import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { computeEngineKinematics } from '../engine/kinematics';
import { CYLINDER_X, DECK_Y, POS } from '../data/dimensions';
import { createFuelTankGeometry } from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface FuelSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

const PrdUnpluggedBadge: React.FC<{ railLeakRatio: number }> = ({ railLeakRatio }) => {
  const prdLeakMlMin = useSimulatorStore((s) => s.telemetry.prdLeakMlMin);
  return (
    <Html position={[POS.commonRail[0] + 1.85, POS.commonRail[1] + 0.42, POS.commonRail[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div style={{ background: railLeakRatio > 0.3 ? 'rgba(153,27,27,0.95)' : 'rgba(20,83,45,0.95)', border: '1px solid #38bdf8', color: '#f8fafc', padding: '2px 6px', borderRadius: 4, fontSize: '9px', fontWeight: 800, whiteSpace: 'nowrap' }}>
        PRD FİŞ ÇIXARILIB: {prdLeakMlMin > 15 ? `SIZIR (${prdLeakMlMin} mL/dəq)` : 'QURU (OK ✓)'}
      </div>
    </Html>
  );
};

/**
 * Live 60 FPS Fuel Physics, Rear 60L Saddle Tank & Diagnostic Visuals
 * (paired 1:1 with Blender Studio CAD GLBs for Common Rail, 5x 6mm Steel Lines, P-Clamps,
 *  4.5mm Obratka Rail, Denso HP3/SCV, 4-Hose Fuel Filter & Piezo Upper Bodies!).
 */
export const FuelSubsystem: React.FC<FuelSubsystemProps> = React.memo(({ clippingPlanes }) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.fuel);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const faults = useSimulatorStore((s) => s.faults);
  const prdUnpluggedTest = useSimulatorStore((s) => s.controls.prdUnpluggedTest);

  const sprayRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const airBubblesRef = useRef<THREE.Group>(null);
  const fifthFeedPulsesRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const fuelTank = createFuelTankGeometry();
    const tankPickupRing = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
    const fillerNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelTank[0] + 1.28, POS.fuelTank[1] + 0.22, POS.fuelTank[2] - 0.35),
      new THREE.Vector3(4.65, 0.45, -24.85),
      new THREE.Vector3(6.85, 2.35, -25.95),
      new THREE.Vector3(7.95, 4.18, -26.25),
    ]);
    const fillerNeck = new THREE.TubeGeometry(fillerNeckCurve, 26, 0.085, 16, false);

    const underbodySupplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelTank[0] + 0.45, POS.fuelTank[1] + 0.45, POS.fuelTank[2] + 0.75),
      new THREE.Vector3(2.25, -0.85, -16.5),
      new THREE.Vector3(2.35, -0.85, -8.5),
      new THREE.Vector3(2.55, 1.25, -2.55),
      new THREE.Vector3(POS.fuelFilter[0] + 0.09, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] - 0.09),
    ]);
    const underbodySupply = new THREE.TubeGeometry(underbodySupplyCurve, 44, 0.04, 14, false);

    const underbodyReturnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelFilter[0] - 0.09, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] - 0.09),
      new THREE.Vector3(2.35, 1.15, -2.55),
      new THREE.Vector3(2.15, -0.92, -8.5),
      new THREE.Vector3(2.05, -0.92, -16.5),
      new THREE.Vector3(POS.fuelTank[0] + 0.22, POS.fuelTank[1] + 0.45, POS.fuelTank[2] + 0.75),
    ]);
    const underbodyReturn = new THREE.TubeGeometry(underbodyReturnCurve, 42, 0.032, 14, false);

    const lpLineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelFilter[0] + 0.09, POS.fuelFilter[1] + 0.52, POS.fuelFilter[2] + 0.09),
      new THREE.Vector3(2.78, 3.36, -0.95),
      new THREE.Vector3(2.72, 3.32, -0.22),
      new THREE.Vector3(2.54, 3.26, -0.22),
    ]);

    const fifthFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.20, 3.06, 0.18),
      new THREE.Vector3(2.38, 3.16, -0.28),
      new THREE.Vector3(2.14, 3.18, -0.78),
      new THREE.Vector3(1.68, 3.02, -0.96),
    ]);
    const fifthPulseBead = new THREE.SphereGeometry(0.042, 10, 10);
    const copperWasher = new THREE.CylinderGeometry(0.078, 0.078, 0.034, 24);
    const sprayCone = new THREE.ConeGeometry(0.28, 0.48, 24, 1, true);
    const fuelAirBubble = new THREE.SphereGeometry(0.036, 12, 12);

    return {
      fuelTank,
      tankPickupRing,
      fillerNeck,
      underbodySupply,
      underbodyReturn,
      lpLineCurve,
      fifthFeedCurve,
      fifthPulseBead,
      copperWasher,
      sprayCone,
      fuelAirBubble,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const { runtime, telemetry } = liveSim;
    const storeState = useSimulatorStore.getState();
    const f = storeState.faults;
    const postInjOn = storeState.controls.dpnrRegenActive || storeState.controls.tsbPluggedHoseRegenTest;
    const firingAllowed =
      (telemetry.ignitionState === 'running' && telemetry.actualRailPressureMpa > 18) ||
      (telemetry.ignitionState === 'cranking' && telemetry.actualRailPressureMpa >= 30);
    const kin = computeEngineKinematics(
      runtime.crankAngleDeg,
      telemetry.cylinderCombustionQuality,
      f.compressionLoss,
      firingAllowed,
      postInjOn
    );

    if (airBubblesRef.current) {
      const showAir = f.airInFuelLine > 0.2 && telemetry.rpm > 120;
      airBubblesRef.current.visible = showAir;
      if (showAir) {
        airBubblesRef.current.children.forEach((b, i) => {
          const u = ((t * (0.55 + f.airInFuelLine * 0.85) + i * 0.16) % 1);
          const pt = geos.lpLineCurve.getPointAt(u);
          b.position.set(pt.x, pt.y, pt.z);
        });
      }
    }

    if (fifthFeedPulsesRef.current) {
      const showFeed =
        (telemetry.fifthInjectorDosing || storeState.selectedPartId === 'fifth_injector') &&
        telemetry.rpm > 120 &&
        storeState.xrayMode;
      fifthFeedPulsesRef.current.visible = showFeed;
      if (showFeed) {
        fifthFeedPulsesRef.current.children.forEach((p, idx) => {
          const u = (t * (telemetry.fifthInjectorDosing ? 1.05 : 0.55) + idx / 6) % 1;
          const pt = geos.fifthFeedCurve.getPointAt(u);
          p.position.set(pt.x, pt.y, pt.z);
        });
      }
    }

    kin.cylinders.forEach((c, idx) => {
      const mesh = sprayRefs.current[idx];
      if (!mesh) return;
      const injFault = f.injectorFaults[idx];
      const active =
        (storeState.xrayMode || storeState.cutawayAxis !== 'none') &&
        firingAllowed &&
        (c.injectionActive || c.pilotInjectionActive || c.postInjectionActive);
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

  return (
    <group>
      {/* 0. REAR 60L SADDLE DIESEL FUEL TANK & UNDERBODY SUPPLY/RETURN LINES */}
      <PartGroup partId="fuel_tank_lines" badgeOffset={[POS.fuelTank[0], POS.fuelTank[1] + 0.8, POS.fuelTank[2]]}>
        <WireMesh
          geometry={geos.fuelTank}
          position={POS.fuelTank}
          edgeColor="#475569"
          fillColor="#181c22"
          fillOpacity={0.95}
          metalness={0.12}
          roughness={0.62}
          selected={selectedPartId === 'fuel_tank_lines'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.tankPickupRing}
          position={[POS.fuelTank[0], POS.fuelTank[1] + 0.45, POS.fuelTank[2]]}
          edgeColor="#94a3b8"
          fillColor="#64748b"
          fillOpacity={0.92}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.fillerNeck} edgeColor="#64748b" fillColor="#334155" fillOpacity={0.94} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.underbodySupply} edgeColor="#64748b" fillColor="#475569" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.underbodyReturn} edgeColor="#475569" fillColor="#334155" fillOpacity={0.92} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* Diagnostic Air-Bubble Beads & 5th-Injector Feed Pulses */}
      <group ref={airBubblesRef} visible={false}>
        {[0, 1, 2, 3, 4, 5].map((bi) => (
          <mesh key={bi} geometry={geos.fuelAirBubble}>
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.92} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={fifthFeedPulsesRef} visible={false}>
        {[0, 1, 2, 3, 4, 5].map((fi) => (
          <mesh key={fi} geometry={geos.fifthPulseBead}>
            <meshBasicMaterial color="#4ade80" transparent opacity={0.92} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        ))}
      </group>

      {show3DBadges && prdUnpluggedTest && <PrdUnpluggedBadge railLeakRatio={faults.railLeakRatio} />}

      {/* 4x Internal Piezo Spray Cones & 3.0mm Copper Fire-Seal Washers (visible in X-Ray/Cutaway!) */}
      <PartGroup partId="piezo_injectors" badgeOffset={[0, 4.55, 0]}>
        {CYLINDER_X.map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            <WireMesh geometry={geos.copperWasher} position={[0, 2.58, 0]} edgeColor="#fb923c" fillColor="#c2410c" fillOpacity={0.94} metalness={0.92} roughness={0.26} clippingPlanes={clippingPlanes} />
            {(faults.piezoUncodedOrDoubleWasher ?? 0) > 0.3 && (
              <WireMesh geometry={geos.copperWasher} position={[0, 2.54, 0]} edgeColor="#ff2e4c" fillColor="#991b1b" fillOpacity={0.95} faultLevel={0.9} clippingPlanes={clippingPlanes} />
            )}
            <mesh ref={(el) => { sprayRefs.current[idx] = el; }} geometry={geos.sprayCone} position={[0, DECK_Y - 0.14, 0]} visible={false}>
              <meshBasicMaterial color="#4ade80" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        ))}
      </PartGroup>
    </group>
  );
});
