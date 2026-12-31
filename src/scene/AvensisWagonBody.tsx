import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import type { CarPaintId } from '../engine/types';
import { FRONT_AXLE_Z, GROUND_Y, REAR_AXLE_Z } from '../data/dimensions';

const AC_BODY_GLB_URL = '/models/avensis_t25_ac_body.glb';
const MID_WHEELBASE_Z = (FRONT_AXLE_Z + REAR_AXLE_Z) * 0.5; // -14.05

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

const AvensisAcBodyInner: React.FC<AvensisWagonBodyProps> = React.memo(({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const carPaintId = useSimulatorStore((s) => s.carPaintId);
  const headlightsOn = useSimulatorStore((s) => s.controls.headlightsOn);
  const graphicsQuality = useSimulatorStore((s) => s.graphicsQuality);

  const gltf = useGLTF(AC_BODY_GLB_URL);
  const solidMode = !xrayMode;

  const hoodObjRef = useRef<THREE.Object3D | null>(null);
  const brakeGlowLightRef = useRef<THREE.PointLight>(null);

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

  // Dedicated dynamic PBR materials for AC exterior paint, glass, optics & lights
  const mats = useMemo(() => {
    return {
      bodyPaint: new THREE.MeshPhysicalMaterial({
        color: '#1b3b6f',
        emissive: '#060c18',
        emissiveIntensity: 0.04,
        roughness: 0.15,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        side: THREE.DoubleSide,
      }),
      windowGlass: new THREE.MeshPhysicalMaterial({
        color: '#0b1829',
        roughness: 0.05,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      headlightGlass: new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      taillightRed: new THREE.MeshPhysicalMaterial({
        color: '#b91c1c',
        emissive: '#dc2626',
        emissiveIntensity: 0.45,
        roughness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      taillightClear: new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        roughness: 0.05,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        roughness: 0.08,
        metalness: 0.96,
        side: THREE.DoubleSide,
      }),
      headBulb: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#e0f2fe',
        emissiveIntensity: 0.45,
        roughness: 0.15,
      }),
      fogBulb: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fde047',
        emissiveIntensity: 0.25,
        roughness: 0.2,
      }),
      tailBulb: new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: '#ef4444',
        emissiveIntensity: 0.55,
        roughness: 0.15,
      }),
      chmslBulb: new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: '#ef4444',
        emissiveIntensity: 0.45,
        roughness: 0.15,
      }),
      reverseBulb: new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#ffffff',
        emissiveIntensity: 0.08,
        roughness: 0.15,
      }),
      turnBulb: new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: '#f97316',
        emissiveIntensity: 0.25,
        roughness: 0.2,
      }),
      hoodPropRod: new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        metalness: 0.85,
        roughness: 0.25,
      }),
    };
  }, []);

  // Clone GLTF scene once and bind AC meshes to dynamic PBR materials & hood hinge
  const { clonedScene, extraClonedMaterials } = useMemo(() => {
    const root = gltf.scene.clone(true);
    const ownedMats: THREE.Material[] = [];

    root.traverse((obj) => {
      if (obj.name === 'AC_HOOD_PANEL') {
        hoodObjRef.current = obj;
      }
      if (!(obj instanceof THREE.Mesh)) return;

      const n = obj.name;
      if (n === 'AC_BODY_PAINT' || n === 'AC_HOOD_PANEL') {
        obj.material = mats.bodyPaint;
        obj.castShadow = true;
        obj.receiveShadow = true;
      } else if (n === 'GEO_GLASS_WINDOWS' || n === 'GEO_GLASS_WINDSHIELD') {
        obj.material = mats.windowGlass;
      } else if (n === 'GEO_GLASS_HEADLIGHT_LENS') {
        obj.material = mats.headlightGlass;
      } else if (n === 'GEO_GLASS_TAILLIGHT_RED') {
        obj.material = mats.taillightRed;
      } else if (n === 'GEO_GLASS_TAILLIGHT_CLEAR') {
        obj.material = mats.taillightClear;
      } else if (n === 'GEO_BODY_CHROME' || n === 'GEO_CHROME_OPTICS_BADGES' || n === 'GEO_MIRROR_L' || n === 'GEO_MIRROR_R' || n === 'GEO_MIRROR_C') {
        obj.material = mats.chrome;
      } else if (n === 'GEO_LIGHT_HEAD_L' || n === 'GEO_LIGHT_HEAD_R' || n === 'GEO_LIGHT_HIGHBEAM_L' || n === 'GEO_LIGHT_HIGHBEAM_R') {
        obj.material = mats.headBulb;
      } else if (n === 'GEO_LIGHT_FOG_L' || n === 'GEO_LIGHT_FOG_R') {
        obj.material = mats.fogBulb;
      } else if (n === 'GEO_LIGHT_TAIL_L' || n === 'GEO_LIGHT_TAIL_R') {
        obj.material = mats.tailBulb;
      } else if (n === 'GEO_LIGHT_BRAKE_HIGH') {
        obj.material = mats.chmslBulb;
      } else if (n === 'GEO_LIGHT_REVERSE_L' || n === 'GEO_LIGHT_REVERSE_R') {
        obj.material = mats.reverseBulb;
      } else if (n.startsWith('GEO_LIGHT_TURN_')) {
        obj.material = mats.turnBulb;
      } else {
        // Clone original GLB material (plates 99-KG-680, interior trim, seats, Optitron, wipers, black trim)
        // so clipping planes & X-Ray opacity updates stay isolated to this instance!
        const cloneMat = (m: THREE.Material) => {
          const c = m.clone();
          if ('side' in c) (c as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
          ownedMats.push(c);
          return c;
        };
        obj.material = Array.isArray(obj.material)
          ? obj.material.map(cloneMat)
          : cloneMat(obj.material);
        obj.castShadow = n === 'GEO_BODY_BLACK';
        obj.receiveShadow = true;
      }
    });

    return { clonedScene: root, extraClonedMaterials: ownedMats };
  }, [gltf.scene, mats]);

  // Update Toyota paint palette, X-Ray opacity & 3D clipping planes smoothly
  useEffect(() => {
    const pal = CAR_PAINT_PALETTE[carPaintId] ?? CAR_PAINT_PALETTE.blue_8s6;
    mats.bodyPaint.color.set(pal.body);
    mats.bodyPaint.metalness = pal.metalness;
    mats.bodyPaint.roughness = pal.roughness;

    if (solidMode) {
      mats.bodyPaint.transparent = false;
      mats.bodyPaint.depthWrite = true;
      mats.bodyPaint.opacity = 1.0;
      mats.bodyPaint.emissiveIntensity = 0.04;
      mats.chrome.transparent = false;
      mats.chrome.depthWrite = true;
      mats.chrome.opacity = 1.0;
      mats.windowGlass.opacity = 0.34;
    } else {
      // Sleek engineering X-Ray mode when toggled ON
      mats.bodyPaint.transparent = true;
      mats.bodyPaint.depthWrite = false;
      mats.bodyPaint.opacity = 0.14;
      mats.bodyPaint.emissiveIntensity = 0.12;
      mats.chrome.transparent = true;
      mats.chrome.depthWrite = false;
      mats.chrome.opacity = 0.28;
      mats.windowGlass.opacity = 0.07;
    }

    Object.values(mats).forEach((m) => {
      m.clippingPlanes = clippingPlanes;
      m.needsUpdate = true;
    });
    extraClonedMaterials.forEach((m) => {
      m.clippingPlanes = clippingPlanes;
      if ('transparent' in m && 'opacity' in m && 'depthWrite' in m) {
        const sm = m as THREE.MeshStandardMaterial;
        if (solidMode) {
          sm.transparent = false;
          sm.depthWrite = true;
          sm.opacity = 1.0;
        } else {
          sm.transparent = true;
          sm.depthWrite = false;
          sm.opacity = 0.16;
        }
      }
      m.needsUpdate = true;
    });
  }, [mats, extraClonedMaterials, solidMode, carPaintId, clippingPlanes]);

  // Initialize hood pivot angle once on mount
  useEffect(() => {
    const ctrl = useSimulatorStore.getState().controls;
    const initOpen = Boolean(ctrl.hoodOpen);
    if (hoodObjRef.current) {
      // In glTF Y-up (+Z front, +Y up), rotating around +X by NEGATIVE angle lifts the front (+Z) nose of the hood UP!
      hoodObjRef.current.rotation.x = initOpen ? -0.92 : 0.0;
    }
  }, [clonedScene]);

  // Clean GPU material disposal on unmount
  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      extraClonedMaterials.forEach((m) => m.dispose());
    };
  }, [mats, extraClonedMaterials]);

  // Real-time 60 FPS animated AC Hood Hinge + Live Xenon/Brake/Reverse/Hazard Lamps
  useFrame(({ clock }, dt) => {
    if (!showWagonBody) return;
    const state = useSimulatorStore.getState();
    const ctrl = state.controls;
    const tel = liveSim.telemetry;

    // 1. Smoothly open/close the real Assetto Corsa Avensis T25 hood on its firewall hinge
    const targetHoodRot = ctrl.hoodOpen ? -0.92 : 0.0;
    if (hoodObjRef.current) {
      hoodObjRef.current.rotation.x = THREE.MathUtils.lerp(
        hoodObjRef.current.rotation.x,
        targetHoodRot,
        Math.min(1, dt * 8)
      );
    }

    // 2. Xenon Headlights & Fog Lamps
    const hlOn = Boolean(ctrl.headlightsOn);
    mats.headBulb.emissiveIntensity = hlOn ? 4.4 : 0.35;
    mats.headBulb.emissive.set(hlOn ? '#e0f2fe' : '#fde68a');
    mats.fogBulb.emissiveIntensity = hlOn ? 2.4 : 0.2;

    // 3. Brake Lights & Roof CHMSL
    const braking = ctrl.brakePedalPct > 0.05 || Boolean(ctrl.handbrake);
    mats.tailBulb.emissiveIntensity = braking ? 3.8 : hlOn ? 1.35 : 0.45;
    mats.taillightRed.emissiveIntensity = braking ? 2.6 : hlOn ? 0.95 : 0.35;
    mats.chmslBulb.emissiveIntensity = braking ? 4.5 : 0.3;
    if (brakeGlowLightRef.current) {
      brakeGlowLightRef.current.intensity = braking ? 5.5 : hlOn ? 1.2 : 0;
    }

    // 4. Reverse White Lamps (active in 'R' gear)
    const inReverse = tel.selectedGear === -1 && tel.ignitionState !== 'off';
    mats.reverseBulb.emissiveIntensity = inReverse ? 3.8 : 0.06;

    // 5. 4-Way Hazard Blinkers
    const blinkOn = Boolean(ctrl.hazardsOn) && Math.floor(clock.getElapsedTime() / 0.37) % 2 === 0;
    mats.turnBulb.emissiveIntensity = blinkOn ? 4.2 : 0.25;
  });

  if (!showWagonBody) return null;

  return (
    <group name="avensis-t25-ac-studio-body">
      {/* Exact 1:100 mm Alignment: Assetto Corsa GLB (meters, origin at ground + mid-wheelbase) -> Simulator units (×10) */}
      <primitive
        object={clonedScene}
        position={[0, GROUND_Y, MID_WHEELBASE_Z]}
        scale={[10, 10, 10]}
      />

      {/* Dynamic Xenon Headlight SpotLight Beams */}
      <primitive object={leftHeadlightTarget} />
      <primitive object={rightHeadlightTarget} />
      {headlightsOn && solidMode && graphicsQuality !== 'performance' && (
        <>
          <spotLight
            position={[6.9, 3.45, 5.28]}
            target={leftHeadlightTarget}
            angle={0.55}
            penumbra={0.45}
            intensity={85}
            distance={140}
            decay={1.45}
            color="#e0f2fe"
          />
          <spotLight
            position={[-6.9, 3.45, 5.28]}
            target={rightHeadlightTarget}
            angle={0.55}
            penumbra={0.45}
            intensity={85}
            distance={140}
            decay={1.45}
            color="#e0f2fe"
          />
        </>
      )}

      {/* Subtle Dynamic Crimson Brake Glow behind Rear Tailgate */}
      <pointLight
        ref={brakeGlowLightRef}
        position={[0, 4.9, -36.8]}
        intensity={0}
        distance={18}
        decay={2}
        color="#ef4444"
      />
    </group>
  );
});

export const AvensisWagonBody: React.FC<AvensisWagonBodyProps> = React.memo((props) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  if (!showWagonBody) return null;
  return (
    <Suspense fallback={null}>
      <AvensisAcBodyInner {...props} />
    </Suspense>
  );
});
