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
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

interface CoolingSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Complete Toyota Avensis T25 2AD-FHV Cooling System (verified against ad_cooling.png & Bildeler.no EGtDR7JFO2Y):
 * - Front Finned Aluminum Radiator + Dual Electric Cooling Fans
 * - Coolant Expansion Reservoir mounted right behind the Passenger (-X) side of the radiator shroud
 * - Thermostat Housing & Belt-Driven Water Pump BOTH on the Passenger (-X) front-lower block face (ad_cooling.png #8)
 * - Rear-Left EGR Cooler -> Water-Cooled VNT Turbo Jacket -> Cabin Heater Core coolant loop!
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
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const faults = useSimulatorStore((s) => s.faults);
  const thermostatOpen = useSimulatorStore((s) => s.telemetry.thermostatOpenPct > 5);
  const coolantThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.coolantTempC / 3) * 3 : 85
  );
  const radThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.radiatorTempC / 3) * 3 : 42
  );
  const coolantPressBar = useSimulatorStore((s) =>
    (s.faults.headGasketCyl2Leak ?? 0) > 0.3 && s.show3DBadges ? s.telemetry.coolantPressureBar : 1.0
  );

  const fanLeftRef = useRef<THREE.Group>(null);
  const fanRightRef = useRef<THREE.Group>(null);
  const waterPumpPulleyRef = useRef<THREE.Group>(null);
  const hgBubblesRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const radCore = createRoundedBoxGeometry(3.55, 1.55, 0.2, 0.06);
    const radEndTank = new THREE.CylinderGeometry(0.14, 0.14, 1.62, 28);
    const singleRadFin = new THREE.BoxGeometry(3.52, 0.025, 0.2);
    const radFinParts = [-0.55, -0.25, 0.05, 0.35, 0.62].map((dy) => {
      const f = singleRadFin.clone();
      f.translate(0, dy, 0);
      return f;
    });
    const mergedRadFins = mergeStaticGeometries(radFinParts);
    singleRadFin.dispose();
    radFinParts.forEach((p) => p.dispose());

    const fanShroud = new THREE.TorusGeometry(0.56, 0.045, 14, 36);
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

    // Upper Hot Coolant Hose (High-Poly 48x24)
    const upperHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.58, 2.45, 0.88),
      new THREE.Vector3(-1.95, 2.38, 2.45),
      new THREE.Vector3(-1.62, 2.15, POS.radiator[2] - 0.12),
    ]);
    const upperHose = new THREE.TubeGeometry(upperHoseCurve, 48, 0.095, 24, false);

    // Lower Cold Coolant Hose (High-Poly 52x24)
    const lowerHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.65, 0.78, POS.radiator[2] - 0.12),
      new THREE.Vector3(-0.65, 0.62, 3.25),
      new THREE.Vector3(POS.thermostat[0], POS.thermostat[1], POS.thermostat[2]),
      new THREE.Vector3(-1.95, 0.48, 1.05),
      new THREE.Vector3(POS.waterPump[0] + 0.22, POS.waterPump[1], POS.waterPump[2] + 0.12),
    ]);
    const lowerHose = new THREE.TubeGeometry(lowerHoseCurve, 52, 0.095, 24, false);

    // Verified NCF288E / ad_cooling.png Coolant Loop (High-Poly 64x20)
    const heaterLoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 1.72, -1.05),
      new THREE.Vector3(POS.egrCooler[0], POS.egrCooler[1] - 0.24, POS.egrCooler[2]),
      new THREE.Vector3(POS.turboCenter[0] + 0.05, POS.turboCenter[1] - 0.42, POS.turboCenter[2]),
      new THREE.Vector3(POS.heaterCore[0] + 0.45, POS.heaterCore[1], POS.heaterCore[2]),
      new THREE.Vector3(POS.heaterCore[0] - 0.45, POS.heaterCore[1], POS.heaterCore[2]),
      new THREE.Vector3(-2.62, 1.55, -1.65),
      new THREE.Vector3(-2.62, 0.95, 0.45),
      new THREE.Vector3(POS.waterPump[0] + 0.18, POS.waterPump[1] + 0.14, POS.waterPump[2] - 0.16),
    ]);
    const heaterLoop = new THREE.TubeGeometry(heaterLoopCurve, 64, 0.052, 20, false);

    // Translucent Coolant Expansion Tank (High-Poly 32-seg)
    const tankBottle = new THREE.CylinderGeometry(0.32, 0.28, 0.52, 32);
    const tankCap = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 24);
    const tankFluid = new THREE.CylinderGeometry(0.28, 0.25, 0.28, 28);
    const gasBubble = new THREE.SphereGeometry(0.036, 12, 12);
    const overflowHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.coolantTank[0] + 0.22, POS.coolantTank[1] + 0.12, POS.coolantTank[2] + 0.12),
      new THREE.Vector3(-2.15, 2.38, 4.05),
      new THREE.Vector3(-1.72, 2.18, POS.radiator[2] - 0.08),
    ]);
    const overflowHose = new THREE.TubeGeometry(overflowHoseCurve, 32, 0.032, 18, false);

    const waterPump = new THREE.CylinderGeometry(0.22, 0.26, 0.28, 28);
    const waterPumpPulley = createRibbedPulleyGeometry(0.21, 0.13, 5);
    const thermostat = new THREE.CylinderGeometry(0.18, 0.2, 0.34, 28);
    const heaterCore = createRoundedBoxGeometry(1.05, 0.55, 0.24, 0.05);

    // Group A: Front A/C Condenser Radiator + Aluminum Refrigerant Hard-Lines + Verified -X A/C Pressure Switch & Service Ports (UwsfrwwVKFk_frame2.jpg!)
    const acCondenserCore = createRoundedBoxGeometry(3.42, 1.38, 0.14, 0.05);
    const acDryerCan = new THREE.CylinderGeometry(0.11, 0.11, 0.85, 14);
    const acServicePort = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 12);
    const acLineHighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.acCompressor[0], POS.acCompressor[1] + 0.24, POS.acCompressor[2] + 0.15),
      new THREE.Vector3(-2.78, 0.48, 3.25),
      new THREE.Vector3(-1.72, 1.15, POS.acCondenser[2] - 0.08),
    ]);
    const acLineHigh = new THREE.TubeGeometry(acLineHighCurve, 24, 0.036, 12, false);

    return {
      radCore,
      radEndTank,
      mergedRadFins,
      fanShroud,
      fanHub,
      mergedFanBlades,
      upperHoseCurve,
      upperHose,
      lowerHoseCurve,
      lowerHose,
      heaterLoop,
      tankBottle,
      tankCap,
      tankFluid,
      gasBubble,
      overflowHose,
      waterPump,
      waterPumpPulley,
      thermostat,
      heaterCore,
      acCondenserCore,
      acDryerCan,
      acServicePort,
      acLineHighCurve,
      acLineHigh,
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
            tempC={radThermalC}
            verifiedHealthy={realCaseMode}
            selected={selectedPartId === 'radiator_fans'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.mergedRadFins} edgeColor="#5eead4" fillOpacity={0.14} tempC={radThermalC} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.radEndTank} position={[-1.82, 0, 0]} edgeColor="#f43f5e" fillOpacity={0.34} tempC={thermostatOpen ? (coolantThermalC + radThermalC) * 0.5 : radThermalC + 2} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.radEndTank} position={[1.82, 0, 0]} edgeColor="#06b6d4" fillOpacity={0.34} tempC={radThermalC} clippingPlanes={clippingPlanes} />

          {([-0.86, 0.86] as const).map((fx, fi) => (
            <group key={fi} position={[fx, 0, -0.2]}>
              <WireMesh geometry={geos.fanShroud} edgeColor="#64748b" fillOpacity={0.25} clippingPlanes={clippingPlanes} />
              <group ref={fi === 0 ? fanLeftRef : fanRightRef}>
                <WireMesh geometry={geos.fanHub} edgeColor="#94a3b8" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
                <WireMesh geometry={geos.mergedFanBlades} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
              </group>
            </group>
          ))}
        </group>
      </PartGroup>

      {/* 2. WATER PUMP, -X THERMOSTAT, SHROUD-MOUNTED EXPANSION TANK & EGR/TURBO/HEATER COOLANT LOOP */}
      <PartGroup
        partId="coolant_pump_thermostat"
        badgeOffset={[POS.coolantTank[0], POS.coolantTank[1] + 0.55, POS.coolantTank[2]]}
        showBadgeWhenRealCase
      >
        <WireMesh geometry={geos.upperHose} edgeColor="#fb7185" fillColor="#881337" fillOpacity={0.28} tempC={thermostatOpen ? coolantThermalC : radThermalC + 4} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.upperHoseCurve} pipeRadius={0.095} style="clamp" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.lowerHose} edgeColor="#22d3ee" fillColor="#164e63" fillOpacity={0.28} tempC={radThermalC} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.lowerHoseCurve} pipeRadius={0.095} style="clamp" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.heaterLoop} edgeColor="#2dd4bf" fillOpacity={0.24} tempC={coolantThermalC} clippingPlanes={clippingPlanes} />

        {/* Expansion Tank + Yellow-Label Denso Cap + Pink Toyota Super Long Life Coolant + Cyl #2 Head-Gasket Gas Bubbles */}
        <group position={POS.coolantTank}>
          <WireMesh geometry={geos.tankBottle} edgeColor={(faults.headGasketCyl2Leak ?? 0) > 0.25 ? '#ff2e4c' : '#e2e8f0'} fillColor="#1e293b" fillOpacity={0.2} tempC={coolantThermalC * 0.85} faultLevel={faults.headGasketCyl2Leak ?? 0} selected={selectedPartId === 'coolant_pump_thermostat'} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.tankCap} position={[0, 0.3, 0]} edgeColor="#facc15" fillColor="#422006" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
          <mesh geometry={geos.tankFluid} position={[0, -0.08, 0]}>
            <meshBasicMaterial color={(faults.headGasketCyl2Leak ?? 0) > 0.35 ? '#fb923c' : '#f43f5e'} transparent opacity={0.45} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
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
        <WireMesh geometry={geos.overflowHose} edgeColor="#fda4af" fillOpacity={0.25} tempC={radThermalC} clippingPlanes={clippingPlanes} />

        {/* Water Pump (-X) + Belt-Driven Pulley at X=-2.60, Thermostat Housing (-X front-lower per ad_cooling.png #8) & Cabin Heater Core */}
        <WireMesh geometry={geos.waterPump} position={POS.waterPump} rotation={[0, 0, Math.PI / 2]} edgeColor="#22d3ee" fillColor="#164e63" fillOpacity={0.44} tempC={coolantThermalC} clippingPlanes={clippingPlanes} />
        <group ref={waterPumpPulleyRef} position={[-2.6, POS.waterPump[1], POS.waterPump[2]]}>
          <WireMesh geometry={geos.waterPumpPulley} edgeColor="#7dd3fc" fillColor="#1e293b" fillOpacity={0.68} clippingPlanes={clippingPlanes} />
        </group>
        <WireMesh geometry={geos.thermostat} position={POS.thermostat} rotation={[Math.PI / 3, 0, 0]} edgeColor="#fb7185" fillColor="#4c0519" fillOpacity={0.42} tempC={coolantThermalC} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.heaterCore} position={POS.heaterCore} edgeColor="#2dd4bf" fillColor="#134e4a" fillOpacity={0.26} tempC={coolantThermalC - 4} clippingPlanes={clippingPlanes} />
        {show3DBadges && thermalViewMode && <ThermostatThermalBadge />}
      </PartGroup>

      {/* 3. GROUP A: FRONT A/C CONDENSER RADIATOR & ALUMINUM REFRIGERANT LINES */}
      <PartGroup partId="ac_condenser_lines" badgeOffset={[POS.acCondenser[0], POS.acCondenser[1] + 0.92, POS.acCondenser[2]]}>
        <group position={POS.acCondenser}>
          <WireMesh
            geometry={geos.acCondenserCore}
            edgeColor="#7dd3fc"
            fillColor="#0c4a6e"
            fillOpacity={0.18}
            tempC={25}
            selected={selectedPartId === 'ac_condenser_lines'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.acDryerCan} position={[-1.78, -0.1, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
        </group>
        <WireMesh geometry={geos.acLineHigh} edgeColor="#bae6fd" fillColor="#0e7490" fillOpacity={0.45} selected={selectedPartId === 'ac_condenser_lines'} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.acLineHighCurve} pipeRadius={0.036} style="hex_nut" color="#e2e8f0" clippingPlanes={clippingPlanes} />
        {/* Verified -X A/C Pressure Switch & H/L Service Charge Ports (UwsfrwwVKFk_frame2.jpg) */}
        <WireMesh geometry={geos.acServicePort} position={[-2.78, 0.62, 3.25]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.acServicePort} position={[-2.92, 1.55, 2.45]} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
});
