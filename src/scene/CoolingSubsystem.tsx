import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { POS } from '../data/dimensions';
import {
  createRibbedPulleyGeometry,
  createRoundedBoxGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface CoolingSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Live 60 FPS Animated Cooling Kinematics & Diagnostics (paired 1:1 with Blender Studio CAD GLB):
 * - Dual Electric Radiator Cooling Fans spinning dynamically based on coolantTempC
 * - Belt-Driven Water Pump Pulley at X=-2.60 synced to Crankshaft angle
 * - Live Cylinder #2 Head-Gasket Gas Bubbles rising inside the Translucent SLLC Expansion Tank
 * - Cabin Heater Core + Thermal Thermostat Badge
 */
const ThermostatThermalBadge: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  return (
    <Html position={[POS.thermostat[0] - 0.35, POS.thermostat[1] + 0.42, POS.thermostat[2] + 0.2]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div style={{ background: telemetry.thermostatOpenPct > 3 ? 'rgba(133, 77, 14, 0.94)' : 'rgba(15, 23, 42, 0.92)', border: telemetry.thermostatOpenPct > 3 ? '1px solid #facc15' : '1px solid #38bdf8', color: '#f8fafc', padding: '2px 6px', borderRadius: 4, fontSize: '9.5px', fontWeight: 800, whiteSpace: 'nowrap' }}>
        {telemetry.thermostatOpenPct > 3
          ? `🌡 TERMOSTAT AÇIQ ${telemetry.thermostatOpenPct.toFixed(0)}% (RAD ${telemetry.radiatorTempC.toFixed(0)}°C)`
          : `❄ TERMOSTAT BAĞLI <82°C (BLOK ${telemetry.coolantTempC.toFixed(0)}°C | RAD ${telemetry.radiatorTempC.toFixed(0)}°C)`}
      </div>
    </Html>
  );
};

export const CoolingSubsystem: React.FC<CoolingSubsystemProps> = React.memo(({ clippingPlanes }) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.cooling);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const faults = useSimulatorStore((s) => s.faults);
  const coolantThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.coolantTempC / 3) * 3 : 85
  );
  const coolantPressBar = useSimulatorStore((s) =>
    (s.faults.headGasketCyl2Leak ?? 0) > 0.3 && s.show3DBadges ? s.telemetry.coolantPressureBar : 1.0
  );

  const fanLeftRef = useRef<THREE.Group>(null);
  const fanRightRef = useRef<THREE.Group>(null);
  const waterPumpPulleyRef = useRef<THREE.Group>(null);
  const hgBubblesRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const fanHub = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 24);
    fanHub.rotateX(Math.PI / 2);
    const singleFanBlade = createRoundedBoxGeometry(0.46, 0.09, 0.02, 0.008);
    const fanBladeParts = Array.from({ length: 6 }, (_, b) => {
      const a = (b / 6) * Math.PI * 2;
      const bl = singleFanBlade.clone();
      bl.rotateX(0.35);
      bl.translate(0.28, 0, 0);
      bl.rotateZ(a);
      return bl;
    });
    const mergedFanBlades = mergeStaticGeometries(fanBladeParts);
    singleFanBlade.dispose();
    fanBladeParts.forEach((p) => p.dispose());

    const gasBubble = new THREE.SphereGeometry(0.036, 12, 12);
    const waterPumpPulley = createRibbedPulleyGeometry(0.21, 0.13, 5);
    const heaterCore = createRoundedBoxGeometry(1.05, 0.55, 0.24, 0.05);

    return {
      fanHub,
      mergedFanBlades,
      gasBubble,
      waterPumpPulley,
      heaterCore,
    };
  }, []);

  useFrame(({ clock }, dt) => {
    const state = useSimulatorStore.getState();
    const { runtime, telemetry } = liveSim;
    if (waterPumpPulleyRef.current) {
      waterPumpPulleyRef.current.rotation.x = ((runtime.crankAngleDeg * Math.PI) / 180) * 1.8;
    }
    if (hgBubblesRef.current) {
      const hg = state.faults.headGasketCyl2Leak ?? 0;
      const showBubbles = hg > 0.2 && telemetry.rpm > 150;
      hgBubblesRef.current.visible = showBubbles;
      if (showBubbles) {
        const t = clock.getElapsedTime();
        hgBubblesRef.current.children.forEach((b, i) => {
          const phase = ((t * (1.8 + hg * 1.6) + i * 0.19) % 1);
          const ang = i * 1.45 + t * 2.2;
          const r = 0.06 + (i % 3) * 0.065;
          b.position.set(Math.cos(ang) * r, -0.20 + phase * 0.38, Math.sin(ang) * r);
          const s = 0.65 + phase * 0.85;
          b.scale.setScalar(s);
        });
      }
    }
    if (state.paused || telemetry.rpm < 100) return;
    const fanSpeed = telemetry.coolantTempC >= 85 ? 11.5 : 2.5;
    if (fanLeftRef.current) fanLeftRef.current.rotation.z -= fanSpeed * dt;
    if (fanRightRef.current) fanRightRef.current.rotation.z -= fanSpeed * dt;
  });

  if (!visible) return null;

  return (
    <group>
      {/* 1. LIVE SPINNING DUAL ELECTRIC RADIATOR FANS (seated inside GLB PA66 shroud!) */}
      <PartGroup partId="radiator_fans" badgeOffset={[POS.radiator[0], POS.radiator[1] + 1.0, POS.radiator[2]]} showBadgeWhenRealCase>
        <group position={POS.radiator}>
          {([-0.86, 0.86] as const).map((fx, fi) => (
            <group key={fi} position={[fx, 0, -0.24]}>
              <group ref={fi === 0 ? fanLeftRef : fanRightRef}>
                <WireMesh geometry={geos.fanHub} edgeColor="#64748b" fillColor="#1e293b" fillOpacity={0.95} metalness={0.2} roughness={0.55} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.mergedFanBlades} edgeColor="#475569" fillColor="#181c22" fillOpacity={0.95} metalness={0.12} roughness={0.58} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          ))}
        </group>
      </PartGroup>

      {/* 2. SPINNING WATER PUMP PULLEY (X=-2.60), CYL #2 GBC GAS BUBBLES & CABIN HEATER CORE */}
      <PartGroup partId="coolant_pump_thermostat" badgeOffset={[POS.coolantTank[0], POS.coolantTank[1] + 0.55, POS.coolantTank[2]]} showBadgeWhenRealCase>
        <group position={POS.coolantTank}>
          <group ref={hgBubblesRef} visible={false}>
            {[0, 1, 2, 3, 4, 5, 6].map((bi) => (
              <mesh key={bi} geometry={geos.gasBubble}>
                <meshBasicMaterial color="#fef08a" transparent opacity={0.85} depthWrite={false} />
              </mesh>
            ))}
          </group>
          {show3DBadges && (faults.headGasketCyl2Leak ?? 0) > 0.3 && (
            <Html position={[0, 0.56, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
              <div style={{ background: 'rgba(153, 27, 27, 0.95)', border: '1px solid #facc15', color: '#fef08a', padding: '2px 6px', borderRadius: 4, fontSize: '9px', fontWeight: 800, whiteSpace: 'nowrap' }}>
                ⚠ GBC #2 QAZLANMA • {coolantPressBar.toFixed(2)} bar
              </div>
            </Html>
          )}
        </group>

        <group ref={waterPumpPulleyRef} position={[-2.6, POS.waterPump[1], POS.waterPump[2]]}>
          <WireMesh geometry={geos.waterPumpPulley} edgeColor="#64748b" fillColor="#1b2028" fillOpacity={0.96} metalness={0.85} roughness={0.28} clippingPlanes={clippingPlanes} />
        </group>
        <WireMesh geometry={geos.heaterCore} position={POS.heaterCore} edgeColor="#94a3b8" fillColor="#94a3b8" fillOpacity={0.9} metalness={0.85} roughness={0.34} tempC={coolantThermalC - 4} clippingPlanes={clippingPlanes} />
        {show3DBadges && thermalViewMode && <ThermostatThermalBadge />}
      </PartGroup>
    </group>
  );
});
