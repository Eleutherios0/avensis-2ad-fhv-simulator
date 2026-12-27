import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import {
  CAMERA_PRESETS,
  FRONT_AXLE_Z,
  GROUND_Y,
  REAR_AXLE_Z,
  SCALE_M_TO_SCENE,
} from '../data/dimensions';

const MID_WHEELBASE_Z = (FRONT_AXLE_Z + REAR_AXLE_Z) * 0.5; // -14.05

// Pre-allocated zero-GC vectors & Euler/Matrix for 120 FPS camera rig
const CAR_POS = new THREE.Vector3();
const CAR_EULER = new THREE.Euler(0, 0, 0, 'YXZ');
const CAR_QUAT = new THREE.Quaternion();
const DESIRED_CAM = new THREE.Vector3();
const DESIRED_TARGET = new THREE.Vector3();
const LOCAL_PT = new THREE.Vector3();
const PREV_CAR_POS = new THREE.Vector3();
const DELTA_POS = new THREE.Vector3();
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const YAW_QUAT = new THREE.Quaternion();

/** Convert a point in car-local coordinates (where origin = crankshaft, ground = GROUND_Y, wheelbase mid = MID_WHEELBASE_Z)
 *  into Open-World scene coordinates (`1m = 10u`, ground = 0). */
function carLocalToWorld(
  lx: number,
  ly: number,
  lz: number,
  carPos: THREE.Vector3,
  carQuat: THREE.Quaternion,
  out: THREE.Vector3
): THREE.Vector3 {
  out.set(lx, ly - GROUND_Y, lz - MID_WHEELBASE_Z);
  out.applyQuaternion(carQuat);
  out.add(carPos);
  return out;
}

export const OpenWorldCameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const gameCameraMode = useSimulatorStore((s) => s.gameCameraMode);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const cameraRequestCounter = useSimulatorStore((s) => s.cameraRequestCounter);

  const labDesiredPos = useRef(new THREE.Vector3(15.5, 8.2, 10.5));
  const labDesiredTarget = useRef(new THREE.Vector3(0.4, 0.8, -1.8));
  const labLerping = useRef(false);

  const smoothYawRef = useRef(0);
  const shakeEnergyRef = useRef(0);
  const initializedOrbitRef = useRef(false);
  const currentLookTargetRef = useRef(new THREE.Vector3(0, 8, 18));

  // Trigger smooth snap whenever preset or camera mode changes
  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === cameraPresetId) ?? CAMERA_PRESETS[0];
    labDesiredPos.current.set(...preset.position);
    labDesiredTarget.current.set(...preset.target);
    labLerping.current = true;

    const ow = liveSim.telemetry.openWorld;
    if (worldMode === 'open_world') {
      smoothYawRef.current = ow.yawRad;
      CAR_POS.set(ow.posXM * SCALE_M_TO_SCENE, ow.posYM * SCALE_M_TO_SCENE, ow.posZM * SCALE_M_TO_SCENE);
      PREV_CAR_POS.copy(CAR_POS);
      initializedOrbitRef.current = true;

      if (gameCameraMode === 'orbit' && controlsRef.current) {
        const fwdX = Math.sin(ow.yawRad);
        const fwdZ = Math.cos(ow.yawRad);
        const leftX = Math.cos(ow.yawRad);
        const leftZ = -Math.sin(ow.yawRad);
        camera.position.set(
          CAR_POS.x + leftX * 36 - fwdX * 34,
          CAR_POS.y + 18,
          CAR_POS.z + leftZ * 36 - fwdZ * 34
        );
        controlsRef.current.target.set(CAR_POS.x, CAR_POS.y + 7.5, CAR_POS.z);
        controlsRef.current.update();
      }
    }
  }, [worldMode, gameCameraMode, cameraPresetId, cameraRequestCounter, camera]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const perspCam = camera as THREE.PerspectiveCamera;
    const ctrl = controlsRef.current;

    // -------------------------------------------------------------------------
    // MODE 1: LAB / STEND DIAGNOSTIC MODE (Original preset + OrbitControls)
    // -------------------------------------------------------------------------
    if (worldMode === 'lab_stand') {
      if (Math.abs(perspCam.fov - 42) > 0.1) {
        perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, 42, Math.min(1, dt * 6));
        perspCam.updateProjectionMatrix();
      }
      if (labLerping.current && ctrl) {
        const alpha = Math.min(1, dt * 4.8);
        camera.position.lerp(labDesiredPos.current, alpha);
        ctrl.target.lerp(labDesiredTarget.current, alpha);
        ctrl.update();
        if (
          camera.position.distanceTo(labDesiredPos.current) < 0.05 &&
          ctrl.target.distanceTo(labDesiredTarget.current) < 0.05
        ) {
          labLerping.current = false;
        }
      }
      return;
    }

    // -------------------------------------------------------------------------
    // MODE 2: OPEN-WORLD PROVING GROUND CAMERAS
    // -------------------------------------------------------------------------
    const tel = liveSim.telemetry;
    const ow = tel.openWorld;
    CAR_POS.set(ow.posXM * SCALE_M_TO_SCENE, ow.posYM * SCALE_M_TO_SCENE, ow.posZM * SCALE_M_TO_SCENE);
    CAR_EULER.set(-ow.pitchRad, ow.yawRad, ow.rollRad, 'YXZ');
    CAR_QUAT.setFromEuler(CAR_EULER);

    // Subtle organic bump / barrier camera micro-shake
    const impactPulse = Math.max(ow.suspensionImpact * 0.65, ow.barrierImpact * 1.15);
    if (impactPulse > shakeEnergyRef.current) {
      shakeEnergyRef.current = impactPulse;
    }
    shakeEnergyRef.current *= Math.exp(-dt * 9.5);
    const t = clock.getElapsedTime();
    const shakeAmp = shakeEnergyRef.current * (gameCameraMode === 'interior' || gameCameraMode === 'hood' ? 0.32 : 0.65);
    const shakeX = Math.sin(t * 53) * shakeAmp;
    const shakeY = Math.cos(t * 67) * shakeAmp;

    const speedNorm = Math.min(1, tel.vehicleSpeedKmh / 180);

    // A) FREE 360° ORBIT (follows moving car cleanly while user drags finger!)
    if (gameCameraMode === 'orbit') {
      if (ctrl) {
        if (!initializedOrbitRef.current) {
          PREV_CAR_POS.copy(CAR_POS);
          initializedOrbitRef.current = true;
        }
        DELTA_POS.subVectors(CAR_POS, PREV_CAR_POS);
        camera.position.add(DELTA_POS);
        ctrl.target.add(DELTA_POS);
        PREV_CAR_POS.copy(CAR_POS);
        ctrl.update();
      }
      if (Math.abs(perspCam.fov - 44) > 0.1) {
        perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, 44, Math.min(1, dt * 5));
        perspCam.updateProjectionMatrix();
      }
      return;
    }

    // B) DIAGNOSTIC PRESET LOCKED TO CAR'S OPEN-WORLD POSE (All 17 Web cameras work on the map!)
    if (gameCameraMode === 'preset') {
      const preset = CAMERA_PRESETS.find((p) => p.id === cameraPresetId) ?? CAMERA_PRESETS[0];
      // Transform preset position/target by car's horizontal yaw so inspection angle stays level & readable
      YAW_QUAT.setFromAxisAngle(UP_AXIS, ow.yawRad);
      carLocalToWorld(preset.position[0], preset.position[1], preset.position[2], CAR_POS, YAW_QUAT, DESIRED_CAM);
      carLocalToWorld(preset.target[0], preset.target[1], preset.target[2], CAR_POS, YAW_QUAT, DESIRED_TARGET);
      if (labLerping.current && ctrl) {
        const alpha = Math.min(1, dt * 6);
        camera.position.lerp(DESIRED_CAM, alpha);
        ctrl.target.lerp(DESIRED_TARGET, alpha);
        ctrl.update();
        if (camera.position.distanceTo(DESIRED_CAM) < 0.12) {
          labLerping.current = false;
        }
      } else if (ctrl) {
        DELTA_POS.subVectors(CAR_POS, PREV_CAR_POS);
        camera.position.add(DELTA_POS);
        ctrl.target.add(DELTA_POS);
        ctrl.update();
      }
      PREV_CAR_POS.copy(CAR_POS);
      return;
    }

    PREV_CAR_POS.copy(CAR_POS);

    // C) ASSETTO CORSA DYNAMIC CHASE CAM (Near & Far)
    if (gameCameraMode === 'chase' || gameCameraMode === 'chase_far') {
      // Shortest-angle smooth yaw follow so camera swings organically through drifts & corners!
      let yawDiff = ow.yawRad - smoothYawRef.current;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const followRate = tel.vehicleSpeedKmh > 6 ? 5.2 : 3.2;
      smoothYawRef.current += yawDiff * Math.min(1, dt * followRate);

      const fwdX = Math.sin(smoothYawRef.current);
      const fwdZ = Math.cos(smoothYawRef.current);
      const backDist = (gameCameraMode === 'chase_far' ? 76 : 52) + speedNorm * 10;
      const camHeight = (gameCameraMode === 'chase_far' ? 27 : 18.5) - ow.pitchRad * 14;

      DESIRED_CAM.set(
        CAR_POS.x - fwdX * backDist + shakeX,
        Math.max(CAR_POS.y + 4.5, CAR_POS.y + camHeight + shakeY),
        CAR_POS.z - fwdZ * backDist
      );
      DESIRED_TARGET.set(
        CAR_POS.x + fwdX * 18,
        CAR_POS.y + 8.5 + Math.sin(ow.pitchRad) * 14,
        CAR_POS.z + fwdZ * 18
      );

      const posAlpha = Math.min(1, dt * 11);
      camera.position.lerp(DESIRED_CAM, posAlpha);
      currentLookTargetRef.current.lerp(DESIRED_TARGET, Math.min(1, dt * 14));
      camera.lookAt(currentLookTargetRef.current);

      const targetFov = (gameCameraMode === 'chase_far' ? 46 : 44) + speedNorm * 13;
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, Math.min(1, dt * 6));
      perspCam.updateProjectionMatrix();
      return;
    }

    // D) HOOD / BONNET CAM (Exciting speed view over the sculpted Avensis V-creased hood — never clamped by OrbitControls!)
    if (gameCameraMode === 'hood') {
      carLocalToWorld(0, 7.65, -3.8, CAR_POS, CAR_QUAT, DESIRED_CAM);
      carLocalToWorld(0, 5.9, 32.0, CAR_POS, CAR_QUAT, DESIRED_TARGET);
      DESIRED_CAM.x += shakeX * 0.45;
      DESIRED_CAM.y += shakeY * 0.45;
      camera.position.lerp(DESIRED_CAM, Math.min(1, dt * 22));
      currentLookTargetRef.current.lerp(DESIRED_TARGET, Math.min(1, dt * 24));
      camera.lookAt(currentLookTargetRef.current);
      const targetFov = 52 + speedNorm * 12;
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, Math.min(1, dt * 6));
      perspCam.updateProjectionMatrix();
      return;
    }

    // E) DRIVER INTERIOR CAM (LHD Avensis T25 Cockpit — looking over live steering wheel & Optitron gauges!)
    if (gameCameraMode === 'interior') {
      carLocalToWorld(3.38, 7.35, -13.15, CAR_POS, CAR_QUAT, DESIRED_CAM);
      carLocalToWorld(3.38, 5.75, 22.0, CAR_POS, CAR_QUAT, DESIRED_TARGET);
      DESIRED_CAM.x += shakeX * 0.35;
      DESIRED_CAM.y += shakeY * 0.35;
      camera.position.lerp(DESIRED_CAM, Math.min(1, dt * 24));
      currentLookTargetRef.current.lerp(DESIRED_TARGET, Math.min(1, dt * 24));
      camera.lookAt(currentLookTargetRef.current);
      const targetFov = 60 + speedNorm * 8;
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, Math.min(1, dt * 6));
      perspCam.updateProjectionMatrix();
      return;
    }

    // F) BEAMNG FRONT-LEFT SUSPENSION & WHEEL CLOSE-UP CAM (Watch MacPherson strut & tire eat every bump!)
    if (gameCameraMode === 'suspension_fl') {
      LOCAL_PT.set(22.5, 2.6, 11.0);
      carLocalToWorld(LOCAL_PT.x, LOCAL_PT.y, LOCAL_PT.z, CAR_POS, CAR_QUAT, DESIRED_CAM);
      carLocalToWorld(5.8, 0.2, -1.2, CAR_POS, CAR_QUAT, DESIRED_TARGET);
      camera.position.lerp(DESIRED_CAM, Math.min(1, dt * 14));
      currentLookTargetRef.current.lerp(DESIRED_TARGET, Math.min(1, dt * 16));
      camera.lookAt(currentLookTargetRef.current);
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, 44, Math.min(1, dt * 6));
      perspCam.updateProjectionMatrix();
    }
  });

  const allowUserOrbit =
    worldMode === 'lab_stand' || gameCameraMode === 'orbit' || gameCameraMode === 'preset';

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={allowUserOrbit}
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={worldMode === 'open_world' ? 180 : 78}
      maxPolarAngle={worldMode === 'open_world' ? Math.PI * 0.485 : Math.PI}
      onStart={() => {
        labLerping.current = false;
      }}
    />
  );
};
