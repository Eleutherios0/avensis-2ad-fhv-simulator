import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { liveSim } from '../engine/liveState';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { SCALE_M_TO_SCENE, TIRE_WIDTH, TRACK_HALF } from '../data/dimensions';

interface WorldParticlesProps {
  active: boolean;
}

const SKID_POOL = 260;
const SPRAY_POOL = 140;
const EXHAUST_POOL = 65;

// Exact 4-wheel local coordinates relative to wheelbase midpoint in scene units (1m = 10u)
// [0: FL, 1: FR, 2: RL, 3: RR]
const WHEEL_LOCAL_X = [TRACK_HALF, -TRACK_HALF, TRACK_HALF, -TRACK_HALF] as const;
const WHEEL_LOCAL_Z = [13.5, 13.5, -13.5, -13.5] as const;

// Exact tailpipe exit offset relative to wheelbase center [0, GROUND_Y (-3.71), -14.05]
// Local tailpipeExit = [2.95, -0.58, -35.6] -> Offset = [2.95, +3.13, -21.55]
const TAILPIPE_OFFSET_X = 2.95;
const TAILPIPE_OFFSET_Y = 3.13;
const TAILPIPE_OFFSET_Z = -21.55;

// ============================================================================
// PROCEDURAL OFFLINE TEXTURES (SOFT WISPY PUFF + TREADED RUBBER SKIDMARK)
// ============================================================================

function createSoftPuffTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Layered offset soft radial clouds for organic volumetric smoke/spray/dust silhouette
  const lobes: Array<[number, number, number, number]> = [
    [cx, cy, size * 0.46, 0.72],
    [cx - 14, cy - 8, size * 0.34, 0.42],
    [cx + 15, cy + 7, size * 0.32, 0.4],
    [cx + 6, cy - 15, size * 0.28, 0.35],
    [cx - 8, cy + 14, size * 0.3, 0.35],
  ];

  for (const [lx, ly, r, alpha] of lobes) {
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.45, `rgba(255, 255, 255, ${alpha * 0.52})`);
    g.addColorStop(0.8, `rgba(255, 255, 255, ${alpha * 0.14})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkidPatchTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 64;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  // Soft longitudinal feathering along Z so overlapping ring-buffer patches merge cleanly
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.88)');
  vGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.88)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(4, 0, w - 8, h);

  // Authentic 205/55 R16 4-groove touring tread longitudinal ribs
  ctx.globalCompositeOperation = 'destination-out';
  const grooves = [15, 26, 38, 49];
  for (const gx of grooves) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(gx - 2, 0, 4, h);
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface PuffPoolData {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  age: Float32Array;
  maxAge: Float32Array;
  baseSize: Float32Array;
  growRate: Float32Array;
  spin: Float32Array;
  spinVel: Float32Array;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  cursor: number;
}

function createPuffPool(count: number): PuffPoolData {
  const age = new Float32Array(count);
  const maxAge = new Float32Array(count);
  age.fill(10);
  maxAge.fill(1);
  return {
    x: new Float32Array(count),
    y: new Float32Array(count),
    z: new Float32Array(count),
    vx: new Float32Array(count),
    vy: new Float32Array(count),
    vz: new Float32Array(count),
    age,
    maxAge,
    baseSize: new Float32Array(count),
    growRate: new Float32Array(count),
    spin: new Float32Array(count),
    spinVel: new Float32Array(count),
    r: new Float32Array(count),
    g: new Float32Array(count),
    b: new Float32Array(count),
    cursor: 0,
  };
}

/**
 * 100% Zero-GC Open-World Particle & Surface Effects System for the Toyota Avensis T25 2.2 D-CAT:
 * 1. Persistent Tire Skidmarks (InstancedMesh ring buffer of 260 treaded rubber quad patches)
 * 2. Tire Smoke / Wet Water Spray / Snow Powder / Grass Dust Rooster-Tails (InstancedMesh pool of 140 puffs)
 * 3. Live 2AD-FHV Tailpipe Exhaust Plume (InstancedMesh pool of 65 puffs adapting to white/black/haze smoke)
 */
export const WorldParticles: React.FC<WorldParticlesProps> = React.memo(({ active }) => {
  const skidMeshRef = useRef<THREE.InstancedMesh>(null);
  const sprayMeshRef = useRef<THREE.InstancedMesh>(null);
  const exhaustMeshRef = useRef<THREE.InstancedMesh>(null);

  // Pre-allocated zero-GC scratch objects & ring-buffer state
  const scratch = useRef({
    dummy: new THREE.Object3D(),
    color: new THREE.Color(),
    vec: new THREE.Vector3(),
    euler: new THREE.Euler(0, 0, 0, 'YXZ'),
    skidCursor: 0,
    prevWheelX: new Float32Array(4),
    prevWheelY: new Float32Array(4),
    prevWheelZ: new Float32Array(4),
    prevWheelValid: new Uint8Array(4),
    sprayAccum: 0,
    exhaustAccum: 0,
    wasSprayActive: false,
    wasExhaustActive: false,
    sprayPool: createPuffPool(SPRAY_POOL),
    exhaustPool: createPuffPool(EXHAUST_POOL),
    initialized: false,
  });

  // Shared geometries & materials
  const resources = useMemo(() => {
    const puffTex = createSoftPuffTexture();
    const skidTex = createSkidPatchTexture();

    // Unit skid patch lying flat on XZ plane (width = TIRE_WIDTH = 2.05u, length = 1.0u along Z)
    const skidGeo = new THREE.PlaneGeometry(TIRE_WIDTH, 1.0);
    skidGeo.rotateX(-Math.PI / 2);

    const puffGeo = new THREE.PlaneGeometry(1.0, 1.0);

    const skidMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      map: skidTex ?? undefined,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });

    const sprayMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      map: puffTex ?? undefined,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });

    const exhaustMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      map: puffTex ?? undefined,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });

    return { puffTex, skidTex, skidGeo, puffGeo, skidMat, sprayMat, exhaustMat };
  }, []);

  // Dispose GPU geometries, materials & textures on unmount
  useEffect(() => {
    return () => {
      resources.skidGeo.dispose();
      resources.puffGeo.dispose();
      resources.skidMat.dispose();
      resources.sprayMat.dispose();
      resources.exhaustMat.dispose();
      resources.puffTex?.dispose();
      resources.skidTex?.dispose();
    };
  }, [resources]);

  // Initialize all InstancedMesh matrices to hidden (scale 0) & initialize instanceColor buffers once
  useEffect(() => {
    if (!active) {
      scratch.current.initialized = false;
      scratch.current.prevWheelValid.fill(0);
      return;
    }

    const st = scratch.current;
    const { dummy, color } = st;
    dummy.position.set(0, -100, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    color.setRGB(1, 1, 1);

    if (skidMeshRef.current) {
      for (let i = 0; i < SKID_POOL; i++) {
        skidMeshRef.current.setMatrixAt(i, dummy.matrix);
        skidMeshRef.current.setColorAt(i, color);
      }
      skidMeshRef.current.instanceMatrix.needsUpdate = true;
      if (skidMeshRef.current.instanceColor) {
        skidMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (sprayMeshRef.current) {
      for (let i = 0; i < SPRAY_POOL; i++) {
        sprayMeshRef.current.setMatrixAt(i, dummy.matrix);
        sprayMeshRef.current.setColorAt(i, color);
      }
      sprayMeshRef.current.instanceMatrix.needsUpdate = true;
      if (sprayMeshRef.current.instanceColor) {
        sprayMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (exhaustMeshRef.current) {
      for (let i = 0; i < EXHAUST_POOL; i++) {
        exhaustMeshRef.current.setMatrixAt(i, dummy.matrix);
        exhaustMeshRef.current.setColorAt(i, color);
      }
      exhaustMeshRef.current.instanceMatrix.needsUpdate = true;
      if (exhaustMeshRef.current.instanceColor) {
        exhaustMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    st.skidCursor = 0;
    st.prevWheelValid.fill(0);
    st.sprayPool.age.fill(10);
    st.exhaustPool.age.fill(10);
    st.wasSprayActive = false;
    st.wasExhaustActive = false;
    st.initialized = true;
  }, [active]);

  // 100% Zero-GC 60 FPS Simulation & InstancedMesh Update Loop
  useFrame(({ camera, clock }, rawDt) => {
    if (!active) return;
    const st = scratch.current;
    if (!st.initialized) return;

    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const tel = liveSim.telemetry;
    const ow = tel.openWorld;
    if (!ow || !ow.active) return;

    const controls = useSimulatorStore.getState().controls;
    const paused = useSimulatorStore.getState().paused;
    const { dummy, color, vec, euler } = st;

    const carX = ow.posXM * SCALE_M_TO_SCENE;
    const carY = ow.posYM * SCALE_M_TO_SCENE;
    const carZ = ow.posZM * SCALE_M_TO_SCENE;
    const yaw = ow.yawRad;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const leftX = Math.cos(yaw);
    const leftZ = -Math.sin(yaw);
    const speedKmh = tel.vehicleSpeedKmh;
    const carVelX = ow.velXMps * SCALE_M_TO_SCENE;
    const carVelZ = ow.velZMps * SCALE_M_TO_SCENE;

    const isWet = ow.surface === 'wet_pad' || tel.traction.roadSurface === 'wet';
    const isSnowIce = ow.surface === 'ice_pad' || tel.traction.roadSurface === 'snow';
    const isGrass = ow.surface === 'grass';

    const frontSpin = tel.traction.wheelSlipPct > 18;
    const heavyBrake = controls.brakePedalPct > 0.65 && speedKmh > 22;
    const handbrakeLock = ow.handbrakeActive && speedKmh > 14;
    const cornerDrift = Math.abs(ow.driftAngleDeg) > 10 && speedKmh > 10;

    // =========================================================================
    // 1. PERSISTENT TIRE SKIDMARKS (260-patch InstancedMesh ring buffer)
    // =========================================================================
    const skidMesh = skidMeshRef.current;
    let skidDirty = false;

    if (!paused && skidMesh) {
      const absPulse = !tel.traction.absIntervening || Math.sin(clock.getElapsedTime() * 44) > -0.25;

      for (let w = 0; w < 4; w++) {
        const isFront = w < 2;
        const wheelContact = ow.wheelContact[w];
        const wx = carX + leftX * WHEEL_LOCAL_X[w] + fwdX * WHEEL_LOCAL_Z[w];
        const wz = carZ + leftZ * WHEEL_LOCAL_X[w] + fwdZ * WHEEL_LOCAL_Z[w];
        const wy = ow.wheelHeightsM[w] * SCALE_M_TO_SCENE + 0.26;

        const shouldMark =
          wheelContact &&
          ((isFront && frontSpin) ||
            (heavyBrake && absPulse) ||
            (!isFront && handbrakeLock) ||
            cornerDrift);

        if (!shouldMark) {
          st.prevWheelValid[w] = 0;
          continue;
        }

        if (st.prevWheelValid[w] === 0) {
          st.prevWheelX[w] = wx;
          st.prevWheelY[w] = wy;
          st.prevWheelZ[w] = wz;
          st.prevWheelValid[w] = 1;
          continue;
        }

        const dx = wx - st.prevWheelX[w];
        const dz = wz - st.prevWheelZ[w];
        const segDist = Math.hypot(dx, dz);

        // Guard against teleports (skip huge jumps)
        if (segDist > 28) {
          st.prevWheelX[w] = wx;
          st.prevWheelY[w] = wy;
          st.prevWheelZ[w] = wz;
          continue;
        }

        if (segDist >= 1.75) {
          const midX = (wx + st.prevWheelX[w]) * 0.5;
          const midY = (wy + st.prevWheelY[w]) * 0.5;
          const midZ = (wz + st.prevWheelZ[w]) * 0.5;
          const segYaw = Math.atan2(dx, dz);
          const segPitch = -Math.atan2(wy - st.prevWheelY[w], Math.max(0.1, segDist));
          const segLen = Math.hypot(segDist, wy - st.prevWheelY[w]);

          dummy.position.set(midX, midY, midZ);
          dummy.rotation.set(segPitch, segYaw, 0, 'YXZ');
          dummy.scale.set(1.0, 1.0, Math.min(6.5, segLen * 1.24));
          dummy.updateMatrix();

          const idx = st.skidCursor;
          st.skidCursor = (idx + 1) % SKID_POOL;

          skidMesh.setMatrixAt(idx, dummy.matrix);
          if (isGrass) {
            color.setRGB(0.24, 0.19, 0.12);
          } else if (isSnowIce) {
            color.setRGB(0.62, 0.68, 0.76);
          } else if (isWet) {
            color.setRGB(0.11, 0.13, 0.17);
          } else {
            color.setRGB(0.07, 0.08, 0.1);
          }
          skidMesh.setColorAt(idx, color);
          skidDirty = true;

          st.prevWheelX[w] = wx;
          st.prevWheelY[w] = wy;
          st.prevWheelZ[w] = wz;
        }
      }

      if (skidDirty) {
        skidMesh.instanceMatrix.needsUpdate = true;
        if (skidMesh.instanceColor) skidMesh.instanceColor.needsUpdate = true;
      }
    }

    // =========================================================================
    // 2. TIRE SMOKE / WET WATER SPRAY / SNOW POWDER / GRASS DUST (140 puffs)
    // =========================================================================
    const sp = st.sprayPool;
    const sprayMesh = sprayMeshRef.current;
    let sprayEmitted = false;

    if (!paused) {
      let emitRate = 0;
      let emitKind: 'smoke' | 'wet' | 'snow' | 'grass' = 'smoke';

      if (isSnowIce && (speedKmh > 12 || frontSpin || cornerDrift || handbrakeLock)) {
        emitKind = 'snow';
        emitRate = Math.min(58, (speedKmh * 0.42) + (frontSpin ? 24 : 0) + (cornerDrift ? 18 : 0));
      } else if (isWet && (speedKmh > 18 || frontSpin || cornerDrift)) {
        emitKind = 'wet';
        emitRate = Math.min(62, (speedKmh * 0.45) + (frontSpin ? 22 : 0));
      } else if (isGrass && (speedKmh > 10 || frontSpin || cornerDrift || handbrakeLock)) {
        emitKind = 'grass';
        emitRate = Math.min(52, (speedKmh * 0.38) + (frontSpin ? 20 : 0) + (cornerDrift ? 18 : 0));
      } else if (frontSpin || cornerDrift || handbrakeLock || (heavyBrake && speedKmh > 35)) {
        emitKind = 'smoke';
        emitRate = Math.min(
          64,
          (frontSpin ? 16 + tel.traction.wheelSlipPct * 0.42 : 0) +
            (cornerDrift ? Math.abs(ow.driftAngleDeg) * 1.15 : 0) +
            (handbrakeLock ? 28 : 0) +
            (heavyBrake ? 16 : 0)
        );
      }

      st.sprayAccum += emitRate * dt;
      while (st.sprayAccum >= 1) {
        st.sprayAccum -= 1;

        // Pick an active wheel index matching the slip/surface event
        let w = Math.floor(Math.random() * 4);
        if (emitKind === 'smoke') {
          if (frontSpin && !handbrakeLock && !cornerDrift) {
            w = Math.random() < 0.5 ? 0 : 1; // FWD front wheels spinning!
          } else if (handbrakeLock && !frontSpin) {
            w = Math.random() < 0.5 ? 2 : 3; // Locked rear wheels!
          }
        }
        if (!ow.wheelContact[w]) continue;

        const wx = carX + leftX * WHEEL_LOCAL_X[w] + fwdX * WHEEL_LOCAL_Z[w];
        const wz = carZ + leftZ * WHEEL_LOCAL_X[w] + fwdZ * WHEEL_LOCAL_Z[w];
        const wy = ow.wheelHeightsM[w] * SCALE_M_TO_SCENE + 0.95;

        const i = sp.cursor;
        sp.cursor = (i + 1) % SPRAY_POOL;

        const jitter = (Math.random() - 0.5) * 1.4;
        sp.x[i] = wx + leftX * jitter - fwdX * 1.2;
        sp.y[i] = wy + Math.random() * 0.5;
        sp.z[i] = wz + leftZ * jitter - fwdZ * 1.2;

        const kickBack = emitKind === 'wet' || emitKind === 'snow' ? 12 + speedKmh * 0.22 : 6 + speedKmh * 0.08;
        const kickUp = emitKind === 'wet' ? 8.5 + speedKmh * 0.09 : emitKind === 'smoke' ? 4.8 : 6.2;
        const sideSpray = (w % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.8);

        sp.vx[i] = carVelX * 0.22 - fwdX * kickBack + leftX * sideSpray + (Math.random() - 0.5) * 3.0;
        sp.vy[i] = kickUp + Math.random() * 3.4;
        sp.vz[i] = carVelZ * 0.22 - fwdZ * kickBack + leftZ * sideSpray + (Math.random() - 0.5) * 3.0;

        sp.age[i] = 0;
        sp.maxAge[i] = emitKind === 'smoke' ? 0.95 + Math.random() * 0.55 : 0.55 + Math.random() * 0.35;
        sp.baseSize[i] = emitKind === 'smoke' ? 2.4 + Math.random() * 1.4 : 2.1 + Math.random() * 1.3;
        sp.growRate[i] = emitKind === 'smoke' ? 5.8 : 4.2;
        sp.spin[i] = Math.random() * Math.PI * 2;
        sp.spinVel[i] = (Math.random() - 0.5) * 2.6;

        if (emitKind === 'wet') {
          sp.r[i] = 0.86;
          sp.g[i] = 0.94;
          sp.b[i] = 1.0;
        } else if (emitKind === 'snow') {
          sp.r[i] = 0.96;
          sp.g[i] = 0.98;
          sp.b[i] = 1.0;
        } else if (emitKind === 'grass') {
          sp.r[i] = 0.68;
          sp.g[i] = 0.58;
          sp.b[i] = 0.42;
        } else {
          // Light grey tire smoke
          const shade = 0.78 + Math.random() * 0.14;
          sp.r[i] = shade;
          sp.g[i] = shade;
          sp.b[i] = shade + 0.02;
        }
        sprayEmitted = true;
      }
    }

    if (sprayMesh && (st.wasSprayActive || sprayEmitted)) {
      const drag = Math.exp(-dt * 2.6);
      let sprayAliveCount = 0;
      for (let i = 0; i < SPRAY_POOL; i++) {
        if (sp.age[i] >= sp.maxAge[i]) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          sprayMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        sprayAliveCount++;
        if (!paused) {
          sp.age[i] += dt;
          sp.x[i] += sp.vx[i] * dt;
          sp.y[i] += sp.vy[i] * dt;
          sp.z[i] += sp.vz[i] * dt;
          sp.vx[i] *= drag;
          sp.vz[i] *= drag;
          // Water/snow/dust arcs downward slightly after rooster-tail crest; tire smoke floats gently up
          sp.vy[i] = sp.vy[i] * Math.exp(-dt * 1.8) - (sp.b[i] > 0.95 ? 5.5 : 1.2) * dt;
          sp.spin[i] += sp.spinVel[i] * dt;
        }

        const t = Math.min(1, sp.age[i] / sp.maxAge[i]);
        // Smooth rise & taper envelope so puffs never pop in or out
        const env = t < 0.15 ? t / 0.15 : t > 0.65 ? (1 - t) / 0.35 : 1.0;
        const size = (sp.baseSize[i] + t * sp.growRate[i]) * Math.max(0.001, env);

        dummy.position.set(sp.x[i], Math.max(0.4, sp.y[i]), sp.z[i]);
        dummy.quaternion.copy(camera.quaternion);
        dummy.rotateZ(sp.spin[i]);
        dummy.scale.set(size, size, 1);
        dummy.updateMatrix();
        sprayMesh.setMatrixAt(i, dummy.matrix);

        color.setRGB(sp.r[i], sp.g[i], sp.b[i]);
        sprayMesh.setColorAt(i, color);
      }

      sprayMesh.instanceMatrix.needsUpdate = true;
      if (sprayMesh.instanceColor) sprayMesh.instanceColor.needsUpdate = true;
      st.wasSprayActive = sprayAliveCount > 0;
    }

    // =========================================================================
    // 3. LIVE 2AD-FHV TAILPIPE EXHAUST PLUME (65 puffs)
    // =========================================================================
    const ep = st.exhaustPool;
    const exhaustMesh = exhaustMeshRef.current;
    let exhaustEmitted = false;

    if (!paused && tel.rpm > 80) {
      const smokeType = tel.tailpipeSmokeType;
      const smokeInt = tel.tailpipeSmokeIntensity;
      const coldFactor = Math.max(0, Math.min(1, (55 - tel.coolantTempC) / 35));
      const heavyThrottle = Math.max(0, (controls.throttle - 0.5) * 2);

      let exhRate = 0;
      if (smokeType === 'white_diesel') {
        exhRate = 18 + smokeInt * 32;
      } else if (smokeType === 'black_soot') {
        exhRate = 16 + smokeInt * 34 + controls.throttle * 12;
      } else {
        // Faint warm diesel haze on cold start or heavy throttle (plus subtle idle whisper)
        exhRate = 4 + coldFactor * 14 + heavyThrottle * 15;
      }

      st.exhaustAccum += exhRate * dt;
      if (st.exhaustAccum >= 1) {
        // Transform local tailpipe offset [2.95, 3.13, -21.55] by exact 3D car pose (zero GC!)
        euler.set(-ow.pitchRad, yaw, ow.rollRad, 'YXZ');
        vec.set(TAILPIPE_OFFSET_X, TAILPIPE_OFFSET_Y, TAILPIPE_OFFSET_Z).applyEuler(euler);
        const tipX = carX + vec.x;
        const tipY = carY + vec.y;
        const tipZ = carZ + vec.z;

        while (st.exhaustAccum >= 1) {
          st.exhaustAccum -= 1;

          const i = ep.cursor;
          ep.cursor = (i + 1) % EXHAUST_POOL;

          ep.x[i] = tipX + (Math.random() - 0.5) * 0.35;
          ep.y[i] = tipY + (Math.random() - 0.5) * 0.25;
          ep.z[i] = tipZ + (Math.random() - 0.5) * 0.35;

          const jetSpeed = 9 + (tel.rpm / 4500) * 18 + controls.throttle * 11;
          ep.vx[i] = carVelX * 0.35 - fwdX * jetSpeed + (Math.random() - 0.5) * 2.2;
          ep.vy[i] = 1.6 + Math.random() * 1.4;
          ep.vz[i] = carVelZ * 0.35 - fwdZ * jetSpeed + (Math.random() - 0.5) * 2.2;

          ep.age[i] = 0;
          ep.spin[i] = Math.random() * Math.PI * 2;
          ep.spinVel[i] = (Math.random() - 0.5) * 1.8;

          if (smokeType === 'white_diesel') {
            // Dense white diesel vapor (5th injector leak / unburned diesel fog)
            ep.maxAge[i] = 1.05 + Math.random() * 0.5;
            ep.baseSize[i] = 1.55 + smokeInt * 1.3;
            ep.growRate[i] = 5.4 + smokeInt * 2.6;
            ep.r[i] = 0.91;
            ep.g[i] = 0.94;
            ep.b[i] = 0.98;
          } else if (smokeType === 'black_soot') {
            // Dense dark black diesel soot (boost leak / EGR stuck / heavy overfuel)
            ep.maxAge[i] = 0.9 + Math.random() * 0.45;
            ep.baseSize[i] = 1.45 + smokeInt * 1.25;
            ep.growRate[i] = 4.8 + smokeInt * 2.4;
            const soot = 0.1 + Math.random() * 0.08;
            ep.r[i] = soot;
            ep.g[i] = soot;
            ep.b[i] = soot + 0.02;
          } else if (coldFactor > 0.25) {
            // Cold-start condensation mist
            ep.maxAge[i] = 0.72 + Math.random() * 0.32;
            ep.baseSize[i] = 0.95 + coldFactor * 0.75;
            ep.growRate[i] = 3.2;
            ep.r[i] = 0.82;
            ep.g[i] = 0.86;
            ep.b[i] = 0.92;
          } else {
            // Subtle warm diesel load haze
            ep.maxAge[i] = 0.52 + Math.random() * 0.25;
            ep.baseSize[i] = 0.78 + heavyThrottle * 0.72;
            ep.growRate[i] = 2.6 + heavyThrottle * 1.8;
            ep.r[i] = 0.36;
            ep.g[i] = 0.37;
            ep.b[i] = 0.4;
          }
          exhaustEmitted = true;
        }
      }
    }

    if (exhaustMesh) {
      // Dynamically adjust exhaust material opacity so subtle healthy haze stays delicate while fault plumes look dramatic!
      const targetExhOp =
        tel.tailpipeSmokeType === 'white_diesel'
          ? 0.42 + tel.tailpipeSmokeIntensity * 0.34
          : tel.tailpipeSmokeType === 'black_soot'
          ? 0.48 + tel.tailpipeSmokeIntensity * 0.36
          : 0.22 + Math.max(0, (55 - tel.coolantTempC) / 35) * 0.18 + controls.throttle * 0.12;
      resources.exhaustMat.opacity += (targetExhOp - resources.exhaustMat.opacity) * Math.min(1, dt * 6);

      if (st.wasExhaustActive || exhaustEmitted) {
        const exhDrag = Math.exp(-dt * 2.8);
        let exhaustAliveCount = 0;
        for (let i = 0; i < EXHAUST_POOL; i++) {
          if (ep.age[i] >= ep.maxAge[i]) {
            dummy.position.set(0, -100, 0);
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            exhaustMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }

          exhaustAliveCount++;
          if (!paused) {
            ep.age[i] += dt;
            ep.x[i] += ep.vx[i] * dt;
            ep.y[i] += ep.vy[i] * dt;
            ep.z[i] += ep.vz[i] * dt;
            ep.vx[i] *= exhDrag;
            ep.vz[i] *= exhDrag;
            // Warm exhaust rises via thermal buoyancy
            ep.vy[i] = ep.vy[i] * Math.exp(-dt * 1.4) + 2.8 * dt;
            ep.spin[i] += ep.spinVel[i] * dt;
          }

          const t = Math.min(1, ep.age[i] / ep.maxAge[i]);
          const env = t < 0.14 ? t / 0.14 : t > 0.58 ? (1 - t) / 0.42 : 1.0;
          const size = (ep.baseSize[i] + t * ep.growRate[i]) * Math.max(0.001, env);

          dummy.position.set(ep.x[i], Math.max(0.3, ep.y[i]), ep.z[i]);
          dummy.quaternion.copy(camera.quaternion);
          dummy.rotateZ(ep.spin[i]);
          dummy.scale.set(size, size, 1);
          dummy.updateMatrix();
          exhaustMesh.setMatrixAt(i, dummy.matrix);

          color.setRGB(ep.r[i], ep.g[i], ep.b[i]);
          exhaustMesh.setColorAt(i, color);
        }

        exhaustMesh.instanceMatrix.needsUpdate = true;
        if (exhaustMesh.instanceColor) exhaustMesh.instanceColor.needsUpdate = true;
        st.wasExhaustActive = exhaustAliveCount > 0;
      }
    }
  });

  if (!active) return null;

  return (
    <group name="avensis-open-world-particles">
      {/* 1. Persistent Tire Skidmarks (260 quad patches) */}
      <instancedMesh
        ref={skidMeshRef}
        args={[resources.skidGeo, resources.skidMat, SKID_POOL]}
        frustumCulled={false}
        renderOrder={1}
      />

      {/* 2. Tire Smoke / Water Spray / Snow Powder / Grass Dust (140 puffs) */}
      <instancedMesh
        ref={sprayMeshRef}
        args={[resources.puffGeo, resources.sprayMat, SPRAY_POOL]}
        frustumCulled={false}
        renderOrder={2}
      />

      {/* 3. Live 2AD-FHV Tailpipe Exhaust Plume (65 puffs) */}
      <instancedMesh
        ref={exhaustMeshRef}
        args={[resources.puffGeo, resources.exhaustMat, EXHAUST_POOL]}
        frustumCulled={false}
        renderOrder={3}
      />
    </group>
  );
});
