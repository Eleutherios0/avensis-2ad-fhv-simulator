import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { CYLINDER_X, POS } from '../data/dimensions';
import { mergeStaticGeometries } from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface IntakeTurboSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

const ThrottleChokeBadge: React.FC = () => {
  const actualThrottlePct = useSimulatorStore((s) => s.telemetry.actualThrottlePct);
  const mapKpa = useSimulatorStore((s) => s.telemetry.mapKpa);
  return (
    <Html position={[POS.dieselThrottle[0], POS.dieselThrottle[1] + 0.42, POS.dieselThrottle[2] + 0.25]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div style={{ background: 'rgba(120, 53, 15, 0.94)', border: '1px solid #fbbf24', color: '#fef3c7', padding: '2px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
        THR {actualThrottlePct.toFixed(0)}% • MAP {mapKpa.toFixed(0)} kPa
      </div>
    </Html>
  );
};

/**
 * Live 60 FPS Animated Intake & Turbo Compressor Internals (paired 1:1 with Blender Studio CAD GLBs):
 * - Spinning 10-blade VNT Compressor Impeller inside the GLB Aluminum Compressor Volute
 * - Live Vertical Diesel Throttle Butterfly Plate rotating inside the vertical 26100-0R010 Throttle Body
 * - Dynamic Carbon Soot Crust buildup inside the Cast-Aluminum Intake Plenum (visible in X-Ray / Cutaway!)
 * - Boost Leak & Throttle Choke live 3D diagnostic badges
 */
export const IntakeTurboSubsystem: React.FC<IntakeTurboSubsystemProps> = React.memo(({
  clippingPlanes,
}) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.intake_turbo);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const faults = useSimulatorStore((s) => s.faults);
  const isThrottleChoking = useSimulatorStore((s) => s.telemetry.actualThrottlePct > 55);
  const preIcTempC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.intakePreIcTempC / 5) * 5 : 42
  );

  const compressorWheelRef = useRef<THREE.Group>(null);
  const throttleButterflyRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const compHub = new THREE.CylinderGeometry(0.08, 0.24, 0.22, 28);
    compHub.rotateZ(-Math.PI / 2);
    const singleCompBlade = new THREE.BoxGeometry(0.18, 0.13, 0.018);
    const bladeParts = Array.from({ length: 10 }, (_, bi) => {
      const a = (bi / 10) * Math.PI * 2;
      const b = singleCompBlade.clone();
      b.rotateX(a - 0.35);
      b.translate(-0.02, Math.cos(a) * 0.145, Math.sin(a) * 0.145);
      return b;
    });
    const mergedCompBlades = mergeStaticGeometries(bladeParts);
    singleCompBlade.dispose();
    bladeParts.forEach((p) => p.dispose());

    const butterflyPlate = new THREE.CylinderGeometry(0.21, 0.21, 0.035, 28);
    const sootCrust = new THREE.CylinderGeometry(0.115, 0.115, 0.45, 16);

    return {
      compHub,
      mergedCompBlades,
      butterflyPlate,
      sootCrust,
    };
  }, []);

  useFrame((_, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry } = liveSim;
    const spinSpeed = (telemetry.rpm / 600) * 14 * Math.max(0.25, state.timeScale * 5);
    if (compressorWheelRef.current && !state.paused) {
      compressorWheelRef.current.rotation.x += spinSpeed * dt;
    }
    if (throttleButterflyRef.current) {
      // Vertical throttle bore (Y-axis): 0% closed = vertical plate (parallel to airflow), 100% closed = horizontal plate!
      const closedRad = (telemetry.actualThrottlePct / 100) * (Math.PI * 0.48);
      throttleButterflyRef.current.rotation.x = THREE.MathUtils.lerp(
        throttleButterflyRef.current.rotation.x,
        Math.PI * 0.5 - closedRad,
        0.18
      );
    }
  });

  if (!visible) return null;

  const sootScale = Math.min(1, Math.max(0, (faults.intakeManifoldSootMm - 1.0) / 6.0));

  return (
    <group>
      {/* 1. SPINNING 10-BLADE VNT COMPRESSOR IMPELLER (inside GLB Compressor Volute at POS.turboCenter + 0.36 X!) */}
      <PartGroup partId="vnt_turbo" suppressBadge>
        <group position={[POS.turboCenter[0] + 0.36, POS.turboCenter[1], POS.turboCenter[2]]}>
          <group ref={compressorWheelRef}>
            <WireMesh geometry={geos.compHub} edgeColor="#e2e8f0" fillColor="#cbd5e1" fillOpacity={0.95} metalness={0.92} roughness={0.2} tempC={preIcTempC} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.mergedCompBlades} edgeColor="#f8fafc" fillColor="#cbd5e1" fillOpacity={0.95} metalness={0.92} roughness={0.2} clippingPlanes={clippingPlanes} />
          </group>
        </group>
      </PartGroup>

      {/* 2. BOOST LEAK BADGE */}
      {show3DBadges && !activeMicroCutaway && faults.boostLeakRatio > 0.25 && (
        <Html position={[-1.62, 1.48, 2.25]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div style={{ background: 'rgba(154, 52, 18, 0.92)', border: '1px solid #fb923c', color: '#ffedd5', padding: '2px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
            💨 BOOST LEAK {Math.round(faults.boostLeakRatio * 100)}%
          </div>
        </Html>
      )}

      {/* 3. LIVE VERTICAL DIESEL THROTTLE BUTTERFLY PLATE (inside vertical GLB 26100-0R010 body!) */}
      <PartGroup partId="diesel_throttle" suppressBadge>
        <group position={POS.dieselThrottle}>
          <group ref={throttleButterflyRef} rotation={[Math.PI / 2, 0, 0]}>
            <WireMesh geometry={geos.butterflyPlate} edgeColor={isThrottleChoking ? '#ff2e4c' : '#fde047'} fillColor="#d4af37" fillOpacity={0.94} metalness={0.88} roughness={0.24} clippingPlanes={clippingPlanes} />
          </group>
        </group>
        {show3DBadges && !activeMicroCutaway && isThrottleChoking && <ThrottleChokeBadge />}
      </PartGroup>

      {/* 4. INTERNAL CARBON SOOT CRUST BUILDUP (visible in X-Ray / Cutaway when soot fault is active!) */}
      {sootScale > 0.1 && xrayMode && (
        <PartGroup partId="intake_manifold" suppressBadge>
          {CYLINDER_X.map((cx, i) => (
            <mesh
              key={i}
              geometry={geos.sootCrust}
              position={[cx, POS.intakeManifold[1], POS.intakeManifold[2] - 0.12]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[0.45 + 0.55 * sootScale, 1, 0.45 + 0.55 * sootScale]}
            >
              <meshStandardMaterial color="#181210" roughness={0.95} transparent opacity={0.55 + 0.35 * sootScale} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </PartGroup>
      )}
    </group>
  );
});
