import React, { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';

declare global {
  interface Window {
    __CINEMA_READY__?: boolean;
    __CINEMA_STEP__?: (frameIdx: number, totalFrames: number) => void;
    __CINEMA_CAPTURE__?: () => string;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic Frame-by-Frame 9:16 Instagram Reels Cinema Director (?cinema=1).
 * Drives camera curves, wagon body visibility, X-Ray cutaway, part spread explode,
 * and deterministic 30 FPS physics ticks so exported 1080x1920 MP4s have ZERO frame drops.
 */
export const CinemaDirector: React.FC = () => {
  const { camera, gl, scene } = useThree();

  useEffect(() => {
    const store = useSimulatorStore.getState();
    store.setUiMode('advanced');
    store.setShow3DBadges(false);
    store.setShowWagonBody(true);
    store.setShowGhostWheels(true);
    store.setXrayMode(false);
    store.setPaused(true); // Driven deterministically per frame!
    store.setTimeScale(0.14);
    store.setControl('selectedGear', 3);
    store.setControl('targetRpm', 2200);
    store.setControl('throttle', 0.58);

    // Hide all floating Drei <Html> badges in Cinema Mode for 100% pure clean 3D footage!
    const styleEl = document.createElement('style');
    styleEl.id = 'cinema-hide-html';
    styleEl.textContent = '.viewport-canvas-wrap canvas ~ div { display: none !important; }';
    document.head.appendChild(styleEl);

    // Heroic 9:16 vertical framing splines (tailored for 9:16 vertical Reels aspect ratio!)
    const posCurve = new THREE.CatmullRomCurve3(
      [
        // 0.00 -> Heroic Front-Left 3/4 Low Angle of FULL 2007 Avensis T25 Wagon
        new THREE.Vector3(31.5, 6.6, 29.5),
        // 0.22 -> Sweeping toward front grille & open V-creased hood
        new THREE.Vector3(14.0, 6.6, 23.0),
        // 0.45 -> Diving right into the open 2AD-FHV 2.2 D-CAT engine bay
        new THREE.Vector3(6.4, 5.0, 8.6),
        // 0.65 -> Intimate close-up on live 4x pistons, Piezo injectors & VNT turbo
        new THREE.Vector3(-4.8, 4.2, 6.8),
        // 0.85 -> Dramatic Exploded-View pull-back showing full powertrain + chassis
        new THREE.Vector3(-25.0, 11.5, 22.5),
        // 1.00 -> Grand Finale Full Avensis T25 Wagon 3/4 Showcase
        new THREE.Vector3(32.0, 10.5, 28.0),
      ],
      false,
      'centripetal',
      0.5
    );

    const targetCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 2.4, -10.5),
        new THREE.Vector3(0.0, 2.5, -4.5),
        new THREE.Vector3(0.2, 2.1, 0.2),
        new THREE.Vector3(0.0, 1.9, -0.2),
        new THREE.Vector3(0.0, 1.5, -8.5),
        new THREE.Vector3(0.0, 2.2, -13.5),
      ],
      false,
      'centripetal',
      0.5
    );

    const tmpPos = new THREE.Vector3();
    const tmpTgt = new THREE.Vector3();

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 50;
      camera.updateProjectionMatrix();
    }

    window.__CINEMA_STEP__ = (frameIdx: number, totalFrames: number) => {
      const p = totalFrames > 1 ? Math.max(0, Math.min(1, frameIdx / (totalFrames - 1))) : 0;
      const easedP = p * p * (3 - 2 * p) * 0.25 + p * 0.75; // Smooth gentle ease-in/out while keeping motion lively

      posCurve.getPoint(easedP, tmpPos);
      targetCurve.getPoint(easedP, tmpTgt);
      camera.position.copy(tmpPos);
      camera.lookAt(tmpTgt);
      camera.updateMatrixWorld();

      const s = useSimulatorStore.getState();

      // Phase 1 (0.00..0.34): Full 2007 Avensis T25 Wagon Body visible
      // Phase 2 (0.34..0.72): Engine-Bay Dive -> Body hides cleanly, X-Ray highlights pistons & Piezo spray!
      // Phase 3 (0.72..1.00): Dramatic Exploded Part Spread + Wagon Body reappears!
      const showBody = p < 0.36 || p > 0.84;
      const xray = p >= 0.36 && p <= 0.7;
      const spread =
        p >= 0.62 && p <= 0.92
          ? Math.sin(smoothstep(0.62, 0.92, p) * Math.PI) * 0.52
          : 0;

      if (s.showWagonBody !== showBody) s.setShowWagonBody(showBody);
      if (s.xrayMode !== xray) s.setXrayMode(xray);
      if (Math.abs(s.partSpreadFactor - spread) > 0.005) s.setPartSpreadFactor(spread);

      // Deterministic 24 FPS cinema physics tick
      s.setPaused(false);
      s.tick(1 / 24);
      s.setPaused(true);
    };

    window.__CINEMA_CAPTURE__ = () => {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/jpeg', 0.94);
    };

    window.__CINEMA_READY__ = true;

    return () => {
      document.getElementById('cinema-hide-html')?.remove();
      window.__CINEMA_READY__ = false;
      delete window.__CINEMA_STEP__;
      delete window.__CINEMA_CAPTURE__;
    };
  }, [camera, gl, scene]);

  return null;
};
