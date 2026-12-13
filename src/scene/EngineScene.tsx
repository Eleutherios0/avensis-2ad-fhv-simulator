import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import { engineAudio } from '../engine/engineAudio';
import { CAMERA_PRESETS } from '../data/dimensions';
import { MechanicalSubsystem } from './MechanicalSubsystem';
import { IntakeTurboSubsystem } from './IntakeTurboSubsystem';
import { FuelSubsystem } from './FuelSubsystem';
import { ExhaustDCATSubsystem } from './ExhaustDCATSubsystem';
import { CoolingSubsystem } from './CoolingSubsystem';
import { LubricationAndDrivetrainSubsystem } from './LubricationAndDrivetrainSubsystem';
import { FlowEffects } from './FlowEffects';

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

  const desiredPos = useRef(new THREE.Vector3(13.2, 6.8, 5.2));
  const desiredTarget = useRef(new THREE.Vector3(0.2, 1.0, -3.6));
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
      maxDistance={28}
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
    <group onPointerMissed={() => setSelectedPartId(null)}>
      <MechanicalSubsystem clippingPlanes={clippingPlanes} />
      <IntakeTurboSubsystem clippingPlanes={clippingPlanes} />
      <FuelSubsystem clippingPlanes={clippingPlanes} />
      <ExhaustDCATSubsystem clippingPlanes={clippingPlanes} />
      <CoolingSubsystem clippingPlanes={clippingPlanes} />
      <LubricationAndDrivetrainSubsystem clippingPlanes={clippingPlanes} />
      <FlowEffects clippingPlanes={clippingPlanes} />

      {cutawayAxis !== 'none' && (
        <mesh position={slicePos} rotation={sliceRot}>
          <planeGeometry args={[10, 6.2]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};

export const EngineScene: React.FC = () => {
  return (
    <div className="viewport-canvas-wrap">
      <Canvas
        camera={{ position: [13.2, 6.8, 5.2], fov: 42, near: 0.1, far: 120 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          localClippingEnabled: true,
        }}
        dpr={[1, 1.75]}
      >
        <color attach="background" args={['#0b0f14']} />
        <fog attach="fog" args={['#0b0f14', 22, 52]} />

        <ambientLight intensity={0.8} />
        <directionalLight position={[10, 14, 10]} intensity={1.1} color="#e0f2fe" />
        <directionalLight position={[-8, 6, -12]} intensity={0.65} color="#fed7aa" />

        {/* Ultra-lightweight native gridHelper (zero fragment shader overhead for smooth Chrome FPS!) */}
        <gridHelper args={[32, 32, '#223247', '#131d2b']} position={[0, -1.65, -3.5]} />

        <SimulationDriver />
        <CameraRig />
        <EngineAssembly />
      </Canvas>
    </div>
  );
};
