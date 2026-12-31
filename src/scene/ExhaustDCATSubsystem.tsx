import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { CYLINDER_X, POS } from '../data/dimensions';
import {
  createCorrugatedBellowsOnCurve,
  createOvalMufflerGeometry,
  createPortedManifoldFlangeGeometry,
  createReal2adEgrSolenoidCapGeometry,
  createReal2adEgrValveHousingGeometry,
  createRoundedBoxGeometry,
  createSculptedFifthInjectorGeometry,
  createStampedManifoldHeatShieldGeometry,
  createTaperedCanisterGeometry,
  createTurboChraGeometry,
  createTurboVoluteGeometry,
  createTwoBoltOvalFlangeGeometry,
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
        <Html position={[1.52, 3.55, -2.02]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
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
      <Html position={[POS.egtB1S1[0] - 0.15, POS.egtB1S1[1] + 0.36, POS.egtB1S1[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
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

export const ExhaustDCATSubsystem: React.FC<ExhaustDCATSubsystemProps> = React.memo(({
  clippingPlanes,
}) => {
  const visible = useSimulatorStore((s) => s.visibleSubsystems.exhaust_dcat);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);
  const faults = useSimulatorStore((s) => s.faults);
  const tsbHosesDisconnected = useSimulatorStore((s) => s.controls.tsbHosesDisconnected);
  const tsbPluggedHoseRegenTest = useSimulatorStore((s) => s.controls.tsbPluggedHoseRegenTest);
  // Quantized thermal & primitive boolean selectors eliminate 8 Hz React re-renders of 45+ exhaust WireMeshes!
  const fifthInjectorDosing = useSimulatorStore((s) => s.telemetry.fifthInjectorDosing);
  const dpfRegenAborted = useSimulatorStore((s) => s.telemetry.dpfRegenAborted);
  const negDpFault = useSimulatorStore((s) => s.telemetry.dpfDiffPressureKpa < -0.15);
  const b1s1Hot = useSimulatorStore((s) => s.telemetry.exhaustTempB1S1C > 540);
  const b1s2HealthyRegen = useSimulatorStore((s) => s.telemetry.exhaustTempB1S2C >= 595);
  const exhManifoldTempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.exhaustManifoldTempC >= 275
      ? Math.round(s.telemetry.exhaustManifoldTempC / 10) * 10
      : 180
  );
  const b1s1TempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.exhaustTempB1S1C >= 275
      ? Math.round(s.telemetry.exhaustTempB1S1C / 12) * 12
      : 165
  );
  const b1s2TempC = useSimulatorStore((s) =>
    s.thermalViewMode || s.telemetry.exhaustTempB1S2C >= 275
      ? Math.round(s.telemetry.exhaustTempB1S2C / 12) * 12
      : 150
  );
  const coolantThermalC = useSimulatorStore((s) =>
    s.thermalViewMode ? Math.round(s.telemetry.coolantTempC / 4) * 4 : 85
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
    // 1. High-Poly Sculpted 4-to-1 Cast Exhaust Manifold Runners + True 4-Port Open Through-Hole Flange & 8 Stud Nuts
    const exhRunners = CYLINDER_X.map((cx) => {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, POS.exhaustManifold[1], -0.82),
        new THREE.Vector3(cx * 0.72 + 0.06, POS.exhaustManifold[1] - 0.14, -1.28),
        new THREE.Vector3(0.16, 2.28, -1.62),
      ]);
      return new THREE.TubeGeometry(c, 36, 0.128, 22, false);
    });
    const exhHeadFlange = createPortedManifoldFlangeGeometry(3.52, 0.44, 0.085, CYLINDER_X, 0.118);
    const hexBoltHead = new THREE.CylinderGeometry(0.042, 0.042, 0.055, 6);
    const exhBoltParts: THREE.BufferGeometry[] = [];
    CYLINDER_X.forEach((cx) => {
      const b1 = hexBoltHead.clone();
      b1.rotateX(Math.PI / 2);
      b1.translate(cx - 0.24, POS.exhaustManifold[1] + 0.14, -0.83);
      exhBoltParts.push(b1);
      const b2 = hexBoltHead.clone();
      b2.rotateX(Math.PI / 2);
      b2.translate(cx + 0.24, POS.exhaustManifold[1] - 0.14, -0.83);
      exhBoltParts.push(b2);
    });
    const mergedExhBolts = mergeStaticGeometries(exhBoltParts);
    exhBoltParts.forEach((p) => p.dispose());
    const manifoldHeatShield = createStampedManifoldHeatShieldGeometry();

    const toTurbineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.16, 2.28, -1.62),
      new THREE.Vector3(POS.turboCenter[0] - 0.36, POS.turboCenter[1] + 0.1, POS.turboCenter[2]),
    ]);
    const toTurbinePipe = new THREE.TubeGeometry(toTurbineCurve, 28, 0.162, 24, false);

    // 2. High-Poly VNT Turbine Volute + Center CHRA Bearing Cartridge + Merged 10-Blade Impeller + E-VRV Vacuum Mushroom Actuator!
    const turbVolute = createTurboVoluteGeometry(0.38, 0.165);
    const turboChra = createTurboChraGeometry();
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
    const turboShaft = new THREE.CylinderGeometry(0.055, 0.055, 0.88, 24);
    const vacDiaphragmCan = new THREE.CylinderGeometry(0.22, 0.2, 0.21, 28);
    const vacDiaphragmDome = new THREE.CylinderGeometry(0.105, 0.22, 0.095, 28);
    const vacLinkageRod = new THREE.CylinderGeometry(0.024, 0.024, 0.38, 16);

    // Downpipe + Ribbed Braided Flex Section: VNT Turbine -> NSR+DPNR Catalyst
    const downpipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.turboCenter[0] - 0.42, POS.turboCenter[1] - 0.14, POS.turboCenter[2] - 0.16),
      new THREE.Vector3(0.36, 1.12, -2.42),
      new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1] + 0.05, POS.dpnrCenter[2] + 1.25),
    ]);
    const downpipe = new THREE.TubeGeometry(downpipeCurve, 44, 0.162, 24, false);
    const flexBellows = new THREE.CylinderGeometry(0.215, 0.215, 0.56, 28, 8, true);

    // High-Poly Ribbed & Flanged NSR+DPNR Dual-Monolith Catalyst Canister + Underfloor DOC (NCF288E p.1183)
    const dpnrCan = createTaperedCanisterGeometry(0.54, 0.18, 1.55, 0.55, 40, 0.85);
    dpnrCan.rotateX(Math.PI / 2);
    const dpnrHoneycomb = new THREE.CylinderGeometry(0.42, 0.42, 1.45, 32, 4, true);
    dpnrHoneycomb.rotateX(Math.PI / 2);
    const nsrSplitRing = new THREE.TorusGeometry(0.48, 0.032, 14, 36);
    const docCan = createTaperedCanisterGeometry(0.36, 0.15, 0.92, 0.32, 36, 0.82);
    docCan.rotateX(Math.PI / 2);

    // True 1:100mm Scale High-Poly Underbody Exhaust System (3.56 m): DPNR -> DOC -> Resonator -> Over-Axle -> Muffler -> Tailpipe
    const midPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.dpnrCenter[0], POS.dpnrCenter[1], POS.dpnrCenter[2] - 1.25),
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
      new THREE.Vector3(1.15, -0.18, -27.55), // Clears cleanly over Rear Double-Wishbone Subframe!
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

    // 3. Rear-Left (-X, -Z) 5-Layer Water-Cooled EGR Cooler + Merged Stamped Ribs + Corrugated Stainless Pipe -> Sculpted EGR Valve!
    const egrCoolerCan = createRoundedBoxGeometry(1.18, 0.38, 0.42, 0.09);
    const singleEgrRib = new THREE.BoxGeometry(0.035, 0.41, 0.44);
    const egrRibParts = [-0.4, -0.2, 0.0, 0.2, 0.4].map((dx) => {
      const r = singleEgrRib.clone();
      r.translate(POS.egrCooler[0] + dx, POS.egrCooler[1], POS.egrCooler[2]);
      return r;
    });
    const mergedEgrCoolerRibs = mergeStaticGeometries(egrRibParts);
    singleEgrRib.dispose();
    egrRibParts.forEach((p) => p.dispose());
    const egrBypassPod = new THREE.CylinderGeometry(0.13, 0.13, 0.16, 24);
    const egrFeedFromExhCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.26, POS.exhaustManifold[1] - 0.06, -1.04),
      new THREE.Vector3(-1.38, 2.42, -1.36),
      new THREE.Vector3(POS.egrCooler[0] - 0.56, POS.egrCooler[1] + 0.04, POS.egrCooler[2]),
    ]);
    const egrFeedFromExh = new THREE.TubeGeometry(egrFeedFromExhCurve, 26, 0.092, 20, false);

    // Visible Coolant Inlet & Outlet Spigots on the 5-Layer Water-Cooled EGR Cooler (shows why it is water-cooled!)
    const egrCoolantInCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 1.72, -1.05),
      new THREE.Vector3(POS.egrCooler[0] - 0.32, POS.egrCooler[1] - 0.22, POS.egrCooler[2] + 0.18),
    ]);
    const egrCoolantOutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.egrCooler[0] + 0.34, POS.egrCooler[1] - 0.22, POS.egrCooler[2] - 0.12),
      new THREE.Vector3(POS.turboCenter[0] + 0.02, POS.turboCenter[1] - 0.36, POS.turboCenter[2]),
    ]);
    const egrCoolantInPipe = new THREE.TubeGeometry(egrCoolantInCurve, 18, 0.048, 14, false);
    const egrCoolantOutPipe = new THREE.TubeGeometry(egrCoolantOutCurve, 18, 0.048, 14, false);
    // Vacuum hose connecting ECBV VSV directly into EGR cooler bypass pod (zero floating solenoid!)
    const ecbvVacHose = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(POS.ecbvEgrVsv[0], POS.ecbvEgrVsv[1], POS.ecbvEgrVsv[2]),
        new THREE.Vector3(POS.egrCooler[0] - 0.48, POS.egrCooler[1] + 0.32, POS.egrCooler[2]),
      ]),
      14,
      0.018,
      10,
      false
    );

    // Photo-verified 2AD-FHV Front EGR Pipe + 9-Rib Corrugated Stainless Bellows (OEM 25611-26010, b3iAK_1553k 00:38-01:58!)
    // Runs horizontally from EGR Valve top-elbow (+X from X=-0.50) across the front of the intake manifold,
    // then curves via stainless corrugated bellows on the +X (battery/Cyl #4) side into the cylinder-head EGR gallery!
    const egrPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.egrValve[0] + 0.22, POS.egrValve[1] + 0.35, POS.egrValve[2] + 0.15),
      new THREE.Vector3(0.45, POS.egrValve[1] + 0.35, POS.egrValve[2] + 0.14),
      new THREE.Vector3(1.28, POS.egrValve[1] + 0.33, POS.egrValve[2] + 0.1),
      new THREE.Vector3(1.68, POS.egrValve[1] + 0.24, 1.12),
      new THREE.Vector3(1.82, POS.egrValve[1] + 0.04, 0.72),
    ]);
    const egrPipe = new THREE.TubeGeometry(egrPipeCurve, 56, 0.088, 22, false);
    const egrPipeCorrugations = createCorrugatedBellowsOnCurve(egrPipeCurve, 0.56, 0.86, 0.088, 9);

    // CONTINUOUS Cast Cylinder-Head EGR Transfer Gallery Pipe: connects +X Outlet of Rear EGR Cooler
    // cleanly around the +X (Cyl #4) side of the head directly into the 2-bolt flange of egrPipe at [1.82, 2.88, 0.72]!
    const egrCoolerToHeadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.egrCooler[0] + 0.56, POS.egrCooler[1] + 0.06, POS.egrCooler[2]),
      new THREE.Vector3(0.62, 2.38, -1.46),
      new THREE.Vector3(1.78, 2.68, -1.05),
      new THREE.Vector3(1.92, 2.86, -0.15),
      new THREE.Vector3(1.82, POS.egrValve[1] + 0.04, 0.72),
    ]);
    const egrCoolerToHeadPipe = new THREE.TubeGeometry(egrCoolerToHeadCurve, 44, 0.086, 18, false);
    const egrMotorBody = createReal2adEgrValveHousingGeometry();
    const egrSolenoidCap = createReal2adEgrSolenoidCapGeometry();
    const egrGasketPlate = createRoundedBoxGeometry(0.48, 0.36, 0.024, 0.025);
    // Cast aluminum intake manifold mounting neck bridging EGR 4-bolt flange directly into Intake Manifold plenum!
    const egrManifoldNeck = createRoundedBoxGeometry(0.42, 0.28, 0.32, 0.03);
    const egrPintle = new THREE.CylinderGeometry(0.068, 0.105, 0.22, 20);
    const egrSootPlug = new THREE.CylinderGeometry(0.095, 0.095, 0.42, 16);

    // 5. HIGH-DETAIL 5TH EXHAUST FUEL ADDITION INJECTOR (23710-26010) SEATED ON CYL #4 EXHAUST PORT BOSS!
    // Shows: HP3 steel fuel line -> Banjo top collar -> Solenoid + U-Clip -> 2-Bolt Water-Cooled Oval Flange ->
    // Machined #4 Port Boss -> Precision Nozzle Tip INSIDE #4 Runner -> Animated Diesel Vapor Jet -> VNT Turbo -> DPNR!
    const fifthBody = createSculptedFifthInjectorGeometry();
    const fifthOvalFlange = createTwoBoltOvalFlangeGeometry(0.19, 0.095, 0.052);
    const fifthPortBoss = new THREE.CylinderGeometry(0.148, 0.175, 0.24, 28);
    const fifthUClip = new THREE.TorusGeometry(0.105, 0.022, 12, 24, Math.PI * 1.38);
    const fifthConnector = createRoundedBoxGeometry(0.14, 0.11, 0.12, 0.022);
    // Exact internal fuel-mist flow path INSIDE Cyl #4 exhaust runner -> Collector -> VNT Turbine -> Downpipe -> DPNR!
    const fifthPortToDpnrCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.32, 2.62, -1.10), // 5th injector nozzle tip inside #4 exhaust port!
      new THREE.Vector3(1.06, 2.52, -1.28), // Inside #4 cast exhaust runner
      new THREE.Vector3(0.45, 2.34, -1.54), // Merging into collector
      new THREE.Vector3(0.16, 2.28, -1.62), // Manifold collector
      new THREE.Vector3(0.19, 2.18, -1.92), // Sweeping through VNT turbine
      new THREE.Vector3(0.36, 1.12, -2.42), // Downpipe
      new THREE.Vector3(0.55, 0.50, -3.35), // Directly into NSR+DPNR honeycomb!
    ]);
    const fifthCurvedPort = new THREE.TubeGeometry(fifthPortToDpnrCurve, 44, 0.038, 16, false);
    const fifthSpray = new THREE.ConeGeometry(0.115, 0.56, 24, 1, true);
    const fifthDroplet = new THREE.SphereGeometry(0.052, 12, 12);

    // EGT Sensors B1S1 & B1S2 + A/F Lambda Probe + Hex Mounting Bungs
    const egtProbe = new THREE.CylinderGeometry(0.045, 0.045, 0.46, 20);
    const egtHexBung = new THREE.CylinderGeometry(0.082, 0.082, 0.09, 6);

    // Firewall DPF Differential Pressure Sensor (Denso 89480-20030) + Pipe No.1 (Upstream) & Pipe No.2 (Downstream)
    const diffSensorBox = createRoundedBoxGeometry(0.46, 0.34, 0.26, 0.065);
    const diffPortNipple = new THREE.CylinderGeometry(0.038, 0.038, 0.18, 18);

    const pipe1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pipe1Tap[0], POS.pipe1Tap[1], POS.pipe1Tap[2]),
      new THREE.Vector3(POS.pipe1Tap[0] + 0.42, 2.05, POS.pipe1Tap[2] - 0.1),
      new THREE.Vector3(POS.diffPressureSensor[0] - 0.14, 2.95, POS.diffPressureSensor[2]),
      new THREE.Vector3(POS.diffPressureSensor[0] - 0.14, POS.diffPressureSensor[1] - 0.22, POS.diffPressureSensor[2]),
    ]);
    const pipe1Connected = new THREE.TubeGeometry(pipe1Curve, 44, 0.04, 20, false);

    const pipe1DiscCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pipe1Tap[0], POS.pipe1Tap[1], POS.pipe1Tap[2]),
      new THREE.Vector3(POS.pipe1Tap[0] + 0.38, 2.05, POS.pipe1Tap[2] - 0.12),
      new THREE.Vector3(POS.diffPressureSensor[0] - 0.52, 2.9, POS.diffPressureSensor[2]),
    ]);
    const pipe1Disconnected = new THREE.TubeGeometry(pipe1DiscCurve, 32, 0.04, 20, false);

    const sootPlugCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pipe1Tap[0], POS.pipe1Tap[1] + 0.1, POS.pipe1Tap[2]),
      new THREE.Vector3(POS.pipe1Tap[0] + 0.32, 1.85, POS.pipe1Tap[2] - 0.08),
    ]);
    const pipe1SootPlug = new THREE.TubeGeometry(sootPlugCurve, 18, 0.056, 18, false);

    const pipe2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pipe2Tap[0], POS.pipe2Tap[1], POS.pipe2Tap[2]),
      new THREE.Vector3(POS.pipe2Tap[0] + 0.65, 2.05, POS.pipe2Tap[2] + 0.35),
      new THREE.Vector3(POS.diffPressureSensor[0] + 0.14, 2.95, POS.diffPressureSensor[2]),
      new THREE.Vector3(POS.diffPressureSensor[0] + 0.14, POS.diffPressureSensor[1] - 0.22, POS.diffPressureSensor[2]),
    ]);
    const pipe2Connected = new THREE.TubeGeometry(pipe2Curve, 44, 0.04, 20, false);

    const pipe2DiscCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.pipe2Tap[0], POS.pipe2Tap[1], POS.pipe2Tap[2]),
      new THREE.Vector3(POS.pipe2Tap[0] + 0.65, 2.05, POS.pipe2Tap[2] + 0.35),
      new THREE.Vector3(POS.diffPressureSensor[0] + 0.52, 2.9, POS.diffPressureSensor[2]),
    ]);
    const pipe2Disconnected = new THREE.TubeGeometry(pipe2DiscCurve, 32, 0.04, 20, false);

    const m8BoltHead = new THREE.CylinderGeometry(0.085, 0.085, 0.08, 6);
    const m8BoltShaft = new THREE.CylinderGeometry(0.052, 0.052, 0.22, 16);
    const puffSphere = new THREE.SphereGeometry(0.14, 16, 16);

    // 6. 100% Connected Rear VNT Vacuum Circuit: Cam Vacuum Pump -> Vacuum Tank ("Бочонок") -> E-VRV -> VNT Mushroom Actuator!
    const vacReservoirCan = new THREE.CylinderGeometry(0.14, 0.14, 0.36, 28);
    const vacPumpToTankCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumPump[0], POS.vacuumPump[1], POS.vacuumPump[2] - 0.15),
      new THREE.Vector3(1.65, 3.42, -1.35),
      new THREE.Vector3(POS.vacuumReservoirTank[0] + 0.16, POS.vacuumReservoirTank[1], POS.vacuumReservoirTank[2]),
    ]);
    const vacTankToEvrvCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.vacuumReservoirTank[0] + 0.16, POS.vacuumReservoirTank[1] + 0.04, POS.vacuumReservoirTank[2] - 0.04),
      new THREE.Vector3(1.42, 3.34, -2.18),
      new THREE.Vector3(POS.evrvTurboSolenoid[0] - 0.14, POS.evrvTurboSolenoid[1], POS.evrvTurboSolenoid[2]),
    ]);
    const vacHoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POS.evrvTurboSolenoid[0] - 0.14, POS.evrvTurboSolenoid[1] - 0.05, POS.evrvTurboSolenoid[2]),
      new THREE.Vector3(1.18, 3.05, -2.02),
      new THREE.Vector3(POS.turboCenter[0] - 0.06, POS.turboCenter[1] + 0.78, POS.turboCenter[2] + 0.14),
    ]);
    const vacPumpToTankTube = new THREE.TubeGeometry(vacPumpToTankCurve, 24, 0.022, 12, false);
    const vacTankToEvrvTube = new THREE.TubeGeometry(vacTankToEvrvCurve, 20, 0.022, 12, false);
    const vacHoseTube = new THREE.TubeGeometry(vacHoseCurve, 32, 0.024, 16, false);
    const vacLeakRing = new THREE.TorusGeometry(0.14, 0.02, 12, 28);
    const smokePuff = new THREE.SphereGeometry(0.28, 16, 16);

    return {
      exhRunners,
      exhHeadFlange,
      hexBoltHead,
      mergedExhBolts,
      manifoldHeatShield,
      toTurbineCurve,
      toTurbinePipe,
      turbVolute,
      turboChra,
      turbWheel,
      mergedTurbBlades,
      vntVane,
      turboShaft,
      vacDiaphragmCan,
      vacDiaphragmDome,
      vacLinkageRod,
      downpipeCurve,
      downpipe,
      flexBellows,
      dpnrCan,
      dpnrHoneycomb,
      nsrSplitRing,
      docCan,
      midPipeCurve,
      midPipe,
      resonatorCan,
      overAxleCurve,
      overAxlePipe,
      rearMuffler,
      tailpipe,
      tailpipeTip,
      egrCoolerCan,
      mergedEgrCoolerRibs,
      egrBypassPod,
      egrFeedFromExh,
      egrCoolantInPipe,
      egrCoolantOutPipe,
      ecbvVacHose,
      egrPipeCurve,
      egrPipe,
      egrPipeCorrugations,
      egrCoolerToHeadCurve,
      egrCoolerToHeadPipe,
      egrMotorBody,
      egrSolenoidCap,
      egrGasketPlate,
      egrManifoldNeck,
      egrPintle,
      egrSootPlug,
      fifthBody,
      fifthOvalFlange,
      fifthPortBoss,
      fifthUClip,
      fifthConnector,
      fifthPortToDpnrCurve,
      fifthCurvedPort,
      fifthSpray,
      fifthDroplet,
      egtProbe,
      egtHexBung,
      diffSensorBox,
      diffPortNipple,
      pipe1Curve,
      pipe1Connected,
      pipe1Disconnected,
      pipe1SootPlug,
      pipe2Curve,
      pipe2Connected,
      pipe2Disconnected,
      m8BoltHead,
      m8BoltShaft,
      puffSphere,
      vacReservoirCan,
      vacPumpToTankTube,
      vacTankToEvrvTube,
      vacHoseTube,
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
      egrPintleRef.current.position.y = -0.18 - openLift * 0.2;
    }

    if (fifthSprayRef.current) {
      const showSpray = liveTel.fifthInjectorDosing || state.selectedPartId === 'fifth_injector';
      fifthSprayRef.current.visible = showSpray;
      if (showSpray) {
        const pulse = liveTel.fifthInjectorDosing ? 0.78 + 0.28 * Math.sin(t * 18) : 0.65;
        fifthSprayRef.current.scale.set(pulse, 1, pulse);
        (fifthSprayRef.current.material as THREE.MeshBasicMaterial).opacity = liveTel.fifthInjectorDosing ? 0.85 : 0.38;
      }
    }

    // Animated atomized diesel mist stream traveling INSIDE Cyl #4 exhaust runner -> VNT Turbo -> Downpipe -> DPNR!
    if (fifthDropletsRef.current) {
      const activeDose = liveTel.fifthInjectorDosing || state.selectedPartId === 'fifth_injector';
      fifthDropletsRef.current.visible = activeDose && liveTel.rpm > 120;
      if (fifthDropletsRef.current.visible) {
        const speed = liveTel.fifthInjectorDosing ? 1.15 : 0.65;
        fifthDropletsRef.current.children.forEach((d, idx) => {
          const u = (t * speed + idx / 10) % 1;
          const pt = geos.fifthPortToDpnrCurve.getPointAt(u);
          d.position.set(pt.x, pt.y, pt.z);
          const s = 0.65 + u * 1.15;
          d.scale.setScalar(s);
          const mat = (d as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = (liveTel.fifthInjectorDosing ? 0.88 : 0.42) * (1 - u * 0.45);
        });
      }
    }

    if (dpnrCoreGlowRef.current) {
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
          mesh.position.set(
            Math.sin(t * 2.5 + i) * 0.22 * phase,
            phase * 0.85,
            -phase * 4.4
          );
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
  const diffSensorFault =
    Math.abs(faults.diffPressureSensorOffsetKpa) > 0.3 ||
    negDpFault ||
    faults.diffPressureHosesSwapped;
  const egrClogged = faults.egrPassageClogRatio > 0.35 || faults.egrStuckOpen > 0.35;
  const vntFault = faults.vntVaneStuckPosition !== null ? 0.85 : 0;
  const hosesDetached = tsbHosesDisconnected || tsbPluggedHoseRegenTest;

  return (
    <group>
      {show3DBadges && !activeMicroCutaway && <Exhaust3DBadgeOverlay />}
      {/* 1. SCULPTED HIGH-POLY 4-TO-1 CAST EXHAUST MANIFOLD + STAMPED ALUMINUM HEAT SHIELD + MERGED 8 STUD BOLTS */}
      <PartGroup partId="exhaust_manifold" badgeOffset={[0, POS.exhaustManifold[1] + 0.55, POS.exhaustManifold[2]]}>
        <WireMesh geometry={geos.exhHeadFlange} position={[0, POS.exhaustManifold[1], -0.78]} edgeColor="#f87171" fillColor="#450a0a" fillOpacity={0.55} tempC={exhManifoldTempC * 0.9} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.mergedExhBolts} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.manifoldHeatShield} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.14} tempC={exhManifoldTempC * 0.55} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        {geos.exhRunners.map((rGeo, idx) => (
          <WireMesh
            key={idx}
            geometry={rGeo}
            edgeColor="#ef4444"
            fillColor="#450a0a"
            fillOpacity={idx === 3 ? 0.18 : 0.28}
            tempC={exhManifoldTempC}
            selected={selectedPartId === 'exhaust_manifold'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
        ))}
        <WireMesh geometry={geos.toTurbinePipe} edgeColor="#dc2626" fillColor="#450a0a" fillOpacity={0.26} tempC={exhManifoldTempC} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.toTurbineCurve} pipeRadius={0.16} style="flange" color="#f87171" clippingPlanes={clippingPlanes} endOnly />
      </PartGroup>

      {/* 2. HIGH-POLY VNT TURBINE VOLUTE, CENTER CHRA CARTRIDGE, 12-BLADE WHEEL, VARIABLE VANES & E-VRV VACUUM ACTUATOR */}
      <PartGroup
        partId="vnt_turbo"
        badgeOffset={[POS.turboCenter[0], POS.turboCenter[1] + 0.78, POS.turboCenter[2]]}
        suppressBadge
      >
        <group position={[POS.turboCenter[0] - 0.38, POS.turboCenter[1], POS.turboCenter[2]]}>
          <WireMesh
            geometry={geos.turbVolute}
            edgeColor="#ef4444"
            fillColor="#7f1d1d"
            fillOpacity={0.26}
            tempC={exhManifoldTempC - 15}
            faultLevel={vntFault}
            verifiedHealthy={realCaseMode && vntFault === 0}
            selected={selectedPartId === 'vnt_turbo'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {/* Water/Oil-Cooled Cast CHRA Bearing Housing between Turbine (-X) and Compressor (+X)! */}
          <WireMesh geometry={geos.turboChra} position={[0.38, 0, 0]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.55} tempC={coolantThermalC + 25} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.turboShaft} position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} edgeColor="#e2e8f0" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
          {/* Iconic Round E-VRV Vacuum Diaphragm Actuator sitting HIGH above Turbo behind Valve Cover! */}
          <WireMesh geometry={geos.vacDiaphragmCan} position={[0.32, 0.62, 0.14]} edgeColor="#fbbf24" fillColor="#451a03" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.vacDiaphragmDome} position={[0.32, 0.76, 0.14]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.vacLinkageRod} position={[0.32, 0.34, 0.14]} edgeColor="#e2e8f0" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
          <group ref={turbineWheelRef}>
            <WireMesh geometry={geos.turbWheel} edgeColor="#fca5a5" fillColor="#991b1b" fillOpacity={0.52} tempC={exhManifoldTempC} clippingPlanes={clippingPlanes} />
            <WireMesh geometry={geos.mergedTurbBlades} edgeColor="#fecaca" fillColor="#dc2626" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
          </group>
          <group ref={vntVanesRef}>
            {Array.from({ length: 8 }).map((_, idx) => {
              const a = (idx / 8) * Math.PI * 2;
              return (
                <group key={idx} position={[0, Math.cos(a) * 0.29, Math.sin(a) * 0.29]}>
                  <WireMesh geometry={geos.vntVane} edgeColor={vntFault > 0 ? '#ff2e4c' : '#fbbf24'} fillColor="#f59e0b" fillOpacity={0.6} clippingPlanes={clippingPlanes} />
                </group>
              );
            })}
          </group>
        </group>
        {/* 100% Connected Rear VNT Vacuum Circuit: Vacuum Pump -> Vacuum Tank ("Бочонок") -> E-VRV -> Turbo Mushroom Actuator */}
        <WireMesh
          geometry={geos.vacReservoirCan}
          position={POS.vacuumReservoirTank}
          rotation={[0, 0, Math.PI / 2]}
          edgeColor={(faults.vacuumLeakRatio ?? 0) > 0.25 ? '#ff2e4c' : '#38bdf8'}
          fillColor="#0f172a"
          fillOpacity={0.68}
          faultLevel={faults.vacuumLeakRatio ?? 0}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.vacPumpToTankTube} edgeColor="#7dd3fc" fillOpacity={0.55} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.vacTankToEvrvTube} edgeColor={(faults.vacuumLeakRatio ?? 0) > 0.25 ? '#f87171' : '#7dd3fc'} fillOpacity={0.55} faultLevel={faults.vacuumLeakRatio ?? 0} clippingPlanes={clippingPlanes} />
        <WireMesh
          geometry={geos.vacHoseTube}
          edgeColor={(faults.vacuumLeakRatio ?? 0) > 0.25 ? '#f87171' : '#38bdf8'}
          fillOpacity={0.55}
          faultLevel={faults.vacuumLeakRatio ?? 0}
          clippingPlanes={clippingPlanes}
        />
        <mesh ref={vacLeakRingRef} geometry={geos.vacLeakRing} position={POS.vacuumReservoirTank} visible={false}>
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} depthWrite={false} />
        </mesh>
      </PartGroup>

      {/* 3. REAR-LEFT (-X, -Z) 5-LAYER WATER-COOLED EGR COOLER + COOLANT SPIGOTS + CONTINUOUS +X HEAD GALLERY -> CORRUGATED PIPE (25611-26010) */}
      <PartGroup partId="egr_cooler" badgeOffset={[POS.egrCooler[0], POS.egrCooler[1] + 0.52, POS.egrCooler[2]]} showBadgeWhenRealCase overrideFaultActive={faults.egrPassageClogRatio > 0.35}>
        <WireMesh
          geometry={geos.egrCoolerCan}
          position={POS.egrCooler}
          edgeColor={faults.egrPassageClogRatio > 0.35 ? '#ff2e4c' : '#a855f7'}
          fillColor="#3b0764"
          fillOpacity={0.34}
          tempC={coolantThermalC + 28}
          faultLevel={faults.egrPassageClogRatio}
          selected={selectedPartId === 'egr_cooler'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.mergedEgrCoolerRibs} edgeColor="#d8b4fe" fillColor="#581c87" fillOpacity={0.58} clippingPlanes={clippingPlanes} />
        {/* Cyan Water-Jacket Coolant Inlet & Outlet Spigots (Engine Block -> EGR Cooler -> Water-Cooled RHF5V Turbo!) */}
        <WireMesh geometry={geos.egrCoolantInPipe} edgeColor="#22d3ee" fillColor="#0e7490" fillOpacity={0.68} tempC={coolantThermalC} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.egrCoolantOutPipe} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.68} tempC={coolantThermalC + 8} clippingPlanes={clippingPlanes} />
        <WireMesh
          geometry={geos.egrBypassPod}
          position={[POS.egrCooler[0] - 0.48, POS.egrCooler[1] + 0.26, POS.egrCooler[2]]}
          edgeColor="#e9d5ff"
          fillColor="#581c87"
          fillOpacity={0.55}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.ecbvVacHose} edgeColor="#d8b4fe" fillOpacity={0.65} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.egrFeedFromExh} edgeColor="#c084fc" fillColor="#581c87" fillOpacity={0.42} tempC={exhManifoldTempC * 0.85} clippingPlanes={clippingPlanes} />
        {/* Continuous Cast Head EGR Gallery Pipe linking EGR Cooler (+X outlet) directly to Front Corrugated Pipe Flange! */}
        <WireMesh geometry={geos.egrCoolerToHeadPipe} edgeColor="#cbd5e1" fillColor="#475569" fillOpacity={0.46} tempC={coolantThermalC + 26} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.egrCoolerToHeadCurve} pipeRadius={0.086} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.egrPipe} edgeColor="#e2e8f0" fillColor="#475569" fillOpacity={0.52} tempC={coolantThermalC + 22} faultLevel={faults.egrPassageClogRatio * 0.8} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.egrPipeCorrugations} edgeColor="#cbd5e1" fillColor="#64748b" fillOpacity={0.68} tempC={coolantThermalC + 22} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.egrPipeCurve} pipeRadius={0.088} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} endOnly />
      </PartGroup>

      {/* 4. PHOTO-VERIFIED FRONT-MOUNTED 25620-26090 DUAL-VALVE LINEAR-SOLENOID EGR VALVE (4-BOLT RECTANGULAR FLANGE + HORIZONTAL BLACK SOLENOID!) */}
      <PartGroup partId="egr_valve" badgeOffset={[POS.egrValve[0] + 0.2, POS.egrValve[1] + 0.68, POS.egrValve[2] + 0.15]} showBadgeWhenRealCase overrideFaultActive={egrClogged}>
        <group position={POS.egrValve}>
          {/* Cast Aluminum Rectangular Intake Port Neck bridging EGR Flange cleanly into the Intake Manifold! */}
          <WireMesh geometry={geos.egrManifoldNeck} position={[0, -0.02, -0.22]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.64} clippingPlanes={clippingPlanes} />
          {/* Stamped 4-hole Steel Mounting Gasket (25629-26010) against Intake Manifold front face */}
          <WireMesh geometry={geos.egrGasketPlate} position={[0, 0, -0.07]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.75} clippingPlanes={clippingPlanes} />
          {/* Cast-Aluminum 4-Ear Valve Body + 90° Top Inlet Elbow */}
          <WireMesh geometry={geos.egrMotorBody} edgeColor={egrClogged ? '#ff2e4c' : '#cbd5e1'} fillColor="#475569" fillOpacity={0.56} faultLevel={Math.max(faults.egrPassageClogRatio, faults.egrStuckOpen)} selected={selectedPartId === 'egr_valve'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          {/* Iconic Horizontal Black Cylindrical Linear-Solenoid Cap (+X side, 4 Torx screws & 5-pin plug!) */}
          <WireMesh geometry={geos.egrSolenoidCap} edgeColor={egrClogged ? '#f87171' : '#a855f7'} fillColor="#0f172a" fillOpacity={0.72} faultLevel={Math.max(faults.egrPassageClogRatio, faults.egrStuckOpen)} selected={selectedPartId === 'egr_valve'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          {/* Animated Internal Dual-Poppet Valve Stem */}
          <group ref={egrPintleRef} position={[0.04, 0.01, 0.06]} rotation={[0, 0, Math.PI / 2]}>
            <WireMesh geometry={geos.egrPintle} edgeColor="#e9d5ff" fillColor="#a855f7" fillOpacity={0.62} clippingPlanes={clippingPlanes} />
          </group>
          {faults.egrPassageClogRatio > 0.25 && (
            <mesh geometry={geos.egrSootPlug} position={[0.0, 0.0, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#141110" roughness={0.95} transparent opacity={Math.min(0.95, faults.egrPassageClogRatio)} clippingPlanes={clippingPlanes} />
            </mesh>
          )}
        </group>
      </PartGroup>

      {/* 5. HIGH-DETAIL 5TH EXHAUST INJECTOR (23710-26010) BOLTED TO CYL #4 EXHAUST PORT BOSS + VISIBLE INTERNAL DIESEL JET -> TURBO -> DPNR! */}
      <PartGroup partId="fifth_injector" badgeOffset={[POS.fifthInjector[0] + 0.3, POS.fifthInjector[1] + 0.65, POS.fifthInjector[2] - 0.15]} showBadgeWhenRealCase overrideFaultActive={faults.fifthInjectorFault > 0.35 || (faults.fifthInjectorLeak ?? 0) > 0.3}>
        {/* Cast Water-Cooled Mounting Boss welded directly onto Cylinder #4 Exhaust Runner */}
        <group position={[1.46, 2.68, -1.04]} rotation={[0.42, 0, -0.62]}>
          <WireMesh
            geometry={geos.fifthPortBoss}
            position={[0, -0.06, 0]}
            edgeColor="#ef4444"
            fillColor="#7f1d1d"
            fillOpacity={0.62}
            tempC={exhManifoldTempC * 0.82}
            clippingPlanes={clippingPlanes}
          />
          {/* 2-Bolt Machined Oval Mounting Flange + 2 Hex Bolts */}
          <WireMesh geometry={geos.fifthOvalFlange} position={[0, 0.06, 0]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.78} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.hexBoltHead} position={[-0.19, 0.10, 0]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.hexBoltHead} position={[0.19, 0.10, 0]} edgeColor="#fde047" fillColor="#78350f" fillOpacity={0.9} clippingPlanes={clippingPlanes} />
          {/* Sculpted 5th Exhaust Injector Body (tip at Y=-0.34 pokes DIRECTLY INSIDE #4 exhaust runner!) */}
          <WireMesh
            geometry={geos.fifthBody}
            position={[0, 0.08, 0]}
            edgeColor={faults.fifthInjectorFault > 0.35 || (faults.fifthInjectorLeak ?? 0) > 0.3 ? '#ff2e4c' : '#22c55e'}
            fillColor="#065f46"
            fillOpacity={0.62}
            faultLevel={Math.max(faults.fifthInjectorFault, faults.fifthInjectorLeak ?? 0)}
            verifiedHealthy={realCaseMode && faults.fifthInjectorFault < 0.25 && (faults.fifthInjectorLeak ?? 0) < 0.2}
            selected={selectedPartId === 'fifth_injector'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          {/* Electrical 2-Pin Connector Boss & Metal U-Retaining Clip ("скоба" from oR77BnH7Ptg) */}
          <WireMesh geometry={geos.fifthConnector} position={[0.12, 0.32, 0.04]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.85} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.fifthUClip} position={[0, 0.19, 0]} rotation={[Math.PI / 2, 0, 0]} edgeColor="#fde047" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
        </group>

        {/* Internal 25-30cm Injection Trajectory Guide inside #4 Exhaust Runner -> VNT Turbo -> Downpipe -> DPNR! */}
        <WireMesh
          geometry={geos.fifthCurvedPort}
          edgeColor={fifthInjectorDosing ? '#4ade80' : '#34d399'}
          fillColor="#064e3b"
          fillOpacity={fifthInjectorDosing ? 0.32 : 0.14}
          clippingPlanes={clippingPlanes}
        />
        {/* Atomized Diesel Spray Cone right at nozzle tip INSIDE Cylinder #4 Exhaust Runner */}
        <mesh
          ref={fifthSprayRef}
          geometry={geos.fifthSpray}
          position={[1.18, 2.55, -1.22]}
          rotation={[0.38, 0.42, -1.25]}
          visible={false}
        >
          <meshBasicMaterial color="#4ade80" transparent opacity={0.82} side={THREE.DoubleSide} depthWrite={false} clippingPlanes={clippingPlanes} />
        </mesh>
        {/* 10 Animated Atomized Diesel Mist Droplets streaking inside #4 Runner -> VNT Turbo -> Downpipe -> DPNR! */}
        <group ref={fifthDropletsRef} visible={false}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((di) => (
            <mesh key={di} geometry={geos.fifthDroplet}>
              <meshBasicMaterial color="#86efac" transparent opacity={0.85} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}
        </group>
      </PartGroup>

      {/* 6. TAPERED NSR+DPNR CATALYST CANISTER & FLEX PIPE */}
      <PartGroup partId="dpnr_catalyst" badgeOffset={[POS.dpnrCenter[0], POS.dpnrCenter[1] - 0.78, POS.dpnrCenter[2]]}>
        <WireMesh geometry={geos.downpipe} edgeColor="#dc2626" fillColor="#450a0a" fillOpacity={0.22} tempC={b1s1TempC + 20} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.downpipeCurve} pipeRadius={0.16} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.flexBellows} position={[0.42, 0.85, -2.5]} rotation={[Math.PI / 2.6, 0, 0]} edgeColor="#94a3b8" fillOpacity={0.3} tempC={b1s1TempC} clippingPlanes={clippingPlanes} />
        <group position={POS.dpnrCenter}>
          <WireMesh
            geometry={geos.dpnrCan}
            edgeColor={b1s2HealthyRegen ? '#f59e0b' : faults.dpnrClogRatio > 0.5 ? '#ff2e4c' : '#f87171'}
            fillColor="#271212"
            fillOpacity={0.22}
            tempC={(b1s1TempC + b1s2TempC) * 0.5}
            faultLevel={faults.dpnrClogRatio > 0.5 ? faults.dpnrClogRatio : 0}
            selected={selectedPartId === 'dpnr_catalyst'}
            xrayMode={xrayMode}
            clippingPlanes={clippingPlanes}
          />
          <WireMesh geometry={geos.dpnrHoneycomb} edgeColor={b1s2HealthyRegen ? '#fde047' : '#fb923c'} fillOpacity={0.08} clippingPlanes={clippingPlanes} thresholdAngle={10} />
          <WireMesh geometry={geos.nsrSplitRing} position={[0, 0, 0.24]} edgeColor="#38bdf8" fillOpacity={0.45} clippingPlanes={clippingPlanes} />
          <mesh ref={dpnrCoreGlowRef} geometry={geos.dpnrHoneycomb}>
            <meshBasicMaterial color="#f97316" transparent opacity={0.18} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
        <WireMesh
          geometry={geos.docCan}
          position={POS.docCatalyst}
          edgeColor="#fb923c"
          fillColor="#431407"
          fillOpacity={0.26}
          tempC={b1s2TempC * 0.88}
          selected={selectedPartId === 'dpnr_catalyst'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 7. COMPLETE UNDERBODY EXHAUST LINE: MID-PIPE -> RESONATOR -> OVER-AXLE -> REAR MUFFLER -> TAILPIPE! */}
      <PartGroup partId="exhaust_tailpipe" badgeOffset={[POS.rearMuffler[0], POS.rearMuffler[1] + 0.72, POS.rearMuffler[2]]}>
        <WireMesh geometry={geos.midPipe} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.25} tempC={Math.max(24, b1s2TempC * 0.72)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.midPipeCurve} pipeRadius={0.16} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.resonatorCan} position={POS.resonator} edgeColor="#cbd5e1" fillColor="#1e293b" fillOpacity={0.26} tempC={Math.max(23, b1s2TempC * 0.56)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.overAxlePipe} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.25} tempC={Math.max(22, b1s2TempC * 0.45)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.overAxleCurve} pipeRadius={0.155} style="flange" color="#cbd5e1" clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.rearMuffler} position={POS.rearMuffler} edgeColor="#e2e8f0" fillColor="#1e293b" fillOpacity={0.28} tempC={Math.max(22, b1s2TempC * 0.35)} selected={selectedPartId === 'exhaust_tailpipe'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.tailpipe} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.32} tempC={Math.max(21, b1s2TempC * 0.3)} clippingPlanes={clippingPlanes} />
        <WireMesh geometry={geos.tailpipeTip} position={POS.tailpipeExit} edgeColor="#f8fafc" fillColor="#64748b" fillOpacity={0.45} tempC={Math.max(21, b1s2TempC * 0.28)} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 8. EGT SENSORS B1S1 & B1S2 + WIDEBAND A/F LAMBDA PROBE */}
      <PartGroup partId="egt_b1s1" badgeOffset={[POS.egtB1S1[0], POS.egtB1S1[1] + 0.52, POS.egtB1S1[2]]}>
        <WireMesh geometry={geos.egtProbe} position={POS.egtB1S1} edgeColor={b1s1Hot ? '#fbbf24' : '#fb923c'} fillColor={b1s1Hot ? '#ea580c' : '#7c2d12'} fillOpacity={0.55} selected={selectedPartId === 'egt_b1s1'} clippingPlanes={clippingPlanes} />
        <WireMesh
          geometry={geos.egtProbe}
          position={[POS.dpnrCenter[0] + 0.36, POS.dpnrCenter[1] + 0.3, POS.egtB1S1[2] + 0.14]}
          rotation={[0, 0, -0.78]}
          edgeColor="#38bdf8"
          fillColor="#0c4a6e"
          fillOpacity={0.5}
          selected={selectedPartId === 'egt_b1s1'}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      <PartGroup partId="egt_b1s2" badgeOffset={[POS.egtB1S2[0], POS.egtB1S2[1] + 0.52, POS.egtB1S2[2]]}>
        <WireMesh geometry={geos.egtProbe} position={POS.egtB1S2} edgeColor={b1s2HealthyRegen ? '#4ade80' : dpfRegenAborted ? '#ff2e4c' : '#fb923c'} fillColor={b1s2HealthyRegen ? '#16a34a' : '#7c2d12'} fillOpacity={0.55} faultLevel={dpfRegenAborted ? 0.85 : 0} selected={selectedPartId === 'egt_b1s2'} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 9. DPF DIFFERENTIAL PRESSURE SENSOR + PIPE NO.1 & PIPE NO.2 */}
      <PartGroup partId="dpf_diff_pressure_sensor" badgeOffset={[POS.diffPressureSensor[0], POS.diffPressureSensor[1] + 0.56, POS.diffPressureSensor[2]]} showBadgeWhenRealCase overrideFaultActive={diffSensorFault}>
        <group position={POS.diffPressureSensor}>
          <WireMesh geometry={geos.diffSensorBox} edgeColor={diffSensorFault ? '#ff2e4c' : '#38bdf8'} fillColor={diffSensorFault ? '#7f1d1d' : '#0c4a6e'} fillOpacity={0.42} faultLevel={diffSensorFault ? 0.95 : 0} selected={selectedPartId === 'dpf_diff_pressure_sensor'} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.diffPortNipple} position={[-0.14, -0.22, 0]} edgeColor="#f59e0b" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.diffPortNipple} position={[0.14, -0.22, 0]} edgeColor="#38bdf8" fillOpacity={0.5} clippingPlanes={clippingPlanes} />
        </group>
      </PartGroup>

      <PartGroup partId="dpf_pipe_no1" badgeOffset={[POS.pipe1Tap[0] - 0.35, 2.1, POS.pipe1Tap[2]]} showBadgeWhenRealCase overrideFaultActive={pipe1Blocked}>
        <WireMesh geometry={hosesDetached ? geos.pipe1Disconnected : geos.pipe1Connected} edgeColor={pipe1Blocked ? '#ff2e4c' : '#f59e0b'} fillColor={pipe1Blocked ? '#7f1d1d' : '#78350f'} fillOpacity={0.35} faultLevel={faults.diffPressurePipe1Clog} selected={selectedPartId === 'dpf_pipe_no1'} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.pipe1Curve} pipeRadius={0.04} style="hex_nut" color={pipe1Blocked ? '#f87171' : '#fde047'} clippingPlanes={clippingPlanes} startOnly />
        {pipe1Blocked && (
          <mesh geometry={geos.pipe1SootPlug}>
            <meshStandardMaterial color="#110d0c" roughness={0.95} transparent opacity={Math.min(0.96, faults.diffPressurePipe1Clog)} clippingPlanes={clippingPlanes} />
          </mesh>
        )}
        <mesh ref={pipe1PuffRef} geometry={geos.puffSphere} position={[POS.diffPressureSensor[0] - 0.52, 3.05, POS.diffPressureSensor[2]]} visible={false}>
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.55} />
        </mesh>
        {show3DBadges && !activeMicroCutaway && tsbHosesDisconnected && (
          <Html position={[POS.diffPressureSensor[0] - 0.85, 3.05, POS.diffPressureSensor[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div style={{ background: pipe1Blocked ? 'rgba(127,29,29,0.92)' : 'rgba(20,83,45,0.92)', border: '1px solid #f87171', color: '#fff', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              Pipe 1: {pipe1Blocked ? 'DEAD (CLOGGED)' : 'PULSING OK'}
            </div>
          </Html>
        )}
        {tsbPluggedHoseRegenTest && (
          <group position={[POS.diffPressureSensor[0] - 0.52, 2.98, POS.diffPressureSensor[2]]}>
            <WireMesh geometry={geos.m8BoltShaft} edgeColor="#e2e8f0" fillColor="#94a3b8" fillOpacity={0.85} />
            <WireMesh geometry={geos.m8BoltHead} position={[0, 0.14, 0]} edgeColor="#fde047" fillColor="#cbd5e1" fillOpacity={0.9} />
          </group>
        )}
      </PartGroup>

      <PartGroup partId="dpf_pipe_no2" badgeOffset={[POS.pipe2Tap[0] + 0.45, 2.1, POS.pipe2Tap[2]]} showBadgeWhenRealCase>
        <WireMesh geometry={hosesDetached ? geos.pipe2Disconnected : geos.pipe2Connected} edgeColor="#38bdf8" fillColor="#0c4a6e" fillOpacity={0.32} verifiedHealthy={realCaseMode} selected={selectedPartId === 'dpf_pipe_no2'} clippingPlanes={clippingPlanes} />
        <PipeEndFittings curve={geos.pipe2Curve} pipeRadius={0.04} style="hex_nut" color="#7dd3fc" clippingPlanes={clippingPlanes} startOnly />
        <mesh ref={pipe2PuffRef} geometry={geos.puffSphere} position={[POS.diffPressureSensor[0] + 0.52, 3.05, POS.diffPressureSensor[2]]} visible={false}>
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.65} />
        </mesh>
        {show3DBadges && !activeMicroCutaway && tsbHosesDisconnected && (
          <Html position={[POS.diffPressureSensor[0] + 0.85, 3.05, POS.diffPressureSensor[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
            <div style={{ background: 'rgba(20,83,45,0.92)', border: '1px solid #4ade80', color: '#dcfce7', padding: '1px 5px', borderRadius: 3, fontSize: '9px', fontWeight: 700, whiteSpace: 'nowrap' }}>
              Pipe 2: PULSING OK
            </div>
          </Html>
        )}
        {tsbPluggedHoseRegenTest && (
          <group position={[POS.diffPressureSensor[0] + 0.52, 2.98, POS.diffPressureSensor[2]]}>
            <WireMesh geometry={geos.m8BoltShaft} edgeColor="#e2e8f0" fillColor="#94a3b8" fillOpacity={0.85} />
            <WireMesh geometry={geos.m8BoltHead} position={[0, 0.14, 0]} edgeColor="#fde047" fillColor="#cbd5e1" fillOpacity={0.9} />
          </group>
        )}
      </PartGroup>

      {/* 10. ANIMATED REAR TAILPIPE SMOKE PLUME (White Diesel Vapor on 5th Inj Leak / Black Soot on Boost/EGR Leak) */}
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
