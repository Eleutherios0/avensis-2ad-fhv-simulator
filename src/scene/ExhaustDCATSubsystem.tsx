import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { POS } from '../data/dimensions';
import {
  createOvalMufflerGeometry,
  createRoundedBoxGeometry,
  createTaperedCanisterGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, PipeEndFittings, WireMesh } from './WireframeHelpers';

interface ExhaustDCATSubsystemProps {
  clippingPlanes: THREE.Plane[];
}

const Exhaust3DBadgeOverlay: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const faults = useSimulatorStore((s) => s.faults);
  const b1s2HealthyRegen = telemetry.exhaustTempB1S2C >= 595;
  return (
    <>
      {(faults.vacuumLeakRatio ?? 0) > 0.25 && (
        <Html position={[POS.vacuumReservoirTank[0], POS.vacuumReservoirTank[1] + 0.45, POS.vacuumReservoirTank[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div style={{ background: 'rgba(153, 27, 27, 0.94)', border: '1px solid #38bdf8', color: '#e0f2fe', padding: '2px 6px', borderRadius: 4, fontSize: '9px', fontWeight: 800, whiteSpace: 'nowrap' }}>
            ⚠ VAKUUM SIZMASI ({telemetry.vntVacuumKpa} kPa)
          </div>
        </Html>
      )}
      {faults.egrPassageClogRatio > 0.45 && (
        <Html position={[POS.egrValve[0], POS.egrValve[1] + 0.54, POS.egrValve[2] + 0.15]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div style={{ background: 'rgba(88, 28, 135, 0.92)', border: '1px solid #c084fc', color: '#f3e8ff', padding: '2px 5px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
            P0400 EGR {telemetry.targetEgrPct.toFixed(0)}% CHOKED
          </div>
        </Html>
      )}
      <Html position={[POS.egtB1S1[0] - 0.15, POS.egtB1S1[1] + 0.72, POS.egtB1S1[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div style={{ background: 'rgba(15,23,42,0.88)', border: '1px solid #fb923c', color: '#fed7aa', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
          B1S1 {telemetry.exhaustTempB1S1C.toFixed(0)}°C
        </div>
      </Html>
      <Html position={[POS.egtB1S2[0] + 0.15, POS.egtB1S2[1] + 0.36, POS.egtB1S2[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div style={{ background: b1s2HealthyRegen ? 'rgba(20, 83, 45, 0.92)' : telemetry.dpfRegenAborted ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15,23,42,0.88)', border: b1s2HealthyRegen ? '1px solid #4ade80' : telemetry.dpfRegenAborted ? '1px solid #f87171' : '1px solid #fb923c', color: b1s2HealthyRegen ? '#bbf7d0' : '#fed7aa', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
          B1S2 {telemetry.exhaustTempB1S2C.toFixed(0)}°C{b1s2HealthyRegen ? ' ✓' : telemetry.dpfRegenAborted ? ' ✗' : ''}
        </div>
      </Html>
      <Html position={[POS.diffPressureSensor[0], POS.diffPressureSensor[1] + 0.48, POS.diffPressureSensor[2] - 0.15]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div style={{ background: controls.tsbPluggedHoseRegenTest ? 'rgba(20, 83, 45, 0.94)' : telemetry.dpfDiffPressureKpa < -0.15 ? 'rgba(153, 27, 27, 0.95)' : 'rgba(15, 23, 42, 0.92)', border: controls.tsbPluggedHoseRegenTest ? '1px solid #4ade80' : telemetry.dpfDiffPressureKpa < -0.15 ? '1px solid #f87171' : '1px solid #38bdf8', color: '#f8fafc', padding: '2px 6px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 800, whiteSpace: 'nowrap' }}>
          {controls.tsbHosesDisconnected
            ? `ZERO CHECK: ${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa (${Math.abs(telemetry.dpfDiffPressureKpa) > 0.15 ? 'FAULT' : 'OK'})`
            : controls.tsbPluggedHoseRegenTest
            ? `STEP 9B (M8 BOLTS): B1S2 ${telemetry.exhaustTempB1S2C.toFixed(0)}°C`
            : `ΔP ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa`}
        </div>
      </Html>
    </>
  );
};

/**
 * Live 60 FPS Exhaust & D-CAT Kinematics, Full 3.6m Underbody Exhaust & TSB Diagnostics
 * (paired 1:1 with Blender Studio CAD GLB 2ad_fhv_hot_side_turbo_dpnr.glb for Manifold,
 *  Rear 5-Layer EGR Cooler + +X Bypass Pod, Water-Cooled RHF5V, Top-Rear E-VRV/ECBV Pack,
 *  5th Injector, Vertical NSR+DPNR & Diff Pressure Pipes!).
 */
export const ExhaustDCATSubsystem: React.FC<ExhaustDCATSubsystemProps> = React.memo(({
  clippingPlanes,
}) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.exhaust_dcat);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const faults = useSimulatorStore((s) => s.faults);
  const tsbHosesDisconnected = useSimulatorStore((s) => s.controls.tsbHosesDisconnected);
  const tsbPluggedHoseRegenTest = useSimulatorStore((s) => s.controls.tsbPluggedHoseRegenTest);
  const exhManifoldTempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.exhaustManifoldTempC >= 275
      ? Math.round(s.telemetry.exhaustManifoldTempC / 10) * 10
      : 180
  );
  const b1s2TempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.exhaustTempB1S2C >= 275
      ? Math.round(s.telemetry.exhaustTempB1S2C / 12) * 12
      : 150
  );

  const turbineWheelRef = useRef<THREE.Group>(null);
  const vntVanesRef = useRef<THREE.Group>(null);
  const egrPintleRef = useRef<THREE.Group>(null);
  const fifthSprayRef = useRef<THREE.Mesh>(null);
  const fifthDropletsRef = useRef<THREE.Group>(null);
  const dpnrCoreGlowRef = useRef<THREE.Mesh>(null);
  const pipe1PuffRef = useRef<THREE.Mesh>(null);
  const pipe2PuffRef = useRef<THREE.Mesh>(null);
  const vacLeakRingRef = useRef<THREE.Mesh>(null);
  const tailpipeSmokeRef = useRef<THREE.Group>(null);

  const geos = useMemo(() => {
    const turbWheel = new THREE.CylinderGeometry(0.24, 0.095, 0.22, 28);
    turbWheel.rotateZ(-Math.PI / 2);
    const singleTurbBlade = new THREE.BoxGeometry(0.19, 0.14, 0.018);
    const turbBladeParts = Array.from({ length: 10 }, (_, bi) => {
      const a = (bi / 10) * Math.PI * 2;
      const b = singleTurbBlade.clone();
      b.rotateX(a + 0.35);
      b.translate(0.02, Math.cos(a) * 0.15, Math.sin(a) * 0.15);
      return b;
    });
    const mergedTurbBlades = mergeStaticGeometries(turbBladeParts);
    singleTurbBlade.dispose();
    turbBladeParts.forEach((p) => p.dispose());
    const vntVane = createRoundedBoxGeometry(0.032, 0.14, 0.085, 0.008);
    const turboShaft = new THREE.CylinderGeometry(0.055, 0.055, 0.78, 24);

    const dpnrHoneycomb = new THREE.CylinderGeometry(0.42, 0.42, 1.45, 32, 4, true);
    dpnrHoneycomb.rotateX(Math.PI / 2);
    const docCan = createTaperedCanisterGeometry(0.36, 0.15, 0.92, 0.32, 36, 0.82);
    docCan.rotateX(Math.PI / 2);

    const midPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.dpnrCenter[0], -0.05, -4.82),
      new THREE.Vector3(POS.docCatalyst[0], POS.docCatalyst[1], POS.docCatalyst[2] + 0.75),
      new THREE.Vector3(POS.docCatalyst[0], POS.docCatalyst[1], POS.docCatalyst[2] - 0.75),
      new THREE.Vector3(POS.resonator[0], POS.resonator[1], POS.resonator[2] + 1.05),
    ]);
    const midPipe = new THREE.TubeGeometry(midPipeCurve, 52, 0.16, 24, false);

    const resonatorCan = createTaperedCanisterGeometry(0.36, 0.16, 1.85, 0.42, 36, 0.72);
    resonatorCan.rotateX(Math.PI / 2);

    const overAxleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.resonator[0], POS.resonator[1], POS.resonator[2] - 1.3),
      new THREE.Vector3(0.65, -0.92, -23.5),
      new THREE.Vector3(1.15, -0.18, -27.55),
      new THREE.Vector3(POS.rearMuffler[0] - 0.15, POS.rearMuffler[1], POS.rearMuffler[2] + 1.15),
    ]);
    const overAxlePipe = new THREE.TubeGeometry(overAxleCurve, 56, 0.155, 24, false);

    const rearMuffler = createOvalMufflerGeometry(1.25, 0.72, 2.35);
    const tailpipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.rearMuffler[0] + 0.15, POS.rearMuffler[1] - 0.05, POS.rearMuffler[2] - 1.18),
      new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2] + 0.85),
      new THREE.Vector3(POS.tailpipeExit[0], POS.tailpipeExit[1], POS.tailpipeExit[2]),
    ]);
    const tailpipe = new THREE.TubeGeometry(tailpipeCurve, 28, 0.17, 24, false);
    const tailpipeTip = new THREE.CylinderGeometry(0.215, 0.185, 0.46, 32, 1, true);
    tailpipeTip.rotateX(Math.PI / 2);

    const egrPintle = new THREE.CylinderGeometry(0.068, 0.105, 0.22, 20);
    const fifthPortToDpnrCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.36, 2.66, -0.96),
      new THREE.Vector3(0.96, 2.58, -1.28),
      new THREE.Vector3(0.62, 2.54, -1.46),
      new THREE.Vector3(0.36, 2.48, -1.78),
      new THREE.Vector3(0.36, 1.98, -2.28),
      new THREE.Vector3(0.55, 1.12, -2.98),
    ]);
    const fifthSpray = new THREE.ConeGeometry(0.115, 0.56, 24, 1, true);
    const fifthDroplet = new THREE.SphereGeometry(0.052, 12, 12);

    const m8BoltHead = new THREE.CylinderGeometry(0.085, 0.085, 0.08, 6);
    const m8BoltShaft = new THREE.CylinderGeometry(0.052, 0.052, 0.22, 16);
    const puffSphere = new THREE.SphereGeometry(0.14, 16, 16);
    const vacLeakRing = new THREE.TorusGeometry(0.14, 0.02, 12, 28);
    const smokePuff = new THREE.SphereGeometry(0.28, 16, 16);

    return {
      turbWheel,
      mergedTurbBlades,
      vntVane,
      turboShaft,
      dpnrHoneycomb,
      docCan,
      midPipeCurve,
      midPipe,
      resonatorCan,
      overAxleCurve,
      overAxlePipe,
      rearMuffler,
      tailpipe,
      tailpipeTip,
      egrPintle,
      fifthPortToDpnrCurve,
      fifthSpray,
      fifthDroplet,
      m8BoltHead,
      m8BoltShaft,
      puffSphere,
      vacLeakRing,
      smokePuff,
    };
  }, []);

  useFrame(({ clock }, dt) => {
    const state = useSimulatorStore.getState();
    const { telemetry: liveTel } = liveSim;
    const t = clock.getElapsedTime();
    const spinSpeed = (liveTel.rpm / 600) * 14 * Math.max(0.25, state.timeScale * 5);
    if (turbineWheelRef.current && !state.paused) {
      turbineWheelRef.current.rotation.x += spinSpeed * dt;
    }

    if (vntVanesRef.current) {
      const vaneAngle = ((liveTel.vntVanePct - 50) / 50) * 0.52;
      vntVanesRef.current.children.forEach((child, idx) => {
        const base = (idx / 8) * Math.PI * 2;
        child.rotation.x = base + vaneAngle;
      });
    }

    if (egrPintleRef.current) {
      const openLift = Math.max(liveTel.targetEgrPct / 100, state.faults.egrStuckOpen);
      egrPintleRef.current.position.x = 0.04 - openLift * 0.16;
    }

    if (fifthSprayRef.current) {
      const showSpray =
        (state.xrayMode || state.cutawayAxis !== 'none') &&
        (liveTel.fifthInjectorDosing || state.selectedPartId === 'fifth_injector');
      fifthSprayRef.current.visible = showSpray;
      if (showSpray) {
        const pulse = liveTel.fifthInjectorDosing ? 0.78 + 0.28 * Math.sin(t * 18) : 0.65;
        fifthSprayRef.current.scale.set(pulse, 1, pulse);
        (fifthSprayRef.current.material as THREE.MeshBasicMaterial).opacity = liveTel.fifthInjectorDosing ? 0.85 : 0.38;
      }
    }

    if (fifthDropletsRef.current) {
      const activeDose =
        (state.xrayMode || state.cutawayAxis !== 'none') &&
        (liveTel.fifthInjectorDosing || state.selectedPartId === 'fifth_injector');
      fifthDropletsRef.current.visible = activeDose && liveTel.rpm > 120;
      if (fifthDropletsRef.current.visible) {
        const speed = liveTel.fifthInjectorDosing ? 1.15 : 0.65;
        fifthDropletsRef.current.children.forEach((d, idx) => {
          const u = (t * speed + idx / 10) % 1;
          const pt = geos.fifthPortToDpnrCurve.getPointAt(u);
          d.position.set(pt.x, pt.y, pt.z);
          d.scale.setScalar(0.65 + u * 1.15);
          const mat = (d as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = (liveTel.fifthInjectorDosing ? 0.88 : 0.42) * (1 - u * 0.45);
        });
      }
    }

    if (dpnrCoreGlowRef.current) {
      dpnrCoreGlowRef.current.visible = state.xrayMode || state.cutawayAxis !== 'none';
      const mat = dpnrCoreGlowRef.current.material as THREE.MeshBasicMaterial;
      const tempNorm = Math.max(0, Math.min(1, (liveTel.exhaustTempB1S2C - 260) / 380));
      mat.opacity = 0.08 + tempNorm * 0.58;
      if (liveTel.exhaustTempB1S2C >= 595) {
        mat.color.setRGB(1.0, 0.65, 0.18);
      } else if (liveTel.dpfRegenAborted) {
        mat.color.setRGB(0.85, 0.22, 0.15);
      } else {
        mat.color.setRGB(0.65, 0.25, 0.18);
      }
    }

    if (pipe1PuffRef.current) {
      const s1 = liveTel.pipe1PulsationStrength;
      const vis1 = state.controls.tsbHosesDisconnected && s1 > 0.12;
      pipe1PuffRef.current.visible = vis1;
      if (vis1) {
        const pulse = (Math.sin(t * 12) * 0.5 + 0.5) * s1;
        pipe1PuffRef.current.scale.setScalar(0.45 + pulse * 1.15);
      }
    }
    if (pipe2PuffRef.current) {
      const s2 = liveTel.pipe2PulsationStrength;
      const vis2 = state.controls.tsbHosesDisconnected && s2 > 0.12;
      pipe2PuffRef.current.visible = vis2;
      if (vis2) {
        const pulse = (Math.sin(t * 12 + 1.2) * 0.5 + 0.5) * s2;
        pipe2PuffRef.current.scale.setScalar(0.45 + pulse * 1.15);
      }
    }

    if (vacLeakRingRef.current) {
      const vl = state.faults.vacuumLeakRatio ?? 0;
      const showVl = vl > 0.2 && liveTel.rpm > 150;
      vacLeakRingRef.current.visible = showVl;
      if (showVl) {
        const p = (t * 2.6) % 1;
        vacLeakRingRef.current.scale.setScalar(0.55 + p * 1.8);
        (vacLeakRingRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
      }
    }

    if (tailpipeSmokeRef.current) {
      const showSmoke = liveTel.tailpipeSmokeType !== 'none' && liveTel.tailpipeSmokeIntensity > 0.15 && liveTel.rpm > 150;
      tailpipeSmokeRef.current.visible = showSmoke;
      if (showSmoke) {
        const isWhite = liveTel.tailpipeSmokeType === 'white_diesel';
        const inten = liveTel.tailpipeSmokeIntensity;
        tailpipeSmokeRef.current.children.forEach((child, i) => {
          const mesh = child as THREE.Mesh;
          const phase = ((t * (1.25 + liveTel.rpm / 2400) + i * 0.14) % 1);
          mesh.position.set(Math.sin(t * 2.5 + i) * 0.22 * phase, phase * 0.85, -phase * 4.4);
          mesh.scale.setScalar(0.55 + phase * (2.6 + inten * 1.4));
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.color.set(isWhite ? '#e2e8f0' : '#1e293b');
          mat.opacity = (1 - phase) * (isWhite ? 0.58 : 0.68) * inten;
        });
      }
    }
  });

  if (!visible) return null;

  const pipe1Blocked = faults.diffPressurePipe1Clog > 0.35;
  const vntFault = faults.vntVaneStuckPosition !== null ? 0.85 : 0;

  return (
    <group>
      {show3DBadges && !activeMicroCutaway && <Exhaust3DBadgeOverlay />}

      {/* 1. LIVE SPINNING VNT TURBINE WHEEL, SHAFT & 8 VARIABLE VANES (inside GLB RHF5V Volute at POS.turboCenter!) */}
      <PartGroup partId="vnt_turbo" suppressBadge>
        <group position={[POS.turboCenter[0] - 0.32, POS.turboCenter[1], POS.turboCenter[2]]}>
          <WireMesh geometry={geos.turboShaft} position={[0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#cbd5e1" fillColor="#94a3b8" fillOpacity={0.95} clippingPlanes={clippingPlanes} />
          <group ref={turbineWheelRef}>
            <WireMesh geometry={geos.turbWheel} edgeColor="#94a3b8" fillColor="#475569" fillOpacity={0.95} tempC={exhManifoldTempC} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.mergedTurbBlades} edgeColor="#94a3b8" fillColor="#475569" fillOpacity={0.95} clippingPlanes={clippingPlanes} />
          </group>
          <group ref={vntVanesRef}>
            {Array.from({ length: 8 }).map((_, idx) => {
              const a = (idx / 8) * Math.PI * 2;
              return (
                <group key={idx} position={[0, Math.cos(a) * 0.28, Math.sin(a) * 0.28]}>
                  <WireMesh geometry={geos.vntVane} edgeColor={vntFault > 0 ? '#ff2e4c' : '#d4af37'} fillColor="#92400e" fillOpacity={0.95} clippingPlanes={clippingPlanes} />
                </group>
              );
            })}
          </group>
        </group>
        <mesh ref={vacLeakRingRef} geometry={geos.vacLeakRing} position={POS.vacuumReservoirTank} visible={false}>
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} depthWrite={false} />
        </mesh>
      </PartGroup>

      {/* 2. LIVE ANIMATED EGR DUAL-POPPET STEM (inside GLB 25620-26090 body, visible in X-Ray!) */}
      <PartGroup partId="egr_valve" suppressBadge>
        <group position={[POS.egrValve[0], POS.egrValve[1], POS.egrValve[2] + 0.14]}>
          <group ref={egrPintleRef} position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <WireMesh geometry={geos.egrPintle} edgeColor="#cbd5e1" fillColor="#94a3b8" fillOpacity={0.95} clippingPlanes={clippingPlanes} />
          </group>
        </group>
      </PartGroup>

      {/* 3. 5TH INJECTOR DIESEL SPRAY CONE & ATOMIZED MIST STREAM (X-Ray / Cutaway!) */}
      <PartGroup partId="fifth_injector" suppressBadge>
        <mesh ref={fifthSprayRef} geometry={geos.fifthSpray} position={[1.18, 2.62, -1.16]} rotation={[0.38, 0.42, -1.25]} visible={false}>
          <meshBasicMaterial color="#4ade80" transparent opacity={0.82} side={THREE.DoubleSide} depthWrite={false} clippingPlanes={clippingPlanes} />
        </mesh>
        <group ref={fifthDropletsRef} visible={false}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((di) => (
            <mesh key={di} geometry={geos.fifthDroplet}>
              <meshBasicMaterial color="#86efac" transparent opacity={0.85} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      </PartGroup>

      {/* 4. INTERNAL DPNR REGEN CORE GLOW + UNDERFLOOR DOC */}
      <PartGroup partId="dpnr_catalyst" suppressBadge>
        <group position={[0.55, 0.65, -3.65]} rotation={[0.54, 0, 0]}>
          <mesh ref={dpnrCoreGlowRef} geometry={geos.dpnrHoneycomb} visible={false}>
            <meshBasicMaterial color="#f97316" transparent opacity={0.18} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
        <WireMesh
          geometry={geos.docCan}
          position={POS.docCatalyst}
          edgeColor="#94a3b8"
          fillColor="#9a8b7a"
          fillOpacity={0.96}
          metalness={0.86}
          roughness={0.34}
          tempC={b1s2TempC * 0.88}
          selected={selectedPartId === 'dpnr_catalyst'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 5. FULL 3.6m UNDERBODY EXHAUST LINE: MID-PIPE -> RESONATOR -> OVER-AXLE -> REAR MUFFLER -> TAILPIPE! */}
      <PartGroup partId="exhaust_tailpipe" badgeOffset={[POS.rearMuffler[0], POS.rearMuffler[1] + 0.72, POS.rearMuffler[2]]}>
        <WireMesh geometry={geos.midPipe} edgeColor="#94a3b8" fillColor="#9a8b7a" fillOpacity={0.96} metalness={0.86} roughness={0.34} tempC={Math.max(24, b1s2TempC * 0.72)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.midPipeCurve} pipeRadius={0.16} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.resonatorCan} position={POS.resonator} edgeColor="#94a3b8" fillColor="#9a8b7a" fillOpacity={0.96} metalness={0.86} roughness={0.34} tempC={Math.max(23, b1s2TempC * 0.56)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.overAxlePipe} edgeColor="#94a3b8" fillColor="#9a8b7a" fillOpacity={0.96} metalness={0.86} roughness={0.34} tempC={Math.max(22, b1s2TempC * 0.45)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.overAxleCurve} pipeRadius={0.155} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearMuffler} position={POS.rearMuffler} edgeColor="#cbd5e1" fillColor="#a8a29e" fillOpacity={0.96} metalness={0.88} roughness={0.3} tempC={Math.max(22, b1s2TempC * 0.35)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.tailpipe} edgeColor="#cbd5e1" fillColor="#a8a29e" fillOpacity={0.96} metalness={0.88} roughness={0.3} tempC={Math.max(21, b1s2TempC * 0.3)} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.tailpipeTip} position={POS.tailpipeExit} edgeColor="#e2e8f0" fillColor="#cbd5e1" fillOpacity={0.96} metalness={0.92} roughness={0.2} tempC={Math.max(21, b1s2TempC * 0.28)} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 6. TSB EG-0170T-0311-EN INTERACTIVE DIAGNOSTICS (DISCONNECTED HOSE PULSATIONS & STEP 9B M8 BOLTS!) */}
      <mesh ref={pipe1PuffRef} geometry={geos.puffSphere} position={[POS.diffPressureSensor[0] - 0.52, 3.05, POS.diffPressureSensor[2]]} visible={false}>
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.55} />
      </mesh>
      <mesh ref={pipe2PuffRef} geometry={geos.puffSphere} position={[POS.diffPressureSensor[0] + 0.52, 3.05, POS.diffPressureSensor[2]]} visible={false}>
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} />
      </mesh>
      {show3DBadges && !activeMicroCutaway && tsbHosesDisconnected && (
        <>
          <Html position={[POS.diffPressureSensor[0] - 0.85, 3.05, POS.diffPressureSensor[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div style={{ background: pipe1Blocked ? 'rgba(127,29,29,0.92)' : 'rgba(20,83,45,0.92)', border: '1px solid #f87171', color: '#fff', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              Pipe 1: {pipe1Blocked ? 'DEAD (CLOGGED)' : 'PULSING OK'}
            </div>
          </Html>
          <Html position={[POS.diffPressureSensor[0] + 0.85, 3.05, POS.diffPressureSensor[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div style={{ background: 'rgba(20,83,45,0.92)', border: '1px solid #4ade80', color: '#dcfce7', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              Pipe 2: PULSING OK
            </div>
          </Html>
        </>
      )}
      {tsbPluggedHoseRegenTest && (
        <>
          <group position={[POS.diffPressureSensor[0] - 0.52, 2.98, POS.diffPressureSensor[2]]}>
            <WireMesh geometry={geos.m8BoltShaft} edgeColor="#e2e8f0" fillColor="#94a3b8" fillOpacity={0.96} />
            <WireMesh geometry={geos.m8BoltHead} position={[0, 0.14, 0]} edgeColor="#fde047" fillColor="#cbd5e1" fillOpacity={0.96} />
          </group>
          <group position={[POS.diffPressureSensor[0] + 0.52, 2.98, POS.diffPressureSensor[2]]}>
            <WireMesh geometry={geos.m8BoltShaft} edgeColor="#e2e8f0" fillColor="#94a3b8" fillOpacity={0.96} />
            <WireMesh geometry={geos.m8BoltHead} position={[0, 0.14, 0]} edgeColor="#fde047" fillColor="#cbd5e1" fillOpacity={0.96} />
          </group>
        </>
      )}

      {/* 7. ANIMATED REAR TAILPIPE SMOKE PLUME */}
      <group ref={tailpipeSmokeRef} position={POS.tailpipeExit} visible={false}>
        {[0, 1, 2, 3, 4, 5, 6].map((si) => (
          <mesh key={si} geometry={geos.smokePuff}>
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.45} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
});
