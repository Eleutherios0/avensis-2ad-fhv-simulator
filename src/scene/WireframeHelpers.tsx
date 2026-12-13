import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { computePartExplodeOffset, PARTS_BY_ID } from '../data/partsManifest';

interface WireMeshProps {
  geometry: THREE.BufferGeometry;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  faultLevel?: number;
  verifiedHealthy?: boolean;
  selected?: boolean;
  xrayMode?: boolean;
  clippingPlanes?: THREE.Plane[];
  thresholdAngle?: number;
}

const FAULT_COLOR = new THREE.Color('#ff2e4c');
const HEALTHY_COLOR = new THREE.Color('#22c55e');
const SELECTED_COLOR = new THREE.Color('#fde047');

/**
 * High-performance CAD wireframe mesh:
 * - Static non-faulty meshes do ZERO per-frame work (huge Chrome FPS win!)
 * - Faulty meshes pulse smoothly red only when faultLevel > 0.2
 */
export const WireMesh: React.FC<WireMeshProps> = ({
  geometry,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  edgeColor = '#64b5f6',
  fillColor = '#1e293b',
  fillOpacity = 0.24,
  faultLevel = 0,
  verifiedHealthy = false,
  selected = false,
  xrayMode = false,
  clippingPlanes = [],
  thresholdAngle = 22,
}) => {
  const lineMatRef = useRef<THREE.LineBasicMaterial>(null);
  const meshMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const edgesGeo = useMemo(
    () => new THREE.EdgesGeometry(geometry, thresholdAngle),
    [geometry, thresholdAngle]
  );

  const baseEdgeColor = useMemo(() => new THREE.Color(edgeColor), [edgeColor]);

  // Apply static material states cleanly on prop changes (zero per-frame overhead!)
  useEffect(() => {
    if (lineMatRef.current) {
      if (selected) {
        lineMatRef.current.color.copy(SELECTED_COLOR);
      } else if (faultLevel > 0.2) {
        lineMatRef.current.color.lerpColors(baseEdgeColor, FAULT_COLOR, Math.min(1, faultLevel));
      } else if (verifiedHealthy) {
        lineMatRef.current.color.lerpColors(baseEdgeColor, HEALTHY_COLOR, 0.52);
      } else {
        lineMatRef.current.color.copy(baseEdgeColor);
      }
    }
    if (meshMatRef.current) {
      meshMatRef.current.opacity = xrayMode ? Math.min(0.06, fillOpacity * 0.28) : fillOpacity;
      if (selected) {
        meshMatRef.current.emissive.set('#eab308');
        meshMatRef.current.emissiveIntensity = 0.22;
      } else if (verifiedHealthy && faultLevel <= 0.2) {
        meshMatRef.current.emissive.set('#16a34a');
        meshMatRef.current.emissiveIntensity = 0.14;
      } else if (faultLevel <= 0.2) {
        meshMatRef.current.emissive.set('#000000');
        meshMatRef.current.emissiveIntensity = 0;
      }
    }
  }, [baseEdgeColor, faultLevel, verifiedHealthy, selected, xrayMode, fillOpacity]);

  // Only pulse inside useFrame when an active fault is present on THIS mesh!
  useFrame(({ clock }) => {
    if (faultLevel <= 0.2 || selected) return;
    const t = clock.getElapsedTime();
    const pulse = 0.55 + 0.45 * Math.sin(t * 6.5);
    if (lineMatRef.current) {
      lineMatRef.current.color.lerpColors(baseEdgeColor, FAULT_COLOR, Math.min(1, faultLevel * 0.65 + pulse * 0.4));
    }
    if (meshMatRef.current) {
      meshMatRef.current.emissive.set('#ef4444');
      meshMatRef.current.emissiveIntensity = faultLevel * (0.2 + 0.35 * pulse);
    }
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          ref={meshMatRef}
          color={fillColor}
          transparent
          opacity={xrayMode ? fillOpacity * 0.28 : fillOpacity}
          depthWrite={false}
          side={THREE.DoubleSide}
          roughness={0.52}
          metalness={0.35}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <lineSegments geometry={edgesGeo}>
        <lineBasicMaterial
          ref={lineMatRef}
          color={edgeColor}
          transparent
          opacity={xrayMode ? 0.9 : 0.85}
          clippingPlanes={clippingPlanes}
        />
      </lineSegments>
    </group>
  );
};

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
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  const part = PARTS_BY_ID[partId];
  const isSelected = selectedPartId === partId;

  // Update explode position directly on teardown change (no wasteful 60Hz useFrame when idle!)
  useEffect(() => {
    if (!groupRef.current) return;
    const [ox, oy, oz] = computePartExplodeOffset(partId, teardownProgress);
    groupRef.current.position.set(
      basePosition[0] + ox,
      basePosition[1] + oy,
      basePosition[2] + oz
    );
  }, [partId, teardownProgress, basePosition]);

  useEffect(() => {
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setSelectedPartId(partId);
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
    show3DBadges && realCaseMode && showBadgeWhenRealCase && part?.realCaseStatus === 'healthy' && !overrideFaultActive;
  const showFaultBadge =
    show3DBadges && realCaseMode && showBadgeWhenRealCase && (part?.realCaseStatus === 'fault' || overrideFaultActive);

  return (
    <group
      ref={groupRef}
      position={basePosition}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {children}
      {!suppressBadge && !activeMicroCutaway && (showHealthyBadge || showFaultBadge || isSelected || hovered) && part && (
        <Html
          position={badgeOffset}
          center
          zIndexRange={[5, 0]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div
            style={{
              padding: '2px 6px',
              borderRadius: '4px',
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
                ? 'rgba(127, 29, 29, 0.9)'
                : showHealthyBadge
                ? 'rgba(20, 83, 45, 0.88)'
                : 'rgba(15, 23, 42, 0.94)',
              color: showFaultBadge ? '#fecdd3' : showHealthyBadge ? '#bbf7d0' : isSelected ? '#fef08a' : '#bae6fd',
              boxShadow: '0 2px 6px rgba(0,0,0,0.55)',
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
  );
};
