import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { computeEngineKinematics } from '../engine/kinematics';
import { CYLINDER_X, DECK_Y, POS, RAIL_Y, RAIL_Z } from '../data/dimensions';
import {
  createFuelTankGeometry,
  createRoundedBoxGeometry,
  createSculptedHp3PumpGeometry,
  createSculptedPiezoInjectorGeometry,
} from './SculptedGeometries';
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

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

export const FuelSubsystem: React.FC<FuelSubsystemProps> = React.memo(({ clippingPlanes }) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.fuel);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const faults = useSimulatorStore((s) => s.faults);
  const prdUnpluggedTest = useSimulatorStore((s) => s.controls.prdUnpluggedTest);
  const fifthInjectorDosing = useSimulatorStore((s) => s.telemetry.fifthInjectorDosing);
  const railThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(30 + s.telemetry.actualRailPressureMpa * 0.26) : 45
  );
  const piezoThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.coolantTempC * 0.78 + 12) : 72
  );

  const sprayRefs = useRef<Array<THREE.Mesh | null>>([null, null, null, null]);
  const railScaleRef = useRef<THREE.Group>(null);
  const airBubblesRef = useRef<THREE.Group>(null);
  const fifthFeedPulsesRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    // 0. Rear 60L Saddle Fuel Tank + Filler Neck + Underbody Supply/Return Lines routed up Driver-Rear (+X) Firewall
    const fuelTank = createFuelTankGeometry();
    const tankPickupRing = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
    // Verified from Real T25 Wagon Photos: Fuel filler flap sits on the LEFT (+X, Driver Side) Rear Quarter Panel (Z ~ -26.25, Y ~ 4.25)!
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
      new THREE.Vector3(2.55, 1.25, -2.25),
      new THREE.Vector3(POS.fuelFilter[0] + 0.08, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] - 0.08),
    ]);
    const underbodySupply = new THREE.TubeGeometry(underbodySupplyCurve, 44, 0.04, 14, false);

    const underbodyReturnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelFilter[0] - 0.08, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] - 0.08),
      new THREE.Vector3(2.35, 1.15, -2.35),
      new THREE.Vector3(2.15, -0.92, -8.5),
      new THREE.Vector3(2.05, -0.92, -16.5),
      new THREE.Vector3(POS.fuelTank[0] + 0.22, POS.fuelTank[1] + 0.45, POS.fuelTank[2] + 0.75),
    ]);
    const underbodyReturn = new THREE.TubeGeometry(underbodyReturnCurve, 42, 0.032, 14, false);

    // 1. High-Poly Driver-Rear (+X, -Z) Fuel Filter + Hand Primer Cap ("лягушка") + 4 Hose Barbs + Water Sedimenter
    const filterCan = new THREE.CylinderGeometry(0.22, 0.2, 0.62, 32);
    const filterPrimer = new THREE.CylinderGeometry(0.14, 0.18, 0.14, 28);
    const primerButton = new THREE.CylinderGeometry(0.075, 0.075, 0.08, 24);
    const filterHoseBarb = new THREE.CylinderGeometry(0.024, 0.024, 0.14, 16);
    const sedimenterPlug = new THREE.CylinderGeometry(0.065, 0.055, 0.14, 20);

    // Low-pressure suction line: Fuel Filter (+2.55, -1.55) -> Clean outboard +X route -> Intake-Cam HP3 Pump (+2.15, +0.42)
    const lpLineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.fuelFilter[0] + 0.08, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] + 0.08),
      new THREE.Vector3(2.74, 2.98, -0.58),
      new THREE.Vector3(POS.hpPumpScv[0] + 0.22, POS.hpPumpScv[1] + 0.06, POS.hpPumpScv[2] - 0.14),
    ]);
    const lpLine = new THREE.TubeGeometry(lpLineCurve, 44, 0.042, 20, false);

    // 2. High-Poly Sculpted Denso HP3 Radial-Piston Supply Pump + 3-Lobe Plungers + Ribbed SCV Solenoid
    const pumpBody = createSculptedHp3PumpGeometry();
    const pumpHead = new THREE.CylinderGeometry(0.15, 0.17, 0.26, 28);
    const scvSolenoid = new THREE.CylinderGeometry(0.105, 0.105, 0.36, 28);

    // Short realistic HP3 -> +X end of Common Rail high-pressure steel pipe
    const hpFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.hpPumpScv[0] - 0.1, POS.hpPumpScv[1] + 0.26, POS.hpPumpScv[2] + 0.08),
      new THREE.Vector3(1.88, 3.68, 0.72),
      new THREE.Vector3(1.62, RAIL_Y, RAIL_Z),
    ]);
    const hpFeedPipe = new THREE.TubeGeometry(hpFeedCurve, 36, 0.046, 20, false);

    // EXACT 100% CONNECTED Steel Fuel Feed Pipe from HP3 Pump -> Top Banjo Nipple of 5th Exhaust Injector ([1.74, 3.06, -0.89])!
    const fifthFeedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.hpPumpScv[0] + 0.06, POS.hpPumpScv[1] - 0.18, POS.hpPumpScv[2] - 0.18),
      new THREE.Vector3(2.38, 3.16, -0.35),
      new THREE.Vector3(2.18, 3.20, -0.78),
      new THREE.Vector3(1.74, 3.06, -0.89),
    ]);
    const fifthFeedPipe = new THREE.TubeGeometry(fifthFeedCurve, 44, 0.03, 18, false);
    const fifthBanjoRing = new THREE.CylinderGeometry(0.068, 0.068, 0.065, 20);
    const fifthPulseBead = new THREE.SphereGeometry(0.045, 10, 10);

    // 3. Forged Common Rail + FRP Sensor + Electronic Pressure Discharge Valve (PRD)
    const railTube = new THREE.CylinderGeometry(0.098, 0.098, 3.48, 32);
    const frpSensor = new THREE.CylinderGeometry(0.082, 0.082, 0.28, 24);

    const hpPipes = CYLINDER_X.map((cx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, RAIL_Y, RAIL_Z - 0.08),
        new THREE.Vector3(cx, RAIL_Y + 0.28, 0.45),
        new THREE.Vector3(cx, 3.92, 0.0),
      ]);
      return new THREE.TubeGeometry(curve, 32, 0.032, 18, false);
    });

    // 4. High-Poly Sculpted Denso G2P Piezo Injectors (23670-0R040) + Hold-Down Clamp Forks + 3.0mm Copper Washers + Return Rail
    const piezoSculpted = createSculptedPiezoInjectorGeometry();
    const injClampFork = createRoundedBoxGeometry(0.28, 0.075, 0.16, 0.02);
    const injSocket = createRoundedBoxGeometry(0.14, 0.12, 0.15, 0.02);
    const unionNut = new THREE.CylinderGeometry(0.056, 0.056, 0.09, 6);
    const copperWasher = new THREE.CylinderGeometry(0.078, 0.078, 0.034, 24);
    const sprayCone = new THREE.ConeGeometry(0.28, 0.48, 24, 1, true);
    const fuelAirBubble = new THREE.SphereGeometry(0.036, 12, 12);

    const returnRailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(CYLINDER_X[0], 3.98, -0.14),
      new THREE.Vector3(CYLINDER_X[1], 3.98, -0.14),
      new THREE.Vector3(CYLINDER_X[2], 3.98, -0.14),
      new THREE.Vector3(CYLINDER_X[3], 3.98, -0.14),
      new THREE.Vector3(2.08, 3.82, -0.78),
      new THREE.Vector3(POS.fuelFilter[0] - 0.08, POS.fuelFilter[1] + 0.34, POS.fuelFilter[2] + 0.08),
    ]);
    const returnRailPipe = new THREE.TubeGeometry(returnRailCurve, 48, 0.024, 18, false);

    return {
      fuelTank,
      tankPickupRing,
      fillerNeck,
      underbodySupply,
      underbodyReturn,
      filterCan,
      filterPrimer,
      primerButton,
      filterHoseBarb,
      sedimenterPlug,
      lpLineCurve,
      lpLine,
      pumpBody,
      pumpHead,
      scvSolenoid,
      hpFeedCurve,
      hpFeedPipe,
      railTube,
      frpSensor,
      hpPipes,
      fifthFeedCurve,
      fifthFeedPipe,
      fifthBanjoRing,
      fifthPulseBead,
      piezoSculpted,
      injClampFork,
      injSocket,
      unionNut,
      copperWasher,
      sprayCone,
      fuelAirBubble,
      returnRailPipe,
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

    if (railScaleRef.current) {
      const instability = f.scvSticking * 0.14 * Math.sin(t * 14) + f.railLeakRatio * -0.1;
      const pNorm = Math.min(1.18, Math.max(0.75, 0.92 + telemetry.actualRailPressureMpa / 650 + instability));
      railScaleRef.current.scale.set(1, pNorm, pNorm);
    }

    // Transparent Filter->HP3 Air-Bubble Inspection Line (fbaiuCg0vD8)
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

    // Animated Fuel Supply Pulses flowing from HP3 Pump -> 5th Exhaust Injector Banjo!
    if (fifthFeedPulsesRef.current) {
      const showFeed = (telemetry.fifthInjectorDosing || storeState.selectedPartId === 'fifth_injector') && telemetry.rpm > 120;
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
      const active = firingAllowed && (c.injectionActive || c.pilotInjectionActive || c.postInjectionActive);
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
      {/* 0. REAR 60L SADDLE DIESEL FUEL TANK & UNDERBODY SUPPLY/RETURN LINES (ALWAYS VISIBLE!) */}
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
        <WireMesh geometry={geos.fillerNeck} edgeColor="#4ade80" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.underbodySupply} edgeColor="#22c55e" fillOpacity={0.34} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.underbodyReturn} edgeColor="#15803d" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 1. DRIVER-REAR (+X, -Z) FUEL FILTER, 4 HOSE BARBS, HAND PRIMER & BOTTOM WATER SEDIMENTER SENSOR */}
      <PartGroup partId="fuel_filter" badgeOffset={[POS.fuelFilter[0], POS.fuelFilter[1] + 0.62, POS.fuelFilter[2]]}>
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
        <WireMesh geometry={geos.primerButton} position={[POS.fuelFilter[0], POS.fuelFilter[1] + 0.47, POS.fuelFilter[2]]} edgeColor="#f8fafc" fillColor="#1e293b" fillOpacity={0.7} clippingPlanes={clippingPlanes} />
        {/* 4 Top Hose Barbs (Supply In, Supply Out to HP3, Return In, Return Out to Tank) */}
        {(
          [
            [-0.08, -0.08],
            [0.08, -0.08],
            [-0.06, 0.08],
            [0.06, 0.08],
          ] as const
        ).map(([dx, dz], bi) => (
          <WireMesh
            key={bi}
            geometry={geos.filterHoseBarb}
            position={[POS.fuelFilter[0] + dx, POS.fuelFilter[1] + 0.42, POS.fuelFilter[2] + dz]}
            edgeColor="#bbf7d0"
            fillOpacity={0.45}
            clippingPlanes={clippingPlanes}
          />
        ))}
        {/* Bottom Water Sedimenter Float Sensor Plug */}
        <WireMesh
          geometry={geos.sedimenterPlug}
          position={[POS.fuelFilter[0], POS.fuelFilter[1] - 0.36, POS.fuelFilter[2]]}
          edgeColor="#fde047"
          fillColor="#713f12"
          fillOpacity={0.62}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.lpLine} edgeColor={faults.airInFuelLine > 0.25 ? '#fb923c' : '#4ade80'} fillOpacity={faults.airInFuelLine > 0.25 ? 0.14 : 0.26} faultLevel={faults.airInFuelLine} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.lpLineCurve} pipeRadius={0.042} style="clamp" color="#86efac" clippingPlanes={clippingPlanes} />
        <group ref={airBubblesRef} visible={false}>
          {[0, 1, 2, 3, 4, 5].map((bi) => (
            <mesh key={bi} geometry={geos.fuelAirBubble}>
              <meshBasicMaterial color="#e0f2fe" transparent opacity={0.92} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </PartGroup>

      {/* 2. DENSO HP3 SUPPLY PUMP & SCV (INTAKE-CAM DRIVEN ON +X CYLINDER #4 END!) */}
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
            tempC={railThermalC}
            faultLevel={pumpFault}
            verifiedHealthy={realCaseMode && pumpFault === 0}
            selected={selectedPartId === 'hp_pump_scv'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.pumpHead} position={[0, 0.25, 0]} edgeColor="#4ade80" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.pumpHead} position={[0, -0.14, 0.2]} rotation={[1.1, 0, 0]} edgeColor="#4ade80" fillOpacity={0.35} clippingPlanes={clippingPlanes} />
          {/* Silver SCV Solenoid pointing toward +X Airbox/Battery for easy 2-Allen-bolt access (yt_22_hp3_scv_location.jpg) */}
          <WireMesh
            geometry={geos.scvSolenoid}
            position={[0.34, 0.08, 0.16]}
            rotation={[0, 0, Math.PI / 2]}
            edgeColor={faults.scvSticking > 0.25 ? '#ff2e4c' : '#e2e8f0'}
            fillColor="#14532d"
            fillOpacity={0.55}
            faultLevel={faults.scvSticking}
            clippingPlanes={clippingPlanes}
          />
        </group>
        <WireMesh geometry={geos.hpFeedPipe} edgeColor="#4ade80" fillOpacity={0.28} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.hpFeedCurve} pipeRadius={0.046} style="hex_nut" color="#fde047" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.fifthFeedPipe} edgeColor={fifthInjectorDosing ? '#4ade80' : '#34d399'} fillOpacity={0.38} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.fifthFeedCurve} pipeRadius={0.03} style="hex_nut" color="#fde047" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.fifthBanjoRing} position={[1.74, 3.06, -0.89]} rotation={[0.42, 0, -0.62]} edgeColor="#fde047" fillColor="#854d0e" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
        <group ref={fifthFeedPulsesRef} visible={false}>
          {[0, 1, 2, 3, 4, 5].map((fi) => (
            <mesh key={fi} geometry={geos.fifthPulseBead}>
              <meshBasicMaterial color="#4ade80" transparent opacity={0.92} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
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
            tempC={railThermalC + 2}
            faultLevel={faults.railLeakRatio}
            verifiedHealthy={realCaseMode && faults.railLeakRatio === 0}
            selected={selectedPartId === 'common_rail'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.frpSensor} position={[-1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#a7f3d0" fillOpacity={0.42} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.frpSensor} position={[1.82, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor={prdUnpluggedTest ? '#38bdf8' : faults.railLeakRatio > 0.25 ? '#ff2e4c' : '#fde047'} fillOpacity={0.55} faultLevel={faults.railLeakRatio} clippingPlanes={clippingPlanes} />
        </group>
        {show3DBadges && prdUnpluggedTest && <PrdUnpluggedBadge railLeakRatio={faults.railLeakRatio} />}
        {geos.hpPipes.map((pipeGeo, idx) => (
          <WireMesh key={idx} geometry={pipeGeo} edgeColor="#4ade80" fillOpacity={0.25} faultLevel={faults.railLeakRatio * 0.7} clippingPlanes={clippingPlanes} />
        ))}
      </PartGroup>

      {/* 4. 4x DENSO PIEZO INJECTORS + 3.0mm COPPER SEALING WASHERS + RETURN LEAK-OFF RAIL ("ОБРАТКА") */}
      <PartGroup
        partId="piezo_injectors"
        badgeOffset={[0, 4.55, 0]}
        showBadgeWhenRealCase
        overrideFaultActive={maxInjFault > 0.25}
      >
        {CYLINDER_X.map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            {/* High-Poly Sculpted Denso G2P Piezo Injector (23670-0R040) + Clamp Fork + 2-Pin Socket + M14 Union Nut */}
            <WireMesh
              geometry={geos.piezoSculpted}
              position={[0, 3.38, 0]}
              edgeColor={faults.injectorFaults[idx] > 0.25 ? '#ff2e4c' : '#22c55e'}
              fillColor="#064e3b"
              fillOpacity={0.46}
              tempC={piezoThermalC}
              faultLevel={faults.injectorFaults[idx]}
              verifiedHealthy={realCaseMode && faults.injectorFaults[idx] === 0}
              selected={selectedPartId === 'piezo_injectors'}
              xrayMode={xrayMode}
              clippingPlanes={clippingPlanes}
            />
            <WireMesh geometry={geos.injClampFork} position={[0.1, 3.64, 0.08]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.injSocket} position={[0, 3.96, -0.11]} rotation={[0.45, 0, 0]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.unionNut} position={[0, 3.90, 0.09]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillColor="#854d0e" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
            {/* 3.0 mm Factory Denso Copper Fire-Seal Washer (pfX6oLti6-A / RAM48RXRmPA — doubles visually when double-washer fault active!) */}
            <WireMesh geometry={geos.copperWasher} position={[0, 2.58, 0]} edgeColor="#fb923c" fillColor="#c2410c" fillOpacity={0.82} clippingPlanes={clippingPlanes} />
            {(faults.piezoUncodedOrDoubleWasher ?? 0) > 0.3 && (
              <WireMesh geometry={geos.copperWasher} position={[0, 2.54, 0]} edgeColor="#ff2e4c" fillColor="#991b1b" fillOpacity={0.95} faultLevel={0.9} clippingPlanes={clippingPlanes} />
            )}
            <mesh ref={(el) => { sprayRefs.current[idx] = el; }} geometry={geos.sprayCone} position={[0, DECK_Y - 0.14, 0]} visible={false}>
              <meshBasicMaterial color="#4ade80" transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
        ))}
        {/* Common Return Leak-Off Rail ("Обратка") running behind all 4 Piezo heads back to +X Fuel Filter */}
        <WireMesh geometry={geos.returnRailPipe} edgeColor="#86efac" fillColor="#14532d" fillOpacity={0.32} clippingPlanes={clippingPlanes} />
      </PartGroup>
    </group>
  );
});
