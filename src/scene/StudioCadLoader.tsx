import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { computePartExplodeOffset, PARTS_BY_ID } from '../data/partsManifest';
import { CAR_PAINT_PALETTE } from './AvensisWagonBody';
import { sampleThermalColor } from './WireframeHelpers';

const FAULT_COLOR = new THREE.Color('#ef4444');
const SELECTED_EMISSIVE = new THREE.Color('#eab308');
const HOVER_EMISSIVE = new THREE.Color('#38bdf8');
const ZERO_EMISSIVE = new THREE.Color('#000000');
const SCRATCH_THERM = new THREE.Color();

// Outer shells that turn to ultra-clear engineering glass in X-Ray mode so internal moving parts & FlowEffects shine through
const XRAY_SHELL_PART_IDS = new Set([
  'engine_block',
  'cylinder_head',
  'timing_chain',
  'intake_manifold',
  'exhaust_manifold',
  'dpnr_catalyst',
  'airbox_filter',
  'dcat_acoustic_cover',
  'gearbox_transaxle',
  'lubrication_system',
  'hood_prop_hinges_framing',
  'egr_cooler',
]);

// Materials that stay semi-transparent even in Studio Solid PBR mode (fluid tanks!)
const TRANSLUCENT_MAT_KEYS = [
  'Coolant_Translucent',
  'PAS_Amber',
  'Brake_DOT4_Tank',
  'Washer_Translucent',
  'SLLC_Pink_Fluid',
];

function isTranslucentMaterialName(name: string): boolean {
  return TRANSLUCENT_MAT_KEYS.some((k) => name.includes(k));
}

function parsePartIdFromNodeName(name: string): string | null {
  // Convention: PART__<partId>__<subRole>
  if (!name.startsWith('PART__')) return null;
  const parts = name.split('__');
  return parts.length >= 2 ? parts[1] : null;
}

interface PartMeshEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseOpacity: number;
  baseTransparent: boolean;
  isPaintMatched: boolean;
  isTranslucentTank: boolean;
  isShell: boolean;
}

interface StudioCadPartGroupProps {
  partId: string;
  entries: PartMeshEntry[];
  clippingPlanes: THREE.Plane[];
  forceHidden?: boolean;
  faultLevel?: number;
  tempC?: number;
}

const StudioCadPartGroup: React.FC<StudioCadPartGroupProps> = React.memo(
  ({ partId, entries, clippingPlanes, forceHidden = false, faultLevel = 0, tempC }) => {
    const groupRef = useRef<THREE.Group>(null);
    const [hovered, setHovered] = useState(false);

    const teardownProgress = useSimulatorStore((s) => s.teardownProgress);
    const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
    const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
    const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
    const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);
    const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
    const xrayMode = useSimulatorStore((s) => s.xrayMode);
    const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
    const carPaintId = useSimulatorStore((s) => s.carPaintId);
    const visibleSubsystems = useSimulatorStore((s) => s.visibleSubsystems);

    const part = PARTS_BY_ID[partId];
    const isSelected = selectedPartId === partId;
    const isSubsystemVisible = part ? visibleSubsystems[part.subsystem] !== false : true;
    const visible = isSubsystemVisible && !forceHidden;

    const isDimmedBySubsystem =
      isolatedSubsystem !== null && part !== undefined && part.subsystem !== isolatedSubsystem;
    const isDimmedByPartSolo =
      isolateSelectedPart && selectedPartId !== null && selectedPartId !== partId;
    const isGhostDimmed = isDimmedBySubsystem || isDimmedByPartSolo;

    // Explode offset binding (100% synced with native Three.js PartGroup!)
    useEffect(() => {
      if (!groupRef.current) return;
      const [ox, oy, oz] = computePartExplodeOffset(partId, teardownProgress, partSpreadFactor);
      groupRef.current.position.set(ox, oy, oz);
    }, [partId, teardownProgress, partSpreadFactor]);

    useEffect(() => {
      return () => {
        if (hovered) document.body.style.cursor = 'auto';
      };
    }, [hovered]);

    // Update PBR / X-Ray / Paint / Thermal / Hover / Selected materials cleanly
    useEffect(() => {
      const pal = CAR_PAINT_PALETTE[carPaintId] ?? CAR_PAINT_PALETTE.blue_8s6;
      const useThermal = thermalViewMode && tempC !== undefined && !isGhostDimmed;
      const thermCol = useThermal && tempC !== undefined ? sampleThermalColor(tempC, SCRATCH_THERM) : null;

      for (const e of entries) {
        const m = e.mat;
        m.clippingPlanes = clippingPlanes;

        if (isGhostDimmed) {
          m.transparent = true;
          m.depthWrite = false;
          m.opacity = 0.04;
          m.side = THREE.DoubleSide;
          m.color.copy(e.baseColor);
          m.emissive.copy(ZERO_EMISSIVE);
          m.emissiveIntensity = 0;
          e.mesh.castShadow = false;
        } else if (xrayMode) {
          m.transparent = true;
          m.depthWrite = false;
          m.opacity = e.isShell ? 0.13 : e.isTranslucentTank ? 0.22 : 0.36;
          m.side = THREE.DoubleSide;
          m.color.copy(thermCol ?? (e.isPaintMatched ? new THREE.Color(pal.body) : e.baseColor));
          e.mesh.castShadow = false;
        } else {
          // STUDIO SOLID PBR MODE: 100% opaque realistic automotive metal/cast/rubber/plastic!
          if (e.isPaintMatched) {
            m.color.set(pal.body);
            m.metalness = pal.metalness;
            m.roughness = pal.roughness;
          } else {
            m.color.copy(thermCol ?? e.baseColor);
          }

          if (e.isTranslucentTank) {
            m.transparent = true;
            m.depthWrite = false;
            m.opacity = e.baseOpacity;
            m.side = THREE.DoubleSide;
            e.mesh.castShadow = false;
          } else {
            m.transparent = false;
            m.depthWrite = true;
            m.opacity = 1.0;
            m.side = THREE.FrontSide;
            e.mesh.castShadow = true;
            e.mesh.receiveShadow = true;
          }
        }

        if (!isGhostDimmed) {
          if (isSelected) {
            m.emissive.copy(SELECTED_EMISSIVE);
            m.emissiveIntensity = 0.32;
          } else if (thermCol && tempC !== undefined) {
            m.emissive.copy(thermCol);
            m.emissiveIntensity = tempC > 300 ? 0.42 : tempC > 85 ? 0.2 : 0.1;
          } else if (tempC !== undefined && tempC >= 295) {
            const hotGlow = sampleThermalColor(tempC, SCRATCH_THERM);
            const gNorm = Math.min(1, (tempC - 295) / 280);
            m.emissive.copy(hotGlow);
            m.emissiveIntensity = 0.12 + gNorm * 0.85;
          } else if (hovered) {
            m.emissive.copy(HOVER_EMISSIVE);
            m.emissiveIntensity = 0.24;
          } else if (faultLevel <= 0.2) {
            m.emissive.copy(ZERO_EMISSIVE);
            m.emissiveIntensity = 0;
          }
        }
        m.needsUpdate = true;
      }
    }, [
      entries,
      clippingPlanes,
      xrayMode,
      thermalViewMode,
      tempC,
      carPaintId,
      isSelected,
      hovered,
      isGhostDimmed,
      faultLevel,
    ]);

    useFrame(({ clock }) => {
      if (!visible || faultLevel <= 0.2 || isSelected || isGhostDimmed) return;
      const pulse = 0.55 + 0.45 * Math.sin(clock.getElapsedTime() * 6.5);
      for (const e of entries) {
        e.mat.emissive.copy(FAULT_COLOR);
        e.mat.emissiveIntensity = faultLevel * (0.2 + 0.35 * pulse);
      }
    });

    if (!visible) return null;

    return (
      <group
        ref={groupRef}
        onClick={(ev) => {
          if (typeof ev.delta === 'number' && ev.delta > 6) return;
          ev.stopPropagation();
          setSelectedPartId(isSelected ? null : partId);
        }}
        onPointerOver={(ev) => {
          ev.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        {entries.map((e, i) => (
          <primitive key={`${partId}-${i}`} object={e.mesh} />
        ))}
      </group>
    );
  }
);

interface StudioCadGlbBundleProps {
  url: string;
  clippingPlanes: THREE.Plane[];
  hiddenPartIds?: Set<string>;
  faultMap?: Record<string, number>;
  tempMap?: Record<string, number>;
  onDynamicNodeRef?: (name: string, obj: THREE.Object3D) => void;
}

const StudioCadGlbBundleInner: React.FC<StudioCadGlbBundleProps> = React.memo(
  ({ url, clippingPlanes, hiddenPartIds, faultMap, tempMap, onDynamicNodeRef }) => {
    const gltf = useGLTF(url);

    // Clone every mesh cleanly at exact 1:100mm scale (Blender 1.0 m -> Three.js * 10)
    const { groupedParts, ownedMaterials } = useMemo(() => {
      const root = gltf.scene.clone(true);
      root.updateMatrixWorld(true);

      const byPart = new Map<string, PartMeshEntry[]>();
      const allMats: THREE.Material[] = [];

      const meshes: THREE.Mesh[] = [];
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshes.push(obj);
      });

      for (const mesh of meshes) {
        const partId = parsePartIdFromNodeName(mesh.name) ?? 'engine_block';
        if (onDynamicNodeRef) {
          onDynamicNodeRef(mesh.name, mesh);
        }

        // Bake world matrix * 10 into mesh local transform so detached meshes sit at exact 1:100mm world coordinates!
        const worldMat = mesh.matrixWorld.clone();
        const scale10 = new THREE.Matrix4().makeScale(10, 10, 10);
        worldMat.premultiply(scale10);
        mesh.parent?.remove(mesh);
        mesh.matrixAutoUpdate = true;
        worldMat.decompose(mesh.position, mesh.quaternion, mesh.scale);

        const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const cloned =
          srcMat instanceof THREE.MeshStandardMaterial
            ? srcMat.clone()
            : new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.72, roughness: 0.34 });
        cloned.envMapIntensity = 1.35;
        mesh.material = cloned;
        allMats.push(cloned);

        const matName = cloned.name || '';
        const isPaintMatched = matName.includes('Body_Paint') || mesh.name.includes('PAINTED');
        const isTranslucentTank = isTranslucentMaterialName(matName);
        const isShell = XRAY_SHELL_PART_IDS.has(partId);

        const entry: PartMeshEntry = {
          mesh,
          mat: cloned,
          baseColor: cloned.color.clone(),
          baseOpacity: isTranslucentTank ? (matName.includes('Fluid') ? 0.55 : 0.42) : 1.0,
          baseTransparent: isTranslucentTank,
          isPaintMatched,
          isTranslucentTank,
          isShell,
        };

        const list = byPart.get(partId);
        if (list) list.push(entry);
        else byPart.set(partId, [entry]);
      }

      return { groupedParts: Array.from(byPart.entries()), ownedMaterials: allMats };
    }, [gltf.scene, onDynamicNodeRef]);

    useEffect(() => {
      return () => {
        for (const m of ownedMaterials) m.dispose();
      };
    }, [ownedMaterials]);

    return (
      <group name={`studio-cad-glb-${url.split('/').pop()}`}>
        {groupedParts.map(([partId, entries]) => (
          <StudioCadPartGroup
            key={partId}
            partId={partId}
            entries={entries}
            clippingPlanes={clippingPlanes}
            forceHidden={hiddenPartIds?.has(partId) ?? false}
            faultLevel={faultMap?.[partId] ?? 0}
            tempC={tempMap?.[partId]}
          />
        ))}
      </group>
    );
  }
);

export const StudioCadGlbBundle: React.FC<StudioCadGlbBundleProps> = React.memo((props) => {
  return (
    <Suspense fallback={null}>
      <StudioCadGlbBundleInner {...props} />
    </Suspense>
  );
});

/**
 * Live 1:1 Master Studio Under-Hood CAD Loader:
 * Loads all 4 photo-verified Blender 5.3.1 2AD-FHV CAD sub-assemblies with synchronized fault,
 * thermal, teardown, X-Ray, engine-cover toggle, and animated hood prop-rod kinematics!
 */
export const UnderHoodStudioCadAssembly: React.FC<{ clippingPlanes: THREE.Plane[] }> = React.memo(
  ({ clippingPlanes }) => {
    const showEngineCover = useSimulatorStore((s) => s.showEngineCover);
    const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
    const showChassisFrame = useSimulatorStore((s) => s.showChassisFrame);
    const faults = useSimulatorStore((s) => s.faults);
    const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
    const chargingFaultActive = useSimulatorStore((s) => s.telemetry.chargingFaultActive);

    const coolantC = useSimulatorStore((s) =>
      s.thermalViewMode ? Math.round(s.telemetry.coolantTempC / 4) * 4 : 85
    );
    const exhC = useSimulatorStore((s) =>
      s.thermalViewMode || s.telemetry.exhaustManifoldTempC >= 285
        ? Math.round(s.telemetry.exhaustManifoldTempC / 12) * 12
        : 180
    );
    const b1s2C = useSimulatorStore((s) =>
      s.thermalViewMode || s.telemetry.exhaustTempB1S2C >= 285
        ? Math.round(s.telemetry.exhaustTempB1S2C / 12) * 12
        : 160
    );

    const propRodRef = useRef<THREE.Object3D | null>(null);

    const handleDynamicNodeRef = useMemo(
      () => (name: string, obj: THREE.Object3D) => {
        if (name.includes('HOOD_PROP_ROD')) {
          propRodRef.current = obj;
        }
      },
      []
    );

    useFrame(() => {
      if (propRodRef.current) {
        const hoodOpen = Boolean(useSimulatorStore.getState().controls.hoodOpen);
        const showBay = useSimulatorStore.getState().showWagonBody;
        propRodRef.current.visible = showBay && hoodOpen;
      }
      void liveSim;
    });

    const hiddenPartIds = useMemo(() => {
      const s = new Set<string>();
      if (!showEngineCover) s.add('dcat_acoustic_cover');
      if (!showWagonBody && !showChassisFrame) s.add('hood_prop_hinges_framing');
      return s;
    }, [showEngineCover, showWagonBody, showChassisFrame]);

    const faultMap = useMemo<Record<string, number>>(() => {
      const maxInj = Math.max(...faults.injectorFaults);
      const egrFault = Math.max(faults.egrPassageClogRatio, faults.egrStuckOpen);
      const pumpFault = Math.max(faults.scvSticking, faults.airInFuelLine * 0.7);
      const vntFault = faults.vntVaneStuckPosition !== null ? 0.85 : 0;
      return {
        piezo_injectors: maxInj,
        hp_injector_lines_clamps: faults.railLeakRatio * 0.7,
        common_rail: faults.railLeakRatio,
        hp_pump_scv: pumpFault,
        fuel_filter: faults.airInFuelLine,
        egr_valve: egrFault,
        front_egr_pipe_bellows: faults.egrPassageClogRatio * 0.85,
        egr_cooler: faults.egrPassageClogRatio,
        intake_manifold: faults.intakeManifoldSootMm > 3.0 ? 0.78 : 0,
        vnt_turbo: vntFault,
        fifth_injector: Math.max(faults.fifthInjectorFault, faults.fifthInjectorLeak ?? 0),
        dpnr_catalyst: faults.dpnrClogRatio > 0.5 ? faults.dpnrClogRatio : 0,
        dpf_pipe_no1: faults.diffPressurePipe1Clog,
        evrv_vacuum_solenoid: faults.vacuumLeakRatio ?? 0,
        vacuum_reservoir_tank: faults.vacuumLeakRatio ?? 0,
        alternator: chargingFaultActive ? 1.0 : faults.alternatorFailure,
        battery_bus: chargingFaultActive ? 0.8 : 0,
        coolant_expansion_tank: faults.headGasketCyl2Leak ?? 0,
      };
    }, [faults, chargingFaultActive]);

    const tempMap = useMemo<Record<string, number> | undefined>(() => {
      if (!thermalViewMode && exhC < 295 && b1s2C < 295) return undefined;
      return {
        engine_block: coolantC,
        cylinder_head: coolantC + 6,
        valeo_oil_cooler: coolantC + 4,
        exhaust_manifold: exhC,
        vnt_turbo: exhC - 15,
        turbo_water_oil_lines: coolantC + 28,
        egr_cooler: coolantC + 25,
        front_egr_pipe_bellows: coolantC + 20,
        dpnr_catalyst: b1s2C,
        upper_water_outlet: coolantC,
        thermostat_inlet: coolantC - 10,
      };
    }, [thermalViewMode, coolantC, exhC, b1s2C]);

    return (
      <group name="avensis-2ad-fhv-studio-cad-master">
        <StudioCadGlbBundle
          url="/models/2ad_fhv_core_dressup.glb"
          clippingPlanes={clippingPlanes}
          hiddenPartIds={hiddenPartIds}
          faultMap={faultMap}
          tempMap={tempMap}
        />
        <StudioCadGlbBundle
          url="/models/2ad_fhv_intake_egr_fuel.glb"
          clippingPlanes={clippingPlanes}
          hiddenPartIds={hiddenPartIds}
          faultMap={faultMap}
          tempMap={tempMap}
        />
        <StudioCadGlbBundle
          url="/models/2ad_fhv_hot_side_turbo_dpnr.glb"
          clippingPlanes={clippingPlanes}
          hiddenPartIds={hiddenPartIds}
          faultMap={faultMap}
          tempMap={tempMap}
        />
        <StudioCadGlbBundle
          url="/models/2ad_fhv_belt_cooling_bay.glb"
          clippingPlanes={clippingPlanes}
          hiddenPartIds={hiddenPartIds}
          faultMap={faultMap}
          tempMap={tempMap}
          onDynamicNodeRef={handleDynamicNodeRef}
        />
      </group>
    );
  }
);
