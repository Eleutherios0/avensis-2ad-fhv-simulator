import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { engineAudio } from '../engine/engineAudio';
import {
  AXLE_Y,
  FRONT_AXLE_Z,
  GROUND_Y,
  REAR_AXLE_Z,
  SCALE_M_TO_SCENE,
} from '../data/dimensions';
import { MechanicalSubsystem } from './MechanicalSubsystem';
import { IntakeTurboSubsystem } from './IntakeTurboSubsystem';
import { FuelSubsystem } from './FuelSubsystem';
import { ExhaustDCATSubsystem } from './ExhaustDCATSubsystem';
import { CoolingSubsystem } from './CoolingSubsystem';
import { UnderHoodBaySubsystem } from './UnderHoodBaySubsystem';
import { UnderHoodStudioCadAssembly } from './StudioCadLoader';
import { LubricationAndDrivetrainSubsystem } from './LubricationAndDrivetrainSubsystem';
import { ChassisSubsystem } from './ChassisSubsystem';
import { UnibodyChassisSubsystem } from './UnibodyChassisSubsystem';
import { AvensisWagonBody } from './AvensisWagonBody';
import { FlowEffects } from './FlowEffects';
import { CinemaDirector } from './CinemaDirector';
import { LoadAndTorqueVectors, TiltedMovingRoad, WorldLevelReference } from './RoadEnvironment';
import { ProvingGroundWorld } from './ProvingGroundWorld';
import { WorldParticles } from './WorldParticles';
import { OpenWorldCameraRig } from './OpenWorldCameraRig';

const MID_WHEELBASE_Z = (FRONT_AXLE_Z + REAR_AXLE_Z) * 0.5; // -14.05

const SimulationDriver: React.FC = () => {
  const tick = useSimulatorStore((s) => s.tick);
  useFrame((_, dt) => {
    tick(dt);
    const state = useSimulatorStore.getState();
    engineAudio.update(
      liveSim.telemetry,
      state.faults,
      state.soundVolume,
      state.paused,
      state.controls.coldStartMode,
      state.controls.tsbHosesDisconnected,
      state.timeScale,
      state.controls,
      state.showWagonBody
    );
  });
  return null;
};

/**
 * Dynamic Car-Following Sun Directional Light with crisp 2048px PCFSoftShadowMap
 * so shadows stay razor-sharp around the Avensis everywhere on the 220m × 220m Proving Ground!
 */
const DynamicWorldSunLight: React.FC = () => {
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const timeOfDay = useSimulatorStore((s) => s.timeOfDay);
  const graphicsQuality = useSimulatorStore((s) => s.graphicsQuality);
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);

  const sunCfg = useMemo(() => {
    if (worldMode === 'lab_stand') {
      return { offset: [14, 22, 16] as [number, number, number], intensity: 1.55, color: '#f8fafc', shadow: false };
    }
    if (timeOfDay === 'night') {
      return { offset: [-60, 120, -45] as [number, number, number], intensity: 0.42, color: '#93c5fd', shadow: graphicsQuality !== 'performance' };
    }
    if (timeOfDay === 'sunset') {
      // Aligned with ProvingGroundWorld SkyDome sunset sun disc [0.78, 0.14, -0.60]!
      return { offset: [135, 36, -104] as [number, number, number], intensity: 2.45, color: '#fdba74', shadow: graphicsQuality !== 'performance' };
    }
    return { offset: [85, 135, 75] as [number, number, number], intensity: 2.45, color: '#fffbeb', shadow: graphicsQuality !== 'performance' };
  }, [worldMode, timeOfDay, graphicsQuality]);

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;
    if (worldMode === 'open_world') {
      const ow = liveSim.telemetry.openWorld;
      const cx = ow.posXM * SCALE_M_TO_SCENE;
      const cy = ow.posYM * SCALE_M_TO_SCENE;
      const cz = ow.posZM * SCALE_M_TO_SCENE;
      // Snap shadow camera center to texel grid increments (~1.5u) to prevent shadow-edge shimmer!
      const snapX = Math.round(cx / 1.5) * 1.5;
      const snapZ = Math.round(cz / 1.5) * 1.5;
      light.position.set(snapX + sunCfg.offset[0], cy + sunCfg.offset[1], snapZ + sunCfg.offset[2]);
      targetObj.position.set(snapX, cy, snapZ);
      targetObj.updateMatrixWorld();
    } else {
      light.position.set(...sunCfg.offset);
      targetObj.position.set(0, 0, -14);
      targetObj.updateMatrixWorld();
    }
  });

  const shadowMapSize = graphicsQuality === 'ultra' ? 2048 : 1024;

  return (
    <>
      <primitive object={targetObj} />
      <directionalLight
        key={`sun-${shadowMapSize}`}
        ref={lightRef}
        target={targetObj}
        position={sunCfg.offset}
        intensity={sunCfg.intensity}
        color={sunCfg.color}
        castShadow={sunCfg.shadow}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={15}
        shadow-camera-far={420}
        shadow-camera-left={-95}
        shadow-camera-right={95}
        shadow-camera-top={95}
        shadow-camera-bottom={-95}
        shadow-bias={-0.0005}
        shadow-normalBias={0.32}
      />
    </>
  );
};

const EngineAssembly: React.FC = () => {
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const cutawayOffset = useSimulatorStore((s) => s.cutawayOffset);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);

  const openWorldRootRef = useRef<THREE.Group>(null);
  const slopePivotRef = useRef<THREE.Group>(null);
  const sprungBodyRef = useRef<THREE.Group>(null);
  const shakeRef = useRef<THREE.Group>(null);

  useFrame(({ clock }, dt) => {
    const tel = liveSim.telemetry;

    if (worldMode === 'open_world') {
      // FULL 6-DOF OPEN-WORLD POSE (1 m = 10 scene units, ground Y = 0)
      const ow = tel.openWorld;
      if (openWorldRootRef.current) {
        openWorldRootRef.current.position.set(
          ow.posXM * SCALE_M_TO_SCENE,
          ow.posYM * SCALE_M_TO_SCENE,
          ow.posZM * SCALE_M_TO_SCENE
        );
        openWorldRootRef.current.rotation.order = 'YXZ';
        // +pitchRad = nose UP -> Three.js rotation.x = -pitchRad lifts +Z (nose) UP!
        openWorldRootRef.current.rotation.set(-ow.pitchRad, ow.yawRad, ow.rollRad);
      }
      // Keep inner sprungBodyRef neutral in Open World because 6-DOF pitch/roll/heave is already on openWorldRootRef
      // AND individual 4-corner wheel/spring articulation runs directly in ChassisSubsystem & LubricationAndDrivetrainSubsystem!
      if (sprungBodyRef.current) {
        sprungBodyRef.current.position.y = AXLE_Y;
        sprungBodyRef.current.rotation.set(0, 0, 0);
      }
      if (slopePivotRef.current) {
        slopePivotRef.current.rotation.set(0, 0, 0);
      }
    } else {
      // LAB / STEND MODE: Road slope tilt + sprung heave/dive/roll relative to tilted treadmill
      if (openWorldRootRef.current) {
        openWorldRootRef.current.position.set(0, 0, 0);
        openWorldRootRef.current.rotation.set(0, 0, 0);
      }
      if (slopePivotRef.current) {
        const targetSlopeRotX = -tel.roadGradeRad;
        slopePivotRef.current.rotation.x = THREE.MathUtils.lerp(
          slopePivotRef.current.rotation.x,
          targetSlopeRotX,
          Math.min(1, dt * 8)
        );
      }
      if (sprungBodyRef.current) {
        const fCompU = tel.frontSuspCompMm / 100;
        const rCompU = tel.rearSuspCompMm / 100;
        const heaveY = -(fCompU + rCompU) * 0.5;
        const pitchX = tel.bodyPitchRelRoadRad;
        const rollZ = tel.steering?.bodyRollRad ?? 0;
        sprungBodyRef.current.position.y = AXLE_Y + heaveY;
        sprungBodyRef.current.rotation.x = pitchX;
        sprungBodyRef.current.rotation.z = rollZ;
      }
    }

    // Engine-mount stall/crank/bump shudder
    if (!shakeRef.current) return;
    const sh = tel.stallShudder;
    if (sh > 0.02) {
      const t = clock.getElapsedTime();
      shakeRef.current.rotation.x = Math.sin(t * 48) * 0.032 * sh;
      shakeRef.current.rotation.z = Math.cos(t * 37) * 0.026 * sh;
      shakeRef.current.position.y = Math.sin(t * 55) * 0.055 * sh;
    } else {
      shakeRef.current.rotation.x *= 0.82;
      shakeRef.current.rotation.z *= 0.82;
      shakeRef.current.position.y *= 0.82;
    }
  });

  const clippingPlanes = useMemo(() => {
    if (cutawayAxis === 'none') return [];
    const normal =
      cutawayAxis === 'x'
        ? new THREE.Vector3(-1, 0, 0)
        : cutawayAxis === 'y'
        ? new THREE.Vector3(0, -1, 0)
        : new THREE.Vector3(0, 0, -1);
    return [new THREE.Plane(normal, cutawayOffset)];
  }, [cutawayAxis, cutawayOffset]);

  const slicePos: [number, number, number] =
    cutawayAxis === 'x'
      ? [cutawayOffset, 1.8, 0]
      : cutawayAxis === 'y'
      ? [0, cutawayOffset, 0]
      : [0, 1.8, cutawayOffset];
  const sliceRot: [number, number, number] =
    cutawayAxis === 'x'
      ? [0, Math.PI / 2, 0]
      : cutawayAxis === 'y'
      ? [Math.PI / 2, 0, 0]
      : [0, 0, 0];

  const vehicleCore = (
    <group ref={sprungBodyRef} position={[0, AXLE_Y, MID_WHEELBASE_Z]}>
      <group position={[0, -AXLE_Y, -MID_WHEELBASE_Z]} onPointerMissed={() => setSelectedPartId(null)}>
        {/* Powertrain on rubber-hydraulic engine mounts (shudders on crank/stall/bumps!) */}
        <group ref={shakeRef}>
          <UnderHoodStudioCadAssembly clippingPlanes={clippingPlanes} />
          <MechanicalSubsystem clippingPlanes={clippingPlanes} />
          <IntakeTurboSubsystem clippingPlanes={clippingPlanes} />
          <FuelSubsystem clippingPlanes={clippingPlanes} />
          <ExhaustDCATSubsystem clippingPlanes={clippingPlanes} />
          <CoolingSubsystem clippingPlanes={clippingPlanes} />
          <UnderHoodBaySubsystem clippingPlanes={clippingPlanes} />
          <FlowEffects clippingPlanes={clippingPlanes} />
        </group>

        <LubricationAndDrivetrainSubsystem clippingPlanes={clippingPlanes} />
        <ChassisSubsystem clippingPlanes={clippingPlanes} />
        <UnibodyChassisSubsystem clippingPlanes={clippingPlanes} />
        {/* Assetto Corsa Avensis T25 studio body GLB includes the full 1:1 cabin interior + hinged hood */}
        <AvensisWagonBody clippingPlanes={clippingPlanes} />

        {cutawayAxis !== 'none' && (
          <mesh position={slicePos} rotation={sliceRot}>
            <planeGeometry args={[18, 8.2]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        )}
      </group>
    </group>
  );

  if (worldMode === 'open_world') {
    return (
      <group ref={openWorldRootRef}>
        {/* Offset so car tire contact plane (GROUND_Y) sits cleanly on world Y=0 and wheelbase midpoint on (0,0) */}
        <group position={[0, -GROUND_Y, -MID_WHEELBASE_Z]}>
          <LoadAndTorqueVectors />
          {vehicleCore}
        </group>
      </group>
    );
  }

  return (
    <group ref={slopePivotRef} position={[0, GROUND_Y, MID_WHEELBASE_Z]}>
      <group position={[0, -GROUND_Y, -MID_WHEELBASE_Z]}>
        <TiltedMovingRoad />
        <LoadAndTorqueVectors />
        {vehicleCore}
      </group>
    </group>
  );
};

const ExposureController: React.FC<{ exposure: number }> = ({ exposure }) => {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
  return null;
};

export const EngineScene: React.FC<{ cinemaMode?: boolean }> = ({ cinemaMode = false }) => {
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const timeOfDay = useSimulatorStore((s) => s.timeOfDay);
  const graphicsQuality = useSimulatorStore((s) => s.graphicsQuality);

  const bgColor =
    cinemaMode
      ? '#05080f'
      : worldMode === 'lab_stand'
      ? '#070b12'
      : timeOfDay === 'night'
      ? '#060a14'
      : timeOfDay === 'sunset'
      ? '#3d2536'
      : '#87b8e6';

  const fogRange: [number, number] =
    worldMode === 'lab_stand'
      ? [60, 145]
      : timeOfDay === 'night'
      ? [320, 1450]
      : [650, 2200];

  const dprRange: number | [number, number] = cinemaMode
    ? 1
    : graphicsQuality === 'ultra'
    ? [1.15, 2.0]
    : graphicsQuality === 'high'
    ? [1.0, 1.5]
    : [0.8, 1.1];

  const hemiArgs: [string, string, number] =
    worldMode === 'lab_stand'
      ? ['#e0f2fe', '#1e293b', cinemaMode ? 1.05 : 0.88]
      : timeOfDay === 'night'
      ? ['#1e3a5f', '#0b1120', 0.48]
      : timeOfDay === 'sunset'
      ? ['#fed7aa', '#334155', 0.92]
      : ['#dbeafe', '#334155', 1.15];

  return (
    <div className="viewport-canvas-wrap" style={cinemaMode ? { width: '100vw', height: '100vh' } : undefined}>
      <Canvas
        shadows={graphicsQuality !== 'performance'}
        camera={{ position: [0, 6.8, 10.2], fov: cinemaMode ? 50 : 44, near: 0.15, far: 3800 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          localClippingEnabled: true,
          preserveDrawingBuffer: cinemaMode,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: timeOfDay === 'night' && worldMode === 'open_world' ? 1.05 : 1.16,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        dpr={dprRange}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, fogRange[0], fogRange[1]]} />
        <ExposureController exposure={timeOfDay === 'night' && worldMode === 'open_world' ? 1.02 : timeOfDay === 'sunset' && worldMode === 'open_world' ? 1.12 : 1.16} />

        {/* 100% Offline Procedural Automotive Studio & Sky HDRI Reflections (re-bakes cleanly on Day/Sunset/Night!) */}
        <Environment key={`${worldMode}-${timeOfDay}`} resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={worldMode === 'open_world' && timeOfDay === 'night' ? 0.65 : 2.5}
            color={timeOfDay === 'sunset' && worldMode === 'open_world' ? '#fed7aa' : '#f0f9ff'}
            position={[0, 16, 4]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[28, 10, 1]}
          />
          <Lightformer
            form="rect"
            intensity={worldMode === 'open_world' && timeOfDay === 'night' ? 0.45 : 1.9}
            color="#e0f2fe"
            position={[0, 14, -18]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[24, 10, 1]}
          />
          <Lightformer
            form="rect"
            intensity={worldMode === 'open_world' && timeOfDay === 'night' ? 0.4 : 1.7}
            color={timeOfDay === 'sunset' && worldMode === 'open_world' ? '#fb923c' : '#38bdf8'}
            position={[20, 6, 2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[22, 6, 1]}
          />
          <Lightformer
            form="rect"
            intensity={worldMode === 'open_world' && timeOfDay === 'night' ? 0.35 : 1.45}
            color="#fdba74"
            position={[-20, 5, -8]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[24, 6, 1]}
          />
          <Lightformer form="ring" intensity={1.15} color="#bae6fd" position={[0, 6, 24]} rotation={[0, Math.PI, 0]} scale={10} />
          <Lightformer form="rect" intensity={0.75} color="#64748b" position={[0, -10, -10]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} />
        </Environment>

        {/* Adaptive Lighting: Dynamic Car-Following Sun + Shadows in Open World, 4-Point Studio Fill in Lab */}
        <hemisphereLight args={hemiArgs} />
        <DynamicWorldSunLight />
        {worldMode === 'lab_stand' && (
          <>
            <directionalLight position={[-16, 12, -20]} intensity={cinemaMode ? 1.15 : 0.95} color="#fed7aa" />
            <directionalLight position={[0, -18, -14]} intensity={0.8} color="#bae6fd" />
            <WorldLevelReference />
          </>
        )}

        {/* BeamNG / Assetto Corsa Open-World Proving Ground & Dynamic Tire/Exhaust Particles */}
        {worldMode === 'open_world' && (
          <>
            <ProvingGroundWorld timeOfDay={timeOfDay} graphicsQuality={graphicsQuality} />
            <WorldParticles active />
          </>
        )}

        {cinemaMode ? <CinemaDirector /> : <SimulationDriver />}
        {!cinemaMode && <OpenWorldCameraRig />}
        <EngineAssembly />
      </Canvas>
    </div>
  );
};
