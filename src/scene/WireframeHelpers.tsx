import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { computePartExplodeOffset, PARTS_BY_ID } from '../data/partsManifest';

interface PartVisualContextValue {
  dimmed: boolean;
  hovered: boolean;
}

const PartVisualContext = createContext<PartVisualContextValue>({
  dimmed: false,
  hovered: false,
});

interface WireMeshProps {
  geometry: THREE.BufferGeometry;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  edgeOpacity?: number;
  faultLevel?: number;
  verifiedHealthy?: boolean;
  selected?: boolean;
  xrayMode?: boolean;
  clippingPlanes?: THREE.Plane[];
  thresholdAngle?: number;
  tempC?: number;
  /** Optional realistic PBR override for Studio Solid Mode (!xrayMode): metalness, roughness, or keepTranslucent for fluid tanks */
  metalness?: number;
  roughness?: number;
  keepTranslucent?: boolean;
}

const FAULT_COLOR = new THREE.Color('#ff2e4c');
const HEALTHY_COLOR = new THREE.Color('#22c55e');
const SELECTED_COLOR = new THREE.Color('#fde047');
const SCRATCH_THERM_COLOR = new THREE.Color();
const SCRATCH_GLOW_COLOR = new THREE.Color();

// Global WeakMap EdgesGeometry cache: prevents duplicate EdgesGeometry computation & GPU buffer uploads
// when multiple WireMeshes share the same BufferGeometry (bolts, clevises, bushings, wheels, struts)!
const EDGES_GEO_CACHE = new WeakMap<THREE.BufferGeometry, Map<number, THREE.EdgesGeometry>>();

function getCachedEdgesGeometry(
  geometry: THREE.BufferGeometry,
  thresholdAngle: number
): THREE.EdgesGeometry {
  let byAngle = EDGES_GEO_CACHE.get(geometry);
  if (!byAngle) {
    byAngle = new Map<number, THREE.EdgesGeometry>();
    EDGES_GEO_CACHE.set(geometry, byAngle);
  }
  let cached = byAngle.get(thresholdAngle);
  if (!cached) {
    cached = new THREE.EdgesGeometry(geometry, thresholdAngle);
    byAngle.set(thresholdAngle, cached);
  }
  return cached;
}

// Scientific FLIR / Infrared Thermal Color Scale Stops (20°C Cold Ice-Blue -> 88°C Yellow -> 250°C Orange -> 500°C Crimson -> 900°C White-Hot!)
const THERMAL_STOPS: Array<{ t: number; c: THREE.Color }> = [
  { t: 18, c: new THREE.Color('#1d4ed8') },  // Deep Cold Blue
  { t: 38, c: new THREE.Color('#06b6d4') },  // Cool Cyan
  { t: 62, c: new THREE.Color('#10b981') },  // Warming Emerald
  { t: 82, c: new THREE.Color('#84cc16') },  // Thermostat Opening Lime-Yellow
  { t: 92, c: new THREE.Color('#eab308') },  // Nominal Operating Gold (88-90°C)
  { t: 165, c: new THREE.Color('#f97316') }, // Hot Cylinder / Oil / Boost Orange
  { t: 340, c: new THREE.Color('#ef4444') }, // Hot Exhaust / Brake Rotor Red
  { t: 580, c: new THREE.Color('#f43f5e') }, // DPNR Regen / Compression Magma
  { t: 920, c: new THREE.Color('#fef08a') }, // Incandescent Ceramic Glow Plug (950°C)
];

export function sampleThermalColor(tempC: number, out: THREE.Color = new THREE.Color()): THREE.Color {
  if (tempC <= THERMAL_STOPS[0].t) return out.copy(THERMAL_STOPS[0].c);
  for (let i = 0; i < THERMAL_STOPS.length - 1; i++) {
    const a = THERMAL_STOPS[i];
    const b = THERMAL_STOPS[i + 1];
    if (tempC <= b.t) {
      const f = (tempC - a.t) / (b.t - a.t);
      return out.lerpColors(a.c, b.c, f);
    }
  }
  return out.copy(THERMAL_STOPS[THERMAL_STOPS.length - 1].c);
}

/**
 * Clean Translucent 3D Shaded CAD Mesh (replaces cluttered neon wireframe):
 * - Normal mode: Rich translucent shaded 3D surfaces with subtle 16% contour lines so overlapping parts are effortless to distinguish.
 * - Outer housings (block, head, gearbox, tires) stay semi-transparent so pistons, shafts, gears & brakes are clearly visible inside.
 * - Hover / Select / Fault cleanly illuminates the part contour and emissive sheen.
 * - X-Ray mode: Ultra-clear glass (10% fill, 38% crisp contour).
 * - Ghost-Dim Isolation: Non-focused parts fade smoothly to 2.5% glass + 7% contour.
 */
const DEFAULT_POS: [number, number, number] = [0, 0, 0];
const DEFAULT_ROT: [number, number, number] = [0, 0, 0];
const DEFAULT_SCALE: [number, number, number] = [1, 1, 1];
const EMPTY_PLANES: THREE.Plane[] = [];

export const WireMesh = React.memo<WireMeshProps>(({
  geometry,
  position = DEFAULT_POS,
  rotation = DEFAULT_ROT,
  scale = DEFAULT_SCALE,
  edgeColor = '#64b5f6',
  fillColor = '#1e293b',
  fillOpacity = 0.28,
  edgeOpacity,
  faultLevel = 0,
  verifiedHealthy = false,
  selected = false,
  xrayMode = false,
  clippingPlanes = EMPTY_PLANES,
  thresholdAngle,
  tempC,
  metalness,
  roughness,
  keepTranslucent = false,
}) => {
  const { dimmed: isGhostDimmed, hovered: isPartHovered } = useContext(PartVisualContext);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const storeXrayMode = useSimulatorStore((s) => s.xrayMode);
  const effectiveXray = xrayMode || storeXrayMode;
  const lineMatRef = useRef<THREE.LineBasicMaterial>(null);
  const meshMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Automatically suppress ugly polygon facet cages on curved pipes & lathed surfaces (54° threshold)!
  const resolvedThreshold =
    thresholdAngle ?? (geometry.type === 'TubeGeometry' || geometry.type === 'LatheGeometry' ? 54 : 28);

  const edgesGeo = useMemo(
    () => getCachedEdgesGeometry(geometry, resolvedThreshold),
    [geometry, resolvedThreshold]
  );

  const baseEdgeColor = useMemo(() => new THREE.Color(edgeColor), [edgeColor]);
  // In Studio Solid Mode (!effectiveXray): map legacy neon edge/fill hues to realistic automotive metal/cast/rubber PBR tones!
  // In X-Ray Mode (effectiveXray): retain high-contrast engineering subsystem tints for effortless internal readability.
  const realisticSolidColor = useMemo(() => {
    const fc = new THREE.Color(fillColor);
    const ec = new THREE.Color(edgeColor);
    if (keepTranslucent) return fc.clone().lerp(ec, 0.35);
    const hsl = { h: 0, s: 0, l: 0 };
    fc.clone().lerp(ec, 0.28).getHSL(hsl);
    // Desaturate neon engineering colors into authentic automotive alloy/steel/rubber/cast-iron tones
    const sat = Math.min(hsl.s, hsl.h > 0.08 && hsl.h < 0.17 ? 0.55 : 0.22);
    const light = Math.max(0.11, Math.min(0.76, hsl.l * 1.15));
    return new THREE.Color().setHSL(hsl.h, sat, light);
  }, [fillColor, edgeColor, keepTranslucent]);

  const xraySurfaceColor = useMemo(() => {
    const fc = new THREE.Color(fillColor);
    const ec = new THREE.Color(edgeColor);
    return fc.lerp(ec, 0.46);
  }, [fillColor, edgeColor]);

  const shadedSurfaceColor = effectiveXray ? xraySurfaceColor : realisticSolidColor;

  // REALISTIC STUDIO SOLID PBR MODE (!effectiveXray): 100% opaque solid metal/plastic/rubber (matching AC exterior body!)
  // Only translucent fluid tanks (keepTranslucent) stay semi-transparent so coolant/brake fluid levels show inside.
  const effectiveFillOpacity = isGhostDimmed
    ? 0.025
    : effectiveXray
    ? Math.min(0.14, fillOpacity * 0.46)
    : keepTranslucent
    ? Math.max(0.32, Math.min(0.55, fillOpacity))
    : 1.0;

  // Hide wireframe edge clutter completely in Realistic Studio PBR mode unless hovered, selected, faulted, or X-Ray!
  const effectiveEdgeOpacity = isGhostDimmed
    ? 0.06
    : selected
    ? 0.96
    : isPartHovered
    ? 0.65
    : faultLevel > 0.2
    ? 0.85
    : effectiveXray
    ? Math.min(0.46, edgeOpacity ?? 0.36)
    : 0.0;

  const showEdgeLines = effectiveEdgeOpacity > 0.01;
  const resolvedMetalness = metalness ?? (effectiveXray ? 0.52 : 0.68);
  const resolvedRoughness = roughness ?? (effectiveXray ? 0.26 : 0.34);

  useEffect(() => {
    const useThermal = thermalViewMode && tempC !== undefined && !isGhostDimmed;
    const thermCol =
      useThermal && tempC !== undefined ? sampleThermalColor(tempC, SCRATCH_THERM_COLOR) : null;

    if (lineMatRef.current) {
      lineMatRef.current.opacity = useThermal ? Math.max(effectiveEdgeOpacity, 0.36) : effectiveEdgeOpacity;
      if (selected) {
        lineMatRef.current.color.copy(SELECTED_COLOR);
      } else if (thermCol) {
        lineMatRef.current.color.copy(thermCol);
      } else if (faultLevel > 0.2 && !isGhostDimmed) {
        lineMatRef.current.color.lerpColors(baseEdgeColor, FAULT_COLOR, Math.min(1, faultLevel));
      } else if (verifiedHealthy && !isGhostDimmed) {
        lineMatRef.current.color.lerpColors(baseEdgeColor, HEALTHY_COLOR, 0.55);
      } else {
        lineMatRef.current.color.copy(baseEdgeColor);
      }
    }
    if (meshMatRef.current) {
      meshMatRef.current.opacity = useThermal
        ? Math.min(0.86, Math.max(effectiveFillOpacity, 0.32))
        : effectiveFillOpacity;
      meshMatRef.current.color.copy(thermCol ?? shadedSurfaceColor);
      if (selected) {
        meshMatRef.current.emissive.set('#eab308');
        meshMatRef.current.emissiveIntensity = 0.28;
      } else if (thermCol && tempC !== undefined) {
        meshMatRef.current.emissive.copy(thermCol);
        meshMatRef.current.emissiveIntensity = tempC > 300 ? 0.42 : tempC > 85 ? 0.22 : 0.12;
      } else if (!isGhostDimmed && tempC !== undefined && tempC >= 285) {
        // Physical cherry-red -> bright-orange blackbody incandescence on hot brake discs, exhaust manifold & glow plugs!
        const hotGlow = sampleThermalColor(tempC, SCRATCH_GLOW_COLOR);
        const glowNorm = Math.min(1, (tempC - 285) / 290);
        meshMatRef.current.emissive.copy(hotGlow);
        meshMatRef.current.emissiveIntensity = 0.12 + glowNorm * 0.85;
        if (lineMatRef.current && !selected) {
          lineMatRef.current.color.lerpColors(baseEdgeColor, hotGlow, glowNorm * 0.85);
        }
      } else if (isPartHovered && !isGhostDimmed) {
        meshMatRef.current.emissive.copy(baseEdgeColor);
        meshMatRef.current.emissiveIntensity = 0.22;
      } else if (verifiedHealthy && faultLevel <= 0.2 && !isGhostDimmed) {
        meshMatRef.current.emissive.set('#16a34a');
        meshMatRef.current.emissiveIntensity = 0.14;
      } else if (faultLevel <= 0.2 || isGhostDimmed) {
        meshMatRef.current.emissive.set('#000000');
        meshMatRef.current.emissiveIntensity = 0;
      }
    }
  }, [
    baseEdgeColor,
    shadedSurfaceColor,
    faultLevel,
    verifiedHealthy,
    selected,
    isPartHovered,
    isGhostDimmed,
    effectiveFillOpacity,
    effectiveEdgeOpacity,
    thermalViewMode,
    tempC,
  ]);

  useFrame(({ clock }) => {
    if (faultLevel <= 0.2 || selected || isGhostDimmed) return;
    const t = clock.getElapsedTime();
    const pulse = 0.55 + 0.45 * Math.sin(t * 6.5);
    if (lineMatRef.current) {
      lineMatRef.current.color.lerpColors(
        baseEdgeColor,
        FAULT_COLOR,
        Math.min(1, faultLevel * 0.65 + pulse * 0.4)
      );
    }
    if (meshMatRef.current) {
      meshMatRef.current.emissive.set('#ef4444');
      meshMatRef.current.emissiveIntensity = faultLevel * (0.22 + 0.35 * pulse);
    }
  });

  const needsDepthWrite = effectiveFillOpacity >= 0.92 && !effectiveXray && !isGhostDimmed;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} castShadow={needsDepthWrite} receiveShadow={needsDepthWrite}>
        <meshStandardMaterial
          ref={meshMatRef}
          color={shadedSurfaceColor}
          transparent={!needsDepthWrite}
          opacity={effectiveFillOpacity}
          depthWrite={needsDepthWrite}
          side={needsDepthWrite ? THREE.FrontSide : THREE.DoubleSide}
          roughness={resolvedRoughness}
          metalness={resolvedMetalness}
          envMapIntensity={1.35}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      {showEdgeLines && (
        <lineSegments geometry={edgesGeo}>
          <lineBasicMaterial
            ref={lineMatRef}
            color={edgeColor}
            transparent
            opacity={effectiveEdgeOpacity}
            clippingPlanes={clippingPlanes}
          />
        </lineSegments>
      )}
    </group>
  );
});

interface PipeEndFittingsProps {
  curve: THREE.CatmullRomCurve3;
  pipeRadius: number;
  style?: 'clamp' | 'flange' | 'hex_nut';
  color?: string;
  clippingPlanes?: THREE.Plane[];
  bothEnds?: boolean;
  startOnly?: boolean;
  endOnly?: boolean;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);

/**
 * Renders clean machined automotive pipe end-fittings (silicone coupler clamps, bolted steel flanges,
 * or 14mm/17mm hex union nuts) automatically aligned to the exact start/end tangent of any 3D pipe curve!
 */
export const PipeEndFittings = React.memo<PipeEndFittingsProps>(({
  curve,
  pipeRadius,
  style = 'clamp',
  color = '#cbd5e1',
  clippingPlanes = EMPTY_PLANES,
  bothEnds = true,
  startOnly = false,
  endOnly = false,
}) => {
  const { geo, transforms } = useMemo(() => {
    const r = pipeRadius;
    const g =
      style === 'hex_nut'
        ? new THREE.CylinderGeometry(r * 1.75, r * 1.75, r * 1.6, 6)
        : style === 'flange'
        ? new THREE.CylinderGeometry(r * 1.65, r * 1.65, r * 0.72, 12)
        : new THREE.CylinderGeometry(r * 1.32, r * 1.32, r * 1.45, 14);

    const us = startOnly ? [0.015] : endOnly ? [0.985] : bothEnds ? [0.015, 0.985] : [0.015, 0.985];
    const xforms = us.map((u) => {
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP_VEC, tan);
      const e = new THREE.Euler().setFromQuaternion(q);
      return {
        pos: [pt.x, pt.y, pt.z] as [number, number, number],
        rot: [e.x, e.y, e.z] as [number, number, number],
      };
    });
    return { geo: g, transforms: xforms };
  }, [curve, pipeRadius, style, bothEnds, startOnly, endOnly]);

  const fillCol = style === 'hex_nut' ? '#92400e' : style === 'flange' ? '#475569' : '#1e293b';

  return (
    <>
      {transforms.map((t, idx) => (
        <WireMesh
          key={idx}
          geometry={geo}
          position={t.pos}
          rotation={t.rot}
          edgeColor={color}
          fillColor={fillCol}
          fillOpacity={0.78}
          clippingPlanes={clippingPlanes}
        />
      ))}
    </>
  );
});

interface PartGroupProps {
  partId: string;
  basePosition?: [number, number, number];
  children: React.ReactNode;
  badgeOffset?: [number, number, number];
  showBadgeWhenRealCase?: boolean;
  overrideFaultActive?: boolean;
  suppressBadge?: boolean;
}

export const PartGroup: React.FC<PartGroupProps> = ({
  partId,
  basePosition = [0, 0, 0],
  children,
  badgeOffset = [0, 0.55, 0],
  showBadgeWhenRealCase = false,
  overrideFaultActive = false,
  suppressBadge = false,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const teardownProgress = useSimulatorStore((s) => s.teardownProgress);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);
  const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  const part = PARTS_BY_ID[partId];
  const isSelected = selectedPartId === partId;

  const isDimmedBySubsystem =
    isolatedSubsystem !== null && part !== undefined && part.subsystem !== isolatedSubsystem;
  const isDimmedByPartSolo =
    isolateSelectedPart && selectedPartId !== null && selectedPartId !== partId;
  const isGhostDimmed = isDimmedBySubsystem || isDimmedByPartSolo;

  useEffect(() => {
    if (!groupRef.current) return;
    const [ox, oy, oz] = computePartExplodeOffset(partId, teardownProgress, partSpreadFactor);
    groupRef.current.position.set(
      basePosition[0] + ox,
      basePosition[1] + oy,
      basePosition[2] + oz
    );
  }, [partId, teardownProgress, partSpreadFactor, basePosition]);

  useEffect(() => {
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const handleClick = (e: { stopPropagation: () => void; delta?: number }) => {
    // Ignore orbit/pan/zoom drags so zooming in close never accidentally pops open the inspector!
    if (typeof e.delta === 'number' && e.delta > 6) return;
    e.stopPropagation();
    // Clicking the already-selected part toggles the inspector closed cleanly even when zoomed in!
    setSelectedPartId(isSelected ? null : partId);
  };

  const handlePointerOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  const showHealthyBadge =
    !isGhostDimmed &&
    show3DBadges &&
    realCaseMode &&
    showBadgeWhenRealCase &&
    part?.realCaseStatus === 'healthy' &&
    !overrideFaultActive;
  const showFaultBadge =
    !isGhostDimmed &&
    show3DBadges &&
    realCaseMode &&
    showBadgeWhenRealCase &&
    (part?.realCaseStatus === 'fault' || overrideFaultActive);
  const showGeneralLabel =
    !isGhostDimmed && show3DBadges && !realCaseMode && part !== undefined;

  const ctxVal = useMemo(
    () => ({ dimmed: isGhostDimmed, hovered }),
    [isGhostDimmed, hovered]
  );

  return (
    <PartVisualContext.Provider value={ctxVal}>
      <group
        ref={groupRef}
        position={basePosition}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {children}
        {!suppressBadge &&
          !activeMicroCutaway &&
          (showHealthyBadge || showFaultBadge || showGeneralLabel || isSelected || (hovered && !isGhostDimmed)) &&
          part && (
            <Html
              position={badgeOffset}
              center
              zIndexRange={[5, 0]}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              <div
                style={{
                  padding: '2px 7px',
                  borderRadius: '5px',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  letterSpacing: '0.02em',
                  border: showFaultBadge
                    ? '1px solid #ff3b5c'
                    : showHealthyBadge
                    ? '1px solid #22c55e'
                    : isSelected
                    ? '1px solid #fde047'
                    : '1px solid #38bdf8',
                  background: showFaultBadge
                    ? 'rgba(127, 29, 29, 0.94)'
                    : showHealthyBadge
                    ? 'rgba(20, 83, 45, 0.92)'
                    : 'rgba(11, 18, 30, 0.94)',
                  color: showFaultBadge
                    ? '#fecdd3'
                    : showHealthyBadge
                    ? '#bbf7d0'
                    : isSelected
                    ? '#fef08a'
                    : '#e0f2fe',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
                }}
              >
                {showFaultBadge
                  ? `⚠ ${part.name.split('(')[0].trim()}`
                  : showHealthyBadge
                  ? `✓ ${part.name.split('(')[0].trim()} OK`
                  : part.name.split('(')[0].trim()}
              </div>
            </Html>
          )}
      </group>
    </PartVisualContext.Provider>
  );
};
