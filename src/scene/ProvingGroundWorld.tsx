import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCALE_M_TO_SCENE } from '../data/dimensions';
import type { GraphicsQuality, TimeOfDayMode } from '../engine/types';
import {
  evaluateTerrainPoint,
  WORLD_BARRIER_LIMIT_M,
  WORLD_HALF_SIZE_M,
  type TerrainSurface,
} from '../engine/worldTerrain';
import { getWorldTextures, type DistanceBoardKey } from './worldTextures';

const S = SCALE_M_TO_SCENE; // 10.0 Three.js units = 1.0 meter
const TERRAIN_SIZE = WORLD_HALF_SIZE_M * 2 * S; // 2200 units
const BARRIER_LIMIT = WORLD_BARRIER_LIMIT_M * S; // 1015 units

const SKIDPAD_CX = 55 * S; // 550
const SKIDPAD_CZ = -64 * S; // -640

// Explicit vertical layer separation (0.07..0.22 units = 7..22mm) to eliminate depth-buffer Z-fighting on mobile GPUs
const Y_LAYER_CONNECTOR = 0.07;
const Y_LAYER_MAIN_SURFACE = 0.11;
const Y_LAYER_DETAIL_SURFACE = 0.16;
const Y_LAYER_MARKING = 0.21;

interface ProvingGroundWorldProps {
  timeOfDay: TimeOfDayMode;
  graphicsQuality: GraphicsQuality;
}

interface LoopSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
}

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sample the exact rounded-rectangle perimeter circuit centerline (half = 88m, cornerRadius = 26m)
 * walking clockwise from +Y so tangent × outwardNormal = +Y.
 */
function buildCircuitCenterlineSamples(): LoopSample[] {
  const half = 88 * S; // 880
  const r = 26 * S; // 260
  const inner = half - r; // 620
  const straightSteps = 32;
  const cornerSteps = 18;
  const pts: Array<{ x: number; z: number; nx: number; nz: number }> = [];

  const pushStraight = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => {
    for (let i = 0; i < straightSteps; i++) {
      const t = i / straightSteps;
      pts.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, nx, nz });
    }
  };

  const pushCorner = (cx: number, cz: number, a0: number, a1: number) => {
    for (let i = 0; i < cornerSteps; i++) {
      const a = a0 + (a1 - a0) * (i / cornerSteps);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push({ x: cx + r * ca, z: cz + r * sa, nx: ca, nz: sa });
    }
  };

  // West straight (+X = +880, Z: -620 -> +620)
  pushStraight(half, -inner, half, inner, 1, 0);
  // NW corner
  pushCorner(inner, inner, 0, Math.PI * 0.5);
  // North straight (+Z = +880, X: +620 -> -620)
  pushStraight(inner, half, -inner, half, 0, 1);
  // NE corner
  pushCorner(-inner, inner, Math.PI * 0.5, Math.PI);
  // East / Back Straight (-X = -880, Z: +620 -> -620)
  pushStraight(-half, inner, -half, -inner, -1, 0);
  // SE corner
  pushCorner(-inner, -inner, Math.PI, Math.PI * 1.5);
  // South straight (-Z = -880, X: -620 -> +620)
  pushStraight(-inner, -half, inner, -half, 0, -1);
  // SW corner
  pushCorner(inner, -inner, Math.PI * 1.5, Math.PI * 2);

  // Compute cumulative arc length and close loop cleanly
  const out: LoopSample[] = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) {
      s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    out.push({ ...pts[i], s });
  }
  const closeDist = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z);
  out.push({ ...pts[0], s: s + closeDist });
  return out;
}

/**
 * Build a closed flat or terrain-conformed ribbon following the perimeter circuit centerline.
 */
function buildCircuitRibbonGeometry(
  loop: LoopSample[],
  innerOffset: number,
  outerOffset: number,
  yOffset: number,
  uvScaleU: number,
  uvScaleV: number,
  conformToTerrain: boolean
): THREE.BufferGeometry {
  const n = loop.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];
  const width = outerOffset - innerOffset;

  for (let i = 0; i < n; i++) {
    const p = loop[i];
    const ix = p.x + p.nx * innerOffset;
    const iz = p.z + p.nz * innerOffset;
    const ox = p.x + p.nx * outerOffset;
    const oz = p.z + p.nz * outerOffset;

    const iy = conformToTerrain ? evaluateTerrainPoint(ix / S, iz / S).heightM * S + yOffset : yOffset;
    const oy = conformToTerrain ? evaluateTerrainPoint(ox / S, oz / S).heightM * S + yOffset : yOffset;

    const vIdx = i * 2;
    positions[vIdx * 3] = ix;
    positions[vIdx * 3 + 1] = iy;
    positions[vIdx * 3 + 2] = iz;

    positions[(vIdx + 1) * 3] = ox;
    positions[(vIdx + 1) * 3 + 1] = oy;
    positions[(vIdx + 1) * 3 + 2] = oz;

    uvs[vIdx * 2] = 0;
    uvs[vIdx * 2 + 1] = p.s / uvScaleV;
    uvs[(vIdx + 1) * 2] = width / uvScaleU;
    uvs[(vIdx + 1) * 2 + 1] = p.s / uvScaleV;

    if (i < n - 1) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      // Verified upward +Y normal: (c - a) x (b - a) = T x N = +Y
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a subdivided terrain-conformed grid patch with exact evaluateTerrainPoint heights & world-scaled UVs.
 */
function buildConformedPatchGeometry(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  segX: number,
  segZ: number,
  yOffset: number,
  uvScaleX: number,
  uvScaleZ: number,
  vertexColorFn?: (
    x: number,
    z: number,
    heightM: number,
    surface: TerrainSurface,
    outColor: THREE.Color
  ) => void
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  geo.translate(cx, 0, cz);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const colors = vertexColorFn ? new Float32Array(pos.count * 3) : null;
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const sample = evaluateTerrainPoint(vx / S, vz / S);
    pos.setY(i, sample.heightM * S + yOffset);
    uv.setXY(i, (vx - minX) / uvScaleX, (vz - minZ) / uvScaleZ);

    if (colors && vertexColorFn) {
      vertexColorFn(vx, vz, sample.heightM, sample.surface, tmpColor);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
  }

  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merge an array of simple indexed BufferGeometries (positions + normals + uvs) into a single draw call.
 */
function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute | undefined;
    const u = g.attributes.uv as THREE.BufferAttribute | undefined;

    for (let i = 0; i < p.count; i++) {
      const dst = vOffset + i;
      positions[dst * 3] = p.getX(i);
      positions[dst * 3 + 1] = p.getY(i);
      positions[dst * 3 + 2] = p.getZ(i);
      if (n) {
        normals[dst * 3] = n.getX(i);
        normals[dst * 3 + 1] = n.getY(i);
        normals[dst * 3 + 2] = n.getZ(i);
      } else {
        normals[dst * 3 + 1] = 1;
      }
      if (u) {
        uvs[dst * 2] = u.getX(i);
        uvs[dst * 2 + 1] = u.getY(i);
      }
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[iOffset + i] = g.index.getX(i) + vOffset;
      }
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < p.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += p.count;
    }

    vOffset += p.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Build a conformed concrete bridge parapet wall along a fixed X coordinate following the Hill Ramp elevation.
 */
function buildRampParapetGeometry(xCenter: number, halfWidth: number): THREE.BufferGeometry {
  const zMin = -325;
  const zMax = 555;
  const steps = 88;
  const dz = (zMax - zMin) / steps;
  const wallHeightAboveDeck = 10.5;
  const apronBelowDeck = 4.5;

  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < steps; i++) {
    const z0 = zMin + i * dz;
    const z1 = z0 + dz;
    const h0 = evaluateTerrainPoint(50, z0 / S).heightM * S;
    const h1 = evaluateTerrainPoint(50, z1 / S).heightM * S;

    const top0 = h0 + wallHeightAboveDeck;
    const top1 = h1 + wallHeightAboveDeck;
    const bot0 = Math.max(-0.5, h0 - apronBelowDeck);
    const bot1 = Math.max(-0.5, h1 - apronBelowDeck);

    const xL = xCenter - halfWidth;
    const xR = xCenter + halfWidth;

    // 8 vertices of a sloped parapet prism segment
    const v = new Float32Array([
      // Top face (0..3)
      xL, top0, z0, xR, top0, z0, xR, top1, z1, xL, top1, z1,
      // Outer -X face (4..7)
      xL, bot0, z0, xL, top0, z0, xL, top1, z1, xL, bot1, z1,
      // Outer +X face (8..11)
      xR, top0, z0, xR, bot0, z0, xR, bot1, z1, xR, top1, z1,
    ]);
    const u = new Float32Array([
      0, z0 / 50, 0.2, z0 / 50, 0.2, z1 / 50, 0, z1 / 50,
      0, z0 / 50, 0.4, z0 / 50, 0.4, z1 / 50, 0, z1 / 50,
      0.4, z0 / 50, 0, z0 / 50, 0, z1 / 50, 0.4, z1 / 50,
    ]);
    const idx = [
      0, 3, 1, 1, 3, 2,
      4, 7, 5, 5, 7, 6,
      8, 11, 9, 9, 11, 10,
    ];
    const seg = new THREE.BufferGeometry();
    seg.setAttribute('position', new THREE.BufferAttribute(v, 3));
    seg.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    seg.setIndex(idx);
    seg.computeVertexNormals();
    geos.push(seg);
  }

  // Solid front (zMin, normal -Z) and back (zMax, normal +Z) end caps
  const xL = xCenter - halfWidth;
  const xR = xCenter + halfWidth;
  for (const isEnd of [false, true]) {
    const z = isEnd ? zMax : zMin;
    const h = evaluateTerrainPoint(50, z / S).heightM * S;
    const top = h + wallHeightAboveDeck;
    const bot = Math.max(-0.5, h - apronBelowDeck);
    const capV = new Float32Array([
      xL, bot, z, xR, bot, z, xR, top, z, xL, top, z,
    ]);
    const capU = new Float32Array([0, 0, 0.2, 0, 0.2, 0.4, 0, 0.4]);
    const capIdx = isEnd ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.BufferAttribute(capV, 3));
    cap.setAttribute('uv', new THREE.BufferAttribute(capU, 2));
    cap.setIndex(capIdx);
    cap.computeVertexNormals();
    geos.push(cap);
  }

  return mergeSimpleGeometries(geos);
}

/**
 * Build a conformed tubular top safety handrail along the Hill Ramp parapet wall.
 */
function buildRampHandrailGeometry(xCenter: number, heightOffset: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let z = -320; z <= 550; z += 15) {
    const h = evaluateTerrainPoint(50, z / S).heightM * S;
    pts.push(new THREE.Vector3(xCenter, h + heightOffset, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 96, 0.55, 6, false);
}

/**
 * Procedural Inverted Sky Dome Shader (day / sunset / night) — 100% offline, zero external textures!
 */
const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  uniform float uStarIntensity;
  uniform float uCloudOpacity;
  uniform vec3 uCloudColor;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    // Multi-stop atmospheric gradient
    vec3 col;
    if (h >= 0.0) {
      float tLow = smoothstep(0.0, 0.24, h);
      float tHigh = smoothstep(0.18, 0.88, h);
      col = mix(uHorizonColor, uMidColor, tLow);
      col = mix(col, uZenithColor, tHigh);
    } else {
      col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.22, h));
    }

    // Soft atmospheric horizon glow & sun/moon disc
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float mieGlow = pow(sunDot, 7.0) * 0.38 * uSunIntensity;
    float tightHalo = pow(sunDot, 64.0) * 0.65 * uSunIntensity;
    float disc = smoothstep(0.9982, 0.9994, sunDot) * 2.2 * uSunIntensity;
    col += uSunColor * (mieGlow + tightHalo + disc);

    // Subtle wispy procedural high-altitude clouds
    if (h > 0.03 && uCloudOpacity > 0.01) {
      vec2 cloudUv = dir.xz / (h + 0.18) * 1.45;
      float c1 = noise2(cloudUv * 2.2 + vec2(1.4, -0.7));
      float c2 = noise2(cloudUv * 4.7 - vec2(0.6, 2.3));
      float cloud = smoothstep(0.56, 0.86, c1 * 0.65 + c2 * 0.35);
      float horizonFade = smoothstep(0.03, 0.22, h) * (1.0 - smoothstep(0.72, 0.96, h));
      vec3 litCloud = mix(uCloudColor, uSunColor * 1.15, pow(sunDot, 4.0) * 0.45);
      col = mix(col, litCloud, cloud * horizonFade * uCloudOpacity);
    }

    // Crisp procedural night starfield
    if (h > 0.06 && uStarIntensity > 0.01) {
      vec2 starGrid = floor(dir.xz / (h + 0.28) * 190.0);
      float rnd = hash21(starGrid);
      if (rnd > 0.9945) {
        float brightness = smoothstep(0.9945, 0.9998, rnd) * smoothstep(0.06, 0.32, h);
        col += vec3(0.88, 0.94, 1.0) * brightness * uStarIntensity * 1.35;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const SKY_PRESETS: Record<
  TimeOfDayMode,
  {
    zenith: string;
    mid: string;
    horizon: string;
    ground: string;
    sunDir: [number, number, number];
    sunColor: string;
    sunIntensity: number;
    starIntensity: number;
    cloudOpacity: number;
    cloudColor: string;
    mountainTint: string;
    mountainEmissive: string;
    skirtTint: string;
  }
> = {
  day: {
    zenith: '#1e5aa8',
    mid: '#5a9be6',
    horizon: '#d8eafc',
    ground: '#4a5a44',
    sunDir: [0.52, 0.64, 0.56],
    sunColor: '#fff7e0',
    sunIntensity: 1.05,
    starIntensity: 0.0,
    cloudOpacity: 0.38,
    cloudColor: '#f8fbff',
    mountainTint: '#6c8094',
    mountainEmissive: '#102030',
    skirtTint: '#485d3c',
  },
  sunset: {
    zenith: '#181e42',
    mid: '#874363',
    horizon: '#f9954c',
    ground: '#2d2324',
    sunDir: [0.78, 0.14, -0.6],
    sunColor: '#ffad5c',
    sunIntensity: 1.35,
    starIntensity: 0.25,
    cloudOpacity: 0.46,
    cloudColor: '#fca572',
    mountainTint: '#594254',
    mountainEmissive: '#261420',
    skirtTint: '#3b422d',
  },
  night: {
    zenith: '#020512',
    mid: '#09132b',
    horizon: '#172645',
    ground: '#070b14',
    sunDir: [-0.45, 0.52, -0.72],
    sunColor: '#cbdcf8',
    sunIntensity: 0.45,
    starIntensity: 1.0,
    cloudOpacity: 0.08,
    cloudColor: '#1e2f4f',
    mountainTint: '#1b263b',
    mountainEmissive: '#060c1a',
    skirtTint: '#172017',
  },
};

const SkyDome: React.FC<{ timeOfDay: TimeOfDayMode }> = React.memo(({ timeOfDay }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenithColor: { value: new THREE.Color(SKY_PRESETS.day.zenith) },
          uMidColor: { value: new THREE.Color(SKY_PRESETS.day.mid) },
          uHorizonColor: { value: new THREE.Color(SKY_PRESETS.day.horizon) },
          uGroundColor: { value: new THREE.Color(SKY_PRESETS.day.ground) },
          uSunDir: { value: new THREE.Vector3(...SKY_PRESETS.day.sunDir) },
          uSunColor: { value: new THREE.Color(SKY_PRESETS.day.sunColor) },
          uSunIntensity: { value: SKY_PRESETS.day.sunIntensity },
          uStarIntensity: { value: SKY_PRESETS.day.starIntensity },
          uCloudOpacity: { value: SKY_PRESETS.day.cloudOpacity },
          uCloudColor: { value: new THREE.Color(SKY_PRESETS.day.cloudColor) },
        },
      }),
    []
  );

  useEffect(() => {
    const p = SKY_PRESETS[timeOfDay];
    mat.uniforms.uZenithColor.value.set(p.zenith);
    mat.uniforms.uMidColor.value.set(p.mid);
    mat.uniforms.uHorizonColor.value.set(p.horizon);
    mat.uniforms.uGroundColor.value.set(p.ground);
    mat.uniforms.uSunDir.value.set(...p.sunDir);
    mat.uniforms.uSunColor.value.set(p.sunColor);
    mat.uniforms.uSunIntensity.value = p.sunIntensity;
    mat.uniforms.uStarIntensity.value = p.starIntensity;
    mat.uniforms.uCloudOpacity.value = p.cloudOpacity;
    mat.uniforms.uCloudColor.value.set(p.cloudColor);
  }, [mat, timeOfDay]);

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh material={mat} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[2500, 44, 28]} />
    </mesh>
  );
});

/**
 * Continuous Distant Mountain Silhouette Ring (R = 1450..1860) + Seamless Outer Ground Skirt
 */
const DistantMountains: React.FC<{ timeOfDay: TimeOfDayMode }> = React.memo(({ timeOfDay }) => {
  const mountainGeo = useMemo(() => {
    const radialSegs = 144;
    const rings = [
      { r: 1420, baseH: -8, amp: 0 },
      { r: 1520, baseH: 55, amp: 48 },
      { r: 1680, baseH: 215, amp: 185 },
      { r: 1860, baseH: -45, amp: 0 },
    ];
    const vertsPerRing = radialSegs + 1;
    const positions = new Float32Array(rings.length * vertsPerRing * 3);
    const colors = new Float32Array(rings.length * vertsPerRing * 3);
    const indices: number[] = [];

    const colValley = new THREE.Color('#4d6352');
    const colSlope = new THREE.Color('#6b7b8c');
    const colPeak = new THREE.Color('#cfdbe8');
    const tmp = new THREE.Color();

    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      for (let i = 0; i <= radialSegs; i++) {
        const a = (i / radialSegs) * Math.PI * 2;
        const ridge =
          0.45 * Math.sin(a * 5 + 0.6) +
          0.3 * Math.cos(a * 11 - 1.2) +
          0.18 * Math.sin(a * 19 + 2.1) +
          0.12 * Math.cos(a * 31 - 0.5);
        const h = ring.baseH + ring.amp * Math.max(-0.25, ridge);
        const idx = ri * vertsPerRing + i;
        positions[idx * 3] = Math.cos(a) * ring.r;
        positions[idx * 3 + 1] = h;
        positions[idx * 3 + 2] = Math.sin(a) * ring.r;

        // Height-based alpine coloration (forested base -> slate rock -> pale misty crest)
        const hNorm = Math.max(0, Math.min(1, h / 370));
        if (hNorm < 0.55) {
          tmp.copy(colValley).lerp(colSlope, hNorm / 0.55);
        } else {
          tmp.copy(colSlope).lerp(colPeak, (hNorm - 0.55) / 0.45);
        }
        colors[idx * 3] = tmp.r;
        colors[idx * 3 + 1] = tmp.g;
        colors[idx * 3 + 2] = tmp.b;
      }
    }

    for (let ri = 0; ri < rings.length - 1; ri++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = ri * vertsPerRing + i;
        const b = a + 1;
        const c = (ri + 1) * vertsPerRing + i;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => mountainGeo.dispose(), [mountainGeo]);

  const preset = SKY_PRESETS[timeOfDay];

  return (
    <group>
      {/* Seamless countryside ground apron bridging the 2200x2200 terrain out to the mountains */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.85, 0]}>
        <ringGeometry args={[1060, 1880, 72]} />
        <meshLambertMaterial color={preset.skirtTint} />
      </mesh>

      {/* Distant Caucasus / Alpine mountain range ring */}
      <mesh geometry={mountainGeo}>
        <meshLambertMaterial
          vertexColors
          color={preset.mountainTint}
          emissive={preset.mountainEmissive}
          emissiveIntensity={0.45}
        />
      </mesh>
    </group>
  );
});

/**
 * Toyota Avensis 2.2 D-CAT Steel-Framed Service Garage (X: -120..+120, Z: -200..-60, open toward +Z)
 * Matches WORLD_OBSTACLES bounds exactly!
 */
const ToyotaServiceGarage: React.FC<{ timeOfDay: TimeOfDayMode; graphicsQuality: GraphicsQuality }> = React.memo(
  ({ timeOfDay, graphicsQuality }) => {
    const textures = useMemo(() => getWorldTextures(), []);
    const isDark = timeOfDay !== 'day';

    const colRef = useRef<THREE.InstancedMesh>(null);
    const ribRef = useRef<THREE.InstancedMesh>(null);

    const columnCoords = useMemo<Array<[number, number]>>(() => {
      const pts: Array<[number, number]> = [];
      for (const cx of [-119, 119]) {
        for (const cz of [-56, -104, -152, -198]) {
          pts.push([cx, cz]);
        }
      }
      return pts;
    }, []);

    // Corrugated roof ribs
    const roofRibPositions = useMemo(() => {
      const xs: number[] = [];
      for (let x = -126; x <= 126; x += 14) xs.push(x);
      return xs;
    }, []);

    const mats = useMemo(
      () => ({
        wallRear: new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.78, metalness: 0.14 }),
        wallSide: new THREE.MeshStandardMaterial({ color: '#c6ced8', roughness: 0.78, metalness: 0.14 }),
        redDado: new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55, metalness: 0.18 }),
        steelColumn: new THREE.MeshStandardMaterial({ color: '#273244', roughness: 0.48, metalness: 0.62 }),
        roofSlab: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.52, metalness: 0.55 }),
        roofRib: new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.65 }),
        darkSteel: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.65 }),
        ledStrip: new THREE.MeshStandardMaterial({
          color: '#f0f9ff',
          emissive: '#e0f2fe',
          emissiveIntensity: 1.1,
          toneMapped: false,
        }),
        fasciaBack: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.55 }),
        fasciaSign: new THREE.MeshStandardMaterial({
          map: textures.garageSignMap,
          emissiveMap: textures.garageSignMap,
          emissive: '#ffffff',
          emissiveIntensity: 0.14,
          roughness: 0.35,
          metalness: 0.18,
        }),
        yellowPaint: new THREE.MeshBasicMaterial({
          color: '#facc15',
          polygonOffset: true,
          polygonOffsetFactor: -3,
        }),
        cabinetRed: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.38, metalness: 0.45 }),
        cabinetTop: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.2 }),
        chromeHandle: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 }),
        benchTop: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.45, metalness: 0.55 }),
        drumLightBlue: new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.42, metalness: 0.5 }),
        drumDarkBlue: new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.42, metalness: 0.5 }),
        tireRubber: new THREE.MeshStandardMaterial({ color: '#1c1e22', roughness: 0.86, metalness: 0.05 }),
        alloyRim: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.32, metalness: 0.78 }),
      }),
      [textures]
    );

    const geos = useMemo(
      () => ({
        sideWall: new THREE.BoxGeometry(12, 50, 150),
        sideDado: new THREE.BoxGeometry(0.8, 13, 142),
        column: new THREE.BoxGeometry(15.5, 51, 6.5),
        roofRib: new THREE.BoxGeometry(2.2, 1.4, 172),
        truss: new THREE.BoxGeometry(226, 3.2, 3.2),
        ledHousing: new THREE.BoxGeometry(36, 1.0, 4.5),
        ledTube: new THREE.BoxGeometry(34, 0.45, 3.0),
        bayLine: new THREE.PlaneGeometry(1.6, 128),
        drawerHandle: new THREE.BoxGeometry(13.2, 0.55, 0.45),
        benchLeg: new THREE.BoxGeometry(1.4, 9.2, 8.2),
        oilDrum: new THREE.CylinderGeometry(3.1, 3.1, 9.6, 16),
        rackPost: new THREE.BoxGeometry(1.2, 22, 7.5),
        spareTire: new THREE.CylinderGeometry(3.16, 3.16, 2.1, 18),
        spareRim: new THREE.CylinderGeometry(2.0, 2.0, 2.18, 16),
      }),
      []
    );

    useEffect(() => {
      mats.ledStrip.emissiveIntensity = isDark ? 3.2 : 1.1;
      mats.fasciaSign.emissiveIntensity = isDark ? 0.85 : 0.14;
    }, [mats, isDark]);

    useLayoutEffect(() => {
      const dummy = new THREE.Object3D();
      if (colRef.current) {
        for (let i = 0; i < columnCoords.length; i++) {
          const [cx, cz] = columnCoords[i];
          dummy.position.set(cx, 25.5, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          colRef.current.setMatrixAt(i, dummy.matrix);
        }
        colRef.current.instanceMatrix.needsUpdate = true;
        colRef.current.computeBoundingSphere();
      }
      if (ribRef.current) {
        for (let i = 0; i < roofRibPositions.length; i++) {
          dummy.position.set(roofRibPositions[i], 54.6, -128);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          ribRef.current.setMatrixAt(i, dummy.matrix);
        }
        ribRef.current.instanceMatrix.needsUpdate = true;
        ribRef.current.computeBoundingSphere();
      }
    }, [columnCoords, roofRibPositions]);

    useEffect(
      () => () => {
        Object.values(mats).forEach((m) => m.dispose());
        Object.values(geos).forEach((g) => g.dispose());
      },
      [mats, geos]
    );

    return (
      <group>
        {/* Solid Rear Wall (WORLD_OBSTACLES: X -124..+124, Z -210..-190) */}
        <mesh position={[0, 25, -200]} material={mats.wallRear} castShadow receiveShadow>
          <boxGeometry args={[248, 50, 18]} />
        </mesh>
        {/* Rear Wall Lower Toyota Motorsport Red Dado Stripe */}
        <mesh position={[0, 6.5, -190.4]} material={mats.redDado}>
          <boxGeometry args={[226, 13, 0.8]} />
        </mesh>

        {/* Left Side Wall (+X = +119, WORLD_OBSTACLES: X +112..+126, Z -205..-55) */}
        <mesh position={[119, 25, -130]} geometry={geos.sideWall} material={mats.wallSide} castShadow receiveShadow />
        <mesh position={[112.5, 6.5, -130]} geometry={geos.sideDado} material={mats.redDado} />

        {/* Right Side Wall (-X = -119, WORLD_OBSTACLES: X -126..-112, Z -205..-55) */}
        <mesh position={[-119, 25, -130]} geometry={geos.sideWall} material={mats.wallSide} castShadow receiveShadow />
        <mesh position={[-112.5, 6.5, -130]} geometry={geos.sideDado} material={mats.redDado} />

        {/* Instanced Structural Dark-Slate Steel I-Beam Portal Columns (8 -> 1 draw call) */}
        <instancedMesh
          ref={colRef}
          args={[geos.column, mats.steelColumn, columnCoords.length]}
          castShadow
        />

        {/* Corrugated Roof Canopy Slab + Overhang toward +Z */}
        <mesh position={[0, 52, -128]} material={mats.roofSlab} castShadow receiveShadow>
          <boxGeometry args={[266, 4.5, 174]} />
        </mesh>
        {/* Instanced Corrugated Roof Ribs (19 -> 1 draw call) */}
        <instancedMesh ref={ribRef} args={[geos.roofRib, mats.roofRib, roofRibPositions.length]} />

        {/* Interior Steel Roof Trusses */}
        {[-60, -108, -156].map((tz) => (
          <mesh key={`truss-${tz}`} position={[0, 48.2, tz]} geometry={geos.truss} material={mats.darkSteel} />
        ))}

        {/* Glowing Overhead LED Shop Light Strips (3 bays x 2 rows) */}
        {[-70, 0, 70].map((lx) =>
          [-92, -148].map((lz) => (
            <group key={`led-${lx}-${lz}`} position={[lx, 49.1, lz]}>
              <mesh geometry={geos.ledHousing} material={mats.darkSteel} />
              <mesh position={[0, -0.6, 0]} geometry={geos.ledTube} material={mats.ledStrip} />
            </group>
          ))
        )}

        {/* Front Fascia Signboard: "TOYOTA AVENSIS 2.2 D-CAT • SERVİS & TEST POLİQONU" */}
        <group position={[0, 56.5, -42.5]}>
          <mesh material={mats.fasciaBack} castShadow>
            <boxGeometry args={[244, 24, 3.5]} />
          </mesh>
          <mesh position={[0, 0, 1.9]} material={mats.fasciaSign}>
            <planeGeometry args={[238, 22]} />
          </mesh>
        </group>

        {/* Painted Yellow Service Bay Markings (3 Bays inside + Spawn Grid Box at Origin) */}
        {[-106, -36, 36, 106].map((bx) => (
          <mesh
            key={`bay-line-${bx}`}
            position={[bx, Y_LAYER_MARKING, -122]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={geos.bayLine}
            material={mats.yellowPaint}
          />
        ))}
        {/* Garage Threshold Caution Line */}
        <mesh position={[0, Y_LAYER_MARKING, -56]} rotation={[-Math.PI / 2, 0, 0]} material={mats.yellowPaint}>
          <planeGeometry args={[216, 2.2]} />
        </mesh>
        {/* Center Spawn Bay Box around (0, 0) */}
        {[
          { x: -16, z: -12, w: 1.5, l: 56 },
          { x: 16, z: -12, w: 1.5, l: 56 },
          { x: 0, z: 16, w: 33.5, l: 1.5 },
          { x: 0, z: -40, w: 33.5, l: 1.5 },
        ].map((line, i) => (
          <mesh
            key={`spawn-box-${i}`}
            position={[line.x, Y_LAYER_MARKING, line.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={mats.yellowPaint}
          >
            <planeGeometry args={[line.w, line.l]} />
          </mesh>
        ))}

        {/* Interior Shop Props (tucked safely at Z = -182 against back wall) */}
        {/* Red Rolling Mechanic Tool Cabinet */}
        <group position={[-76, 0, -181]}>
          <mesh position={[0, 7.5, 0]} material={mats.cabinetRed} castShadow>
            <boxGeometry args={[16, 13.5, 8.5]} />
          </mesh>
          <mesh position={[0, 14.5, 0]} material={mats.cabinetTop}>
            <boxGeometry args={[16.6, 0.9, 9.0]} />
          </mesh>
          {[3.5, 6.2, 8.8, 11.4].map((dy, idx) => (
            <mesh
              key={`drawer-${idx}`}
              position={[0, dy, 4.4]}
              geometry={geos.drawerHandle}
              material={mats.chromeHandle}
            />
          ))}
        </group>

        {/* Diagnostic Workbench & Blue Oil Drums */}
        <group position={[0, 0, -182]}>
          <mesh position={[-12, 9.5, 0]} material={mats.benchTop} castShadow>
            <boxGeometry args={[34, 1.4, 9.5]} />
          </mesh>
          {[-27, 3].map((lx) => (
            <mesh key={`leg-${lx}`} position={[lx, 4.6, 0]} geometry={geos.benchLeg} material={mats.darkSteel} />
          ))}
          {/* Two 200L 5W-30 C2 Diesel Oil Drums */}
          {[22, 31].map((dx, i) => (
            <mesh
              key={`drum-${i}`}
              position={[dx, 4.8, 0]}
              geometry={geos.oilDrum}
              material={i === 0 ? mats.drumLightBlue : mats.drumDarkBlue}
              castShadow
            />
          ))}
        </group>

        {/* Spare Avensis Tire Rack */}
        <group position={[74, 0, -181]}>
          {[-14, 14].map((px) => (
            <mesh key={`rack-post-${px}`} position={[px, 11, 0]} geometry={geos.rackPost} material={mats.roofSlab} />
          ))}
          <mesh position={[0, 8.5, 0]} material={mats.roofRib}>
            <boxGeometry args={[28, 0.9, 6.2]} />
          </mesh>
          {/* 4 Mounted Spare Tires */}
          {[-9, -3, 3, 9].map((tx, i) => (
            <group key={`spare-tire-${i}`} position={[tx, 12.2, 0]} rotation={[0, 0, Math.PI / 2]}>
              <mesh geometry={geos.spareTire} material={mats.tireRubber} castShadow />
              <mesh geometry={geos.spareRim} material={mats.alloyRim} />
            </group>
          ))}
        </group>

        {/* Physically visible interior service-bay lighting at dusk/night */}
        {isDark && graphicsQuality !== 'performance' && (
          <pointLight
            position={[0, 42, -124]}
            color="#e0f2fe"
            intensity={timeOfDay === 'night' ? 26 : 12}
            distance={260}
            decay={0.65}
          />
        )}
      </group>
    );
  }
);

/**
 * BeamNG Suspension Proving Ground Zone Visuals (X: -800..-250, Z: -560..+580)
 * - Conformed concrete pad + subtle mogul crest shading
 * - Conformed Lane C Belgian Pavé granite cobblestones
 * - Conformed yellow-black hazard overlays on all 10 Lane A bumps & 4 Lane D humps
 * - Painted lane dividers & Steel Overhead Gantry Arch ("ASQI TEST POLİQONU")
 */
const SuspensionProvingZone: React.FC<{ timeOfDay: TimeOfDayMode }> = React.memo(({ timeOfDay }) => {
  const textures = useMemo(() => getWorldTextures(), []);

  // Conformed Suspension Pad Concrete Slab (high resolution 0.5m grid for crisp Lane B Twist Moguls!)
  const concretePadGeo = useMemo(() => {
    const colBase = new THREE.Color('#eef2f6');
    const colCrest = new THREE.Color('#fff5cc');
    const colDitch = new THREE.Color('#8c96a4');
    return buildConformedPatchGeometry(
      -800,
      -250,
      -560,
      580,
      110,
      190,
      Y_LAYER_MAIN_SURFACE,
      52,
      52,
      (vx, _vz, heightM, surface, out) => {
        if (vx >= -500 && vx <= -400 && surface === 'bump') {
          // Emphasize diagonal twist mogul hills & ditches visually
          if (heightM >= 0) {
            out.copy(colBase).lerp(colCrest, Math.min(1, heightM / 0.14));
          } else {
            out.copy(colBase).lerp(colDitch, Math.min(1, -heightM / 0.14));
          }
        } else {
          out.copy(colBase);
        }
      }
    );
  }, []);

  // Conformed Lane C Belgian Pavé Cobblestone Strip (X: -640..-540, Z: -380..+440)
  const cobbleStripGeo = useMemo(
    () =>
      buildConformedPatchGeometry(
        -640,
        -540,
        -380,
        440,
        24,
        150,
        Y_LAYER_DETAIL_SURFACE,
        18,
        18
      ),
    []
  );

  // Merged Conformed Hazard-Striped Overlays for Lane A (10 alternating bumps) + Lane D (4 progressive humps)
  const hazardBumpsGeo = useMemo(() => {
    const patches: THREE.BufferGeometry[] = [];

    // Lane A: 10 Alternating Asymmetric Speed Bumps (exact coordinates from worldTerrain.ts)
    const spacingM = 7.6;
    const bumpLenM = 1.65;
    for (let idx = 0; idx < 10; idx++) {
      const centerZM = -38 + idx * spacingM + spacingM * 0.5;
      const isLeftBump = idx % 2 === 0;
      const minX = (isLeftBump ? -32.2 : -36.4) * S;
      const maxX = (isLeftBump ? -27.6 : -31.8) * S;
      const minZ = (centerZM - bumpLenM) * S;
      const maxZ = (centerZM + bumpLenM) * S;
      patches.push(
        buildConformedPatchGeometry(minX, maxX, minZ, maxZ, 12, 16, Y_LAYER_DETAIL_SURFACE + 0.03, 22, 22)
      );
    }

    // Lane D: 4 Progressive Full-Width Speed Humps
    const humps = [
      { z: -24, len: 1.5 },
      { z: -6, len: 1.75 },
      { z: 12, len: 2.0 },
      { z: 30, len: 2.35 },
    ];
    for (const hp of humps) {
      patches.push(
        buildConformedPatchGeometry(
          -780,
          -680,
          (hp.z - hp.len) * S,
          (hp.z + hp.len) * S,
          18,
          18,
          Y_LAYER_DETAIL_SURFACE + 0.03,
          24,
          24
        )
      );
    }

    return mergeSimpleGeometries(patches);
  }, []);

  useEffect(
    () => () => {
      concretePadGeo.dispose();
      cobbleStripGeo.dispose();
      hazardBumpsGeo.dispose();
    },
    [concretePadGeo, cobbleStripGeo, hazardBumpsGeo]
  );

  const isDark = timeOfDay !== 'day';

  return (
    <group>
      {/* Conformed Concrete Proving Ground Pad */}
      <mesh geometry={concretePadGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.concreteMap}
          bumpMap={textures.asphaltBump}
          bumpScale={0.14}
          vertexColors
          roughness={0.86}
          metalness={0.04}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Lane C: Belgian Pavé Cobblestone Strip */}
      <mesh geometry={cobbleStripGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.cobbleMap}
          bumpMap={textures.cobbleBump}
          bumpScale={0.55}
          roughness={0.84}
          metalness={0.05}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* Lane A (10 Asymmetric) & Lane D (4 Progressive) Hazard-Striped Speed Bumps */}
      <mesh geometry={hazardBumpsGeo} receiveShadow>
        <meshStandardMaterial
          map={textures.bumpHazardMap}
          bumpMap={textures.asphaltBump}
          bumpScale={0.18}
          roughness={0.76}
          metalness={0.06}
          polygonOffset
          polygonOffsetFactor={-3}
          polygonOffsetUnits={-3}
        />
      </mesh>

      {/* Painted Yellow-Black Lane Divider Lines separating Lanes A, B, C, D */}
      {[-266, -380, -520, -660, -790].map((lx) => (
        <mesh key={`susp-div-${lx}`} position={[lx, Y_LAYER_MARKING, 10]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.2, 920]} />
          <meshStandardMaterial
            map={textures.bumpHazardMap}
            roughness={0.8}
            polygonOffset
            polygonOffsetFactor={-4}
          />
        </mesh>
      ))}

      {/* Overhead Steel Gantry Arch at Z = -435 ("ASQI TEST POLİQONU") */}
      <group position={[-525, 0, -435]}>
        {/* Left & Right Steel Truss Support Towers (outside all 4 lanes!) */}
        {[-282, 282].map((gx) => (
          <group key={`gantry-leg-${gx}`} position={[gx, 0, 0]}>
            <mesh position={[0, 3.5, 0]} castShadow>
              <boxGeometry args={[12, 7, 12]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.85} metalness={0.05} />
            </mesh>
            <mesh position={[0, 32, 0]} castShadow>
              <boxGeometry args={[6.5, 58, 6.5]} />
              <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.68} />
            </mesh>
            {/* High-vis yellow/black base wrap */}
            <mesh position={[0, 12, 0]}>
              <boxGeometry args={[7.2, 10, 7.2]} />
              <meshStandardMaterial map={textures.bumpHazardMap} roughness={0.65} />
            </mesh>
          </group>
        ))}

        {/* Horizontal Steel Overhead Truss Beam (Clearance = 48 units = 4.8m!) */}
        <mesh position={[0, 56, 0]} castShadow>
          <boxGeometry args={[572, 7.5, 6.5]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.68} />
        </mesh>

        {/* Double-sided Overhead Signboard */}
        <mesh position={[0, 56, -3.6]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[430, 26]} />
          <meshStandardMaterial
            map={textures.gantrySignMap}
            emissiveMap={textures.gantrySignMap}
            emissive="#ffffff"
            emissiveIntensity={isDark ? 0.78 : 0.12}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 56, 3.6]}>
          <planeGeometry args={[430, 26]} />
          <meshStandardMaterial
            map={textures.gantrySignMap}
            emissiveMap={textures.gantrySignMap}
            emissive="#ffffff"
            emissiveIntensity={isDark ? 0.78 : 0.12}
            roughness={0.4}
          />
        </mesh>
      </group>
    </group>
  );
});

/**
 * +14% Hill Climb Ramp & Elevated +4.2m Bridge Plateau (X: +400..+600, Z: -320..+550)
 * - Conformed concrete deck
 * - Conformed concrete side parapet walls & steel top handrails along X = 398 & X = 602
 * - Yellow painted climb chevrons conformed to uphill ramp
 * - Steel support piers under bridge edges + entry gradient signboard
 */
const HillClimbRamp: React.FC<{ timeOfDay: TimeOfDayMode }> = React.memo(({ timeOfDay }) => {
  const textures = useMemo(() => getWorldTextures(), []);
  const stanchionRef = useRef<THREE.InstancedMesh>(null);
  const pierShaftRef = useRef<THREE.InstancedMesh>(null);
  const pierFootingRef = useRef<THREE.InstancedMesh>(null);

  const deckGeo = useMemo(
    () => buildConformedPatchGeometry(400, 600, -325, 555, 20, 120, Y_LAYER_MAIN_SURFACE, 50, 50),
    []
  );
  const rightParapetGeo = useMemo(() => buildRampParapetGeometry(397.6, 2.6), []);
  const leftParapetGeo = useMemo(() => buildRampParapetGeometry(602.4, 2.6), []);
  const rightRailGeo = useMemo(() => buildRampHandrailGeometry(397.6, 14.5), []);
  const leftRailGeo = useMemo(() => buildRampHandrailGeometry(602.4, 14.5), []);

  // Conformed yellow climb chevrons along the +14% uphill ramp (Z: -290..-40) & subtle descent markers
  const chevronGeo = useMemo(() => {
    const pieces: THREE.BufferGeometry[] = [];
    const buildChevron = (cz: number, pointingPlusZ: boolean) => {
      const dir = pointingPlusZ ? 1 : -1;
      // Left & right arms of each V chevron
      for (const side of [-1, 1]) {
        const seg = new THREE.BufferGeometry();
        const xInner = 500;
        const xOuter = 500 + side * 44;
        const zTip = cz + dir * 16;
        const zBase = cz - dir * 8;
        const w = 5.5;

        const pts: Array<[number, number]> = [
          [xInner, zTip],
          [xOuter, zBase],
          [xOuter, zBase - dir * w],
          [xInner, zTip - dir * w],
        ];
        const verts = new Float32Array(12);
        for (let i = 0; i < 4; i++) {
          const [px, pz] = pts[i];
          const py = evaluateTerrainPoint(px / S, pz / S).heightM * S + Y_LAYER_MARKING + 0.04;
          verts[i * 3] = px;
          verts[i * 3 + 1] = py;
          verts[i * 3 + 2] = pz;
        }
        const idx = side === 1 ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3];
        if (!pointingPlusZ) {
          idx.reverse();
        }
        seg.setAttribute('position', new THREE.BufferAttribute(verts, 3));
        seg.setIndex(idx);
        seg.computeVertexNormals();
        pieces.push(seg);
      }
    };

    for (let z = -275; z <= -55; z += 44) buildChevron(z, true);
    for (let z = 250; z <= 470; z += 55) buildChevron(z, true);
    return mergeSimpleGeometries(pieces);
  }, []);

  // Steel support columns under elevated edges (X = 395 & X = 605)
  const pierCoords = useMemo(() => {
    const zs = [-210, -135, -60, 15, 90, 165, 245, 330, 415];
    const items: Array<{ x: number; z: number; h: number }> = [];
    for (const z of zs) {
      const h = evaluateTerrainPoint(50, z / S).heightM * S;
      if (h > 4.5) {
        items.push({ x: 395, z, h });
        items.push({ x: 605, z, h });
      }
    }
    return items;
  }, []);

  // Vertical handrail stanchion posts along both parapets
  const stanchionCoords = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number }> = [];
    for (let z = -310; z <= 540; z += 32) {
      const h = evaluateTerrainPoint(50, z / S).heightM * S;
      items.push({ x: 397.6, y: h + 12.2, z });
      items.push({ x: 602.4, y: h + 12.2, z });
    }
    return items;
  }, []);

  const instGeos = useMemo(
    () => ({
      stanchion: new THREE.BoxGeometry(0.9, 4.5, 0.9),
      pierShaft: new THREE.BoxGeometry(4.4, 1.0, 4.4),
      pierFooting: new THREE.BoxGeometry(7.2, 3.0, 7.2),
      signPost: new THREE.CylinderGeometry(0.7, 0.7, 24, 8),
    }),
    []
  );

  const mats = useMemo(
    () => ({
      deck: new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        bumpMap: textures.asphaltBump,
        bumpScale: 0.14,
        roughness: 0.85,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      parapet: new THREE.MeshStandardMaterial({
        map: textures.concreteMap,
        color: '#cbd5e1',
        roughness: 0.82,
        metalness: 0.06,
      }),
      rail: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.78 }),
      stanchion: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.72 }),
      chevron: new THREE.MeshBasicMaterial({
        color: '#facc15',
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      pierShaft: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.48, metalness: 0.68 }),
      pierFooting: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.88, metalness: 0.05 }),
      signPost: new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.4, metalness: 0.75 }),
      signBack: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.4 }),
      signFace: new THREE.MeshStandardMaterial({
        map: textures.rampSignMap,
        emissiveMap: textures.rampSignMap,
        emissive: '#ffffff',
        emissiveIntensity: 0.1,
        roughness: 0.4,
      }),
    }),
    [textures]
  );

  const isDark = timeOfDay !== 'day';

  useEffect(() => {
    mats.signFace.emissiveIntensity = isDark ? 0.65 : 0.1;
  }, [mats, isDark]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    if (stanchionRef.current) {
      for (let i = 0; i < stanchionCoords.length; i++) {
        const p = stanchionCoords[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stanchionRef.current.setMatrixAt(i, dummy.matrix);
      }
      stanchionRef.current.instanceMatrix.needsUpdate = true;
      stanchionRef.current.computeBoundingSphere();
    }

    if (pierShaftRef.current && pierFootingRef.current) {
      for (let i = 0; i < pierCoords.length; i++) {
        const p = pierCoords[i];
        dummy.position.set(p.x, p.h * 0.5, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, p.h + 1, 1);
        dummy.updateMatrix();
        pierShaftRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 1.5, p.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pierFootingRef.current.setMatrixAt(i, dummy.matrix);
      }
      pierShaftRef.current.instanceMatrix.needsUpdate = true;
      pierShaftRef.current.computeBoundingSphere();
      pierFootingRef.current.instanceMatrix.needsUpdate = true;
      pierFootingRef.current.computeBoundingSphere();
    }
  }, [stanchionCoords, pierCoords]);

  useEffect(
    () => () => {
      deckGeo.dispose();
      rightParapetGeo.dispose();
      leftParapetGeo.dispose();
      rightRailGeo.dispose();
      leftRailGeo.dispose();
      chevronGeo.dispose();
      Object.values(instGeos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [deckGeo, rightParapetGeo, leftParapetGeo, rightRailGeo, leftRailGeo, chevronGeo, instGeos, mats]
  );

  return (
    <group>
      {/* Conformed Concrete Ramp & Plateau Deck */}
      <mesh geometry={deckGeo} material={mats.deck} receiveShadow />

      {/* Concrete Side Guard Walls / Bridge Parapets */}
      <mesh geometry={rightParapetGeo} material={mats.parapet} castShadow receiveShadow />
      <mesh geometry={leftParapetGeo} material={mats.parapet} castShadow receiveShadow />

      {/* Galvanized Tubular Bridge Safety Handrails */}
      <mesh geometry={rightRailGeo} material={mats.rail} />
      <mesh geometry={leftRailGeo} material={mats.rail} />

      {/* Instanced Handrail Stanchion Posts (54 -> 1 draw call) */}
      <instancedMesh
        ref={stanchionRef}
        args={[instGeos.stanchion, mats.stanchion, stanchionCoords.length]}
      />

      {/* Painted Yellow Climb Chevrons */}
      <mesh geometry={chevronGeo} material={mats.chevron} />

      {/* Instanced Steel Support Columns & Concrete Footings Under Elevated Bridge Edges (36 -> 2 draw calls) */}
      <instancedMesh
        ref={pierShaftRef}
        args={[instGeos.pierShaft, mats.pierShaft, pierCoords.length]}
        castShadow
      />
      <instancedMesh
        ref={pierFootingRef}
        args={[instGeos.pierFooting, mats.pierFooting, pierCoords.length]}
      />

      {/* Ramp Entry Signboard (+14% YOXUŞ RAMPASI) */}
      <group position={[382, 0, -342]}>
        <mesh position={[-8, 12, 0]} geometry={instGeos.signPost} material={mats.signPost} />
        <mesh position={[8, 12, 0]} geometry={instGeos.signPost} material={mats.signPost} />
        <mesh position={[0, 24, 0]} rotation={[0, Math.PI, 0]} material={mats.signBack} castShadow>
          <boxGeometry args={[28, 14, 1.2]} />
        </mesh>
        <mesh position={[0, 24, -0.7]} rotation={[0, Math.PI, 0]} material={mats.signFace}>
          <planeGeometry args={[26.5, 13]} />
        </mesh>
      </group>
    </group>
  );
});

/**
 * Skidpad, Wet Mirror & Frosted Ice Grip Arena (Center: (550, 0, -640))
 * + Instanced Bright Orange Slalom Cones around perimeter
 */
const SkidpadArena: React.FC = React.memo(() => {
  const textures = useMemo(() => getWorldTextures(), []);

  const coneBaseRef = useRef<THREE.InstancedMesh>(null);
  const coneBodyRef = useRef<THREE.InstancedMesh>(null);
  const coneCollarRef = useRef<THREE.InstancedMesh>(null);

  // Outer asphalt disc with world-scaled UVs
  const outerAsphaltGeo = useMemo(() => {
    const geo = new THREE.CircleGeometry(225, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / 45, pos.getZ(i) / 45);
    }
    return geo;
  }, []);

  const iceDiscGeo = useMemo(() => {
    const geo = new THREE.CircleGeometry(85, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / 55, pos.getZ(i) / 55);
    }
    return geo;
  }, []);

  // 26 bright orange slalom cones around the skidpad perimeter (leaving clean drive-in gaps on North & West)
  const conePositions = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const count = 32;
    const r = 229;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const deg = (a * 180) / Math.PI;
      // Leave clean entrance gates toward the South Connector (-X, +Z) and North Ramp approach (+Z)
      if ((deg > 72 && deg < 116) || (deg > 162 && deg < 206)) continue;
      pts.push([SKIDPAD_CX + Math.cos(a) * r, SKIDPAD_CZ + Math.sin(a) * r]);
    }
    return pts;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < conePositions.length; i++) {
      const [x, z] = conePositions[i];
      if (coneBaseRef.current) {
        dummy.position.set(x, 0.35, z);
        dummy.rotation.set(0, i * 0.4, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneBaseRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (coneBodyRef.current) {
        dummy.position.set(x, 3.85, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneBodyRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (coneCollarRef.current) {
        dummy.position.set(x, 4.9, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coneCollarRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (coneBaseRef.current) coneBaseRef.current.instanceMatrix.needsUpdate = true;
    if (coneBodyRef.current) coneBodyRef.current.instanceMatrix.needsUpdate = true;
    if (coneCollarRef.current) coneCollarRef.current.instanceMatrix.needsUpdate = true;
  }, [conePositions]);

  useEffect(
    () => () => {
      outerAsphaltGeo.dispose();
      iceDiscGeo.dispose();
    },
    [outerAsphaltGeo, iceDiscGeo]
  );

  return (
    <group>
      {/* Outer Asphalt Drift Ring */}
      <mesh geometry={outerAsphaltGeo} position={[SKIDPAD_CX, Y_LAYER_MAIN_SURFACE, SKIDPAD_CZ]} receiveShadow>
        <meshStandardMaterial
          map={textures.asphaltMap}
          bumpMap={textures.asphaltBump}
          bumpScale={0.22}
          roughness={0.86}
          metalness={0.04}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Glossy Reflective Dark Wet-Mirror Ring (r = 85..155) */}
      <mesh
        position={[SKIDPAD_CX, Y_LAYER_DETAIL_SURFACE, SKIDPAD_CZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <ringGeometry args={[85, 155, 72]} />
        <meshStandardMaterial
          color="#0f1e30"
          bumpMap={textures.asphaltBump}
          bumpScale={0.04}
          roughness={0.08}
          metalness={0.65}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>

      {/* Frosted Crystalline Ice / Snow Inner Disc (r = 0..85) */}
      <mesh geometry={iceDiscGeo} position={[SKIDPAD_CX, Y_LAYER_DETAIL_SURFACE + 0.03, SKIDPAD_CZ]} receiveShadow>
        <meshStandardMaterial
          map={textures.iceMap}
          color="#dbeafe"
          roughness={0.25}
          metalness={0.12}
          polygonOffset
          polygonOffsetFactor={-3}
          polygonOffsetUnits={-3}
        />
      </mesh>

      {/* Crisp Concentric White Calibration Rings */}
      {[85.5, 155.5, 221].map((rad) => (
        <mesh
          key={`skid-ring-${rad}`}
          position={[SKIDPAD_CX, Y_LAYER_MARKING, SKIDPAD_CZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[rad - 1.1, rad + 1.1, 72]} />
          <meshBasicMaterial color="#f1f5f9" polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      ))}

      {/* Instanced Bright Orange Slalom Cones */}
      <instancedMesh ref={coneBaseRef} args={[undefined, undefined, conePositions.length]}>
        <boxGeometry args={[4.4, 0.7, 4.4]} />
        <meshStandardMaterial color="#18181b" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={coneBodyRef} args={[undefined, undefined, conePositions.length]} castShadow>
        <coneGeometry args={[1.85, 7.0, 12]} />
        <meshStandardMaterial color="#f97316" roughness={0.42} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={coneCollarRef} args={[undefined, undefined, conePositions.length]}>
        <cylinderGeometry args={[0.72, 1.08, 1.55, 12]} />
        <meshStandardMaterial color="#ffffff" emissive="#f8fafc" emissiveIntensity={0.25} roughness={0.25} />
      </instancedMesh>
    </group>
  );
});

/**
 * Perimeter Safety Barriers (±1015 units) — Concrete Jersey Base + Armco Steel W-Beam + Red/White Reflective Posts
 * All rendered via 3 InstancedMeshes!
 */
const PerimeterBarriers: React.FC = React.memo(() => {
  const baseRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);

  const segments = useMemo(() => {
    const items: Array<{ x: number; z: number; rotY: number; isRed: boolean }> = [];
    const segLen = 40.6; // 50 segments * 40.6 = 2030 = exact span from -1015..+1015!
    const countPerSide = 50;
    const start = -BARRIER_LIMIT + segLen * 0.5;

    for (let i = 0; i < countPerSide; i++) {
      const pos = start + i * segLen;
      const isRed = i % 2 === 0;
      // North wall (+Z = +1015)
      items.push({ x: pos, z: BARRIER_LIMIT, rotY: 0, isRed });
      // South wall (-Z = -1015)
      items.push({ x: pos, z: -BARRIER_LIMIT, rotY: Math.PI, isRed: !isRed });
      // West wall (+X = +1015)
      items.push({ x: BARRIER_LIMIT, z: pos, rotY: Math.PI * 0.5, isRed });
      // East wall (-X = -1015)
      items.push({ x: -BARRIER_LIMIT, z: pos, rotY: -Math.PI * 0.5, isRed: !isRed });
    }
    return items;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const red = new THREE.Color('#dc2626');
    const white = new THREE.Color('#f8fafc');

    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (baseRef.current) {
        dummy.position.set(s.x, 4.2, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        baseRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (railRef.current) {
        dummy.position.set(s.x, 9.6, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (postRef.current) {
        dummy.position.set(s.x, 12.2, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postRef.current.setMatrixAt(i, dummy.matrix);
        postRef.current.setColorAt(i, s.isRed ? red : white);
      }
    }
    if (baseRef.current) baseRef.current.instanceMatrix.needsUpdate = true;
    if (railRef.current) railRef.current.instanceMatrix.needsUpdate = true;
    if (postRef.current) {
      postRef.current.instanceMatrix.needsUpdate = true;
      if (postRef.current.instanceColor) postRef.current.instanceColor.needsUpdate = true;
    }
  }, [segments]);

  return (
    <group>
      {/* Concrete Jersey Barrier Bases */}
      <instancedMesh ref={baseRef} args={[undefined, undefined, segments.length]} receiveShadow>
        <boxGeometry args={[40.4, 8.4, 5.2]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.86} metalness={0.05} />
      </instancedMesh>
      {/* Galvanized Steel Armco W-Beam Guardrails */}
      <instancedMesh ref={railRef} args={[undefined, undefined, segments.length]}>
        <boxGeometry args={[40.6, 2.8, 3.2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.38} metalness={0.72} />
      </instancedMesh>
      {/* Alternating Red & White Reflective Safety Marker Posts */}
      <instancedMesh ref={postRef} args={[undefined, undefined, segments.length]}>
        <boxGeometry args={[4.5, 2.6, 2.0]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} metalness={0.12} />
      </instancedMesh>
    </group>
  );
});

/**
 * ~144 Instanced Stylized Mediterranean Pine & Cypress Trees (Zero Road/Zone Overlap!)
 */
const InstancedMediterraneanTrees: React.FC = React.memo(() => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowerCanopyRef = useRef<THREE.InstancedMesh>(null);
  const upperCanopyRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => {
    const rng = seededRand(202699);
    const placed: Array<{
      x: number;
      z: number;
      scale: number;
      isCypress: boolean;
      rotY: number;
      shade: number;
    }> = [];

    const isSafeInfieldGrass = (x: number, z: number): boolean => {
      // Strictly exclude all paved zones, obstacles, and safety margins
      if (Math.abs(x) > 955 || Math.abs(z) > 955) return false;
      if (Math.abs(x) < 285 && Math.abs(z) < 305) return false; // Center Paddock & Garage
      if (x > -845 && x < -195 && z > -615 && z < 635) return false; // Suspension Zone
      if (x > 305 && x < 695 && z > -400 && z < 615) return false; // Hill Climb Ramp
      if (Math.hypot(x - SKIDPAD_CX, z - SKIDPAD_CZ) < 290) return false; // Skidpad Arena

      // Verify a 3x3 neighborhood (±7.5m) is 100% flat grass
      for (const dx of [-75, 0, 75]) {
        for (const dz of [-75, 0, 75]) {
          const sample = evaluateTerrainPoint((x + dx) / S, (z + dz) / S);
          if (sample.surface !== 'grass' || Math.abs(sample.heightM) > 0.015) {
            return false;
          }
        }
      }
      return true;
    };

    const tooCloseToOther = (x: number, z: number, minDist: number): boolean => {
      for (const t of placed) {
        if (Math.hypot(t.x - x, t.z - z) < minDist) return true;
      }
      return false;
    };

    // 1. ~118 lush pines & cypresses framing the outer perimeter forest (outside ±1055 up to ±1370)
    let attempts = 0;
    while (placed.length < 118 && attempts < 2200) {
      attempts++;
      const x = (rng() * 2 - 1) * 1365;
      const z = (rng() * 2 - 1) * 1365;
      const maxAbs = Math.max(Math.abs(x), Math.abs(z));
      if (maxAbs < 1058 || maxAbs > 1360) continue;
      if (tooCloseToOther(x, z, 52)) continue;
      placed.push({
        x,
        z,
        scale: 0.78 + rng() * 0.72,
        isCypress: rng() < 0.42,
        rotY: rng() * Math.PI * 2,
        shade: 0.8 + rng() * 0.36,
      });
    }

    // 2. ~26 scenic infield trees tucked strictly into verified grassy pockets
    let infieldAttempts = 0;
    while (placed.length < 144 && infieldAttempts < 1800) {
      infieldAttempts++;
      const x = (rng() * 2 - 1) * 920;
      const z = (rng() * 2 - 1) * 920;
      if (!isSafeInfieldGrass(x, z)) continue;
      if (tooCloseToOther(x, z, 56)) continue;
      placed.push({
        x,
        z,
        scale: 0.72 + rng() * 0.52,
        isCypress: rng() < 0.5,
        rotY: rng() * Math.PI * 2,
        shade: 0.84 + rng() * 0.3,
      });
    }

    return placed;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const pineCol = new THREE.Color('#2d4a2b');
    const cypressCol = new THREE.Color('#1f3b26');
    const upperTint = new THREE.Color('#3a5c32');
    const tmp = new THREE.Color();

    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const trunkH = (t.isCypress ? 26 : 36) * t.scale;
      const trunkR = (t.isCypress ? 2.2 : 3.2) * t.scale;

      if (trunkRef.current) {
        dummy.position.set(t.x, trunkH * 0.5, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(trunkR, trunkH, trunkR);
        dummy.updateMatrix();
        trunkRef.current.setMatrixAt(i, dummy.matrix);
      }

      if (lowerCanopyRef.current) {
        if (t.isCypress) {
          dummy.position.set(t.x, 48 * t.scale, t.z);
          dummy.rotation.set(0, t.rotY, 0);
          dummy.scale.set(12 * t.scale, 62 * t.scale, 12 * t.scale);
        } else {
          dummy.position.set(t.x, 54 * t.scale, t.z);
          dummy.rotation.set(0, t.rotY, 0);
          dummy.scale.set(27 * t.scale, 46 * t.scale, 27 * t.scale);
        }
        dummy.updateMatrix();
        lowerCanopyRef.current.setMatrixAt(i, dummy.matrix);
        tmp.copy(t.isCypress ? cypressCol : pineCol).multiplyScalar(t.shade);
        lowerCanopyRef.current.setColorAt(i, tmp);
      }

      if (upperCanopyRef.current) {
        if (t.isCypress) {
          dummy.position.set(t.x, 82 * t.scale, t.z);
          dummy.rotation.set(0, t.rotY + 0.5, 0);
          dummy.scale.set(7.5 * t.scale, 38 * t.scale, 7.5 * t.scale);
        } else {
          dummy.position.set(t.x, 82 * t.scale, t.z);
          dummy.rotation.set(0, t.rotY + 0.7, 0);
          dummy.scale.set(19 * t.scale, 36 * t.scale, 19 * t.scale);
        }
        dummy.updateMatrix();
        upperCanopyRef.current.setMatrixAt(i, dummy.matrix);
        tmp.copy(t.isCypress ? cypressCol : upperTint).multiplyScalar(t.shade);
        upperCanopyRef.current.setColorAt(i, tmp);
      }
    }

    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (lowerCanopyRef.current) {
      lowerCanopyRef.current.instanceMatrix.needsUpdate = true;
      if (lowerCanopyRef.current.instanceColor) lowerCanopyRef.current.instanceColor.needsUpdate = true;
    }
    if (upperCanopyRef.current) {
      upperCanopyRef.current.instanceMatrix.needsUpdate = true;
      if (upperCanopyRef.current.instanceColor) upperCanopyRef.current.instanceColor.needsUpdate = true;
    }
  }, [trees]);

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.7, 1.0, 1.0, 6]} />
        <meshStandardMaterial color="#4e3b2b" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={lowerCanopyRef} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[1.0, 1.0, 7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.88} metalness={0.02} />
      </instancedMesh>
      <instancedMesh ref={upperCanopyRef} args={[undefined, undefined, trees.length]}>
        <coneGeometry args={[1.0, 1.0, 7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.86} metalness={0.02} />
      </instancedMesh>
    </group>
  );
});

/**
 * 24 Instanced Proving-Ground Streetlamp Poles + Strategic Night Lighting Pools
 */
const ProvingGroundStreetlamps: React.FC<{
  timeOfDay: TimeOfDayMode;
  graphicsQuality: GraphicsQuality;
}> = React.memo(({ timeOfDay, graphicsQuality }) => {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const housingRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  const lamps = useMemo<Array<{ x: number; z: number; rotY: number }>>(
    () => [
      // 5 along East / Back Straight outer shoulder (pointing +X toward track)
      { x: -986, z: -600, rotY: Math.PI * 0.5 },
      { x: -986, z: -300, rotY: Math.PI * 0.5 },
      { x: -986, z: 0, rotY: Math.PI * 0.5 },
      { x: -986, z: 300, rotY: Math.PI * 0.5 },
      { x: -986, z: 600, rotY: Math.PI * 0.5 },
      // 4 along North Straight outer shoulder (pointing -Z)
      { x: -450, z: 986, rotY: Math.PI },
      { x: -150, z: 986, rotY: Math.PI },
      { x: 150, z: 986, rotY: Math.PI },
      { x: 450, z: 986, rotY: Math.PI },
      // 4 along South Straight outer shoulder (pointing +Z)
      { x: -450, z: -986, rotY: 0 },
      { x: -150, z: -986, rotY: 0 },
      { x: 150, z: -986, rotY: 0 },
      { x: 450, z: -986, rotY: 0 },
      // 4 along West Straight outer shoulder (pointing -X)
      { x: 986, z: -450, rotY: -Math.PI * 0.5 },
      { x: 986, z: -150, rotY: -Math.PI * 0.5 },
      { x: 986, z: 150, rotY: -Math.PI * 0.5 },
      { x: 986, z: 450, rotY: -Math.PI * 0.5 },
      // 4 at Center Toyota Paddock corners
      { x: -236, z: 236, rotY: Math.PI * 0.75 },
      { x: 236, z: 236, rotY: -Math.PI * 0.75 },
      { x: -236, z: -254, rotY: Math.PI * 0.25 },
      { x: 236, z: -254, rotY: -Math.PI * 0.25 },
      // 3 framing Suspension Zone, Hill Ramp & Skidpad
      { x: -236, z: 520, rotY: -Math.PI * 0.5 },
      { x: 355, z: -360, rotY: Math.PI * 0.25 },
      { x: 306, z: -745, rotY: Math.PI * 0.35 },
    ],
    []
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const poleH = 74;
    const armLen = 16;

    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      const sinR = Math.sin(l.rotY);
      const cosR = Math.cos(l.rotY);

      if (poleRef.current) {
        dummy.position.set(l.x, poleH * 0.5, l.z);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (armRef.current) {
        dummy.position.set(l.x + sinR * (armLen * 0.5), poleH - 1.5, l.z + cosR * (armLen * 0.5));
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        armRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (housingRef.current) {
        dummy.position.set(l.x + sinR * armLen, poleH - 2.2, l.z + cosR * armLen);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        housingRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (bulbRef.current) {
        dummy.position.set(l.x + sinR * armLen, poleH - 3.3, l.z + cosR * armLen);
        dummy.rotation.set(0, l.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bulbRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (poleRef.current) poleRef.current.instanceMatrix.needsUpdate = true;
    if (armRef.current) armRef.current.instanceMatrix.needsUpdate = true;
    if (housingRef.current) housingRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) bulbRef.current.instanceMatrix.needsUpdate = true;
  }, [lamps]);

  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';
  const emissiveIntensity = isNight ? 4.2 : isSunset ? 2.1 : 0.15;
  const lampColor = isSunset ? '#fde68a' : '#fef3c7';

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.9, 1.85, 74, 8]} />
        <meshStandardMaterial color="#64748b" roughness={0.42} metalness={0.75} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[1.3, 1.3, 16]} />
        <meshStandardMaterial color="#64748b" roughness={0.42} metalness={0.75} />
      </instancedMesh>
      <instancedMesh ref={housingRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[5.5, 1.8, 9.5]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.65} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[4.4, 0.7, 7.6]} />
        <meshStandardMaterial
          color={lampColor}
          emissive={lampColor}
          emissiveIntensity={emissiveIntensity}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 4 Strategic Night Lighting Pools (physically tuned for Three.js r169; disabled on 'performance' tier) */}
      {isNight && graphicsQuality !== 'performance' && (
        <>
          {/* Garage Bay / Paddock Forecourt */}
          <pointLight position={[0, 74, 40]} color="#fef3c7" intensity={32} distance={420} decay={0.65} />
          {/* Suspension Arena Entrance */}
          <pointLight position={[-525, 76, -380]} color="#e0f2fe" intensity={32} distance={420} decay={0.65} />
          {/* Hill Ramp Crest */}
          <pointLight position={[500, 108, 90]} color="#fde68a" intensity={32} distance={420} decay={0.65} />
          {/* Skidpad Center */}
          <pointLight position={[SKIDPAD_CX, 76, SKIDPAD_CZ]} color="#bae6fd" intensity={32} distance={420} decay={0.65} />
        </>
      )}
    </group>
  );
});

/**
 * Back Straight Distance Marker Boards (0m, 50m, 100m, 150m along X = -88m straight)
 * + Painted Start/Finish Checkered Line
 */
const BackStraightMarkers: React.FC<{ timeOfDay: TimeOfDayMode }> = React.memo(({ timeOfDay }) => {
  const textures = useMemo(() => getWorldTextures(), []);
  const isDark = timeOfDay !== 'day';

  const boards: Array<{ label: DistanceBoardKey; z: number }> = useMemo(
    () => [
      { label: '0m', z: -750 },
      { label: '50m', z: -250 },
      { label: '100m', z: 250 },
      { label: '150m', z: 750 },
    ],
    []
  );

  return (
    <group>
      {/* Crisp Start Line painted across the Back Straight at Z = -750 (aligned radially to corner exit) */}
      <group position={[-845.2, Y_LAYER_MARKING, -750]} rotation={[0, -Math.PI / 6, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[126, 6.5]} />
          <meshBasicMaterial color="#f8fafc" polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      </group>
      <mesh position={[-880, Y_LAYER_MARKING, 250]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[126, 4.0]} />
        <meshBasicMaterial color="#facc15" polygonOffset polygonOffsetFactor={-4} />
      </mesh>

      {/* Distance Boards at X = -975 (cleanly outside -956 kerb & inside -1015 barrier) */}
      {boards.map((b) => (
        <group key={`dist-${b.label}`} position={[-975, 0, b.z]}>
          <mesh position={[-6, 11, 0]}>
            <cylinderGeometry args={[0.65, 0.65, 22, 8]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.75} />
          </mesh>
          <mesh position={[6, 11, 0]}>
            <cylinderGeometry args={[0.65, 0.65, 22, 8]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.75} />
          </mesh>
          <mesh position={[0, 22, 0]} castShadow>
            <boxGeometry args={[19, 19, 1.4]} />
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.4} />
          </mesh>
          {/* South-facing side (read when accelerating +Z from 0m -> 150m) */}
          <mesh position={[0, 22, -0.8]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[18, 18]} />
            <meshStandardMaterial
              map={textures.distanceBoardMaps[b.label]}
              emissiveMap={textures.distanceBoardMaps[b.label]}
              emissive="#ffffff"
              emissiveIntensity={isDark ? 0.72 : 0.1}
              roughness={0.4}
            />
          </mesh>
          {/* North-facing side (read when running reverse direction) */}
          <mesh position={[0, 22, 0.8]}>
            <planeGeometry args={[18, 18]} />
            <meshStandardMaterial
              map={textures.distanceBoardMaps[b.label]}
              emissiveMap={textures.distanceBoardMaps[b.label]}
              emissive="#ffffff"
              emissiveIntensity={isDark ? 0.72 : 0.1}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
});

/**
 * Main Flagship Open-World Proving Ground Environment for Toyota Avensis T25 2.2 D-CAT Simulator.
 * 100% aligned to worldTerrain.ts analytical physics (1.0 m = 10.0 Three.js units, Y = 0.0 ground).
 */
export const ProvingGroundWorld: React.FC<ProvingGroundWorldProps> = React.memo(
  ({ timeOfDay, graphicsQuality }) => {
    const textures = useMemo(() => getWorldTextures(), []);

    // 1. Continuous High-Resolution Terrain Mesh (PlaneGeometry(2200, 2200, 220, 220))
    //    Every single vertex is displaced directly by evaluateTerrainPoint(x / 10, z / 10)!
    const terrainGeo = useMemo(() => {
      const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 220, 220);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position as THREE.BufferAttribute;
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);

      const cGrassLush = new THREE.Color('#c6d9b4');
      const cGrassDry = new THREE.Color('#dfd7a8');
      const cGrassShade = new THREE.Color('#8ea87c');
      const cAsphalt = new THREE.Color('#4a505a');
      const cConcrete = new THREE.Color('#b6bcc4');
      const cBump = new THREE.Color('#e8be3a');
      const cCobble = new THREE.Color('#9e988d');
      const cKerbRed = new THREE.Color('#d63636');
      const cKerbWhite = new THREE.Color('#eef2f6');
      const cWet = new THREE.Color('#2c3d52');
      const cIce = new THREE.Color('#d8ecff');
      const tmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const xM = vx / S;
        const zM = vz / S;
        const sample = evaluateTerrainPoint(xM, zM);

        pos.setY(i, sample.heightM * S);
        uv.setXY(i, vx / 55, vz / 55);

        switch (sample.surface) {
          case 'asphalt':
            tmp.copy(cAsphalt);
            break;
          case 'concrete':
            tmp.copy(cConcrete);
            break;
          case 'bump': {
            tmp.copy(cBump);
            // Subtle crest highlight & trough shadow on bumps/moguls
            const crest = Math.max(-0.22, Math.min(0.22, sample.heightM * 1.1));
            tmp.offsetHSL(0, 0, crest * 0.25);
            break;
          }
          case 'cobble':
            tmp.copy(cCobble);
            break;
          case 'kerb': {
            const stripe = Math.floor((xM + zM) * 0.55) % 2 === 0;
            tmp.copy(stripe ? cKerbRed : cKerbWhite);
            break;
          }
          case 'wet_pad':
            tmp.copy(cWet);
            break;
          case 'ice_pad':
            tmp.copy(cIce);
            break;
          case 'grass':
          default: {
            // Smooth multi-frequency meadow variation so grass never looks flat or neon
            const waveA = 0.5 + 0.5 * Math.sin(xM * 0.055 + Math.cos(zM * 0.048) * 1.7);
            const waveB = 0.5 + 0.5 * Math.cos(zM * 0.072 - xM * 0.038);
            tmp.copy(cGrassLush).lerp(cGrassDry, waveA * 0.42).lerp(cGrassShade, waveB * 0.32);
            // Subtle darkening on sloped hill-ramp embankments for natural relief
            if (sample.heightM > 0.05) {
              tmp.multiplyScalar(0.88 + Math.min(0.18, sample.heightM * 0.035));
            }
            break;
          }
        }

        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      return geo;
    }, []);

    // 2. Perimeter Asphalt Circuit, Apex Kerbs & Track Edge Markings
    const circuitGeos = useMemo(() => {
      const loop = buildCircuitCenterlineSamples();
      const asphalt = buildCircuitRibbonGeometry(loop, -65, 65, Y_LAYER_MAIN_SURFACE, 48, 48, false);
      const outerKerb = buildCircuitRibbonGeometry(loop, 65, 76, Y_LAYER_DETAIL_SURFACE, 11, 24, true);
      const innerKerb = buildCircuitRibbonGeometry(loop, -76, -65, Y_LAYER_DETAIL_SURFACE, 11, 24, true);
      const outerWhiteLine = buildCircuitRibbonGeometry(loop, 60.5, 63.0, Y_LAYER_MARKING, 2.5, 40, false);
      const innerWhiteLine = buildCircuitRibbonGeometry(loop, -63.0, -60.5, Y_LAYER_MARKING, 2.5, 40, false);

      // Dashed yellow centerline along the circuit
      const dashes: THREE.BufferGeometry[] = [];
      for (let i = 0; i < loop.length - 1; i++) {
        const p0 = loop[i];
        const p1 = loop[i + 1];
        if (Math.floor(p0.s / 38) % 2 !== 0) continue;
        const hw = 1.1;
        const v = new Float32Array([
          p0.x - p0.nx * hw, Y_LAYER_MARKING, p0.z - p0.nz * hw,
          p0.x + p0.nx * hw, Y_LAYER_MARKING, p0.z + p0.nz * hw,
          p1.x - p1.nx * hw, Y_LAYER_MARKING, p1.z - p1.nz * hw,
          p1.x + p1.nx * hw, Y_LAYER_MARKING, p1.z + p1.nz * hw,
        ]);
        const seg = new THREE.BufferGeometry();
        seg.setAttribute('position', new THREE.BufferAttribute(v, 3));
        seg.setIndex([0, 2, 1, 1, 2, 3]);
        seg.computeVertexNormals();
        dashes.push(seg);
      }
      const centerDashes = mergeSimpleGeometries(dashes);

      return { asphalt, outerKerb, innerKerb, outerWhiteLine, innerWhiteLine, centerDashes };
    }, []);

    // 3. Connector Asphalt Roads (split cleanly around the Hill Climb Ramp & Paddock)
    const connectorsGeo = useMemo(() => {
      const makeRoad = (minX: number, maxX: number, minZ: number, maxZ: number, alongZ: boolean) => {
        const w = maxX - minX;
        const l = maxZ - minZ;
        const geo = new THREE.PlaneGeometry(w, l, 1, 1);
        geo.rotateX(-Math.PI / 2);
        geo.translate((minX + maxX) * 0.5, Y_LAYER_CONNECTOR, (minZ + maxZ) * 0.5);
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          if (alongZ) {
            uv.setXY(i, x / 45, z / 45);
          } else {
            uv.setXY(i, z / 45, x / 45);
          }
        }
        return geo;
      };

      return mergeSimpleGeometries([
        // NS Connector (South & North of Center Paddock)
        makeRoad(-60, 60, -815, -240, true),
        makeRoad(-60, 60, 220, 815, true),
        // EW Connector (skipping Suspension Proving Ground X: -800..-250 & Hill Ramp X: +360..+640)
        makeRoad(-815, -800, -60, 60, false),
        makeRoad(-250, -220, -60, 60, false),
        makeRoad(220, 360, -60, 60, false),
        makeRoad(640, 815, -60, 60, false),
        // South Connector (Z: -635..-525, cleanly outside Suspension Pad Z >= -560 & Skidpad X: 355..755)
        makeRoad(-815, -800, -635, -525, false),
        makeRoad(-800, -250, -635, -560, false),
        makeRoad(-250, 355, -635, -525, false),
        makeRoad(755, 815, -635, -525, false),
        // North Connector (Z: +565..+675, cleanly outside Suspension Pad Z <= +580 & Hill Ramp Z <= +560)
        makeRoad(-815, -800, 565, 675, false),
        makeRoad(-800, -250, 580, 675, false),
        makeRoad(-250, 815, 565, 675, false),
      ]);
    }, []);

    // 4. Center Toyota Service Paddock Concrete Pad (X: -220..+220, Z: -240..+220)
    const paddockGeo = useMemo(() => {
      const geo = new THREE.PlaneGeometry(440, 460, 1, 1);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, Y_LAYER_MAIN_SURFACE, -10);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + 220) / 50, (pos.getZ(i) + 240) / 50);
      }
      return geo;
    }, []);

    // 5. Connector Road Dashed Centerlines
    const connectorLinesGeo = useMemo(() => {
      const dashes: THREE.BufferGeometry[] = [];
      const addDash = (x: number, z: number, w: number, l: number) => {
        const g = new THREE.PlaneGeometry(w, l, 1, 1);
        g.rotateX(-Math.PI / 2);
        g.translate(x, Y_LAYER_MARKING - 0.03, z);
        dashes.push(g);
      };
      // NS Connector
      for (let z = -785; z <= -270; z += 44) addDash(0, z, 1.8, 22);
      for (let z = 250; z <= 785; z += 44) addDash(0, z, 1.8, 22);
      // EW Connector
      for (let x = 250; x <= 335; x += 44) addDash(x, 0, 22, 1.8);
      for (let x = 670; x <= 785; x += 44) addDash(x, 0, 22, 1.8);
      // North Connector
      for (let x = -780; x <= 780; x += 48) addDash(x, 620, 22, 1.8);
      // South Connector
      for (let x = -780; x <= 320; x += 48) addDash(x, -580, 22, 1.8);
      return mergeSimpleGeometries(dashes);
    }, []);

    const worldMats = useMemo(
      () => ({
        terrain: new THREE.MeshStandardMaterial({
          map: textures.grassMap,
          bumpMap: textures.asphaltBump,
          bumpScale: 0.26,
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.02,
        }),
        connectors: new THREE.MeshStandardMaterial({
          map: textures.asphaltMap,
          bumpMap: textures.asphaltBump,
          bumpScale: 0.22,
          roughness: 0.86,
          metalness: 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
        circuitAsphalt: new THREE.MeshStandardMaterial({
          map: textures.asphaltMap,
          bumpMap: textures.asphaltBump,
          bumpScale: 0.24,
          roughness: 0.85,
          metalness: 0.05,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        kerb: new THREE.MeshStandardMaterial({
          map: textures.kerbMap,
          bumpMap: textures.asphaltBump,
          bumpScale: 0.2,
          roughness: 0.78,
          metalness: 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
        whiteLine: new THREE.MeshBasicMaterial({
          color: '#e2e8f0',
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
        yellowLine: new THREE.MeshBasicMaterial({
          color: '#facc15',
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
        paddock: new THREE.MeshStandardMaterial({
          map: textures.concreteMap,
          bumpMap: textures.asphaltBump,
          bumpScale: 0.12,
          roughness: 0.86,
          metalness: 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      }),
      [textures]
    );

    useEffect(
      () => () => {
        terrainGeo.dispose();
        circuitGeos.asphalt.dispose();
        circuitGeos.outerKerb.dispose();
        circuitGeos.innerKerb.dispose();
        circuitGeos.outerWhiteLine.dispose();
        circuitGeos.innerWhiteLine.dispose();
        circuitGeos.centerDashes.dispose();
        connectorsGeo.dispose();
        paddockGeo.dispose();
        connectorLinesGeo.dispose();
        Object.values(worldMats).forEach((m) => m.dispose());
      },
      [terrainGeo, circuitGeos, connectorsGeo, paddockGeo, connectorLinesGeo, worldMats]
    );

    return (
      <group name="proving-ground-world">
        {/* Dynamic Procedural Sky Dome & Distant Alpine/Caucasus Horizon */}
        <SkyDome timeOfDay={timeOfDay} />
        <DistantMountains timeOfDay={timeOfDay} />

        {/* 1. Continuous High-Resolution Terrain Mesh (1:1 exact match to 4-wheel suspension physics!) */}
        <mesh geometry={terrainGeo} material={worldMats.terrain} receiveShadow />

        {/* 2. Connector Asphalt Avenues */}
        <mesh geometry={connectorsGeo} material={worldMats.connectors} receiveShadow />

        {/* 3. Perimeter Asphalt Racing Circuit */}
        <mesh geometry={circuitGeos.asphalt} material={worldMats.circuitAsphalt} receiveShadow />

        {/* Crisp FIA Red & White Apex Kerbs (Inner & Outer) */}
        <mesh geometry={circuitGeos.outerKerb} material={worldMats.kerb} receiveShadow />
        <mesh geometry={circuitGeos.innerKerb} material={worldMats.kerb} receiveShadow />

        {/* Track Edge White Lines & Dashed Yellow Centerlines */}
        <mesh geometry={circuitGeos.outerWhiteLine} material={worldMats.whiteLine} />
        <mesh geometry={circuitGeos.innerWhiteLine} material={worldMats.whiteLine} />
        <mesh geometry={circuitGeos.centerDashes} material={worldMats.yellowLine} />
        <mesh geometry={connectorLinesGeo} material={worldMats.whiteLine} />

        {/* Center Concrete Paddock Pad */}
        <mesh geometry={paddockGeo} material={worldMats.paddock} receiveShadow />

        {/* 4. Back Straight Distance Boards (0m, 50m, 100m, 150m) */}
        <BackStraightMarkers timeOfDay={timeOfDay} />

        {/* 5. BeamNG Suspension Proving Ground Zone (Lanes A, B, C, D + Overhead Gantry Arch) */}
        <SuspensionProvingZone timeOfDay={timeOfDay} />

        {/* 6. +14% Hill Climb Ramp & Elevated +4.2m Bridge Plateau */}
        <HillClimbRamp timeOfDay={timeOfDay} />

        {/* 7. Skidpad Wet Mirror & Frosted Ice Grip Arena + Instanced Slalom Cones */}
        <SkidpadArena />

        {/* 8. Toyota Avensis 2.2 D-CAT Steel-Framed Service Garage */}
        <ToyotaServiceGarage timeOfDay={timeOfDay} graphicsQuality={graphicsQuality} />

        {/* 9. Continuous Perimeter Safety Barriers (±1015 units) */}
        <PerimeterBarriers />

        {/* 10. High-FPS Instanced Scenery (~144 Mediterranean Trees & 24 Proving-Ground Streetlamps) */}
        <InstancedMediterraneanTrees />
        <ProvingGroundStreetlamps timeOfDay={timeOfDay} graphicsQuality={graphicsQuality} />
      </group>
    );
  }
);
