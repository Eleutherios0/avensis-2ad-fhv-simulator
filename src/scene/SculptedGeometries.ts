import * as THREE from 'three';

/**
 * Procedural automotive CAD geometry builders so every 2AD-FHV component has an
 * unmistakable real-world silhouette instead of generic rectangular boxes.
 */

/** Tapered oval/cylindrical catalyst, resonator or muffler shell using LatheGeometry */
export function createTaperedCanisterGeometry(
  bodyRadius: number,
  neckRadius: number,
  bodyLength: number,
  coneLength: number,
  radialSegments: number = 20,
  flattenZ: number = 1.0
): THREE.BufferGeometry {
  const halfBody = bodyLength * 0.5;
  const totalHalf = halfBody + coneLength;
  const pts = [
    new THREE.Vector2(neckRadius, -totalHalf),
    new THREE.Vector2(neckRadius, -totalHalf + 0.08),
    new THREE.Vector2(bodyRadius, -halfBody),
    new THREE.Vector2(bodyRadius, halfBody),
    new THREE.Vector2(neckRadius, totalHalf - 0.08),
    new THREE.Vector2(neckRadius, totalHalf),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  if (flattenZ !== 1.0) {
    geo.scale(1, 1, flattenZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted stepped engine block cross-section (narrow crankcase skirt -> wider cylinder deck) */
export function createSculptedBlockGeometry(lengthX: number = 4.05): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Profile in Z-Y plane, then extruded along X
  shape.moveTo(-0.88, -0.58);
  shape.lineTo(0.88, -0.58);
  shape.lineTo(0.92, 0.25);
  shape.lineTo(0.76, 0.72);
  shape.lineTo(0.82, 2.38);
  shape.lineTo(-0.82, 2.38);
  shape.lineTo(-0.76, 0.72);
  shape.lineTo(-0.92, 0.25);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  // Center along X and rotate so extrusion axis becomes X
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted contoured DOHC 16V aluminum cylinder head + cam carrier profile */
export function createCylinderHeadGeometry(lengthX: number = 4.02): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.84, 0.0);
  shape.lineTo(0.84, 0.0);
  shape.lineTo(0.9, 0.52);
  shape.lineTo(0.74, 0.88);
  shape.lineTo(-0.74, 0.88);
  shape.lineTo(-0.9, 0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Twin-cam contoured ribbed valve cover (distinctive twin raised cam humps!) */
export function createValveCoverGeometry(lengthX: number = 3.92): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.76, 0.0);
  shape.lineTo(0.76, 0.0);
  shape.lineTo(0.72, 0.34);
  shape.quadraticCurveTo(0.45, 0.52, 0.18, 0.32);
  shape.lineTo(-0.18, 0.32);
  shape.quadraticCurveTo(-0.45, 0.52, -0.72, 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted tapered oil sump pan (deeper rear pickup well) */
export function createOilSumpGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.95, 0.0);
  shape.lineTo(1.95, 0.0);
  shape.lineTo(1.82, -0.45);
  shape.lineTo(0.55, -0.52);
  shape.lineTo(0.32, -0.95);
  shape.lineTo(-1.55, -0.95);
  shape.lineTo(-1.82, -0.45);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.74);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted snail-shell turbocharger volute housing */
export function createTurboVoluteGeometry(
  majorRadius: number = 0.36,
  tubeRadius: number = 0.16
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2.15;
    const r = majorRadius * (0.72 + 0.38 * t);
    pts.push(new THREE.Vector3(0, Math.cos(angle) * r, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 28, tubeRadius, 10, false);
}

/** Sculpted contoured intake airbox with chamfered top lid */
export function createAirboxGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.52, -0.44);
  shape.lineTo(0.52, -0.44);
  shape.lineTo(0.56, 0.22);
  shape.lineTo(0.38, 0.48);
  shape.lineTo(-0.42, 0.48);
  shape.lineTo(-0.56, 0.18);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.48);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted saddle-shaped 60L diesel fuel tank */
export function createFuelTankGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.35, -0.35);
  shape.lineTo(-0.32, -0.35);
  shape.lineTo(-0.18, -0.05);
  shape.lineTo(0.18, -0.05);
  shape.lineTo(0.32, -0.35);
  shape.lineTo(1.35, -0.35);
  shape.lineTo(1.42, 0.24);
  shape.lineTo(1.18, 0.42);
  shape.lineTo(-1.18, 0.42);
  shape.lineTo(-1.42, 0.24);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.775);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted 6-speed transaxle gearbox casing (bellhousing -> tapered gear case) */
export function createGearboxGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(0.98, 0.05),
    new THREE.Vector2(1.02, 0.55),
    new THREE.Vector2(0.76, 1.05),
    new THREE.Vector2(0.68, 1.85),
    new THREE.Vector2(0.52, 2.25),
    new THREE.Vector2(0.05, 2.32),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Rounded trapezoidal oval muffler box */
export function createOvalMufflerGeometry(
  widthX: number = 0.92,
  heightY: number = 0.56,
  lengthZ: number = 1.65
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const rx = widthX * 0.5;
  const ry = heightY * 0.5;
  shape.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthZ,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -lengthZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Egg-shaped DOHC cam lobe profile (nose points toward +Y in local Y-Z plane, extruded along X) */
export function createCamLobeGeometry(
  baseRadius: number = 0.105,
  noseLift: number = 0.085,
  widthX: number = 0.085
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Smooth raised lobe nose centered at angle = 0 (+Y axis)
    const noseFactor = Math.pow(Math.max(0, Math.cos(a)), 2.4);
    const r = baseRadius + noseLift * noseFactor;
    const z = Math.sin(a) * r;
    const y = Math.cos(a) * r;
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: widthX,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -widthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Fan-shaped forged crankshaft counterweight web (in Y-Z plane, opposing crank pin along -Y) */
export function createCrankCounterweightGeometry(thicknessX: number = 0.1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14, 0.48);
  shape.lineTo(0.14, 0.48);
  shape.lineTo(0.2, 0.05);
  shape.absarc(0, -0.06, 0.42, -0.22, -Math.PI + 0.22, true);
  shape.lineTo(-0.2, 0.05);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessX,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thicknessX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Filleted automotive housing (battery, ABS block, fuse box, ECU) with rounded corners & bevels */
export function createRoundedBoxGeometry(
  w: number,
  h: number,
  d: number,
  r: number = 0.08
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.04, d - cr * 0.8),
    bevelEnabled: true,
    bevelThickness: cr * 0.4,
    bevelSize: cr * 0.35,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(d - cr * 0.8) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Curved C-shaped wrap-around automotive brake caliper hugging the brake rotor */
export function createBrakeCaliperGeometry(
  rotorRadius: number = 1.48,
  thicknessX: number = 0.44
): THREE.BufferGeometry {
  const rIn = rotorRadius * 0.68;
  const rOut = rotorRadius * 1.07;
  const a0 = -0.38;
  const a1 = 0.38;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, a0, a1, false);
  shape.absarc(0, 0, rIn, a1, a0, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessX,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thicknessX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Hydroformed V-shaped tubular A-arm wishbone (Front lower control arm / Rear double-wishbone arm) */
export function createWishboneArmGeometry(
  reachX: number,
  spreadZ: number,
  tubeR: number = 0.11
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, 0, -spreadZ * 0.5),
    new THREE.Vector3(reachX * 0.65, 0.08, -spreadZ * 0.28),
    new THREE.Vector3(reachX, 0.14, 0),
    new THREE.Vector3(reachX * 0.65, 0.08, spreadZ * 0.28),
    new THREE.Vector3(0, 0, spreadZ * 0.5),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, tubeR, 8, false);
}

/** Hydroformed closed-loop curved steel subframe (Подрамник) */
export function createSubframeLoopGeometry(
  halfW: number,
  halfZ: number,
  tubeR: number = 0.18
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(-halfW, 0, halfZ * 0.85),
    new THREE.Vector3(0, 0.06, halfZ),
    new THREE.Vector3(halfW, 0, halfZ * 0.85),
    new THREE.Vector3(halfW * 1.04, 0.08, 0),
    new THREE.Vector3(halfW, 0, -halfZ * 0.85),
    new THREE.Vector3(0, 0.06, -halfZ),
    new THREE.Vector3(-halfW, 0, -halfZ * 0.85),
    new THREE.Vector3(-halfW * 1.04, 0.08, 0),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, tubeR, 10, true);
}
