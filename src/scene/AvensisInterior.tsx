import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { liveSim } from '../engine/liveState';
import type { GearSelection } from '../engine/types';
import { createRoundedBoxGeometry, mergeStaticGeometries } from './SculptedGeometries';

interface AvensisInteriorProps {
  clippingPlanes: THREE.Plane[];
}

// ============================================================================
// PROCEDURAL 100% OFFLINE CANVAS TEXTURES FOR AUTHENTIC AVENSIS T25 OPTITRON
// ============================================================================

function createOptitronGaugeTexture(kind: 'speedo' | 'tacho'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rOuter = size * 0.47;

  // Deep obsidian Optitron dial background with subtle radial amber glow
  const bgGrad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, rOuter);
  bgGrad.addColorStop(0, '#12100d');
  bgGrad.addColorStop(0.7, '#090b10');
  bgGrad.addColorStop(1, '#05070b');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();

  // Subtle amber backlit inner ring
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter * 0.89, 0, Math.PI * 2);
  ctx.stroke();

  // Sweep matches 3D needle: f in [0..1] -> rotZ = +2.25 - f * 4.50
  // Canvas point: px = cx - sin(rotZ) * r, py = cy - cos(rotZ) * r
  const maxVal = kind === 'speedo' ? 240 : 6000;
  const majorStep = kind === 'speedo' ? 20 : 1000;
  const minorDivs = kind === 'speedo' ? 2 : 5;
  const totalMinor = (maxVal / majorStep) * minorDivs;

  for (let i = 0; i <= totalMinor; i++) {
    const f = i / totalMinor;
    const val = f * maxVal;
    const isMajor = i % minorDivs === 0;
    const rotZ = 2.25 - f * 4.5;
    const sx = -Math.sin(rotZ);
    const sy = -Math.cos(rotZ);

    const isRedline = kind === 'tacho' && val >= 4500;
    const r0 = rOuter * (isMajor ? 0.72 : 0.8);
    const r1 = rOuter * 0.88;

    ctx.strokeStyle = isRedline ? '#ef4444' : isMajor ? '#fbbf24' : 'rgba(251, 191, 36, 0.58)';
    ctx.lineWidth = isMajor ? 3.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + sx * r0, cy + sy * r0);
    ctx.lineTo(cx + sx * r1, cy + sy * r1);
    ctx.stroke();

    if (isMajor) {
      const labelText = kind === 'speedo' ? `${Math.round(val)}` : `${Math.round(val / 1000)}`;
      const rTxt = rOuter * 0.56;
      ctx.fillStyle = isRedline ? '#f87171' : '#fcd34d';
      ctx.font = kind === 'speedo' ? 'bold 16px sans-serif' : 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, cx + sx * rTxt, cy + sy * rTxt);
    }
  }

  // Redline arc highlight on 2AD-FHV diesel tachometer (4500–6000 RPM)
  if (kind === 'tacho') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const f = 4500 / 6000 + (s / 18) * (1500 / 6000);
      const rotZ = 2.25 - f * 4.5;
      const px = cx - Math.sin(rotZ) * (rOuter * 0.91);
      const py = cy - Math.cos(rotZ) * (rOuter * 0.91);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Unit legend at bottom
  ctx.fillStyle = 'rgba(251, 191, 36, 0.82)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'speedo' ? 'km/h' : 'x1000 r/min', cx, cy + rOuter * 0.52);

  ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(kind === 'speedo' ? 'OPTITRON' : 'D-CAT 2.2', cx, cy - rOuter * 0.24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAmberLcdTexture(mode: 'trip' | 'mid' | 'hvac'): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = mode === 'trip' ? 128 : 256;
  canvas.height = mode === 'trip' ? 256 : 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#1b0d03';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle amber backlight glow
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
  grad.addColorStop(0.5, 'rgba(234, 88, 12, 0.18)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0.26)');
  ctx.fillStyle = grad;
  ctx.fillRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#fdba74';
  ctx.textAlign = 'center';

  if (mode === 'trip') {
    // Center Optitron trip strip (ODO + Temp + Fuel bars)
    ctx.font = 'bold 15px monospace';
    ctx.fillText('ODO', 64, 34);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('184260', 64, 58);

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('TRIP A 142.8', 64, 92);

    // Coolant temp bar
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('C  TEMP  H', 64, 134);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
    ctx.fillRect(18, 146, 92, 12);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(18, 146, 48, 12);

    // Fuel gauge bar
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('E  FUEL  F', 64, 192);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.25)';
    ctx.fillRect(18, 204, 92, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(18, 204, 72, 12);
  } else if (mode === 'mid') {
    // Upper Hooded Avensis T25 Multi-Info Display
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('6.4 L/100', 128, 36);
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('OUT 18°C  •  RANGE 740km', 128, 70);
  } else {
    // Dual-zone A/C Auto Climate Display
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('21.5°   AUTO   21.5°', 128, 40);
    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('DUAL  •  A/C  •  FAN ||||', 128, 72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper to transform and collect static geometry pieces for merged single-draw-call rendering
function placeGeo(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number]
): THREE.BufferGeometry {
  if (scale) geo.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ'));
    geo.applyMatrix4(m);
  }
  geo.translate(pos[0], pos[1], pos[2]);
  return geo;
}

// Authentic Toyota EA60 6-Speed H-pattern shifter tilt angles (rad):
// +X = Left, +Z = Forward -> +rotX tilts top forward (+Z), -rotZ tilts top left (+X)
const EA60_SHIFT_GATES: Record<GearSelection, [number, number]> = {
  [-1]: [0.22, -0.24], // R: Far Left + Forward
  [0]: [0.0, 0.0],     // Neutral center
  [1]: [0.21, -0.15],  // 1: Left + Forward
  [2]: [-0.21, -0.15], // 2: Left + Rear
  [3]: [0.21, 0.0],    // 3: Center + Forward
  [4]: [-0.21, 0.0],   // 4: Center + Rear
  [5]: [0.21, 0.15],   // 5: Right + Forward
  [6]: [-0.21, 0.15],  // 6: Right + Rear
};

/**
 * Ultra-Detailed 1:100mm Scale 2006–2008 Toyota Avensis T25 Facelift Cabin Interior.
 *
 * Coordinate Convention (exact car local space):
 * - +Z = Front, -Z = Rear, +X = Left (LHD Driver), -X = Right (Passenger)
 * - Existing Steering Wheel Hub (ChassisSubsystem.tsx): [3.38, 5.25, -7.95]
 * - Dashboard binnacle sits cleanly forward at Z = -5.2..-6.8 (zero clipping!)
 * - 1st-Person Driver Eye Camera: [3.38, 7.35, -12.8] looking forward -> [3.38, 5.8, +8.0]
 *   (Driver backrest begins behind Z = -14.3 so interior camera has clean unobstructed view!)
 */
export const AvensisInterior: React.FC<AvensisInteriorProps> = React.memo(({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const worldMode = useSimulatorStore((s) => s.worldMode);

  // Live animated interior refs (updated at 60 FPS in useFrame with ZERO React re-renders!)
  const speedoNeedleRef = useRef<THREE.Group>(null);
  const tachoNeedleRef = useRef<THREE.Group>(null);
  const shifterPivotRef = useRef<THREE.Group>(null);
  const handbrakePivotRef = useRef<THREE.Group>(null);
  const clutchPedalRef = useRef<THREE.Group>(null);
  const brakePedalRef = useRef<THREE.Group>(null);
  const accelPedalRef = useRef<THREE.Group>(null);

  // Smooth animation state refs (zero allocations)
  const animState = useRef({
    speedoAngle: 2.25,
    tachoAngle: 2.25,
    shiftRotX: 0,
    shiftRotZ: 0,
    handbrakeRotX: 0,
    clutchPct: 0,
    brakePct: 0,
    throttlePct: 0,
    optitronGlow: 1.0,
  });

  // Procedural offline Optitron & LCD textures
  const textures = useMemo(() => {
    return {
      speedo: createOptitronGaugeTexture('speedo'),
      tacho: createOptitronGaugeTexture('tacho'),
      tripLcd: createAmberLcdTexture('trip'),
      midLcd: createAmberLcdTexture('mid'),
      hvacLcd: createAmberLcdTexture('hvac'),
    };
  }, []);

  // Build lean merged static geometry buckets (minimizes GPU draw calls for 60–120 FPS mobile!)
  const geos = useMemo(() => {
    const dashSoftParts: THREE.BufferGeometry[] = [];
    const dashLowerParts: THREE.BufferGeometry[] = [];
    const titaniumParts: THREE.BufferGeometry[] = [];
    const chromeParts: THREE.BufferGeometry[] = [];
    const leatherParts: THREE.BufferGeometry[] = [];
    const seatBolsterParts: THREE.BufferGeometry[] = [];
    const seatInsertParts: THREE.BufferGeometry[] = [];
    const carpetParts: THREE.BufferGeometry[] = [];
    const headlinerParts: THREE.BufferGeometry[] = [];

    // =========================================================================
    // 1. SCULPTED AVENSIS T25 DASHBOARD, UPPER COWL & DRIVER BINNACLE BROW
    //    Sits cleanly forward of Steering Wheel Hub [3.38, 5.25, -7.95] at Z = -4.15..-6.75
    //    Recessed driver binnacle bay leaves Optitron Cluster [3.38, 5.45, -5.85] 100% unobstructed!
    // =========================================================================
    // Main sculpted upper dashboard pad (rear wall stops at Z = -5.55 so driver binnacle & waterfall sit proud!)
    const dashProfile = new THREE.Shape();
    dashProfile.moveTo(-4.15, 4.75); // Base of windshield cowl
    dashProfile.lineTo(-4.35, 5.75); // Forward dash shelf
    dashProfile.quadraticCurveTo(-5.05, 6.08, -5.62, 5.95); // Smooth soft-touch upper crest
    dashProfile.lineTo(-5.68, 4.42); // Recessed front bulkhead face
    dashProfile.lineTo(-4.15, 4.42);
    dashProfile.closePath();

    const mainDashPad = new THREE.ExtrudeGeometry(dashProfile, {
      depth: 13.7,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 3,
    });
    mainDashPad.translate(0, 0, -6.85);
    mainDashPad.rotateY(-Math.PI / 2);
    dashSoftParts.push(mainDashPad);

    // Passenger-side & Center sculpted forward overhang shelf (X = -6.85..+1.75, Z = -5.5..-6.35)
    // and Far-Driver left shoulder shelf (X = +4.98..+6.85, Z = -5.5..-6.35), leaving Driver Binnacle bay OPEN!
    dashSoftParts.push(
      placeGeo(createRoundedBoxGeometry(8.55, 1.38, 0.92, 0.16), [-2.55, 5.25, -5.92]),
      placeGeo(createRoundedBoxGeometry(1.92, 1.38, 0.92, 0.16), [5.92, 5.25, -5.92])
    );

    // Sculpted arched hollow upper instrument binnacle brow over Driver Optitron Cluster (X = 3.38, Z = -5.3..-6.72)
    // Open on the driver (-Z) side so Optitron dials at Z = -5.85 are 100% unobstructed!
    const browShape = new THREE.Shape();
    const browSegments = 18;
    const rxOut = 1.78;
    const ryOut = 0.86;
    const rxIn = 1.56;
    const ryIn = 0.68;
    for (let i = 0; i <= browSegments; i++) {
      const a = Math.PI * (i / browSegments);
      const px = Math.cos(a) * rxOut;
      const py = Math.sin(a) * ryOut;
      if (i === 0) browShape.moveTo(px, py);
      else browShape.lineTo(px, py);
    }
    for (let i = browSegments; i >= 0; i--) {
      const a = Math.PI * (i / browSegments);
      browShape.lineTo(Math.cos(a) * rxIn, Math.sin(a) * ryIn);
    }
    browShape.closePath();

    const browArc = new THREE.ExtrudeGeometry(browShape, {
      depth: 1.36,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    browArc.translate(3.38, 5.84, -6.68);
    dashSoftParts.push(browArc);

    // Inner recessed dark binnacle housing & side cheeks framing Optitron cluster (backing at Z = -5.60, behind dials!)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(3.25, 1.52, 0.34, 0.06), [3.38, 5.45, -5.6]),
      placeGeo(createRoundedBoxGeometry(0.18, 1.48, 1.05, 0.05), [4.95, 5.42, -6.12]),
      placeGeo(createRoundedBoxGeometry(0.18, 1.48, 1.05, 0.05), [1.81, 5.42, -6.12]),
      placeGeo(createRoundedBoxGeometry(3.22, 0.16, 0.98, 0.04), [3.38, 4.68, -6.1])
    );

    // Lower dashboard bulkhead, passenger glovebox & driver knee bolster (Z = -4.3..-5.95)
    dashLowerParts.push(
      // Passenger side lower dash & glovebox door (X = -6.7..-1.45)
      placeGeo(createRoundedBoxGeometry(5.1, 2.05, 1.55, 0.12), [-4.15, 3.65, -5.35], [0.14, 0, 0]),
      // Glovebox recessed lid panel
      placeGeo(createRoundedBoxGeometry(4.15, 1.38, 0.16, 0.06), [-4.12, 3.52, -6.14], [0.14, 0, 0]),
      // Driver lower knee bolster (left and right of steering column, clearing pedals below Y=2.4!)
      placeGeo(createRoundedBoxGeometry(1.75, 1.65, 1.35, 0.1), [5.85, 3.65, -5.42], [0.12, 0, 0]),
      placeGeo(createRoundedBoxGeometry(1.55, 1.65, 1.35, 0.1), [1.72, 3.65, -5.42], [0.12, 0, 0]),
      // Under-dash cross panel behind steering column
      placeGeo(createRoundedBoxGeometry(13.6, 0.45, 1.5, 0.06), [0, 4.35, -5.1])
    );

    // Glovebox chrome pull handle
    chromeParts.push(placeGeo(createRoundedBoxGeometry(0.68, 0.14, 0.12, 0.03), [-2.55, 4.02, -6.22]));

    // Outer Left & Right Avensis T25 HVAC Air Vents (with chrome surround rings & louver slats)
    for (const sign of [-1, 1] as const) {
      dashLowerParts.push(
        placeGeo(createRoundedBoxGeometry(1.12, 0.68, 0.24, 0.08), [sign * 5.95, 4.88, -6.24], [0, -sign * 0.12, 0])
      );
      chromeParts.push(
        placeGeo(createRoundedBoxGeometry(1.18, 0.06, 0.12, 0.02), [sign * 5.95, 5.2, -6.34], [0, -sign * 0.12, 0]),
        placeGeo(createRoundedBoxGeometry(1.18, 0.06, 0.12, 0.02), [sign * 5.95, 4.56, -6.34], [0, -sign * 0.12, 0]),
        placeGeo(createRoundedBoxGeometry(0.95, 0.04, 0.08, 0.01), [sign * 5.95, 4.98, -6.34], [0, -sign * 0.12, 0]),
        placeGeo(createRoundedBoxGeometry(0.95, 0.04, 0.08, 0.01), [sign * 5.95, 4.78, -6.34], [0, -sign * 0.12, 0])
      );
    }

    // Defroster vent strips along upper windshield base
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(4.8, 0.08, 0.36, 0.02), [3.1, 5.82, -4.65]),
      placeGeo(createRoundedBoxGeometry(4.8, 0.08, 0.36, 0.02), [-3.1, 5.82, -4.65])
    );

    // =========================================================================
    // 2. OPTITRON CLUSTER BEZEL RINGS (at [3.38, 5.45, -5.85])
    //    Speedo (Driver Left = +X -> 3.38 + 0.78 = 4.16), Tacho (Driver Right = -X -> 3.38 - 0.78 = 2.60)
    // =========================================================================
    // Placed in world/car coordinates matching cluster tilt (-0.14 around local X after Y=PI -> tilted +0.14 around car X)
    const speedoRing = new THREE.TorusGeometry(0.62, 0.045, 12, 32);
    placeGeo(speedoRing, [3.38 + 0.76, 5.46, -5.88], [0.14, 0, 0]);
    chromeParts.push(speedoRing);

    const tachoRing = new THREE.TorusGeometry(0.62, 0.045, 12, 32);
    placeGeo(tachoRing, [3.38 - 0.76, 5.46, -5.88], [0.14, 0, 0]);
    chromeParts.push(tachoRing);

    // =========================================================================
    // 3. WATERFALL CENTER CONSOLE (X = 0, Z = -5.6..-16.5)
    //    Iconic Brushed-Titanium T25 Facelift Fascia + Upper Hooded MID + Audio + Dual-Zone HVAC + Armrest
    // =========================================================================
    // Upper hooded Multi-Info Display (MID) binnacle on center dash crown (Y = 6.18, Z = -5.65)
    dashSoftParts.push(
      placeGeo(createRoundedBoxGeometry(2.35, 0.72, 1.15, 0.14), [0, 6.22, -5.65], [0.12, 0, 0])
    );
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(2.05, 0.52, 0.22, 0.05), [0, 6.16, -6.12], [0.12, 0, 0])
    );

    // Twin Center HVAC Vents below MID (Y = 5.38, Z = -6.28)
    for (const sign of [-1, 1] as const) {
      dashLowerParts.push(placeGeo(createRoundedBoxGeometry(0.92, 0.52, 0.2, 0.05), [sign * 0.56, 5.38, -6.26]));
      chromeParts.push(placeGeo(createRoundedBoxGeometry(0.82, 0.04, 0.08, 0.01), [sign * 0.56, 5.38, -6.36]));
    }

    // Iconic Brushed-Titanium Avensis T25 Waterfall Bezel Frame (sweeping from Y=5.15, Z=-6.32 down to shifter deck!)
    titaniumParts.push(
      // Left & right sculpted waterfall side pillars
      placeGeo(createRoundedBoxGeometry(0.24, 3.25, 0.34, 0.05), [1.14, 3.55, -6.82], [0.42, 0, 0]),
      placeGeo(createRoundedBoxGeometry(0.24, 3.25, 0.34, 0.05), [-1.14, 3.55, -6.82], [0.42, 0, 0]),
      // Top cross-bridge above audio unit
      placeGeo(createRoundedBoxGeometry(2.52, 0.24, 0.3, 0.05), [0, 4.98, -6.22], [0.35, 0, 0]),
      // Center brushed-titanium faceplate backing for Toyota Audio & Dual-Zone HVAC
      placeGeo(createRoundedBoxGeometry(2.12, 2.85, 0.22, 0.06), [0, 3.58, -6.78], [0.42, 0, 0]),
      // Horizontal shifter surround deck bezel (Y = 2.08, Z = -8.4..-12.6)
      placeGeo(createRoundedBoxGeometry(2.38, 0.16, 4.45, 0.08), [0, 2.08, -10.35])
    );

    // Factory Toyota Audio Faceplate (CD slot, preset bar, twin rotary knobs)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(1.88, 1.15, 0.14, 0.04), [0, 4.18, -6.58], [0.42, 0, 0]),
      // CD slot recess
      placeGeo(createRoundedBoxGeometry(1.22, 0.07, 0.12, 0.01), [0, 4.56, -6.48], [0.42, 0, 0]),
      // Dual-Zone HVAC control block below audio
      placeGeo(createRoundedBoxGeometry(1.86, 0.96, 0.14, 0.04), [0, 2.98, -7.12], [0.42, 0, 0])
    );

    // Audio & Dual-Zone HVAC Rotary Knobs (4 chrome-rimmed tactile dials!)
    const knobCoords: Array<[number, number, number]> = [
      [0.68, 4.12, -6.7],   // Audio Volume
      [-0.68, 4.12, -6.7],  // Audio Tune
      [0.64, 2.92, -7.24],  // Driver Temp Dial
      [-0.64, 2.92, -7.24], // Passenger Temp Dial
    ];
    for (const [kx, ky, kz] of knobCoords) {
      const knobBody = new THREE.CylinderGeometry(0.16, 0.17, 0.16, 16);
      placeGeo(knobBody, [kx, ky, kz], [Math.PI / 2 + 0.42, 0, 0]);
      dashLowerParts.push(knobBody);
      const knobRing = new THREE.TorusGeometry(0.165, 0.022, 8, 18);
      placeGeo(knobRing, [kx, ky - 0.02, kz - 0.07], [0.42, 0, 0]);
      chromeParts.push(knobRing);
    }

    // Center Tunnel Main Structural Console Housing (Z = -6.0..-16.6)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(2.42, 2.25, 10.6, 0.14), [0, 0.95, -11.35]),
      // Cupholder recess housing (behind shifter, Z = -12.1)
      placeGeo(createRoundedBoxGeometry(1.65, 0.25, 1.35, 0.06), [-0.22, 2.02, -12.15])
    );

    // Chrome dual cupholder trim rings & shifter gate surround ring
    const cupRing1 = new THREE.TorusGeometry(0.32, 0.025, 8, 20);
    placeGeo(cupRing1, [-0.54, 2.18, -12.12], [Math.PI / 2, 0, 0]);
    chromeParts.push(cupRing1);
    const cupRing2 = new THREE.TorusGeometry(0.32, 0.025, 8, 20);
    placeGeo(cupRing2, [0.14, 2.18, -12.12], [Math.PI / 2, 0, 0]);
    chromeParts.push(cupRing2);

    // Shifter Chrome Base Ring at [0.0, 2.18, -10.4]
    const shiftRing = new THREE.TorusGeometry(0.58, 0.042, 10, 24);
    placeGeo(shiftRing, [0.0, 2.18, -10.4], [Math.PI / 2, 0, 0]);
    chromeParts.push(shiftRing);

    // Padded Black Leather Center Armrest Lid (X = 0, Y = 3.05, Z = -14.85)
    leatherParts.push(
      placeGeo(createRoundedBoxGeometry(2.15, 0.56, 3.55, 0.18), [0, 3.02, -14.85]),
      // Armrest lower storage box
      placeGeo(createRoundedBoxGeometry(2.08, 0.92, 3.35, 0.1), [0, 2.32, -14.85])
    );

    // Driver Dead-Pedal Footrest (X = 5.48, Y = 0.68, Z = -4.65)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(0.75, 1.35, 0.18, 0.04), [5.48, 0.68, -4.65], [-0.48, 0, 0])
    );

    // =========================================================================
    // 4. CONTOURED FRONT BUCKET SEATS (Driver +X=3.38, Passenger -X=-3.38)
    //    Driver backrest starts at Z = -14.35 -> 100% clear of 1st-person eye [3.38, 7.35, -12.8]!
    // =========================================================================
    for (const sx of [3.38, -3.38]) {
      // Twin steel seat rails flush on cabin carpet + front/rear riser brackets & under-seat base frame
      dashLowerParts.push(
        placeGeo(createRoundedBoxGeometry(0.24, 0.26, 4.1, 0.04), [sx + 1.45, -0.22, -12.4]),
        placeGeo(createRoundedBoxGeometry(0.24, 0.26, 4.1, 0.04), [sx - 1.45, -0.22, -12.4]),
        placeGeo(createRoundedBoxGeometry(0.22, 0.62, 0.38, 0.03), [sx + 1.45, 0.18, -10.85]),
        placeGeo(createRoundedBoxGeometry(0.22, 0.62, 0.38, 0.03), [sx - 1.45, 0.18, -10.85]),
        placeGeo(createRoundedBoxGeometry(0.22, 0.62, 0.38, 0.03), [sx + 1.45, 0.18, -13.95]),
        placeGeo(createRoundedBoxGeometry(0.22, 0.62, 0.38, 0.03), [sx - 1.45, 0.18, -13.95]),
        placeGeo(createRoundedBoxGeometry(3.4, 0.45, 3.8, 0.08), [sx, 0.68, -12.4])
      );

      // Sculpted Seat Cushion Base + Left/Right Thigh Side Bolsters
      seatBolsterParts.push(
        placeGeo(createRoundedBoxGeometry(4.15, 0.86, 4.55, 0.24), [sx, 1.32, -12.25], [0.06, 0, 0]),
        // Raised lateral thigh bolsters
        placeGeo(createRoundedBoxGeometry(0.76, 0.52, 4.35, 0.22), [sx + 1.82, 1.72, -12.28], [0.06, 0, -0.18]),
        placeGeo(createRoundedBoxGeometry(0.76, 0.52, 4.35, 0.22), [sx - 1.82, 1.72, -12.28], [0.06, 0, 0.18])
      );
      // Patterned cloth center cushion insert
      seatInsertParts.push(
        placeGeo(createRoundedBoxGeometry(2.75, 0.24, 4.1, 0.08), [sx, 1.74, -12.22], [0.06, 0, 0])
      );

      // Reclined Contoured Seat Backrest (Z = -14.4..-15.5, reclining ~16° backward!)
      seatBolsterParts.push(
        // Main lumbar/thoracic shell
        placeGeo(createRoundedBoxGeometry(4.05, 5.45, 0.92, 0.26), [sx, 4.48, -14.95], [-0.24, 0, 0]),
        // Deep sculpted side rib/shoulder bolsters
        placeGeo(createRoundedBoxGeometry(0.78, 5.15, 1.15, 0.24), [sx + 1.78, 4.45, -14.68], [-0.24, 0.18, 0]),
        placeGeo(createRoundedBoxGeometry(0.78, 5.15, 1.15, 0.24), [sx - 1.78, 4.45, -14.68], [-0.24, -0.18, 0])
      );
      // Patterned cloth center backrest insert
      seatInsertParts.push(
        placeGeo(createRoundedBoxGeometry(2.62, 4.75, 0.22, 0.08), [sx, 4.48, -14.48], [-0.24, 0, 0])
      );

      // Twin Chrome Headrest Guide Rods + Contoured Headrest (sits cleanly behind Z = -15.3!)
      for (const px of [-0.52, 0.52]) {
        const post = new THREE.CylinderGeometry(0.065, 0.065, 1.15, 10);
        placeGeo(post, [sx + px, 7.45, -15.62], [-0.18, 0, 0]);
        chromeParts.push(post);
      }
      seatBolsterParts.push(
        placeGeo(createRoundedBoxGeometry(2.05, 1.38, 0.84, 0.28), [sx, 8.22, -15.68], [-0.12, 0, 0])
      );
    }

    // =========================================================================
    // 5. REAR 60/40 SPLIT BENCH SEAT + REAR HEADRESTS + WAGON CARGO COVER
    //    (Z = -20.0..-25.6, sitting cleanly above the 60L fuel tank heelboard)
    // =========================================================================
    // Rear bench bottom cushion
    seatBolsterParts.push(
      placeGeo(createRoundedBoxGeometry(11.9, 1.15, 4.45, 0.26), [0, 2.02, -21.55], [0.07, 0, 0]),
      // Rear bench reclined backrest
      placeGeo(createRoundedBoxGeometry(11.8, 5.15, 0.98, 0.24), [0, 4.88, -24.48], [-0.26, 0, 0])
    );
    // Rear left, right & center cloth seating inserts
    for (const rx of [-3.75, 0, 3.75]) {
      const w = rx === 0 ? 2.85 : 3.45;
      seatInsertParts.push(
        placeGeo(createRoundedBoxGeometry(w, 0.22, 3.95, 0.08), [rx, 2.58, -21.5], [0.07, 0, 0]),
        placeGeo(createRoundedBoxGeometry(w, 4.45, 0.22, 0.08), [rx, 4.88, -23.98], [-0.26, 0, 0])
      );
    }

    // Rear Outer Headrests (2 full + 1 low center Avensis estate headrest)
    for (const rx of [-3.75, 3.75]) {
      for (const px of [-0.46, 0.46]) {
        const post = new THREE.CylinderGeometry(0.06, 0.06, 0.88, 10);
        placeGeo(post, [rx + px, 7.62, -25.12], [-0.18, 0, 0]);
        chromeParts.push(post);
      }
      seatBolsterParts.push(
        placeGeo(createRoundedBoxGeometry(1.92, 1.24, 0.78, 0.26), [rx, 8.28, -25.18], [-0.14, 0, 0])
      );
    }
    // Center rear low-profile headrest
    seatBolsterParts.push(
      placeGeo(createRoundedBoxGeometry(1.72, 0.95, 0.72, 0.24), [0, 7.75, -25.15], [-0.14, 0, 0])
    );

    // Wagon Retractable Tonneau Cargo Cover & Trunk Floor Carpet behind rear bench (Z = -25.5..-33.8)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(11.6, 0.26, 0.45, 0.08), [0, 5.25, -25.55]),
      placeGeo(createRoundedBoxGeometry(11.4, 0.14, 8.2, 0.04), [0, 5.18, -29.85])
    );
    carpetParts.push(
      placeGeo(createRoundedBoxGeometry(11.6, 0.22, 8.8, 0.06), [0, 1.48, -29.85])
    );

    // =========================================================================
    // 6. FOUR SCULPTED INNER DOOR CARDS (Front & Rear, X = ±7.05)
    // =========================================================================
    const doorSpecs: Array<{ zCenter: number; length: number; yBelt: number }> = [
      { zCenter: -10.05, length: 9.8, yBelt: 5.38 },  // Front doors
      { zCenter: -20.15, length: 9.2, yBelt: 5.62 },  // Rear doors
    ];

    for (const sign of [-1, 1] as const) {
      for (const door of doorSpecs) {
        // Main lower/mid dark charcoal molded door panel
        dashLowerParts.push(
          placeGeo(createRoundedBoxGeometry(0.42, 4.95, door.length, 0.1), [sign * 7.18, 2.75, door.zCenter])
        );
        // Soft-touch upper door sill / window bolster
        dashSoftParts.push(
          placeGeo(createRoundedBoxGeometry(0.58, 0.68, door.length, 0.14), [sign * 7.08, door.yBelt, door.zCenter])
        );
        // Contoured fabric center door insert
        seatInsertParts.push(
          placeGeo(createRoundedBoxGeometry(0.18, 1.55, door.length * 0.76, 0.06), [sign * 6.94, 3.65, door.zCenter])
        );
        // Padded leather door armrest ledge
        leatherParts.push(
          placeGeo(createRoundedBoxGeometry(0.72, 0.42, door.length * 0.64, 0.12), [sign * 6.72, 2.82, door.zCenter - 0.35])
        );
        // Chrome interior door release handle + brushed trim strip
        chromeParts.push(
          placeGeo(createRoundedBoxGeometry(0.14, 0.24, 0.82, 0.04), [sign * 6.86, 4.22, door.zCenter + 1.85])
        );
        titaniumParts.push(
          placeGeo(createRoundedBoxGeometry(0.14, 0.2, door.length * 0.72, 0.04), [sign * 6.88, 4.72, door.zCenter])
        );
        // Circular lower door speaker grille ring
        const spk = new THREE.TorusGeometry(0.68, 0.055, 8, 20);
        placeGeo(spk, [sign * 6.94, 1.25, door.zCenter + door.length * 0.28], [0, Math.PI / 2, 0]);
        dashSoftParts.push(spk);
      }

      // Inner A-pillar, B-pillar & C-pillar trim columns (warm light grey headliner trim)
      headlinerParts.push(
        placeGeo(createRoundedBoxGeometry(0.42, 4.85, 0.56, 0.12), [sign * 6.42, 7.65, -7.25], [-0.76, 0, sign * 0.22]),
        placeGeo(createRoundedBoxGeometry(0.45, 5.2, 0.95, 0.1), [sign * 6.82, 7.65, -15.35], [0, 0, sign * 0.16]),
        placeGeo(createRoundedBoxGeometry(0.42, 4.8, 0.85, 0.1), [sign * 6.78, 7.82, -25.15], [0, 0, sign * 0.16])
      );
    }

    // =========================================================================
    // 7. INTERIOR REARVIEW MIRROR ([0, 8.65, -7.8]), SUN VISORS & DOME CONSOLE
    // =========================================================================
    // Mirror windshield mounting boss & stalk (flush inside windshield header)
    dashLowerParts.push(
      placeGeo(createRoundedBoxGeometry(0.32, 0.22, 0.42, 0.05), [0, 9.52, -8.35]),
      placeGeo(createRoundedBoxGeometry(0.16, 1.02, 0.16, 0.04), [0, 9.08, -8.08], [-0.56, 0, 0]),
      // Trapezoidal rearview mirror body housing at [0, 8.65, -7.8]
      placeGeo(createRoundedBoxGeometry(2.22, 0.64, 0.28, 0.1), [0, 8.65, -7.8])
    );

    // Driver & Passenger Sun Visors (folded neatly inside cabin roof header, zero windshield clipping!)
    headlinerParts.push(
      placeGeo(createRoundedBoxGeometry(3.65, 0.16, 1.25, 0.06), [3.35, 9.85, -9.95], [0.22, 0, 0]),
      placeGeo(createRoundedBoxGeometry(3.65, 0.16, 1.25, 0.06), [-3.35, 9.85, -9.95], [0.22, 0, 0]),
      // Overhead map-light & sunglasses dome console
      placeGeo(createRoundedBoxGeometry(1.85, 0.28, 1.95, 0.08), [0, 9.95, -9.85])
    );

    // =========================================================================
    // 8. CABIN CARPETING & PLUSH FLOOR MATS (Y = -0.38)
    // =========================================================================
    carpetParts.push(
      // Main cabin floor carpet (Z = -4.2..-20.8)
      placeGeo(createRoundedBoxGeometry(13.8, 0.18, 16.6, 0.04), [0, -0.42, -12.5]),
      // Subtle raised carpeted central exhaust tunnel cover behind center console (Z = -16.6..-22.0)
      placeGeo(createRoundedBoxGeometry(2.3, 0.95, 5.4, 0.24), [0, 0.04, -19.3]),
      // Angled front firewall footwell toe-carpet
      placeGeo(createRoundedBoxGeometry(13.4, 0.18, 2.35, 0.04), [0, 0.35, -3.95], [0.78, 0, 0]),
      // Rear footwell vertical heelboard riser under rear bench
      placeGeo(createRoundedBoxGeometry(13.4, 1.95, 0.25, 0.04), [0, 0.55, -20.25]),
      // Driver & Passenger plush floor mats
      placeGeo(createRoundedBoxGeometry(4.35, 0.1, 5.4, 0.04), [3.65, -0.3, -8.1]),
      placeGeo(createRoundedBoxGeometry(4.35, 0.1, 5.4, 0.04), [-3.65, -0.3, -8.1]),
      // Rear passenger floor mats
      placeGeo(createRoundedBoxGeometry(4.2, 0.1, 3.6, 0.04), [3.65, -0.3, -17.6]),
      placeGeo(createRoundedBoxGeometry(4.2, 0.1, 3.6, 0.04), [-3.65, -0.3, -17.6])
    );

    const mergeAndDispose = (arr: THREE.BufferGeometry[]) => {
      const merged = mergeStaticGeometries(arr);
      arr.forEach((g) => g.dispose());
      return merged;
    };

    // Individual small dynamic / textured geometries
    const gaugeFaceGeo = new THREE.CircleGeometry(0.59, 32);
    const tripLcdGeo = new THREE.PlaneGeometry(0.56, 1.02);
    const midLcdGeo = new THREE.PlaneGeometry(1.88, 0.42);
    const hvacLcdGeo = new THREE.PlaneGeometry(1.22, 0.34);
    const mirrorGlassGeo = new THREE.PlaneGeometry(2.02, 0.48);

    // Tapered 3D glowing Optitron needle (pivot at origin, points along +Y!)
    const needleShape = new THREE.Shape();
    needleShape.moveTo(-0.028, -0.11);
    needleShape.lineTo(0.028, -0.11);
    needleShape.lineTo(0.011, 0.49);
    needleShape.lineTo(0.0, 0.52);
    needleShape.lineTo(-0.011, 0.49);
    needleShape.closePath();
    const needleGeo = new THREE.ExtrudeGeometry(needleShape, {
      depth: 0.024,
      bevelEnabled: false,
    });
    needleGeo.translate(0, 0, -0.012);
    const needleCapGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.05, 16);
    needleCapGeo.rotateX(Math.PI / 2);

    // Shifter components (pleated leather boot cone, chrome shaft, sculpted 6-speed knob)
    const shiftBootGeo = new THREE.CylinderGeometry(0.16, 0.54, 0.82, 16);
    shiftBootGeo.translate(0, 0.41, 0);
    const shiftShaftGeo = new THREE.CylinderGeometry(0.068, 0.075, 1.05, 12);
    shiftShaftGeo.translate(0, 1.05, 0);
    const shiftKnobGeo = new THREE.SphereGeometry(0.25, 18, 14);
    shiftKnobGeo.scale(0.96, 1.18, 1.02);
    shiftKnobGeo.translate(0, 1.68, 0);
    const shiftKnobCapGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.05, 16);
    shiftKnobCapGeo.translate(0, 1.95, 0);

    // Handbrake lever components (pivot at rear base [0.88, 1.65, -13.2], extends forward along +Z!)
    const hbArmGeo = createRoundedBoxGeometry(0.2, 0.22, 2.35, 0.06);
    hbArmGeo.translate(0, 0.18, 1.12);
    const hbGripGeo = new THREE.CylinderGeometry(0.15, 0.16, 1.38, 14);
    hbGripGeo.rotateX(Math.PI / 2);
    hbGripGeo.translate(0, 0.2, 1.72);
    const hbButtonGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.18, 12);
    hbButtonGeo.rotateX(Math.PI / 2);
    hbButtonGeo.translate(0, 0.2, 2.46);

    // Foot Pedal components (top-hinged at Y = 2.35, Z = -4.55 -> hanging down along -Y)
    const pedalArmGeo = createRoundedBoxGeometry(0.12, 1.48, 0.12, 0.03);
    pedalArmGeo.translate(0, -0.74, 0);
    const clutchPadGeo = createRoundedBoxGeometry(0.56, 0.66, 0.12, 0.04);
    clutchPadGeo.translate(0, -1.46, -0.06);
    const brakePadGeo = createRoundedBoxGeometry(0.84, 0.64, 0.12, 0.04);
    brakePadGeo.translate(0, -1.44, -0.06);
    const accelPadGeo = createRoundedBoxGeometry(0.46, 1.08, 0.12, 0.04);
    accelPadGeo.translate(0, -1.48, -0.06);

    return {
      dashSoft: mergeAndDispose(dashSoftParts),
      dashLower: mergeAndDispose(dashLowerParts),
      titanium: mergeAndDispose(titaniumParts),
      chrome: mergeAndDispose(chromeParts),
      leather: mergeAndDispose(leatherParts),
      seatBolster: mergeAndDispose(seatBolsterParts),
      seatInsert: mergeAndDispose(seatInsertParts),
      carpet: mergeAndDispose(carpetParts),
      headliner: mergeAndDispose(headlinerParts),

      gaugeFaceGeo,
      tripLcdGeo,
      midLcdGeo,
      hvacLcdGeo,
      mirrorGlassGeo,
      needleGeo,
      needleCapGeo,
      shiftBootGeo,
      shiftShaftGeo,
      shiftKnobGeo,
      shiftKnobCapGeo,
      hbArmGeo,
      hbGripGeo,
      hbButtonGeo,
      pedalArmGeo,
      clutchPadGeo,
      brakePadGeo,
      accelPadGeo,
    };
  }, []);

  // Shared PBR Materials
  const mats = useMemo(() => {
    return {
      dashSoft: new THREE.MeshStandardMaterial({
        color: '#1a202c',
        roughness: 0.84,
        metalness: 0.06,
      }),
      dashLower: new THREE.MeshStandardMaterial({
        color: '#11161f',
        roughness: 0.88,
        metalness: 0.05,
      }),
      titanium: new THREE.MeshStandardMaterial({
        color: '#64748b',
        roughness: 0.34,
        metalness: 0.72,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.16,
        metalness: 0.92,
      }),
      leather: new THREE.MeshStandardMaterial({
        color: '#141820',
        roughness: 0.52,
        metalness: 0.08,
      }),
      seatBolster: new THREE.MeshStandardMaterial({
        color: '#1e2532',
        roughness: 0.92,
        metalness: 0.02,
      }),
      seatInsert: new THREE.MeshStandardMaterial({
        color: '#2c3648',
        roughness: 0.95,
        metalness: 0.02,
      }),
      carpet: new THREE.MeshStandardMaterial({
        color: '#0c1017',
        roughness: 0.96,
        metalness: 0.0,
      }),
      headliner: new THREE.MeshStandardMaterial({
        color: '#8b97a8',
        roughness: 0.88,
        metalness: 0.03,
      }),
      mirrorGlass: new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        emissive: '#1e293b',
        emissiveIntensity: 0.25,
        roughness: 0.05,
        metalness: 0.96,
      }),
      pedalMetal: new THREE.MeshStandardMaterial({
        color: '#475569',
        roughness: 0.42,
        metalness: 0.78,
      }),
      pedalRubber: new THREE.MeshStandardMaterial({
        color: '#12161e',
        roughness: 0.86,
        metalness: 0.06,
      }),
      speedoFace: new THREE.MeshStandardMaterial({
        map: textures.speedo ?? undefined,
        emissiveMap: textures.speedo ?? undefined,
        color: '#ffffff',
        emissive: '#f59e0b',
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.1,
      }),
      tachoFace: new THREE.MeshStandardMaterial({
        map: textures.tacho ?? undefined,
        emissiveMap: textures.tacho ?? undefined,
        color: '#ffffff',
        emissive: '#f59e0b',
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.1,
      }),
      tripLcd: new THREE.MeshStandardMaterial({
        map: textures.tripLcd ?? undefined,
        emissiveMap: textures.tripLcd ?? undefined,
        color: '#ffffff',
        emissive: '#fb923c',
        emissiveIntensity: 1.15,
        roughness: 0.25,
      }),
      midLcd: new THREE.MeshStandardMaterial({
        map: textures.midLcd ?? undefined,
        emissiveMap: textures.midLcd ?? undefined,
        color: '#ffffff',
        emissive: '#f59e0b',
        emissiveIntensity: 1.0,
        roughness: 0.25,
      }),
      hvacLcd: new THREE.MeshStandardMaterial({
        map: textures.hvacLcd ?? undefined,
        emissiveMap: textures.hvacLcd ?? undefined,
        color: '#ffffff',
        emissive: '#fb923c',
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
      optitronNeedle: new THREE.MeshStandardMaterial({
        color: '#ff3b1f',
        emissive: '#ff4500',
        emissiveIntensity: 2.1,
        roughness: 0.2,
      }),
      hazardRed: new THREE.MeshStandardMaterial({
        color: '#dc2626',
        emissive: '#ef4444',
        emissiveIntensity: 0.65,
        roughness: 0.3,
      }),
    };
  }, [textures]);

  // Dispose GPU assets cleanly on unmount
  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(textures).forEach((t) => t?.dispose());
    };
  }, [geos, mats, textures]);

  // Synchronize X-Ray / Lab Stand cutaway ghost opacity & section clipping planes cleanly
  useEffect(() => {
    const ghostOpacity = 0.16;
    const isGhost = xrayMode || worldMode === 'lab_stand';

    const applyMat = (m: THREE.MeshStandardMaterial, op: number) => {
      m.transparent = isGhost;
      m.depthWrite = !isGhost;
      m.opacity = isGhost ? op : 1.0;
      m.clippingPlanes = clippingPlanes;
      m.needsUpdate = true;
    };

    applyMat(mats.dashSoft, ghostOpacity);
    applyMat(mats.dashLower, ghostOpacity * 0.85);
    applyMat(mats.titanium, ghostOpacity * 1.4);
    applyMat(mats.chrome, ghostOpacity * 1.6);
    applyMat(mats.leather, ghostOpacity * 0.95);
    applyMat(mats.seatBolster, ghostOpacity * 0.75);
    applyMat(mats.seatInsert, ghostOpacity * 0.75);
    applyMat(mats.carpet, ghostOpacity * 0.55);
    applyMat(mats.headliner, ghostOpacity * 0.6);
    applyMat(mats.mirrorGlass, ghostOpacity * 1.3);
    applyMat(mats.pedalMetal, ghostOpacity * 1.5);
    applyMat(mats.pedalRubber, ghostOpacity * 1.2);
    applyMat(mats.speedoFace, ghostOpacity * 2.2);
    applyMat(mats.tachoFace, ghostOpacity * 2.2);
    applyMat(mats.tripLcd, ghostOpacity * 2.2);
    applyMat(mats.midLcd, ghostOpacity * 2.0);
    applyMat(mats.hvacLcd, ghostOpacity * 2.0);
    applyMat(mats.optitronNeedle, ghostOpacity * 2.8);
    applyMat(mats.hazardRed, ghostOpacity * 2.0);
  }, [mats, xrayMode, worldMode, clippingPlanes]);

  // 60 FPS Zero-GC Live Interior Animation Loop
  useFrame(({ clock }, rawDt) => {
    if (!showWagonBody) return;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const tel = liveSim.telemetry;
    const controls = useSimulatorStore.getState().controls;
    const st = animState.current;

    // 1. Authentic Optitron Ignition Backlight Wake-up
    const igOn = tel.ignitionState !== 'off';
    const targetGlow = igOn ? (controls.headlightsOn ? 1.25 : 1.0) : 0.08;
    st.optitronGlow += (targetGlow - st.optitronGlow) * Math.min(1, dt * 8);
    mats.speedoFace.emissiveIntensity = 1.05 * st.optitronGlow;
    mats.tachoFace.emissiveIntensity = 1.05 * st.optitronGlow;
    mats.tripLcd.emissiveIntensity = 1.15 * st.optitronGlow;
    mats.midLcd.emissiveIntensity = 0.95 * st.optitronGlow;
    mats.hvacLcd.emissiveIntensity = 0.9 * st.optitronGlow;
    mats.optitronNeedle.emissiveIntensity = 2.1 * Math.max(0.15, st.optitronGlow);

    // Hazard button flash when hazardsOn is enabled
    if (controls.hazardsOn) {
      const blink = Math.sin(clock.getElapsedTime() * 8.5) > 0 ? 2.2 : 0.35;
      mats.hazardRed.emissiveIntensity = blink;
    } else {
      mats.hazardRed.emissiveIntensity = 0.55;
    }

    // 2. Live Optitron Speedometer (0–240 km/h) & Tachometer (0–6000 RPM) 3D Needles
    const speedFrac = Math.min(1, Math.max(0, tel.vehicleSpeedKmh / 240));
    const rpmFrac = Math.min(1, Math.max(0, tel.rpm / 6000));
    const targetSpeedoRotZ = 2.25 - speedFrac * 4.5;
    const targetTachoRotZ = 2.25 - rpmFrac * 4.5;

    const needleAlpha = Math.min(1, dt * 14);
    st.speedoAngle += (targetSpeedoRotZ - st.speedoAngle) * needleAlpha;
    st.tachoAngle += (targetTachoRotZ - st.tachoAngle) * needleAlpha;

    if (speedoNeedleRef.current) {
      speedoNeedleRef.current.rotation.z = st.speedoAngle;
    }
    if (tachoNeedleRef.current) {
      tachoNeedleRef.current.rotation.z = st.tachoAngle;
    }

    // 3. Live EA60 6-Speed Manual Shifter Gate Click + Subtle Diesel Idle Tremor
    const [targetShiftX, targetShiftZ] = EA60_SHIFT_GATES[tel.selectedGear] ?? [0, 0];
    const shiftAlpha = Math.min(1, dt * 18);
    st.shiftRotX += (targetShiftX - st.shiftRotX) * shiftAlpha;
    st.shiftRotZ += (targetShiftZ - st.shiftRotZ) * shiftAlpha;

    if (shifterPivotRef.current) {
      const vibAmp = tel.rpm > 120 ? (0.0025 + tel.stallShudder * 0.015) : 0;
      const t = clock.getElapsedTime();
      shifterPivotRef.current.rotation.x = st.shiftRotX + Math.sin(t * 42) * vibAmp;
      shifterPivotRef.current.rotation.z = st.shiftRotZ + Math.cos(t * 35) * vibAmp;
    }

    // 4. Live Mechanical Handbrake Lever (~28° = -0.49 rad upward pull!)
    const hbEngaged = Boolean(tel.openWorld?.handbrakeActive || controls.handbrake);
    const targetHbRotX = hbEngaged ? -0.49 : -0.04;
    st.handbrakeRotX += (targetHbRotX - st.handbrakeRotX) * Math.min(1, dt * 14);
    if (handbrakePivotRef.current) {
      handbrakePivotRef.current.rotation.x = st.handbrakeRotX;
    }

    // 5. Live 3D Foot Pedals (Clutch, Brake, Accelerator)
    const pedalAlpha = Math.min(1, dt * 16);
    st.clutchPct += (controls.clutchPedalPct - st.clutchPct) * pedalAlpha;
    st.brakePct += (controls.brakePedalPct - st.brakePct) * pedalAlpha;
    st.throttlePct += (controls.throttle - st.throttlePct) * pedalAlpha;

    // Top-hinged pedals: resting at +0.22 rad (angled toward driver), pressing rotates negative toward firewall (+Z)!
    if (clutchPedalRef.current) {
      clutchPedalRef.current.rotation.x = 0.24 - st.clutchPct * 0.44;
    }
    if (brakePedalRef.current) {
      brakePedalRef.current.rotation.x = 0.22 - st.brakePct * 0.36;
    }
    if (accelPedalRef.current) {
      accelPedalRef.current.rotation.x = 0.26 - st.throttlePct * 0.46;
    }
  });

  if (!showWagonBody) return null;

  return (
    <group name="avensis-t25-cabin-interior">
      {/* MERGED STATIC CABIN ARCHITECTURE (9 ultra-lean draw calls total!) */}
      <mesh geometry={geos.dashSoft} material={mats.dashSoft} />
      <mesh geometry={geos.dashLower} material={mats.dashLower} />
      <mesh geometry={geos.titanium} material={mats.titanium} />
      <mesh geometry={geos.chrome} material={mats.chrome} />
      <mesh geometry={geos.leather} material={mats.leather} />
      <mesh geometry={geos.seatBolster} material={mats.seatBolster} />
      <mesh geometry={geos.seatInsert} material={mats.seatInsert} />
      <mesh geometry={geos.carpet} material={mats.carpet} />
      <mesh geometry={geos.headliner} material={mats.headliner} />

      {/* INTERIOR REARVIEW MIRROR GLASS FACE (facing driver -Z at [0, 8.65, -7.95]) */}
      <mesh
        geometry={geos.mirrorGlassGeo}
        material={mats.mirrorGlass}
        position={[0, 8.65, -7.95]}
        rotation={[0, Math.PI, 0]}
      />

      {/* UPPER HOODED MULTI-INFO DISPLAY (MID) AMBER SCREEN */}
      <group position={[0, 6.16, -6.24]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={geos.midLcdGeo} material={mats.midLcd} rotation={[-0.12, 0, 0]} />
      </group>

      {/* DUAL-ZONE HVAC AMBER LCD STRIP & HAZARD TRIANGLE BUTTON */}
      <group position={[0, 3.22, -7.12]} rotation={[0, Math.PI, 0]}>
        <mesh geometry={geos.hvacLcdGeo} material={mats.hvacLcd} rotation={[-0.42, 0, 0]} />
      </group>
      <mesh position={[0, 4.92, -6.4]} rotation={[0.35, 0, 0]} material={mats.hazardRed}>
        <boxGeometry args={[0.32, 0.22, 0.08]} />
      </mesh>

      {/* =====================================================================
          AUTHENTIC AVENSIS T25 OPTITRON AMBER INSTRUMENT CLUSTER
          Positioned at [3.38, 5.45, -5.85] (cleanly forward of Steering Wheel [3.38, 5.25, -7.95]!)
          Outer rotation Y=PI faces driver (-Z), inner X=-0.14 tilts face slightly upward to driver eyes!
         ===================================================================== */}
      <group position={[3.38, 5.45, -5.85]} rotation={[0, Math.PI, 0]}>
        <group rotation={[-0.14, 0, 0]}>
          {/* Left Dial (Driver's Left = local -X -> world +X): Speedometer 0–240 km/h */}
          <group position={[-0.76, 0.01, 0]}>
            <mesh geometry={geos.gaugeFaceGeo} material={mats.speedoFace} />
            <group ref={speedoNeedleRef} position={[0, 0, 0.025]} rotation={[0, 0, 2.25]}>
              <mesh geometry={geos.needleGeo} material={mats.optitronNeedle} />
              <mesh geometry={geos.needleCapGeo} material={mats.dashLower} position={[0, 0, 0.012]} />
            </group>
          </group>

          {/* Center Glowing Amber Optitron LCD Trip / Temp / Fuel Strip */}
          <mesh geometry={geos.tripLcdGeo} material={mats.tripLcd} position={[0, 0.01, 0.005]} />

          {/* Right Dial (Driver's Right = local +X -> world -X): Tachometer 0–6000 RPM */}
          <group position={[0.76, 0.01, 0]}>
            <mesh geometry={geos.gaugeFaceGeo} material={mats.tachoFace} />
            <group ref={tachoNeedleRef} position={[0, 0, 0.025]} rotation={[0, 0, 2.25]}>
              <mesh geometry={geos.needleGeo} material={mats.optitronNeedle} />
              <mesh geometry={geos.needleCapGeo} material={mats.dashLower} position={[0, 0, 0.012]} />
            </group>
          </group>
        </group>
      </group>

      {/* =====================================================================
          LIVE ANIMATED EA60 6-SPEED MANUAL SHIFTER (X = 0.0, Y = 2.2, Z = -10.4)
         ===================================================================== */}
      <group ref={shifterPivotRef} position={[0.0, 2.2, -10.4]}>
        <mesh geometry={geos.shiftBootGeo} material={mats.leather} />
        <mesh geometry={geos.shiftShaftGeo} material={mats.chrome} />
        <mesh geometry={geos.shiftKnobGeo} material={mats.leather} />
        <mesh geometry={geos.shiftKnobCapGeo} material={mats.chrome} />
      </group>

      {/* =====================================================================
          LIVE ANIMATED MECHANICAL HANDBRAKE LEVER (X = 0.88, Y = 1.65, Z = -13.2)
         ===================================================================== */}
      <group ref={handbrakePivotRef} position={[0.88, 1.65, -13.2]}>
        <mesh geometry={geos.hbArmGeo} material={mats.dashLower} />
        <mesh geometry={geos.hbGripGeo} material={mats.leather} />
        <mesh geometry={geos.hbButtonGeo} material={mats.chrome} />
      </group>

      {/* =====================================================================
          LIVE ANIMATED 3D FOOT PEDALS (Clutch, Brake, Accelerator near Z = -4.6)
         ===================================================================== */}
      {/* Clutch Pedal (Driver Leftmost +X = 4.35) */}
      <group ref={clutchPedalRef} position={[4.35, 2.28, -4.55]} rotation={[0.24, 0, 0]}>
        <mesh geometry={geos.pedalArmGeo} material={mats.pedalMetal} />
        <mesh geometry={geos.clutchPadGeo} material={mats.pedalRubber} />
      </group>

      {/* Brake Pedal (Center X = 3.32) */}
      <group ref={brakePedalRef} position={[3.32, 2.28, -4.55]} rotation={[0.22, 0, 0]}>
        <mesh geometry={geos.pedalArmGeo} material={mats.pedalMetal} />
        <mesh geometry={geos.brakePadGeo} material={mats.pedalRubber} />
      </group>

      {/* Accelerator Pedal (Driver Rightmost X = 2.32) */}
      <group ref={accelPedalRef} position={[2.32, 2.28, -4.55]} rotation={[0.26, 0, 0]}>
        <mesh geometry={geos.pedalArmGeo} material={mats.pedalMetal} />
        <mesh geometry={geos.accelPadGeo} material={mats.pedalRubber} />
      </group>
    </group>
  );
});
