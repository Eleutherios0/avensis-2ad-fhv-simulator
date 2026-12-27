import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import type { CarPaintId } from '../engine/types';
import { createAvensisWagonGeometries } from './avensisBodyBuilder';
import { mergeStaticGeometries } from './SculptedGeometries';

interface AvensisWagonBodyProps {
  clippingPlanes: THREE.Plane[];
}

export const CAR_PAINT_PALETTE: Record<
  CarPaintId,
  { label: string; body: string; roof: string; trim: string; metalness: number; roughness: number }
> = {
  silver_1e7: {
    label: '1E7 Gümüşü',
    body: '#b4c2d4',
    roof: '#c2cfdf',
    trim: '#cbd5e1',
    metalness: 0.78,
    roughness: 0.18,
  },
  grey_1g3: {
    label: '1G3 Boz Metalik',
    body: '#4b596b',
    roof: '#566578',
    trim: '#64748b',
    metalness: 0.82,
    roughness: 0.16,
  },
  black_209: {
    label: '209 Qara Mirvari',
    body: '#141a24',
    roof: '#1b2230',
    trim: '#263042',
    metalness: 0.86,
    roughness: 0.12,
  },
  white_040: {
    label: '040 Ağ Mirvari',
    body: '#e8eef5',
    roof: '#f1f5f9',
    trim: '#f8fafc',
    metalness: 0.28,
    roughness: 0.14,
  },
  blue_8s6: {
    label: '8S6 Tünd Göy',
    body: '#1b3b6f',
    roof: '#234987',
    trim: '#2e5aa1',
    metalness: 0.82,
    roughness: 0.15,
  },
};

let cachedPlateTexture: THREE.CanvasTexture | null = null;
function getAzLicensePlateTexture(): THREE.CanvasTexture {
  if (cachedPlateTexture) return cachedPlateTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Crisp white reflective plate with thin black border
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);

    // Left AZ flag band
    ctx.fillStyle = '#0092bc';
    ctx.fillRect(6, 6, 30, 12);
    ctx.fillStyle = '#e4002b';
    ctx.fillRect(6, 18, 30, 12);
    ctx.fillStyle = '#00af66';
    ctx.fillRect(6, 30, 30, 12);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AZ', 21, 56);

    // Registration number
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 34px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('90-AV-220', 148, 45);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedPlateTexture = tex;
  return tex;
}

/**
 * Flagship-Quality Multi-Panel 3D 2007 Toyota Avensis T25 Facelift Station Wagon (ADT251):
 * - Photorealistic solid metallic clearcoat paint in Open-World Driving Mode (5 authentic Toyota paints)
 * - Automatic X-Ray / translucent engineering cutaway when X-Ray or Lab Stand is active
 * - Smoothly animated open/close sculpted T25 hood (`controls.hoodOpen`)
 * - Real dynamic Xenon Headlights (`SpotLight` beams at Dusk/Night), live Brake Lights & CHMSL,
 *   live Reverse White Lamps (`R` gear), and live 4-way Hazard Blinkers (front + mirror LED + rear)!
 */
export const AvensisWagonBody: React.FC<AvensisWagonBodyProps> = React.memo(({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const carPaintId = useSimulatorStore((s) => s.carPaintId);
  const headlightsOn = useSimulatorStore((s) => s.controls.headlightsOn);
  const graphicsQuality = useSimulatorStore((s) => s.graphicsQuality);

  const solidMode = worldMode === 'open_world' && !xrayMode;

  const hoodPivotRef = useRef<THREE.Group>(null);
  const hoodPropRef = useRef<THREE.Mesh>(null);
  const leftHeadlightTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(5.5, -1.2, 65);
    return obj;
  }, []);
  const rightHeadlightTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(-5.5, -1.2, 65);
    return obj;
  }, []);
  const brakeGlowLightRef = useRef<THREE.PointLight>(null);

  const geos = useMemo(() => {
    const raw = createAvensisWagonGeometries();
    const mergedLowerGrilleSlats = mergeStaticGeometries(raw.lowerGrilleSlats);
    const mergedGrilleSlats = mergeStaticGeometries(raw.grilleSlats);
    const mergedToyotaFront = mergeStaticGeometries(raw.toyotaRingsFront);
    const mergedToyotaRear = mergeStaticGeometries(raw.toyotaRingsRear);
    // Dispose temporary source arrays already merged into single GPU buffers
    raw.lowerGrilleSlats.forEach((g) => g.dispose());
    raw.grilleSlats.forEach((g) => g.dispose());
    raw.toyotaRingsFront.forEach((g) => g.dispose());
    raw.toyotaRingsRear.forEach((g) => g.dispose());
    return {
      ...raw,
      mergedLowerGrilleSlats,
      mergedGrilleSlats,
      mergedToyotaFront,
      mergedToyotaRear,
    };
  }, []);

  const plateTex = useMemo(() => getAzLicensePlateTexture(), []);

  // Shared GPU PBR materials (updated smoothly on paint/xray/lighting state without recreating shaders!)
  const mats = useMemo(() => {
    return {
      bodyPaint: new THREE.MeshPhysicalMaterial({
        color: '#b4c2d4',
        emissive: '#0a1220',
        emissiveIntensity: 0.06,
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.18,
        metalness: 0.78,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
      roofPaint: new THREE.MeshPhysicalMaterial({
        color: '#c2cfdf',
        emissive: '#0a1220',
        emissiveIntensity: 0.06,
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.16,
        metalness: 0.8,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
      archTrim: new THREE.MeshPhysicalMaterial({
        color: '#cbd5e1',
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.18,
        metalness: 0.76,
        clearcoat: 1.0,
      }),
      windowGlass: new THREE.MeshPhysicalMaterial({
        color: '#0c1a2e',
        emissive: '#061322',
        emissiveIntensity: 0.1,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        roughness: 0.05,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      }),
      blackTrim: new THREE.MeshStandardMaterial({
        color: '#111827',
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.45,
        metalness: 0.24,
      }),
      liner: new THREE.MeshStandardMaterial({
        color: '#070a10',
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.88,
        metalness: 0.08,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        emissive: '#94a3b8',
        emissiveIntensity: 0.08,
        transparent: false,
        depthWrite: true,
        side: THREE.DoubleSide,
        roughness: 0.1,
        metalness: 0.95,
      }),
      headlightLens: new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
      }),
      projectorBulb: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fde68a',
        emissiveIntensity: 0.55,
        roughness: 0.15,
      }),
      fogBulb: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fde047',
        emissiveIntensity: 0.35,
        roughness: 0.2,
      }),
      blinkerAmber: new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#f97316',
        emissiveIntensity: 0.3,
        roughness: 0.2,
      }),
      taillightLens: new THREE.MeshPhysicalMaterial({
        color: '#b91c1c',
        emissive: '#dc2626',
        emissiveIntensity: 0.55,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        roughness: 0.1,
        clearcoat: 1.0,
      }),
      chmslBrake: new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: '#ef4444',
        emissiveIntensity: 0.55,
        roughness: 0.15,
      }),
      reverseLamp: new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#ffffff',
        emissiveIntensity: 0.08,
        roughness: 0.15,
      }),
      plate: new THREE.MeshStandardMaterial({
        map: plateTex,
        color: '#ffffff',
        roughness: 0.32,
        metalness: 0.1,
      }),
      shutline: new THREE.LineBasicMaterial({
        color: '#1e293b',
        transparent: true,
      }),
    };
  }, [plateTex]);

  useEffect(() => {
    const pal = CAR_PAINT_PALETTE[carPaintId] ?? CAR_PAINT_PALETTE.silver_1e7;
    mats.bodyPaint.color.set(pal.body);
    mats.bodyPaint.metalness = pal.metalness;
    mats.bodyPaint.roughness = pal.roughness;
    mats.roofPaint.color.set(pal.roof);
    mats.roofPaint.metalness = pal.metalness;
    mats.roofPaint.roughness = pal.roughness;
    mats.archTrim.color.set(pal.trim);

    if (solidMode) {
      // Photorealistic solid metallic Avensis T25 exterior!
      mats.bodyPaint.transparent = false;
      mats.bodyPaint.depthWrite = true;
      mats.bodyPaint.opacity = 1.0;
      mats.bodyPaint.emissiveIntensity = 0.04;

      mats.roofPaint.transparent = false;
      mats.roofPaint.depthWrite = true;
      mats.roofPaint.opacity = 1.0;
      mats.roofPaint.emissiveIntensity = 0.04;

      mats.archTrim.transparent = false;
      mats.archTrim.depthWrite = true;
      mats.archTrim.opacity = 1.0;

      mats.blackTrim.transparent = false;
      mats.blackTrim.depthWrite = true;
      mats.blackTrim.opacity = 1.0;

      mats.liner.transparent = false;
      mats.liner.depthWrite = true;
      mats.liner.opacity = 1.0;

      mats.chrome.transparent = false;
      mats.chrome.depthWrite = true;
      mats.chrome.opacity = 1.0;

      mats.windowGlass.color.set('#0b192c');
      mats.windowGlass.opacity = 0.38; // Subtle luxury tint so interior dashboard & seats remain cleanly visible!
      mats.headlightLens.opacity = 0.32;
      mats.taillightLens.opacity = 0.92;
      mats.plate.transparent = false;
      mats.plate.depthWrite = true;
      mats.plate.opacity = 1.0;
      mats.shutline.color.set('#0f172a');
      mats.shutline.opacity = 0.62;
    } else {
      // Translucent Engineering Cutaway / X-Ray mode (Lab Stand or X-Ray toggle)
      const bodyOpacity = xrayMode ? 0.11 : 0.34;
      const roofOpacity = xrayMode ? 0.16 : 0.52;
      const glassOpacity = xrayMode ? 0.06 : 0.18;
      const blackTrimOpacity = xrayMode ? 0.14 : 0.52;
      const linerOpacity = xrayMode ? 0.08 : 0.28;
      const chromeOpacity = xrayMode ? 0.28 : 0.78;

      mats.bodyPaint.transparent = true;
      mats.bodyPaint.depthWrite = false;
      mats.bodyPaint.opacity = bodyOpacity;
      mats.bodyPaint.emissiveIntensity = 0.12;

      mats.roofPaint.transparent = true;
      mats.roofPaint.depthWrite = false;
      mats.roofPaint.opacity = roofOpacity;
      mats.roofPaint.emissiveIntensity = 0.16;

      mats.archTrim.transparent = true;
      mats.archTrim.depthWrite = false;
      mats.archTrim.opacity = Math.min(0.55, bodyOpacity * 1.22);

      mats.blackTrim.transparent = true;
      mats.blackTrim.depthWrite = false;
      mats.blackTrim.opacity = blackTrimOpacity;

      mats.liner.transparent = true;
      mats.liner.depthWrite = false;
      mats.liner.opacity = linerOpacity;

      mats.chrome.transparent = true;
      mats.chrome.depthWrite = false;
      mats.chrome.opacity = chromeOpacity;

      mats.windowGlass.color.set('#38bdf8');
      mats.windowGlass.opacity = glassOpacity;
      mats.headlightLens.opacity = xrayMode ? 0.14 : 0.36;
      mats.taillightLens.opacity = xrayMode ? 0.22 : 0.68;
      mats.plate.transparent = true;
      mats.plate.depthWrite = false;
      mats.plate.opacity = chromeOpacity * 0.85;
      mats.shutline.color.set('#cbd5e1');
      mats.shutline.opacity = xrayMode ? 0.22 : 0.48;
    }

    Object.values(mats).forEach((m) => {
      m.clippingPlanes = clippingPlanes;
      m.needsUpdate = true;
    });
  }, [mats, solidMode, xrayMode, carPaintId, clippingPlanes]);

  // Initialize hood pivot angle once on mount & dispose geometries/materials cleanly on unmount
  useEffect(() => {
    const s = useSimulatorStore.getState();
    const initOpen = s.worldMode === 'lab_stand' || Boolean(s.controls.hoodOpen);
    if (hoodPivotRef.current) hoodPivotRef.current.rotation.x = initOpen ? -0.91 : 0;
    if (hoodPropRef.current) hoodPropRef.current.visible = initOpen;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((val) => {
        if (val instanceof THREE.BufferGeometry) val.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [geos, mats]);

  // Real-time 60 FPS animated Hood Hinge + Brake/Reverse/Headlight/Hazard Light Emissives (ZERO React re-renders!)
  useFrame(({ clock }, dt) => {
    if (!showWagonBody) return;
    const state = useSimulatorStore.getState();
    const ctrl = state.controls;
    const tel = liveSim.telemetry;

    // 1. Smooth animated T25 Hood open (52° = -0.91 rad) vs flush closed (0 rad)
    const shouldOpenHood = state.worldMode === 'lab_stand' ? true : Boolean(ctrl.hoodOpen);
    const targetHoodRot = shouldOpenHood ? -0.91 : 0.0;
    if (hoodPivotRef.current) {
      hoodPivotRef.current.rotation.x = THREE.MathUtils.lerp(
        hoodPivotRef.current.rotation.x,
        targetHoodRot,
        Math.min(1, dt * 8)
      );
    }
    if (hoodPropRef.current) {
      hoodPropRef.current.visible = (hoodPivotRef.current?.rotation.x ?? 0) < -0.78;
    }

    // 2. Xenon Headlights & Fog Lamps
    const hlOn = Boolean(ctrl.headlightsOn);
    mats.projectorBulb.emissiveIntensity = hlOn ? 4.2 : 0.4;
    mats.projectorBulb.emissive.set(hlOn ? '#e0f2fe' : '#fde68a');
    mats.fogBulb.emissiveIntensity = hlOn ? 2.4 : 0.22;

    // 3. Brake Lights & Roof CHMSL (bright crimson glow when braking or handbrake engaged!)
    const braking = ctrl.brakePedalPct > 0.05 || Boolean(ctrl.handbrake);
    mats.taillightLens.emissiveIntensity = braking ? 3.4 : hlOn ? 1.25 : 0.45;
    mats.chmslBrake.emissiveIntensity = braking ? 4.2 : 0.35;
    if (brakeGlowLightRef.current) {
      brakeGlowLightRef.current.intensity = braking ? 5.5 : hlOn ? 1.2 : 0;
    }

    // 4. Reverse White Lamps (turns vivid white in 'R' gear!)
    const inReverse = tel.selectedGear === -1 && tel.ignitionState !== 'off';
    mats.reverseLamp.emissiveIntensity = inReverse ? 3.6 : 0.06;

    // 5. 4-Way Hazard Blinkers (1.35 Hz crisp flash)
    const blinkOn = Boolean(ctrl.hazardsOn) && Math.floor(clock.getElapsedTime() / 0.37) % 2 === 0;
    mats.blinkerAmber.emissiveIntensity = blinkOn ? 4.0 : 0.28;
  });

  if (!showWagonBody) return null;

  const castBodyShadow = solidMode && graphicsQuality !== 'performance';

  return (
    <group name="avensis-t25-facelift-wagon-1to1-body">
      {/* 1. MAIN SHEET-METAL BODYWORK */}
      <mesh geometry={geos.sideBodyLeft} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.sideBodyRight} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.engineBayApronLeft} material={mats.blackTrim} />
      <mesh geometry={geos.engineBayApronRight} material={mats.blackTrim} />
      <mesh geometry={geos.slamPanelGeo} material={mats.blackTrim} />
      <mesh geometry={geos.cowlPanelGeo} material={mats.blackTrim} />

      {/* Complete Crowned Roof Assembly */}
      <mesh geometry={geos.roofPanelGeo} material={mats.roofPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.windshieldHeaderGeo} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.rearRoofHeaderGeo} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.roofDitchLeft} material={mats.blackTrim} />
      <mesh geometry={geos.roofDitchRight} material={mats.blackTrim} />
      <mesh geometry={geos.innerRoofBowsGeo} material={mats.blackTrim} />
      <mesh geometry={geos.aPillarLeft} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.aPillarRight} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.cantrailLeft} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.cantrailRight} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.dPillarLeft} material={mats.roofPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.dPillarRight} material={mats.roofPaint} castShadow={castBodyShadow} />

      {/* Bumpers, Lower Skirt, Closed Tailgate & Roof Spoiler */}
      <mesh geometry={geos.frontBumperGeo} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.frontNoseBridgeGeo} material={mats.bodyPaint} castShadow={castBodyShadow} />
      <mesh geometry={geos.frontLowerLipSkirtGeo} material={mats.blackTrim} />
      <mesh geometry={geos.rearBumperGeo} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.tailgatePanelGeo} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
      <mesh geometry={geos.rearSpoilerGeo} material={mats.roofPaint} castShadow={castBodyShadow} />

      {/* Stamped Wheel-Arch Flat Flare Borders & Inner 3D Wheelhouse Liners */}
      <mesh geometry={geos.wheelArchLipFrontLeft} material={mats.archTrim} />
      <mesh geometry={geos.wheelArchLipFrontRight} material={mats.archTrim} />
      <mesh geometry={geos.wheelArchLipRearLeft} material={mats.archTrim} />
      <mesh geometry={geos.wheelArchLipRearRight} material={mats.archTrim} />
      <mesh geometry={geos.wheelhouseLinerFrontLeft} material={mats.liner} />
      <mesh geometry={geos.wheelhouseLinerFrontRight} material={mats.liner} />
      <mesh geometry={geos.wheelhouseLinerRearLeft} material={mats.liner} />
      <mesh geometry={geos.wheelhouseLinerRearRight} material={mats.liner} />

      {/* Crisp Stamped Door Seams & Panel Shutlines */}
      <lineSegments geometry={geos.panelShutlinesGeo} material={mats.shutline} />

      {/* 2. FIVE SEPARATE CURVED TINTED AUTOMOTIVE WINDOW GLASS PANES + RUBBER SEALS + BLACK PILLARS */}
      <mesh geometry={geos.windshieldGlass} material={mats.windowGlass} />
      <mesh geometry={geos.windshieldSealGeo} material={mats.blackTrim} />
      <mesh geometry={geos.frontDoorGlassLeft} material={mats.windowGlass} />
      <mesh geometry={geos.frontDoorGlassRight} material={mats.windowGlass} />
      <mesh geometry={geos.rearDoorGlassLeft} material={mats.windowGlass} />
      <mesh geometry={geos.rearDoorGlassRight} material={mats.windowGlass} />
      <mesh geometry={geos.quarterGlassLeft} material={mats.windowGlass} />
      <mesh geometry={geos.quarterGlassRight} material={mats.windowGlass} />
      <mesh geometry={geos.rearTailgateGlass} material={mats.windowGlass} />
      <mesh geometry={geos.rearGlassSealGeo} material={mats.blackTrim} />

      <mesh geometry={geos.bPillarLeft} material={mats.blackTrim} />
      <mesh geometry={geos.bPillarRight} material={mats.blackTrim} />
      <mesh geometry={geos.cPillarLeft} material={mats.blackTrim} />
      <mesh geometry={geos.cPillarRight} material={mats.blackTrim} />
      <mesh geometry={geos.rearDoorDividerLeft} material={mats.blackTrim} />
      <mesh geometry={geos.rearDoorDividerRight} material={mats.blackTrim} />
      <mesh geometry={geos.mirrorGussetLeft} material={mats.blackTrim} />
      <mesh geometry={geos.mirrorGussetRight} material={mats.blackTrim} />

      <mesh geometry={geos.chromeWindowBeltLeft} material={mats.chrome} />
      <mesh geometry={geos.chromeWindowBeltRight} material={mats.chrome} />

      {/* 3. SMOOTHLY ANIMATED SCULPTED T25 HOOD (Imperatively lerped in useFrame — never snaps!) */}
      <group ref={hoodPivotRef} position={[0, 5.26, -3.24]}>
        <mesh geometry={geos.openHoodGeo} material={mats.bodyPaint} castShadow={castBodyShadow} receiveShadow />
        <mesh geometry={geos.openHoodRibsGeo} material={mats.blackTrim} />
      </group>
      <mesh ref={hoodPropRef} visible={false} geometry={geos.hoodPropRodGeo} material={mats.chrome} />

      {/* 4. 2006–2008 FACELIFT FRONT FASCIA, XENON HEADLIGHTS & DYNAMIC ROAD BEAMS */}
      <mesh geometry={geos.upperGrilleCavity} material={mats.blackTrim} />
      <mesh geometry={geos.lowerGrilleCavity} material={mats.blackTrim} />
      <mesh geometry={geos.mergedLowerGrilleSlats} material={mats.blackTrim} />
      <mesh geometry={geos.grilleChromeSurround} material={mats.chrome} />
      <mesh geometry={geos.grilleUpperChromeWing} material={mats.chrome} />
      <mesh geometry={geos.mergedGrilleSlats} material={mats.blackTrim} />
      <mesh geometry={geos.mergedToyotaFront} position={[0, 2.9, 8.98]} material={mats.chrome} />
      <mesh geometry={geos.licensePlateGeo} position={[0, 0.82, 8.98]} material={mats.plate} />

      <mesh geometry={geos.fogBezelLeft} material={mats.blackTrim} />
      <mesh geometry={geos.fogBezelRight} material={mats.blackTrim} />
      {([-1, 1] as const).map((sign) => (
        <group key={`fog-${sign}`} position={[sign * 5.28, -0.82, 8.12]} rotation={[0, sign * 0.28, 0]}>
          <mesh geometry={geos.fogLampLensGeo} material={mats.fogBulb} />
        </group>
      ))}

      <mesh geometry={geos.headlightReflectorHousingLeft} material={mats.chrome} />
      <mesh geometry={geos.headlightReflectorHousingRight} material={mats.chrome} />
      {([-1, 1] as const).map((sign) => (
        <group key={`hl-${sign}`}>
          <group position={[sign * 5.88, 2.76, 7.08]} rotation={[0.04, sign * 0.36, 0]}>
            <mesh geometry={geos.projectorBarrelGeo} material={mats.chrome} />
            <mesh geometry={geos.projectorLensDomeGeo} position={[0, 0, 0.16]} material={mats.projectorBulb} />
          </group>
          <group position={[sign * 4.55, 2.58, 7.76]} rotation={[0.04, sign * 0.24, 0]} scale={[1.18, 1.18, 0.85]}>
            <mesh geometry={geos.projectorBarrelGeo} material={mats.chrome} />
          </group>
          <mesh
            geometry={geos.fogLampLensGeo}
            position={[sign * 4.18, 3.12, 7.82]}
            scale={[0.56, 0.56, 0.56]}
            material={mats.blinkerAmber}
          />
        </group>
      ))}
      <mesh geometry={geos.headlightLensLeft} material={mats.headlightLens} />
      <mesh geometry={geos.headlightLensRight} material={mats.headlightLens} />

      {/* REAL WORKING XENON HEADLIGHT BEAMS (Illuminate road, bumps & garage at Sunset & Night!) */}
      <primitive object={leftHeadlightTarget} />
      <primitive object={rightHeadlightTarget} />
      {headlightsOn && (
        <>
          <spotLight
            position={[5.8, 2.75, 7.5]}
            target={leftHeadlightTarget}
            angle={0.58}
            penumbra={0.55}
            intensity={36}
            distance={420}
            decay={0.55}
            color="#e0f2fe"
          />
          <spotLight
            position={[-5.8, 2.75, 7.5]}
            target={rightHeadlightTarget}
            angle={0.58}
            penumbra={0.55}
            intensity={36}
            distance={420}
            decay={0.55}
            color="#e0f2fe"
          />
        </>
      )}

      {/* 5. REAR TAILGATE DETAILS, LIVE BRAKE LIGHTS, REVERSE WHITE LAMPS & ROOF CHMSL */}
      <mesh geometry={geos.mergedToyotaRear} position={[0, 4.78, -37.76]} rotation={[0.12, Math.PI, 0]} material={mats.chrome} />
      <mesh geometry={geos.licensePlateGeo} position={[0, 3.05, -37.62]} rotation={[0.08, Math.PI, 0]} material={mats.plate} />
      <mesh geometry={geos.wiperArmGeo} position={[-1.25, 6.22, -37.26]} rotation={[0.25, 0.14, 0.06]} material={mats.blackTrim} />
      <mesh geometry={geos.wiperArmGeo} position={[2.15, 5.26, -3.32]} rotation={[0.35, -0.1, -0.06]} material={mats.blackTrim} />
      <mesh geometry={geos.wiperArmGeo} position={[-1.95, 5.26, -3.34]} rotation={[0.35, 0.08, -0.05]} material={mats.blackTrim} />

      <mesh geometry={geos.chmslBrakeStripGeo} material={mats.chmslBrake} />
      <mesh geometry={geos.taillightLensLeft} material={mats.taillightLens} />
      <mesh geometry={geos.taillightLensRight} material={mats.taillightLens} />
      <mesh geometry={geos.taillightChromeStripLeft} material={mats.reverseLamp} />
      <mesh geometry={geos.taillightChromeStripRight} material={mats.reverseLamp} />
      {([-1, 1] as const).map((sign) => (
        <group key={`tl-roundels-${sign}`}>
          <mesh geometry={geos.taillightRoundelBig} position={[sign * 6.56, 3.35, -37.54]} rotation={[0.06, sign * -0.34, 0]} material={mats.chmslBrake} />
          <mesh geometry={geos.taillightRoundelSmall} position={[sign * 6.18, 2.38, -37.66]} rotation={[0.06, sign * -0.24, 0]} material={mats.blinkerAmber} />
        </group>
      ))}
      <pointLight
        ref={brakeGlowLightRef}
        position={[0, 3.2, -39.5]}
        color="#ef4444"
        intensity={0}
        distance={38}
        decay={1.8}
      />

      {/* 6. 2-FOOT ARCHED ALUMINUM ROOF RAILS, FACELIFT LED MIRRORS, 4x DOOR HANDLES, RUB STRIPS & ANTENNA */}
      <mesh geometry={geos.roofRailBarLeft} material={mats.chrome} castShadow={castBodyShadow} />
      <mesh geometry={geos.roofRailBarRight} material={mats.chrome} castShadow={castBodyShadow} />
      {([-1, 1] as const).map((sign) => (
        <group key={`ext-${sign}`}>
          <mesh geometry={geos.roofRailFootGeo} position={[sign * 5.84, 10.72, -11.35]} rotation={[-0.25, 0, 0]} material={mats.chrome} />
          <mesh geometry={geos.roofRailFootGeo} position={[sign * 5.42, 10.35, -33.55]} rotation={[0.28, 0, 0]} material={mats.chrome} />

          <group position={[sign * 7.82, 6.02, -6.15]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.mirrorShellGeo} material={mats.bodyPaint} castShadow={castBodyShadow} />
            <mesh geometry={geos.mirrorLedStripGeo} material={mats.blinkerAmber} />
          </group>

          <group position={[sign * 8.48, 4.58, -13.65]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.doorHandleBowlGeo} material={mats.blackTrim} />
            <mesh geometry={geos.doorHandleGeo} material={mats.archTrim} />
          </group>
          <group position={[sign * 8.46, 4.82, -22.35]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.doorHandleBowlGeo} material={mats.blackTrim} />
            <mesh geometry={geos.doorHandleGeo} material={mats.archTrim} />
          </group>
        </group>
      ))}

      <mesh geometry={geos.sideRubStripLeft} material={mats.archTrim} />
      <mesh geometry={geos.sideRubStripRight} material={mats.archTrim} />
      <mesh geometry={geos.frontRubStripLeft} material={mats.archTrim} />
      <mesh geometry={geos.frontRubStripRight} material={mats.archTrim} />
      <mesh geometry={geos.rearRubStripLeft} material={mats.archTrim} />
      <mesh geometry={geos.rearRubStripRight} material={mats.archTrim} />

      <group position={[0, 11.05, -31.8]}>
        <mesh geometry={geos.antennaBaseGeo} material={mats.blackTrim} />
        <mesh geometry={geos.antennaMastGeo} position={[0, 0.72, -0.46]} rotation={[-0.58, 0, 0]} material={mats.blackTrim} />
      </group>
    </group>
  );
});
