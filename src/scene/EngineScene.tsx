import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { engineAudio } from '../engine/engineAudio';
import { CAMERA_PRESETS, GROUND_Y } from '../data/dimensions';
import { MechanicalSubsystem } from './MechanicalSubsystem';
import { IntakeTurboSubsystem } from './IntakeTurboSubsystem';
import { FuelSubsystem } from './FuelSubsystem';
import { ExhaustDCATSubsystem } from './ExhaustDCATSubsystem';
import { CoolingSubsystem } from './CoolingSubsystem';
import { LubricationAndDrivetrainSubsystem } from './LubricationAndDrivetrainSubsystem';
import { ChassisSubsystem } from './ChassisSubsystem';
import { AvensisWagonBody } from './AvensisWagonBody';
import { FlowEffects } from './FlowEffects';
import { CinemaDirector } from './CinemaDirector';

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
      state.timeScale
    );
  });
  return null;
};

const CameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const cameraRequestCounter = useSimulatorStore((s) => s.cameraRequestCounter);

  const desiredPos = useRef(new THREE.Vector3(15.5, 8.2, 10.5));
  const desiredTarget = useRef(new THREE.Vector3(0.4, 0.8, -1.8));
  const lerping = useRef(false);

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === cameraPresetId) ?? CAMERA_PRESETS[0];
    desiredPos.current.set(...preset.position);
    desiredTarget.current.set(...preset.target);
    lerping.current = true;
  }, [cameraPresetId, cameraRequestCounter]);

  useFrame((_, dt) => {
    if (!lerping.current || !controlsRef.current) return;
    const alpha = Math.min(1, dt * 4.5);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredPos.current) < 0.04 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.04
    ) {
      lerping.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={78}
      onStart={() => {
        lerping.current = false;
      }}
    />
  );
};

const EngineAssembly: React.FC = () => {
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const cutawayOffset = useSimulatorStore((s) => s.cutawayOffset);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const shakeRef = useRef<THREE.Group>(null);

  // Physical 3D engine-mount shudder during starter cranking, heavy lugging, or engine stall!
  useFrame(({ clock }) => {
    if (!shakeRef.current) return;
    const sh = liveSim.telemetry.stallShudder;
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

  return (
    <group ref={shakeRef} onPointerMissed={() => setSelectedPartId(null)}>
      <MechanicalSubsystem clippingPlanes={clippingPlanes} />
      <IntakeTurboSubsystem clippingPlanes={clippingPlanes} />
      <FuelSubsystem clippingPlanes={clippingPlanes} />
      <ExhaustDCATSubsystem clippingPlanes={clippingPlanes} />
      <CoolingSubsystem clippingPlanes={clippingPlanes} />
      <LubricationAndDrivetrainSubsystem clippingPlanes={clippingPlanes} />
      <ChassisSubsystem clippingPlanes={clippingPlanes} />
      <AvensisWagonBody clippingPlanes={clippingPlanes} />
      <FlowEffects clippingPlanes={clippingPlanes} />

      {cutawayAxis !== 'none' && (
        <mesh position={slicePos} rotation={sliceRot}>
          <planeGeometry args={[18, 8.2]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};

export const EngineScene: React.FC<{ cinemaMode?: boolean }> = ({ cinemaMode = false }) => {
  return (
    <div className="viewport-canvas-wrap" style={cinemaMode ? { width: '100vw', height: '100vh' } : undefined}>
      <Canvas
        camera={{ position: [15.5, 8.2, 10.5], fov: cinemaMode ? 50 : 42, near: 0.1, far: 220 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          localClippingEnabled: true,
          preserveDrawingBuffer: cinemaMode,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.18,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        dpr={cinemaMode ? 1 : [1.25, 2.5]}
      >
        <color attach="background" args={[cinemaMode ? '#05080f' : '#070b12']} />
        <fog attach="fog" args={[cinemaMode ? '#05080f' : '#070b12', 60, 145]} />

        {/* 100% Offline Procedural Automotive Studio HDRI Reflections (zero network fetch -> works offline in Android APK!) */}
        <Environment resolution={256} frames={1}>
          {/* Overhead Dual Studio Softboxes */}
          <Lightformer form="rect" intensity={2.6} color="#f0f9ff" position={[0, 14, 4]} rotation={[Math.PI / 2, 0, 0]} scale={[26, 8, 1]} />
          <Lightformer form="rect" intensity={2.1} color="#e0f2fe" position={[0, 14, -18]} rotation={[Math.PI / 2, 0, 0]} scale={[22, 10, 1]} />
          {/* Cool Cyan Key Rim Strip (+X Driver Side) */}
          <Lightformer form="rect" intensity={1.9} color="#38bdf8" position={[18, 5, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[22, 6, 1]} />
          {/* Warm Amber Engineering Rim Strip (-X Exhaust/Turbo Side) */}
          <Lightformer form="rect" intensity={1.6} color="#fdba74" position={[-18, 4, -8]} rotation={[0, Math.PI / 2, 0]} scale={[24, 6, 1]} />
          {/* Front Showroom Fill */}
          <Lightformer form="ring" intensity={1.4} color="#bae6fd" position={[0, 6, 22]} rotation={[0, Math.PI, 0]} scale={10} />
          {/* Underbody Inspection Pit Upward Bounce */}
          <Lightformer form="rect" intensity={0.9} color="#64748b" position={[0, -10, -10]} rotation={[-Math.PI / 2, 0, 0]} scale={[30, 30, 1]} />
        </Environment>

        {/* Clean 4-Point Automotive Studio Lighting (including bright underbody upward fill!) */}
        <hemisphereLight args={['#e0f2fe', '#1e293b', cinemaMode ? 1.05 : 0.88]} />
        <directionalLight position={[14, 22, 16]} intensity={cinemaMode ? 1.75 : 1.55} color="#f8fafc" />
        <directionalLight position={[-16, 12, -20]} intensity={cinemaMode ? 1.15 : 0.95} color="#fed7aa" />
        <directionalLight position={[0, -18, -14]} intensity={0.8} color="#bae6fd" />

        {/* Subtle Ground Plane Reference Grid at Exact Avensis T25 Ride Height (Y = -3.71 -> 153 mm clearance!) */}
        <gridHelper args={[72, 36, '#1e3a5f', '#0f1b2b']} position={[0, GROUND_Y, -14.5]} />

        {cinemaMode ? <CinemaDirector /> : <SimulationDriver />}
        {!cinemaMode && <CameraRig />}
        <EngineAssembly />
      </Canvas>
    </div>
  );
};
