import * as THREE from 'three';

/**
 * Procedural automotive CAD geometry builders so every 2AD-FHV component has an
 * unmistakable real-world silhouette instead of generic rectangular boxes.
 */

/** Tapered oval/cylindrical catalyst, resonator or muffler shell with stamped heat-shield ribs & end-flange collars */
export function createTaperedCanisterGeometry(
  bodyRadius: number,
  neckRadius: number,
  bodyLength: number,
  coneLength: number,
  radialSegments: number = 40,
  flattenZ: number = 1.0
): THREE.BufferGeometry {
  const halfBody = bodyLength * 0.5;
  const totalHalf = halfBody + coneLength;
  const ribOut = bodyRadius * 1.045;
  const flangeR = neckRadius * 1.48;
  const pts = [
    // Inlet flange collar -> tapered entry cone
    new THREE.Vector2(neckRadius, -totalHalf),
    new THREE.Vector2(flangeR, -totalHalf),
    new THREE.Vector2(flangeR, -totalHalf + 0.055),
    new THREE.Vector2(neckRadius * 1.08, -totalHalf + 0.075),
    new THREE.Vector2(neckRadius * 1.15, -totalHalf + 0.14),
    new THREE.Vector2(bodyRadius * 0.96, -halfBody - 0.04),
    new THREE.Vector2(bodyRadius, -halfBody),
    // Stamped stiffening ribs along canister barrel
    new THREE.Vector2(bodyRadius, -halfBody * 0.62),
    new THREE.Vector2(ribOut, -halfBody * 0.54),
    new THREE.Vector2(bodyRadius, -halfBody * 0.46),
    new THREE.Vector2(bodyRadius, -halfBody * 0.08),
    new THREE.Vector2(ribOut, 0.0),
    new THREE.Vector2(bodyRadius, halfBody * 0.08),
    new THREE.Vector2(bodyRadius, halfBody * 0.46),
    new THREE.Vector2(ribOut, halfBody * 0.54),
    new THREE.Vector2(bodyRadius, halfBody * 0.62),
    new THREE.Vector2(bodyRadius, halfBody),
    new THREE.Vector2(bodyRadius * 0.96, halfBody + 0.04),
    // Exit cone -> outlet flange collar
    new THREE.Vector2(neckRadius * 1.15, totalHalf - 0.14),
    new THREE.Vector2(neckRadius * 1.08, totalHalf - 0.075),
    new THREE.Vector2(flangeR, totalHalf - 0.055),
    new THREE.Vector2(flangeR, totalHalf),
    new THREE.Vector2(neckRadius, totalHalf),
  ];
  const geo = new THREE.LatheGeometry(pts, Math.max(36, radialSegments));
  if (flattenZ !== 1.0) {
    geo.scale(1, 1, flattenZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted stepped engine block cross-section with crankcase girdle flange, side casting webs & deck lip */
export function createSculptedBlockGeometry(lengthX: number = 4.05): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Profile in Z-Y plane, then extruded along X (rich multi-stepped cast-aluminum 2AD-FHV profile!)
  shape.moveTo(-0.92, -0.58);
  shape.lineTo(0.92, -0.58);
  shape.lineTo(0.96, -0.42);
  shape.lineTo(0.88, -0.34);
  shape.lineTo(0.94, 0.18);
  shape.lineTo(0.82, 0.32);
  shape.lineTo(0.76, 0.72);
  shape.lineTo(0.84, 1.15);
  shape.lineTo(0.79, 1.55);
  shape.lineTo(0.86, 2.24);
  shape.lineTo(0.83, 2.38);
  shape.lineTo(-0.83, 2.38);
  shape.lineTo(-0.86, 2.24);
  shape.lineTo(-0.79, 1.55);
  shape.lineTo(-0.84, 1.15);
  shape.lineTo(-0.76, 0.72);
  shape.lineTo(-0.82, 0.32);
  shape.lineTo(-0.94, 0.18);
  shape.lineTo(-0.88, -0.34);
  shape.lineTo(-0.96, -0.42);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.042,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted contoured DOHC 16V aluminum cylinder head + intake/exhaust port flanges & cam carrier ledge */
export function createCylinderHeadGeometry(lengthX: number = 4.02): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.86, 0.0);
  shape.lineTo(0.86, 0.0);
  shape.lineTo(0.94, 0.16);
  shape.lineTo(0.94, 0.44);
  shape.lineTo(0.85, 0.56);
  shape.lineTo(0.82, 0.76);
  shape.lineTo(0.72, 0.88);
  shape.lineTo(-0.72, 0.88);
  shape.lineTo(-0.82, 0.76);
  shape.lineTo(-0.85, 0.56);
  shape.lineTo(-0.94, 0.44);
  shape.lineTo(-0.94, 0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Twin-cam contoured ribbed valve cover (distinctive twin raised cam humps + recessed central piezo valley + bolt flange!) */
export function createValveCoverGeometry(lengthX: number = 3.92): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.79, 0.0);
  shape.lineTo(0.79, 0.0);
  shape.lineTo(0.79, 0.08);
  shape.lineTo(0.73, 0.11);
  shape.lineTo(0.71, 0.34);
  shape.quadraticCurveTo(0.46, 0.55, 0.2, 0.36);
  shape.lineTo(0.15, 0.28);
  shape.lineTo(-0.15, 0.28);
  shape.lineTo(-0.2, 0.36);
  shape.quadraticCurveTo(-0.46, 0.55, -0.71, 0.34);
  shape.lineTo(-0.73, 0.11);
  shape.lineTo(-0.79, 0.08);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lengthX,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -lengthX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted tapered oil sump pan (mounting flange lip + deeper rear pickup well + bottom cooling ridges) */
export function createOilSumpGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.02, 0.0);
  shape.lineTo(2.02, 0.0);
  shape.lineTo(2.02, -0.07);
  shape.lineTo(1.88, -0.1);
  shape.lineTo(1.78, -0.46);
  shape.lineTo(0.58, -0.52);
  shape.lineTo(0.34, -0.96);
  shape.lineTo(-1.54, -0.96);
  shape.lineTo(-1.82, -0.46);
  shape.lineTo(-1.88, -0.1);
  shape.lineTo(-2.02, -0.07);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.52,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 4,
  });
  geo.translate(0, 0, -0.76);
  geo.computeVertexNormals();
  return geo;
}

/** High-poly TRUE tapered snail-shell turbocharger volute housing (expanding cross-section A/R scroll!) */
export function createTurboVoluteGeometry(
  majorRadius: number = 0.36,
  tubeRadius: number = 0.16
): THREE.BufferGeometry {
  const uSegs = 48;
  const vSegs = 22;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const t = i / uSegs;
    const angle = t * Math.PI * 2.18;
    // Spiral scroll center expands smoothly while cross-sectional radius grows from tongue -> outlet!
    const R = majorRadius * (0.64 + 0.48 * t);
    const rTube = tubeRadius * (0.48 + 0.72 * t);
    const cy = Math.cos(angle) * R;
    const cz = Math.sin(angle) * R;
    const ny = Math.cos(angle);
    const nz = Math.sin(angle);

    for (let j = 0; j <= vSegs; j++) {
      const phi = (j / vSegs) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const x = sinP * rTube;
      const y = cy + ny * cosP * rTube;
      const z = cz + nz * cosP * rTube;
      positions.push(x, y, z);
    }
  }

  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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

/** High-poly sculpted 6-speed EA60 transaxle gearbox casing (bellhousing flange -> ribbed gear case -> end cap) */
export function createGearboxGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.05, 0.0),
    new THREE.Vector2(1.06, 0.0),
    new THREE.Vector2(1.06, 0.09),
    new THREE.Vector2(0.98, 0.14),
    new THREE.Vector2(1.03, 0.54),
    new THREE.Vector2(0.88, 0.84),
    new THREE.Vector2(0.82, 0.92),
    new THREE.Vector2(0.76, 1.05),
    new THREE.Vector2(0.79, 1.16),
    new THREE.Vector2(0.72, 1.24),
    new THREE.Vector2(0.69, 1.72),
    new THREE.Vector2(0.73, 1.82),
    new THREE.Vector2(0.64, 1.92),
    new THREE.Vector2(0.52, 2.24),
    new THREE.Vector2(0.44, 2.34),
    new THREE.Vector2(0.05, 2.36),
  ];
  const geo = new THREE.LatheGeometry(pts, 38);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Rounded trapezoidal oval muffler box with smooth 36-segment perimeter */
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
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
    curveSegments: 36,
  });
  geo.translate(0, 0, -lengthZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/** High-poly egg-shaped DOHC cam lobe profile (40 segments, nose points toward +Y) */
export function createCamLobeGeometry(
  baseRadius: number = 0.105,
  noseLift: number = 0.085,
  widthX: number = 0.085
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 40;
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

/**
 * True Lathe-Contoured 205/55 R16 Radial Automotive Tire (axis aligned along X!):
 * - Bulging curved sidewalls, smooth rounded tread shoulders, crowned contact patch,
 *   and 4 sculpted circumferential rain-drainage tread grooves (ZERO tin-can cylinders or brick paddles!).
 */
export function createContouredRadialTireGeometry(
  tireRadius: number = 3.16,
  rimRadius: number = 2.03,
  tireWidth: number = 2.05
): THREE.BufferGeometry {
  const hw = tireWidth * 0.5;
  const bulgeW = hw * 1.06;
  const treadHalfW = hw * 0.82;
  const grooveR = tireRadius - 0.075;

  // LatheGeometry revolves (radius=x, axial=y) around local Y axis -> rotateZ(-PI/2) aligns wheel axis with X!
  const profile: Array<[number, number]> = [
    [rimRadius - 0.02, -hw * 0.86],
    [rimRadius + 0.12, -hw * 0.94],
    [rimRadius + 0.48, -bulgeW],
    [rimRadius + 0.82, -bulgeW * 0.99],
    [tireRadius - 0.16, -hw * 0.93],
    [tireRadius - 0.05, -treadHalfW],
    // Tread face with 4 realistic circumferential rain grooves
    [tireRadius - 0.015, -treadHalfW * 0.72],
    [grooveR, -treadHalfW * 0.66],
    [grooveR, -treadHalfW * 0.58],
    [tireRadius - 0.005, -treadHalfW * 0.52],
    [tireRadius, -treadHalfW * 0.24],
    [grooveR, -treadHalfW * 0.19],
    [grooveR, -treadHalfW * 0.11],
    [tireRadius, 0.0],
    [grooveR, treadHalfW * 0.11],
    [grooveR, treadHalfW * 0.19],
    [tireRadius, treadHalfW * 0.24],
    [tireRadius - 0.005, treadHalfW * 0.52],
    [grooveR, treadHalfW * 0.58],
    [grooveR, treadHalfW * 0.66],
    [tireRadius - 0.015, treadHalfW * 0.72],
    // Right shoulder -> sidewall bulge -> bead
    [tireRadius - 0.05, treadHalfW],
    [tireRadius - 0.16, hw * 0.93],
    [rimRadius + 0.82, bulgeW * 0.99],
    [rimRadius + 0.48, bulgeW],
    [rimRadius + 0.12, hw * 0.94],
    [rimRadius - 0.02, hw * 0.86],
  ];

  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flush-Inset Contoured Tire Tread Motion Marker (sits FLUSH inside the tread crown so wheel rotation
 * & FWD/Reverse gear state remain effortless to read without any protruding paddle bricks!).
 */
export function createFlushTreadMarkerGeometry(tireWidth: number = 2.05): THREE.BufferGeometry {
  return createRoundedBoxGeometry(tireWidth * 0.68, 0.032, 0.14, 0.012);
}

/**
 * Sculpted Toyota Avensis T25 Facelift 5-Twin-Spoke Alloy Wheel Rim Face (extruded & beveled, axis along X!):
 * - Outer rim flange ring + 10 contoured window openings forming 5 split twin spokes + recessed 5-lug center hub!
 */
export function createAvensisAlloyRimFaceGeometry(rimRadius: number = 2.03): THREE.BufferGeometry {
  const outerShape = new THREE.Shape();
  outerShape.absarc(0, 0, rimRadius * 0.96, 0, Math.PI * 2, false);

  // Carve 10 sculpted trapezoidal/teardrop spoke windows (5 wide windows between twin-spoke pairs + 5 narrow split-spoke slots!)
  for (let k = 0; k < 5; k++) {
    const baseAng = (k / 5) * Math.PI * 2;

    // 1. Wide ventilation window between twin-spoke pairs (clearly reveals brake rotor & red caliper behind!)
    const wHole = new THREE.Path();
    const a0 = baseAng + 0.18;
    const a1 = baseAng + (Math.PI * 2) / 5 - 0.18;
    const rInW = rimRadius * 0.34;
    const rOutW = rimRadius * 0.86;
    wHole.absarc(0, 0, rOutW, a0, a1, false);
    wHole.absarc(0, 0, rInW, a1 - 0.06, a0 + 0.06, true);
    wHole.closePath();
    outerShape.holes.push(wHole);

    // 2. Narrow split-spoke slot inside each twin spoke
    const sHole = new THREE.Path();
    const s0 = baseAng - 0.055;
    const s1 = baseAng + 0.055;
    const rInS = rimRadius * 0.42;
    const rOutS = rimRadius * 0.84;
    sHole.absarc(0, 0, rOutS, s0, s1, false);
    sHole.absarc(0, 0, rInS, s1 - 0.015, s0 + 0.015, true);
    sHole.closePath();
    outerShape.holes.push(sHole);
  }

  const geo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.028,
    bevelSegments: 2,
    curveSegments: 28,
  });
  geo.translate(0, 0, -0.08);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Stepped Alloy Wheel Drop-Center Inner Barrel + Machined Outer Rim Lip Flange (axis along X) */
export function createAlloyRimBarrelGeometry(
  rimRadius: number = 2.03,
  tireWidth: number = 2.05
): THREE.BufferGeometry {
  const hw = tireWidth * 0.44;
  const pts = [
    new THREE.Vector2(rimRadius + 0.07, -hw),
    new THREE.Vector2(rimRadius - 0.03, -hw * 0.88),
    new THREE.Vector2(rimRadius - 0.16, -hw * 0.32),
    new THREE.Vector2(rimRadius - 0.16, hw * 0.25),
    new THREE.Vector2(rimRadius - 0.03, hw * 0.88),
    new THREE.Vector2(rimRadius + 0.07, hw),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic 2AD-FHV Aluminum Diesel Piston (NCF288E p.1187):
 * - Stepped shallow toroidal omega combustion bowl in crown + 3 machined piston-ring grooves!
 */
export function createDieselPistonGeometry(
  boreRadius: number = 0.43,
  height: number = 0.56
): THREE.BufferGeometry {
  const r = boreRadius * 0.945;
  const rg = r * 0.91;
  const topY = height * 0.5;
  const botY = -height * 0.5;

  const pts = [
    // Center raised omega pip -> toroidal bowl trough -> stepped lip -> piston crown
    new THREE.Vector2(0.0, topY - 0.045),
    new THREE.Vector2(r * 0.18, topY - 0.065),
    new THREE.Vector2(r * 0.38, topY - 0.135),
    new THREE.Vector2(r * 0.52, topY - 0.095),
    new THREE.Vector2(r * 0.58, topY),
    new THREE.Vector2(r * 0.96, topY),
    new THREE.Vector2(r, topY - 0.02),
    // Ring groove 1 (Top compression ring)
    new THREE.Vector2(r, topY - 0.075),
    new THREE.Vector2(rg, topY - 0.075),
    new THREE.Vector2(rg, topY - 0.105),
    new THREE.Vector2(r, topY - 0.105),
    // Ring groove 2 (2nd scraper ring)
    new THREE.Vector2(r, topY - 0.145),
    new THREE.Vector2(rg, topY - 0.145),
    new THREE.Vector2(rg, topY - 0.175),
    new THREE.Vector2(r, topY - 0.175),
    // Ring groove 3 (Oil control ring)
    new THREE.Vector2(r, topY - 0.215),
    new THREE.Vector2(rg, topY - 0.215),
    new THREE.Vector2(rg, topY - 0.25),
    new THREE.Vector2(r, topY - 0.25),
    // Skirt down to bottom chamfer
    new THREE.Vector2(r, botY + 0.03),
    new THREE.Vector2(r * 0.88, botY),
    new THREE.Vector2(r * 0.78, botY),
    new THREE.Vector2(r * 0.78, topY - 0.3),
    new THREE.Vector2(0.0, topY - 0.3),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Forged Steel Tapered I-Beam Connecting Rod (replaces rectangular BoxGeometry stick!):
 * - Flared big-end crank bearing saddle + tapered shank + rounded small-end wrist-pin eye!
 */
export function createForgedConnectingRodGeometry(rodLength: number = 1.52): THREE.BufferGeometry {
  const halfL = rodLength * 0.5;
  const shape = new THREE.Shape();
  // Profile in Z-Y plane, extruded along X (includes half-circular crank journal saddle at bottom!)
  shape.moveTo(-0.24, -halfL - 0.04);
  shape.lineTo(-0.24, -halfL + 0.08);
  shape.quadraticCurveTo(-0.11, -halfL + 0.3, -0.072, 0);
  shape.quadraticCurveTo(-0.068, halfL - 0.22, -0.125, halfL);
  shape.absarc(0, halfL, 0.125, Math.PI, 0, true);
  shape.quadraticCurveTo(0.068, halfL - 0.22, 0.072, 0);
  shape.quadraticCurveTo(0.11, -halfL + 0.3, 0.24, -halfL + 0.08);
  shape.lineTo(0.24, -halfL - 0.04);
  shape.absarc(0, -halfL - 0.04, 0.15, 0, Math.PI, false);
  shape.closePath();

  // Small-end wrist-pin bore hole
  const pinHole = new THREE.Path();
  pinHole.absarc(0, halfL, 0.058, 0, Math.PI * 2, true);
  shape.holes.push(pinHole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.045);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Finned Cast-Aluminum Denso Smart Alternator Housing (36-seg Lathe with deep cooling fins & mounting ears) */
export function createAlternatorHousingGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.05, -0.36),
    new THREE.Vector2(0.32, -0.36),
    new THREE.Vector2(0.42, -0.26),
    new THREE.Vector2(0.45, -0.16),
    new THREE.Vector2(0.38, -0.12),
    new THREE.Vector2(0.45, -0.07),
    new THREE.Vector2(0.38, -0.03),
    new THREE.Vector2(0.45, 0.02),
    new THREE.Vector2(0.38, 0.06),
    new THREE.Vector2(0.45, 0.11),
    new THREE.Vector2(0.44, 0.25),
    new THREE.Vector2(0.36, 0.33),
    new THREE.Vector2(0.16, 0.36),
    new THREE.Vector2(0.05, 0.36),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Toothed Spur Gear / Flywheel Ring Gear (extruded along X axis!):
 * Used for both the 48-tooth LuK Dual-Mass Flywheel Ring Gear (R=0.96) and the 10-tooth Starter Bendix Pinion Gear (R=0.17)
 * so the user can visibly watch the Starter Bendix slide into mesh and turn the flywheel teeth!
 */
export function createToothedGearGeometry(
  pitchRadius: number,
  toothHeight: number,
  numTeeth: number,
  thicknessX: number,
  boreRadius: number = 0
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const rInner = pitchRadius - toothHeight * 0.45;
  const rOuter = pitchRadius + toothHeight * 0.55;
  const step = (Math.PI * 2) / numTeeth;

  for (let i = 0; i < numTeeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * rInner;
    const p0y = Math.sin(a0) * rInner;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rInner, Math.sin(a1) * rInner);
    shape.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
    shape.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
    shape.lineTo(Math.cos(a4) * rInner, Math.sin(a4) * rInner);
  }
  shape.closePath();

  if (boreRadius > 0.01) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessX,
    bevelEnabled: true,
    bevelThickness: Math.min(0.015, thicknessX * 0.15),
    bevelSize: Math.min(0.012, toothHeight * 0.18),
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thicknessX * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 5-Ribbed Accordion Rubber CV Joint Boot (axis along Y, drop-in replacement for plain CylinderGeometry cone):
 * Used on inner Tripod & outer Birfield CV joints of the Avensis T25 driveshafts.
 */
export function createRibbedCvBootGeometry(
  bigRadius: number = 0.25,
  smallRadius: number = 0.115,
  length: number = 0.44,
  ribs: number = 4
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const halfL = length * 0.5;
  pts.push(new THREE.Vector2(smallRadius, -halfL));
  pts.push(new THREE.Vector2(smallRadius * 1.04, -halfL + 0.05));

  const span = length - 0.12;
  for (let i = 0; i < ribs; i++) {
    const t0 = i / ribs;
    const tPeak = (i + 0.5) / ribs;
    const t1 = (i + 1) / ribs;
    const rBase0 = smallRadius + (bigRadius - smallRadius) * t0;
    const rPeak = smallRadius + (bigRadius - smallRadius) * tPeak + 0.036;
    const rBase1 = smallRadius + (bigRadius - smallRadius) * t1 * 0.92;
    pts.push(new THREE.Vector2(rBase0, -halfL + 0.06 + span * t0));
    pts.push(new THREE.Vector2(rPeak, -halfL + 0.06 + span * tPeak));
    pts.push(new THREE.Vector2(rBase1, -halfL + 0.06 + span * t1));
  }

  pts.push(new THREE.Vector2(bigRadius, halfL - 0.04));
  pts.push(new THREE.Vector2(bigRadius, halfL));
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Taut Multi-Ribbed Flat 6PK Serpentine Belt Ribbon (extruded along X axis at xCenter):
 * Wraps cleanly around the outer tangent perimeter of all accessory pulleys (Crank, Alternator, Tensioner, Water Pump, PAS, A/C).
 */
export function createFlatSerpentineBeltGeometry(
  loopPointsYZ: Array<[number, number]>,
  xCenter: number = -2.36,
  beltWidthX: number = 0.115,
  beltThickness: number = 0.032
): THREE.BufferGeometry {
  const pts3 = loopPointsYZ.map(([y, z]) => new THREE.Vector3(0, y, z));
  const curve = new THREE.CatmullRomCurve3(pts3, true, 'centripetal', 0.18);
  const samples = 110;
  const outerShape = new THREE.Shape();
  const innerPath = new THREE.Path();

  const sampled = curve.getSpacedPoints(samples);
  for (let i = 0; i < samples; i++) {
    const prev = sampled[(i - 1 + samples) % samples];
    const curr = sampled[i];
    const next = sampled[(i + 1) % samples];
    const tanY = next.y - prev.y;
    const tanZ = next.z - prev.z;
    const len = Math.hypot(tanY, tanZ) || 1;
    // Outward normal in Z-Y plane
    const ny = -tanZ / len;
    const nz = tanY / len;

    const oz = curr.z + nz * (beltThickness * 0.5);
    const oy = curr.y + ny * (beltThickness * 0.5);
    const iz = curr.z - nz * (beltThickness * 0.5);
    const iy = curr.y - ny * (beltThickness * 0.5);

    if (i === 0) {
      outerShape.moveTo(oz, oy);
      innerPath.moveTo(iz, iy);
    } else {
      outerShape.lineTo(oz, oy);
      innerPath.lineTo(iz, iy);
    }
  }
  outerShape.closePath();
  innerPath.closePath();
  outerShape.holes.push(innerPath);

  const geo = new THREE.ExtrudeGeometry(outerShape, {
    depth: beltWidthX,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -beltWidthX * 0.5);
  // CRITICAL: rotateY(-PI/2) maps (shapeX=+Z, shapeY=+Y, depth) -> (-depth, +Y, +Z), preserving exact +Z pulley coords!
  geo.rotateY(-Math.PI / 2);
  geo.translate(xCenter, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True Ported Cast Manifold Head Flange with 4 Open Through-Holes (Exhaust & Intake Manifolds):
 * Replaces solid closed rectangular slabs with a real machined flange showing 4 open circular ports
 * aligned with CYLINDER_X = [-1.44, -0.48, +0.48, +1.44]!
 */
export function createPortedManifoldFlangeGeometry(
  widthX: number = 3.52,
  heightY: number = 0.44,
  thicknessZ: number = 0.085,
  portCentersX: readonly number[] = [-1.44, -0.48, 0.48, 1.44],
  portRadius: number = 0.118
): THREE.BufferGeometry {
  const hw = widthX * 0.5;
  const hh = heightY * 0.5;
  const r = 0.06;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  shape.closePath();

  // Cut 4 true circular through-port holes aligned with all 4 cylinders!
  for (const cx of portCentersX) {
    const hole = new THREE.Path();
    hole.absarc(cx, 0, portRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessZ,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -thicknessZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sleek Aerodynamic Teardrop Flow Streak oriented along +Z (nose at +Z, tapered wake tail at -Z):
 * Replaces cartoon SphereGeometry bubbles with laminar fluid/gas flow streaks locked to pipe tangents!
 */
export function createAerodynamicStreakGeometry(): THREE.BufferGeometry {
  // LatheGeometry revolves around Y; we profile from tail (Y = -2.1) to rounded nose (Y = +1.3), then rotateX(+PI/2) -> +Z!
  const pts = [
    new THREE.Vector2(0.0, -2.2),
    new THREE.Vector2(0.16, -1.45),
    new THREE.Vector2(0.32, -0.65),
    new THREE.Vector2(0.46, 0.15),
    new THREE.Vector2(0.52, 0.65),
    new THREE.Vector2(0.44, 0.98),
    new THREE.Vector2(0.24, 1.2),
    new THREE.Vector2(0.0, 1.28),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * TRUE Helical 3D Coiled Spring (for 16x DOHC Valve Springs & Suspension Coils — replaces smooth open cylinders!)
 */
export function createHelicalSpringGeometry(
  coilRadius: number = 0.068,
  height: number = 0.26,
  turns: number = 5.5,
  wireRadius: number = 0.012
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = Math.max(48, Math.round(turns * 14));
  const halfH = height * 0.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * coilRadius, -halfH + t * height, Math.sin(angle) * coilRadius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, wireRadius, 8, false);
}

/**
 * High-Poly Sculpted Denso G2P Piezo Injector (23670-0R040, 32-seg Lathe):
 * Stepped nozzle tip -> 3.0mm copper-washer seat -> hex retention shoulder -> slim body ->
 * flared piezo actuator barrel -> top cap + return-rail collar! (Origin at Y = 0 -> spans Y = -0.82 .. +0.76)
 */
export function createSculptedPiezoInjectorGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.82),
    new THREE.Vector2(0.022, -0.8),
    new THREE.Vector2(0.036, -0.68),
    new THREE.Vector2(0.058, -0.62), // Copper fire-seal washer ledge
    new THREE.Vector2(0.062, -0.42),
    new THREE.Vector2(0.078, -0.34), // Nozzle cap nut step
    new THREE.Vector2(0.078, -0.14),
    new THREE.Vector2(0.068, -0.1),
    new THREE.Vector2(0.072, 0.16),
    new THREE.Vector2(0.098, 0.22),  // Hold-down clamp fork shoulder
    new THREE.Vector2(0.098, 0.34),
    new THREE.Vector2(0.088, 0.38),
    new THREE.Vector2(0.112, 0.44),  // Piezo crystal actuator head
    new THREE.Vector2(0.116, 0.62),
    new THREE.Vector2(0.092, 0.68),
    new THREE.Vector2(0.062, 0.72),  // Top return collar
    new THREE.Vector2(0.0, 0.74),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-Poly Sculpted Toyota 2AD-FHV 5th Exhaust Fuel Addition Injector (23710-26010, 32-seg Lathe):
 * Precision spray tip -> water-cooled stepped barrel -> oval flange seat -> U-clip groove ->
 * solenoid coil body -> top fuel inlet banjo collar! (Origin at flange seat Y = 0; tip at Y = -0.34, top at Y = +0.46)
 */
export function createSculptedFifthInjectorGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.026, -0.32),
    new THREE.Vector2(0.034, -0.22), // Nozzle tip protruding INTO #4 exhaust port!
    new THREE.Vector2(0.064, -0.16), // Heat-shield / water-cooled seat sleeve
    new THREE.Vector2(0.074, -0.04),
    new THREE.Vector2(0.135, -0.02), // Machined mounting flange face
    new THREE.Vector2(0.135, 0.05),
    new THREE.Vector2(0.082, 0.07),
    new THREE.Vector2(0.074, 0.12),  // U-clip groove ("скоба")
    new THREE.Vector2(0.095, 0.16),  // Stepped solenoid coil housing
    new THREE.Vector2(0.098, 0.31),
    new THREE.Vector2(0.072, 0.35),
    new THREE.Vector2(0.052, 0.42),  // Top fuel inlet nipple
    new THREE.Vector2(0.0, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 2-Bolt Oval Mounting Flange (used on 5th Exhaust Injector, EGR Pipe, Turbo Oil Drain, Thermostat!)
 */
export function createTwoBoltOvalFlangeGeometry(
  halfSpan: number = 0.22,
  endRadius: number = 0.105,
  thickness: number = 0.055
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(-halfSpan, 0, endRadius, Math.PI * 0.5, Math.PI * 1.5, false);
  shape.absarc(halfSpan, 0, endRadius, -Math.PI * 0.5, Math.PI * 0.5, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-Poly Sculpted Denso 25620-26090 EGR Valve Casting (32-seg Lathe):
 * 6-bolt cast flange -> ribbed aluminum heat-dissipation cooling fins -> linear solenoid motor cap!
 */
export function createSculptedEgrValveGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.3),
    new THREE.Vector2(0.24, -0.3),  // Cast mounting base flange
    new THREE.Vector2(0.24, -0.23),
    new THREE.Vector2(0.18, -0.2),
    new THREE.Vector2(0.22, -0.14), // Cooling fin 1
    new THREE.Vector2(0.16, -0.1),
    new THREE.Vector2(0.22, -0.04), // Cooling fin 2
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.21, 0.05),  // Cooling fin 3
    new THREE.Vector2(0.18, 0.1),
    new THREE.Vector2(0.22, 0.14),  // Black linear-solenoid motor barrel
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.18, 0.39),
    new THREE.Vector2(0.0, 0.4),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-Poly Sculpted Denso HP3 Supply Pump Casting (3-lobe stepped radial-piston pump body + cam flange)
 */
export function createSculptedHp3PumpGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.32),
    new THREE.Vector2(0.32, -0.32), // Cam-drive mounting flange
    new THREE.Vector2(0.32, -0.24),
    new THREE.Vector2(0.25, -0.2),
    new THREE.Vector2(0.29, -0.06), // Radial plunger casting barrel
    new THREE.Vector2(0.29, 0.14),
    new THREE.Vector2(0.23, 0.2),
    new THREE.Vector2(0.26, 0.26),  // End cap ring
    new THREE.Vector2(0.16, 0.31),
    new THREE.Vector2(0.0, 0.32),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Forged Roller Rocker Arm with Visible Central Steel Cam Roller Bearing (DOHC 16V valvetrain!):
 * Oriented along Z (spans from valve stem tip at -0.115 to HLA pivot cup at +0.115; center roller at 0 touches cam lobe!)
 */
export function createSculptedRockerArmGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shape = new THREE.Shape();
  shape.moveTo(-0.135, -0.032);
  shape.quadraticCurveTo(-0.06, -0.048, 0.0, -0.045);
  shape.quadraticCurveTo(0.06, -0.048, 0.135, -0.032);
  shape.lineTo(0.14, 0.018);
  shape.quadraticCurveTo(0.06, 0.042, 0.0, 0.044);
  shape.quadraticCurveTo(-0.06, 0.042, -0.14, 0.018);
  shape.closePath();

  const arm = new THREE.ExtrudeGeometry(shape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  arm.translate(0, 0, -0.034);
  arm.rotateY(Math.PI / 2);
  parts.push(arm);

  // Raised central steel roller wheel that physically rides against the rotating camshaft lobe!
  const roller = new THREE.CylinderGeometry(0.056, 0.056, 0.052, 18);
  roller.rotateZ(Math.PI / 2);
  roller.translate(0, 0.036, 0);
  parts.push(roller);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Turbocharger Center CHRA Bearing Cartridge (32-seg Lathe with center oil/water gallery ribs)
 */
export function createTurboChraGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.08, -0.34),
    new THREE.Vector2(0.26, -0.32), // Turbine backplate flange
    new THREE.Vector2(0.26, -0.25),
    new THREE.Vector2(0.18, -0.2),
    new THREE.Vector2(0.22, -0.05), // Water-cooled bearing core
    new THREE.Vector2(0.22, 0.05),
    new THREE.Vector2(0.18, 0.2),
    new THREE.Vector2(0.27, 0.25),  // Compressor backplate flange
    new THREE.Vector2(0.27, 0.32),
    new THREE.Vector2(0.08, 0.34),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 Toyota Avensis T25 (48068/48069-05070) Stamped-Steel L-Shaped Front Lower Control Arm:
 * Origin at inner pivot line (X=0, Z=0). Extends outward along X = sign * 2.95 to the lower ball joint!
 * Includes front horizontal bushing ear (+Z), rear vertical compliance bushing ear (-Z), and weight-saving stamped pockets.
 */
export function createStampedFrontControlArmGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const s = sign;
  const shape = new THREE.Shape();
  // Drawn in X-Z plane (shape X -> world X, shape Y -> world -Z after rotateX(-PI/2))
  // Wait: rotateX(-PI/2) maps (sx, sy, sz) -> (sx, sz, -sy), so sy = -worldZ!
  shape.moveTo(0, -0.85);                        // Front inner pivot (+Z = +0.85)
  shape.lineTo(s * 0.45, -1.05);
  shape.quadraticCurveTo(s * 1.55, -0.58, s * 2.92, -0.24); // Front swept flange to ball joint
  shape.lineTo(s * 3.05, 0.0);                   // Outer ball joint tip (Z = 0)
  shape.lineTo(s * 2.92, 0.28);
  shape.quadraticCurveTo(s * 1.65, 0.42, s * 0.62, 1.38);   // Rear compliance arm leg (-Z = -1.38)
  shape.lineTo(s * 0.05, 1.48);
  shape.lineTo(-s * 0.22, 1.15);
  shape.quadraticCurveTo(s * 0.55, 0.38, s * 0.15, -0.35);  // Inner gusset cutout
  shape.lineTo(-s * 0.18, -0.68);
  shape.closePath();

  // Stamped lightening oval pocket inside the steel web
  const hole = new THREE.Path();
  hole.absellipse(s * 1.38, 0.08, 0.52, 0.22, 0, Math.PI * 2, true, s * -0.18);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -0.075);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 Cast-Iron Front Steering Knuckle / Upright (Avensis T25 43211-05060):
 * Central hub bearing housing + upper 2-bolt MacPherson strut clevis + lower ball-joint ear + rearward tie-rod arm.
 */
export function createSteeringKnuckleGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Drawn in Z-Y plane, extruded along X!
  shape.moveTo(-0.46, -0.78);  // Lower ball-joint boss
  shape.lineTo(0.42, -0.72);
  shape.lineTo(0.68, -0.12);   // Front caliper bracket ear (+Z)
  shape.lineTo(0.56, 0.58);
  shape.lineTo(0.28, 1.12);    // Upper MacPherson strut clamp clevis
  shape.lineTo(-0.34, 1.12);
  shape.lineTo(-0.42, 0.45);
  shape.lineTo(-0.96, -0.12);  // Rearward steering tie-rod arm (-Z)
  shape.lineTo(-0.88, -0.44);
  shape.lineTo(-0.46, -0.52);
  shape.closePath();

  // Central wheel-bearing bore hole (where outer CV spline passes through!)
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.28, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.17);
  geo.rotateY(sign === 1 ? Math.PI / 2 : -Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 Photo-Verified Toyota Avensis T25 Rear Lower Transverse Control Arm (matches real T25 teardown photo yt_7lwrEhDm2BQ_1!):
 * Straight tapered stamped-steel U-channel arm with circular lightening holes, inner eccentric camber-bolt eye (X=0),
 * welded lower coaxial coil-over shock clevis ear, and outer hub carrier pivot (X = sign * 3.04)!
 */
export function createRearLowerSpringArmGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const s = sign;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.24);
  shape.lineTo(s * 0.65, -0.28);
  shape.lineTo(s * 2.15, -0.25);
  shape.lineTo(s * 3.06, -0.21);
  shape.lineTo(s * 3.06, 0.21);
  shape.lineTo(s * 2.15, 0.25);
  shape.lineTo(s * 0.65, 0.28);
  shape.lineTo(0, 0.24);
  shape.closePath();

  // Authentic circular lightening holes along stamped arm web (visible in yt_7lwrEhDm2BQ_1.jpg!)
  [0.95, 1.62, 2.28].forEach((hx) => {
    const h = new THREE.Path();
    h.absarc(s * hx, 0, 0.11, 0, Math.PI * 2, true);
    shape.holes.push(h);
  });

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.11);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 Photo-Verified Toyota Avensis T25 Rear Upper U-Shaped Camber Wishbone (48770/48790, matches yt_eYfNpWpvAQA_1!):
 * Wide U-shaped forged wishbone whose twin legs straddle cleanly AROUND the coaxial rear coil-over shock & spring!
 */
export function createRearUpperCamberArmGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const s = sign;
  const pts = [
    new THREE.Vector3(0, 0, -0.88),
    new THREE.Vector3(s * 1.45, 0.16, -0.84),
    new THREE.Vector3(s * 2.38, 0.12, -0.45),
    new THREE.Vector3(s * 2.76, 0.05, 0),
    new THREE.Vector3(s * 2.38, 0.12, 0.45),
    new THREE.Vector3(s * 1.45, 0.16, 0.84),
    new THREE.Vector3(0, 0, 0.88),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.11, 10, false);
}

/**
 * 1:1 Toyota Avensis T25 Rear Longitudinal Trailing Arm (48780-05030):
 * Origin at forward body pivot bushing (Z=0), runs rearward (-Z = -4.25) to rear hub carrier!
 */
export function createRearTrailingArmGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, 0.24, 0),
    new THREE.Vector3(0, 0.12, -1.65),
    new THREE.Vector3(0, -0.12, -3.25),
    new THREE.Vector3(0, -0.05, -4.28),
  ];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.115, 10, false);
}

/**
 * 1:1 Sculpted Rear Wheel Hub Carrier / Sapfa (Avensis T25 42304-05050, FWD sealed hub — NO CV spline!)
 */
export function createRearHubCarrierGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.42, -0.68);
  shape.lineTo(0.48, -0.64);
  shape.lineTo(0.68, -0.05);
  shape.lineTo(0.42, 0.72);
  shape.lineTo(-0.34, 0.78);
  shape.lineTo(-0.62, 0.12);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.14);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-Poly Outer Rzeppa/Birfield CV Joint Bell + ABS Reluctor Ring + Splined Hub Stub (axis along X!)
 */
export function createOuterCvBellGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.095, -0.34), // Shaft entry
    new THREE.Vector2(0.24, -0.26),  // Boot clamp shoulder
    new THREE.Vector2(0.29, -0.14),  // Spherical Rzeppa ball-cage bell
    new THREE.Vector2(0.31, 0.0),    // ABS toothed tone ring outer step
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.15, 0.14),   // Hub bearing journal
    new THREE.Vector2(0.11, 0.34),   // Splined stub shaft
    new THREE.Vector2(0.135, 0.38),  // 30mm staked axle nut
    new THREE.Vector2(0.0, 0.42),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-Poly 3-Lobe Inner Tripod (DOJ) CV Tulip Housing (real scalloped Toyota inner CV joint cup, axis along X!)
 */
export function createTripodTulipGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Authentic 3-lobe scalloped tripod cross-section!
    const r = 0.245 + 0.036 * Math.cos(3 * a);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.19);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True Automotive Hydroformed Rectangular Box-Section Steel Frame Rail (Lonjeron, Rocker Sill, Subframe Beam, Crash Beam):
 * Sweeps a chamfered rectangular steel box profile cleanly along any 3D polyline/spline WITHOUT twisting!
 * Uses world-up stable framing so structural beams always stay level & crisp like real stamped Toyota chassis rails.
 */
export function createSweptBoxRailGeometry(
  points: Array<[number, number, number]>,
  width: number,
  height: number,
  samples: number = 36,
  chamfer: number = 0.04
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.25
  );
  const hw = width * 0.5;
  const hh = height * 0.5;
  const c = Math.min(chamfer, hw * 0.35, hh * 0.35);

  // 8-vertex chamfered rectangular box cross-section (in local right, up coordinates)
  const profile: Array<[number, number]> = [
    [-hw + c, -hh],
    [hw - c, -hh],
    [hw, -hh + c],
    [hw, hh - c],
    [hw - c, hh],
    [-hw + c, hh],
    [-hw, hh - c],
    [-hw, -hh + c],
  ];
  const nP = profile.length;
  const positions: number[] = [];
  const indices: number[] = [];

  const worldUp = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(0, 0, 1);
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    curve.getPointAt(u, pos);
    curve.getTangentAt(u, tan).normalize();
    const refUp = Math.abs(tan.dot(worldUp)) > 0.94 ? altUp : worldUp;
    right.crossVectors(refUp, tan).normalize();
    up.crossVectors(tan, right).normalize();

    for (let j = 0; j < nP; j++) {
      const [px, py] = profile[j];
      const vx = pos.x + right.x * px + up.x * py;
      const vy = pos.y + right.y * px + up.y * py;
      const vz = pos.z + right.z * px + up.z * py;
      positions.push(vx, vy, vz);
    }
  }

  // Side wall quads
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < nP; j++) {
      const jNext = (j + 1) % nP;
      const a = i * nP + j;
      const b = i * nP + jNext;
      const cIdx = (i + 1) * nP + jNext;
      const d = (i + 1) * nP + j;
      indices.push(a, d, b, b, d, cIdx);
    }
  }

  // Start & end caps
  const startCenterIdx = positions.length / 3;
  const pStart = curve.getPointAt(0);
  positions.push(pStart.x, pStart.y, pStart.z);
  for (let j = 0; j < nP; j++) {
    const jNext = (j + 1) % nP;
    indices.push(startCenterIdx, jNext, j);
  }

  const endCenterIdx = positions.length / 3;
  const pEnd = curve.getPointAt(1);
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  const lastRing = samples * nP;
  for (let j = 0; j < nP; j++) {
    const jNext = (j + 1) % nP;
    indices.push(endCenterIdx, lastRing + j, lastRing + jNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamped-Steel Front MacPherson Strut Shock Tower ("Stakan", origin at Top Hat Dome Y=0, skirt drops down to Y=-3.25!):
 * Recessed 3-bolt top mounting ring, open central piston-nut bore, tapered cylindrical turret & flared base apron!
 */
export function createStrutTowerDomeGeometry(): THREE.BufferGeometry {
  const pts = [
    // Inner bore lip at top dome (leaves visible central opening for strut piston nut!)
    new THREE.Vector2(0.24, 0.04),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.68, 0.14),  // Flat 3-bolt strut mount top flange
    new THREE.Vector2(0.76, 0.06),
    new THREE.Vector2(0.84, -0.18), // Stepped shoulder
    new THREE.Vector2(0.92, -0.65),
    new THREE.Vector2(1.06, -1.45), // Stamped conical wheelhouse turret
    new THREE.Vector2(1.24, -2.35),
    new THREE.Vector2(1.48, -3.15), // Flared weld skirt meeting Front Lonjeron!
    new THREE.Vector2(1.42, -3.22),
    new THREE.Vector2(1.16, -2.35),
    new THREE.Vector2(0.96, -1.42),
    new THREE.Vector2(0.76, -0.22),
    new THREE.Vector2(0.64, 0.02),
    new THREE.Vector2(0.24, 0.04),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamped-Steel Rear Upper Coil-Spring Cup Dome & Rear Shock Absorber Turret Cup
 */
export function createSpringCupDomeGeometry(radius: number = 0.68, depth: number = 0.42): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.06, depth),
    new THREE.Vector2(radius * 0.45, depth),
    new THREE.Vector2(radius * 0.88, depth * 0.82),
    new THREE.Vector2(radius * 1.05, 0.06),
    new THREE.Vector2(radius * 1.26, 0.0),
    new THREE.Vector2(radius * 1.26, -0.08),
    new THREE.Vector2(radius * 0.96, -0.06),
    new THREE.Vector2(radius * 0.82, depth * 0.68),
    new THREE.Vector2(0.06, depth * 0.78),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamped Engine-Bay Firewall / Dash Bulkhead (Motor Şiti) at Z = -3.35:
 * Full width X = ±7.75, Y = -1.75 .. +4.75, with exact central Exhaust/DPNR Tunnel Arch Cutout!
 */
export function createFirewallBulkheadGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Outer perimeter (in X-Y plane) with central tunnel arch cutout at bottom!
  shape.moveTo(-7.65, -1.68);
  shape.lineTo(-1.35, -1.68);
  // Central exhaust/DPNR tunnel arch clearing DPNR & Steering/Shift lines
  shape.quadraticCurveTo(-1.15, -0.15, 0.0, -0.05);
  shape.quadraticCurveTo(1.15, -0.15, 1.35, -1.68);
  shape.lineTo(7.65, -1.68);
  shape.lineTo(7.85, 0.25);
  shape.lineTo(7.72, 4.45);
  shape.lineTo(6.4, 4.85);
  shape.lineTo(-6.4, 4.85);
  shape.lineTo(-7.72, 4.45);
  shape.lineTo(-7.85, 0.25);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -0.12);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamped Underbody Main Cabin Floorpan (Döşəmə) with Raised Central Exhaust & Cable Tunnel:
 * Spans from Firewall (Z = -3.4) to Rear Seat Heelboard (Z = -20.6), Width X = ±7.65!
 */
export function createStampedFloorpanGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Cross-section in X-Y plane, extruded along Z (length = 17.2 units = 1,720 mm!)
  const t = 0.14; // Stamped floorpan sheet thickness (visual)
  // Top surface left-to-right (including raised central exhaust tunnel!)
  shape.moveTo(-7.55, -1.42);
  shape.lineTo(-1.42, -1.42);
  shape.lineTo(-1.05, -0.18);
  shape.quadraticCurveTo(0.0, 0.05, 1.05, -0.18);
  shape.lineTo(1.42, -1.42);
  shape.lineTo(7.55, -1.42);
  // Bottom surface right-to-left
  shape.lineTo(7.55, -1.42 - t);
  shape.lineTo(1.32, -1.42 - t);
  shape.lineTo(0.95, -0.18 - t);
  shape.quadraticCurveTo(0.0, 0.05 - t, -0.95, -0.18 - t);
  shape.lineTo(-1.32, -1.42 - t);
  shape.lineTo(-7.55, -1.42 - t);
  shape.closePath();

  const lenZ = 17.2; // Z = -3.4 .. -20.6
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: lenZ,
    bevelEnabled: false,
    curveSegments: 16,
  });
  // ExtrudeGeometry extrudes along +Z from 0..lenZ -> shift to Z = -20.6 .. -3.4!
  geo.translate(0, 0, -20.6);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stamped Rear Trunk Floor Deck with Recessed Circular Spare-Wheel Well ("Zapaska Çuxuru"):
 * Spans Z = -28.8 .. -36.2, X = ±6.4, sits cleanly ABOVE the rear muffler (X=+2.45) and Rear Double-Wishbone!
 */
export function createRearTrunkFloorGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Drawn in X-Z plane (rotated -PI/2 around X -> sy = -worldZ)
  shape.moveTo(-6.35, 28.6);
  shape.lineTo(6.35, 28.6);
  shape.lineTo(6.05, 36.1);
  shape.lineTo(-6.05, 36.1);
  shape.closePath();

  // Circular spare wheel well opening centered at X = -0.55, Z = -32.6 (offset slightly -X to clear rear muffler at +2.45!)
  const spareHole = new THREE.Path();
  spareHole.absarc(-0.55, 32.6, 2.55, 0, Math.PI * 2, true);
  shape.holes.push(spareHole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: false,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Double-Shear Steel Suspension Mounting Clevis Bracket (for Subframe Arm Pivots & Trailing Arm Pockets!)
 */
export function createDoubleShearClevisGeometry(
  width: number = 0.56,
  height: number = 0.52,
  depth: number = 0.48
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const hh = height * 0.5;
  const wall = width * 0.22;
  // U-shaped clevis profile in X-Y plane
  shape.moveTo(-hw, hh);
  shape.lineTo(hw, hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw - wall, -hh);
  shape.lineTo(hw - wall, hh - wall);
  shape.lineTo(-hw + wall, hh - wall);
  shape.lineTo(-hw + wall, -hh);
  shape.lineTo(-hw, -hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-performance typed-array BufferGeometry merger (zero external import overhead):
 * Merges repetitive static sub-meshes (e.g. 12 tire tread sipes, 5 lug nuts, 8 manifold stud bolts,
 * 10 turbo impeller blades, cooling fins) into 1 single draw call & 1 EdgesGeometry!
 */
export function mergeStaticGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of geometries) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    totalVerts += pos.count;
    const idx = g.getIndex();
    totalIndices += idx ? idx.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const indices = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;

  for (const g of geometries) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    let norm = g.getAttribute('normal');
    if (!norm) {
      g.computeVertexNormals();
      norm = g.getAttribute('normal');
    }

    for (let i = 0; i < pos.count; i++) {
      const dst = (vertOffset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
      if (norm) {
        normals[dst] = norm.getX(i);
        normals[dst + 1] = norm.getY(i);
        normals[dst + 2] = norm.getZ(i);
      }
    }

    const idx = g.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices[idxOffset++] = idx.getX(i) + vertOffset;
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[idxOffset++] = vertOffset + i;
      }
    }

    vertOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * 2007 Toyota Avensis T25 3-Spoke Steering Wheel Center SRS Airbag Hub & Sculpted Spokes (XY plane, spins around Z!):
 * Outer rim radius = 1.72 (344 mm diameter real wheel in 1:100mm scale!).
 */
export function createAvensisSteeringWheelCoreGeometry(rimRadius: number = 1.72): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Trapezoidal Contoured Center SRS Airbag Pad
  const hubShape = new THREE.Shape();
  hubShape.moveTo(-0.46, 0.36);
  hubShape.quadraticCurveTo(0, 0.46, 0.46, 0.36);
  hubShape.quadraticCurveTo(0.56, 0.04, 0.42, -0.36);
  hubShape.quadraticCurveTo(0, -0.48, -0.42, -0.36);
  hubShape.quadraticCurveTo(-0.56, 0.04, -0.46, 0.36);
  const hubGeo = new THREE.ExtrudeGeometry(hubShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 20,
  });
  hubGeo.translate(0, 0, -0.08);
  parts.push(hubGeo);

  // 2. Left (-X in local wheel plane) & Right (+X) Sculpted Horizontal Thumb-Grip Spokes (9 o'clock & 3 o'clock)
  for (const s of [-1, 1] as const) {
    const spShape = new THREE.Shape();
    spShape.moveTo(s * 0.42, 0.22);
    spShape.lineTo(s * (rimRadius - 0.08), 0.28);
    spShape.lineTo(s * (rimRadius - 0.08), -0.16);
    spShape.lineTo(s * 0.38, -0.24);
    spShape.closePath();
    const spGeo = new THREE.ExtrudeGeometry(spShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    spGeo.translate(0, 0, -0.06);
    parts.push(spGeo);
  }

  // 3. Bottom (6 o'clock, -Y) Slotted Twin-Ribbed Vertical Spoke
  const botShape = new THREE.Shape();
  botShape.moveTo(-0.28, -0.36);
  botShape.lineTo(0.28, -0.36);
  botShape.lineTo(0.22, -(rimRadius - 0.08));
  botShape.lineTo(-0.22, -(rimRadius - 0.08));
  botShape.closePath();

  const slot = new THREE.Path();
  slot.moveTo(-0.065, -0.58);
  slot.lineTo(0.065, -0.58);
  slot.lineTo(0.05, -(rimRadius - 0.28));
  slot.lineTo(-0.05, -(rimRadius - 0.28));
  slot.closePath();
  botShape.holes.push(slot);

  const botGeo = new THREE.ExtrudeGeometry(botShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 2,
  });
  botGeo.translate(0, 0, -0.06);
  parts.push(botGeo);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Machined Chrome Steel Hydraulic Steering Rack Shaft with Involute Rack Gear Teeth (aligned along X axis!):
 * Total span = 8.84 units (X = -4.42 .. +4.42 between Left & Right Inner Tie-Rod Ball Joints),
 * with 18 machined rack teeth on the +X driver pinion engagement zone (X = +2.35 .. +3.95)!
 */
export function createToothedSteeringRackBarGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const mainRod = new THREE.CylinderGeometry(0.105, 0.105, 8.84, 18);
  mainRod.rotateZ(Math.PI / 2);
  parts.push(mainRod);

  // Hydraulic assist piston collar in the center of the rack cylinder
  const pistonRing = new THREE.CylinderGeometry(0.175, 0.175, 0.26, 20);
  pistonRing.rotateZ(Math.PI / 2);
  pistonRing.translate(-0.35, 0, 0);
  parts.push(pistonRing);

  // Machined rack teeth facing upward (+Y) where the helical pinion gear engages at X = +3.25!
  const toothGeo = new THREE.BoxGeometry(0.048, 0.065, 0.14);
  for (let i = 0; i < 18; i++) {
    const tx = 2.42 + i * 0.092;
    const tClone = toothGeo.clone();
    tClone.translate(tx, 0.115, 0);
    parts.push(tClone);
  }
  toothGeo.dispose();

  // Left & Right Spherical Inner Axial Tie-Rod Ball-Joint Sockets at X = ±4.42
  for (const s of [-1, 1] as const) {
    const cup = new THREE.CylinderGeometry(0.155, 0.125, 0.28, 16);
    cup.rotateZ(s * (Math.PI / 2));
    cup.translate(s * 4.38, 0, 0);
    parts.push(cup);
  }

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Forged Cardan Universal Joint (U-Joint) Twin-Fork Yoke + Central Cross Spider (spins around local Y axis!)
 */
export function createCardanUJointGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const hubLow = new THREE.CylinderGeometry(0.115, 0.115, 0.12, 14);
  hubLow.translate(0, -0.18, 0);
  parts.push(hubLow);

  const hubHigh = new THREE.CylinderGeometry(0.115, 0.115, 0.12, 14);
  hubHigh.translate(0, 0.18, 0);
  parts.push(hubHigh);

  // Lower fork ears (along ±X)
  for (const s of [-1, 1] as const) {
    const ear = new THREE.BoxGeometry(0.048, 0.22, 0.11);
    ear.translate(s * 0.105, -0.07, 0);
    parts.push(ear);
  }
  // Upper perpendicular fork ears (along ±Z)
  for (const s of [-1, 1] as const) {
    const ear = new THREE.BoxGeometry(0.11, 0.22, 0.048);
    ear.translate(0, 0.07, s * 0.105);
    parts.push(ear);
  }
  // Central Cross Spider Trunnions
  const crossX = new THREE.CylinderGeometry(0.038, 0.038, 0.27, 10);
  crossX.rotateZ(Math.PI / 2);
  parts.push(crossX);
  const crossZ = new THREE.CylinderGeometry(0.038, 0.038, 0.27, 10);
  crossZ.rotateX(Math.PI / 2);
  parts.push(crossZ);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Forged Rearward Knuckle Steering Arm + Tapered Tie-Rod Boss Eye:
 * Mounted inside `frontKnuckleRef` ([sign * 6.72, AXLE_Y, FRONT_AXLE_Z]), extends cleanly rearward (-Z)
 * to exact outer tie-rod ball-joint eye at [-sign * 0.24, -0.38, -1.16]!
 */
export function createForgedSteeringArmGeometry(sign: 1 | -1): THREE.BufferGeometry {
  const armBeam = createSweptBoxRailGeometry(
    [
      [0.0, -0.22, -0.44],
      [-sign * 0.1, -0.31, -0.82],
      [-sign * 0.24, -0.38, -1.16],
    ],
    0.19,
    0.15,
    12,
    0.03
  );
  const bossEye = new THREE.CylinderGeometry(0.155, 0.165, 0.18, 16);
  bossEye.translate(-sign * 0.24, -0.38, -1.16);

  const merged = mergeStaticGeometries([armBeam, bossEye]);
  armBeam.dispose();
  bossEye.dispose();
  return merged;
}

/**
 * Authentic Ventilated Automotive Brake Disc Rotor (axis aligned along X!):
 * Features stepped central mounting hat, inboard & outboard machined friction rings, and radial cooling vane slots!
 */
export function createVentilatedBrakeDiscGeometry(
  outerRadius: number = 1.48,
  hatRadius: number = 0.78,
  thicknessX: number = 0.16
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const plateT = thicknessX * 0.34;
  const gapOffset = thicknessX * 0.33;

  // Outboard & Inboard ventilated friction rings
  for (const side of [-1, 1] as const) {
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);
    const bore = new THREE.Path();
    bore.absarc(0, 0, hatRadius * 0.94, 0, Math.PI * 2, true);
    ringShape.holes.push(bore);

    const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: plateT,
      bevelEnabled: false,
      curveSegments: 32,
    });
    ringGeo.translate(0, 0, -plateT * 0.5);
    ringGeo.rotateY(Math.PI / 2);
    ringGeo.translate(side * gapOffset, 0, 0);
    parts.push(ringGeo);
  }

  // 16 Radial Cooling Pillar Vanes sandwiched between the two rotor friction plates!
  const vaneLen = outerRadius - hatRadius * 0.98;
  const vaneMidR = (outerRadius + hatRadius * 0.98) * 0.5;
  const baseVane = new THREE.BoxGeometry(thicknessX * 0.36, 0.045, vaneLen * 0.9);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const v = baseVane.clone();
    v.translate(0, 0, vaneMidR);
    v.rotateX(a);
    parts.push(v);
  }
  baseVane.dispose();

  // Stepped Center Rotor Mounting Hat Bell
  const hatPts = [
    new THREE.Vector2(0.34, -0.22),
    new THREE.Vector2(hatRadius * 0.88, -0.22),
    new THREE.Vector2(hatRadius * 0.98, -gapOffset),
    new THREE.Vector2(hatRadius * 0.98, 0.02),
    new THREE.Vector2(hatRadius * 0.84, -0.15),
    new THREE.Vector2(0.34, -0.15),
  ];
  const hatGeo = new THREE.LatheGeometry(hatPts, 28);
  hatGeo.rotateZ(-Math.PI / 2);
  parts.push(hatGeo);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Machined Multi-Ribbed 6PK Accessory Belt Pulley / Harmonic Damper (axis aligned along X!):
 * Outer raised belt flanges + multi-V ribbed belt groove bed + recessed web + hex center bolt!
 */
export function createRibbedPulleyGeometry(
  radius: number = 0.24,
  widthX: number = 0.14,
  grooves: number = 4
): THREE.BufferGeometry {
  const hw = widthX * 0.5;
  const pts: THREE.Vector2[] = [];
  // Center hub boss -> recessed web -> outer flange
  pts.push(new THREE.Vector2(0.0, -hw * 0.92));
  pts.push(new THREE.Vector2(radius * 0.32, -hw * 0.92));
  pts.push(new THREE.Vector2(radius * 0.36, -hw * 0.45));
  pts.push(new THREE.Vector2(radius * 0.78, -hw * 0.45));
  pts.push(new THREE.Vector2(radius * 0.84, -hw));
  pts.push(new THREE.Vector2(radius * 1.04, -hw));
  pts.push(new THREE.Vector2(radius * 1.04, -hw * 0.84));

  const span = widthX * 0.84;
  for (let i = 0; i < grooves; i++) {
    const y0 = -hw * 0.84 + (i / grooves) * span;
    const yMid = -hw * 0.84 + ((i + 0.5) / grooves) * span;
    const y1 = -hw * 0.84 + ((i + 1) / grooves) * span;
    pts.push(new THREE.Vector2(radius, y0));
    pts.push(new THREE.Vector2(radius - 0.022, yMid));
    pts.push(new THREE.Vector2(radius, y1));
  }

  pts.push(new THREE.Vector2(radius * 1.04, hw * 0.84));
  pts.push(new THREE.Vector2(radius * 1.04, hw));
  pts.push(new THREE.Vector2(radius * 0.84, hw));
  pts.push(new THREE.Vector2(radius * 0.78, hw * 0.45));
  pts.push(new THREE.Vector2(radius * 0.34, hw * 0.45));
  pts.push(new THREE.Vector2(radius * 0.34, hw * 0.85));
  pts.push(new THREE.Vector2(0.0, hw * 0.85));

  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stepped Dual-Diaphragm Denso Vacuum Brake Booster Shell (axis along Z!)
 */
export function createSteppedBrakeBoosterGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.38, -0.22),
    new THREE.Vector2(0.56, -0.14),
    new THREE.Vector2(0.59, -0.04),
    new THREE.Vector2(0.62, -0.02), // Center crimped seam ring!
    new THREE.Vector2(0.59, 0.01),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.32, 0.22),
    new THREE.Vector2(0.18, 0.24),
    new THREE.Vector2(0.0, 0.24),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured Cast-Aluminum 2AD-FHV Front Timing Chain Cover (-X Passenger Side):
 * Replaces flat rectangular slab with true DOHC flared twin-cam upper contour, tapered mid-waist,
 * lower crankshaft oil-seal boss, and 10 perimeter M8 bolt bosses!
 */
export function createSculptedTimingCoverGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shape = new THREE.Shape();
  // Drawn in Z-Y plane (centered around Y=0, Z=0 -> spans Y = -0.95..+3.55, Z = -0.82..+0.82), extruded along X!
  shape.moveTo(-0.56, -0.95);
  shape.lineTo(0.56, -0.95);
  shape.quadraticCurveTo(0.76, -0.45, 0.72, 0.25);
  shape.lineTo(0.66, 1.45);
  shape.quadraticCurveTo(0.84, 2.55, 0.78, 3.38);
  shape.quadraticCurveTo(0.45, 3.58, 0.0, 3.48);
  shape.quadraticCurveTo(-0.45, 3.58, -0.78, 3.38);
  shape.quadraticCurveTo(-0.84, 2.55, -0.66, 1.45);
  shape.lineTo(-0.72, 0.25);
  shape.quadraticCurveTo(-0.76, -0.45, -0.56, -0.95);
  shape.closePath();

  // Crankshaft front seal bore opening at (Z=0, Y=0)
  const crankHole = new THREE.Path();
  crankHole.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
  shape.holes.push(crankHole);

  const plate = new THREE.ExtrudeGeometry(shape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.024,
    bevelSegments: 2,
    curveSegments: 18,
  });
  plate.translate(0, 0, -0.065);
  plate.rotateY(Math.PI / 2);
  parts.push(plate);

  // Raised circular crankshaft oil-seal collar boss
  const sealCollar = new THREE.CylinderGeometry(0.24, 0.26, 0.18, 22);
  sealCollar.rotateZ(Math.PI / 2);
  parts.push(sealCollar);

  // 10 Cast M8 Perimeter Mounting Bolt Bosses
  const bossCoords: Array<[number, number]> = [
    [-0.52, -0.86],
    [0.52, -0.86],
    [-0.68, 0.15],
    [0.68, 0.15],
    [-0.63, 1.45],
    [0.63, 1.45],
    [-0.75, 2.65],
    [0.75, 2.65],
    [-0.58, 3.42],
    [0.58, 3.42],
  ];
  const boltGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.19, 6);
  boltGeo.rotateZ(Math.PI / 2);
  for (const [bz, by] of bossCoords) {
    const b = boltGeo.clone();
    b.translate(-0.02, by, bz);
    parts.push(b);
  }
  boltGeo.dispose();

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Stepped Cast-Iron/Aluminum Hydraulic PAS Vane Pump Body with Suction & Banjo Pressure Bosses (axis along X!)
 */
export function createSculptedPasPumpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pts = [
    new THREE.Vector2(0.07, -0.24),
    new THREE.Vector2(0.16, -0.24),
    new THREE.Vector2(0.18, -0.14),
    new THREE.Vector2(0.25, -0.09),
    new THREE.Vector2(0.26, 0.14),
    new THREE.Vector2(0.22, 0.21),
    new THREE.Vector2(0.14, 0.24),
    new THREE.Vector2(0.0, 0.24),
  ];
  const body = new THREE.LatheGeometry(pts, 24);
  body.rotateZ(-Math.PI / 2);
  parts.push(body);

  // Top suction elbow barb & bottom pressure banjo boss
  const topPort = new THREE.CylinderGeometry(0.055, 0.065, 0.2, 12);
  topPort.translate(-0.04, 0.22, 0);
  parts.push(topPort);

  const botBanjo = new THREE.CylinderGeometry(0.068, 0.068, 0.18, 6);
  botBanjo.translate(0.02, -0.22, 0);
  parts.push(botBanjo);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Scalloped Ergonomic Twist Oil Filler Cap (Toyota 710 / Engine Oil Cap!)
 */
export function createScallopedCapGeometry(radius: number = 0.145, height: number = 0.11): THREE.BufferGeometry {
  const base = new THREE.CylinderGeometry(radius, radius * 0.94, height * 0.55, 22);
  const gripBar = createRoundedBoxGeometry(radius * 1.92, height * 0.58, radius * 0.44, 0.02);
  gripBar.translate(0, height * 0.36, 0);
  const merged = mergeStaticGeometries([base, gripBar]);
  base.dispose();
  gripBar.dispose();
  return merged;
}

/**
 * Stamped Louvered Aluminum Exhaust Manifold Heat Shield (sits cleanly over the 4-to-1 cast exhaust manifold!)
 */
export function createStampedManifoldHeatShieldGeometry(): THREE.BufferGeometry {
  const rows: Array<Array<[number, number, number]>> = [];
  const xSteps = 14;
  for (let i = 0; i <= xSteps; i++) {
    const u = (i / xSteps) * 2 - 1;
    const x = u * 1.68;
    const rib = Math.sin(i * Math.PI) * 0.022;
    rows.push([
      [x, 2.88 + rib, -0.76],
      [x, 2.86 + rib, -1.12],
      [x * 0.88, 2.66 + rib, -1.46],
      [x * 0.78, 2.38, -1.58],
    ]);
  }
  const nR = rows.length;
  const nC = rows[0].length;
  const positions = new Float32Array(nR * nC * 3);
  const indices: number[] = [];
  let ptr = 0;
  for (let i = 0; i < nR; i++) {
    for (let j = 0; j < nC; j++) {
      positions[ptr++] = rows[i][j][0];
      positions[ptr++] = rows[i][j][1];
      positions[ptr++] = rows[i][j][2];
    }
  }
  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < nC - 1; j++) {
      const a = i * nC + j;
      const b = (i + 1) * nC + j;
      const c = (i + 1) * nC + (j + 1);
      const d = i * nC + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}


// ============================================================================
// PHOTO-VERIFIED 2AD-FHV UNDER-HOOD OEM CAD BUILDERS (b3iAK_1553k / RM01N3E)
// ============================================================================

/**
 * True Toyota 2AD-FHV Linear-Solenoid EGR Valve (OEM 25620-26090 / 25620-0R012):
 * Photo-verified against b3iAK_1553k & mb_avensis_t25_egr_bay_location.jpg!
 * Local origin = center of the 4-bolt rectangular cast-aluminum flange that bolts flat onto
 * the FRONT (+Z) face of the intake manifold:
 *  - Rear (-Z): 4-ear rectangular mounting flange + bolt bosses + rectangular port pocket
 *  - Front/Right (+X): Horizontal stepped cylindrical black linear-solenoid body + 4 Torx ears + 5-pin plug
 *  - Top (+Y): Cast 90° exhaust inlet elbow with 3-bolt flange turning rightward (+X) into corrugated pipe 25611-26010!
 */
export function createReal2adEgrValveHousingGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Cast-aluminum 4-ear rectangular mounting flange (bolts flat onto intake manifold +Z face)
  const flange = createRoundedBoxGeometry(0.46, 0.34, 0.08, 0.04);
  flange.translate(0, 0, -0.02);
  parts.push(flange);

  // 4 Distinct Cast Corner Bolt Ears (matching b3iAK_1553k 02:20!)
  const ear = new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14);
  ear.rotateX(Math.PI / 2);
  for (const [ex, ey] of [
    [-0.19, 0.13],
    [0.19, 0.13],
    [-0.19, -0.13],
    [0.19, -0.13],
  ] as const) {
    const e = ear.clone();
    e.translate(ex, ey, -0.02);
    parts.push(e);
  }
  ear.dispose();

  // 2. Main cast-aluminum dual-poppet valve chamber housing projecting forward (+Z) & right (+X)
  const bodyBlock = createRoundedBoxGeometry(0.42, 0.3, 0.34, 0.05);
  bodyBlock.translate(0.04, 0.01, 0.14);
  parts.push(bodyBlock);

  // Stepped cylindrical solenoid adapter flange on +X side with 4 Torx mounting ears
  const adapterCollar = new THREE.CylinderGeometry(0.165, 0.175, 0.14, 22);
  adapterCollar.rotateZ(Math.PI / 2);
  adapterCollar.translate(0.30, 0.01, 0.15);
  parts.push(adapterCollar);

  const torxEar = new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10);
  torxEar.rotateZ(Math.PI / 2);
  for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    const te = torxEar.clone();
    te.translate(0.31, 0.01 + Math.cos(a) * 0.17, 0.15 + Math.sin(a) * 0.17);
    parts.push(te);
  }
  torxEar.dispose();

  // 3. Cast 90° Top Exhaust Inlet Elbow + 3-Fastener Triangular/Rectangular Mounting Flange (2 nuts + 1 bolt!)
  const topFlange = createRoundedBoxGeometry(0.38, 0.07, 0.32, 0.03);
  topFlange.translate(-0.02, 0.19, 0.14);
  parts.push(topFlange);

  const elbowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.19, 0.14),
    new THREE.Vector3(-0.02, 0.31, 0.15),
    new THREE.Vector3(0.12, 0.35, 0.15),
    new THREE.Vector3(0.28, 0.35, 0.15),
  ]);
  parts.push(new THREE.TubeGeometry(elbowCurve, 18, 0.092, 18, false));

  // 3 Hex fastener heads/nuts on top elbow flange (matching b3iAK_1553k 00:48!)
  const hexNut = new THREE.CylinderGeometry(0.036, 0.036, 0.055, 6);
  for (const [nx, nz] of [
    [-0.15, 0.24],
    [0.11, 0.24],
    [-0.08, 0.03],
  ] as const) {
    const n = hexNut.clone();
    n.translate(nx, 0.245, nz);
    parts.push(n);
  }
  hexNut.dispose();

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Horizontal Black Cylindrical Linear-Solenoid Actuator Cap + 5-Pin Plug for Toyota EGR Valve 25620-26090
 * (Mounts directly onto +X face of createReal2adEgrValveHousingGeometry!)
 */
export function createReal2adEgrSolenoidCapGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const mainCan = new THREE.CylinderGeometry(0.15, 0.158, 0.44, 24);
  mainCan.rotateZ(Math.PI / 2);
  mainCan.translate(0.58, 0.01, 0.15);
  parts.push(mainCan);

  const endDome = new THREE.CylinderGeometry(0.11, 0.15, 0.09, 24);
  endDome.rotateZ(-Math.PI / 2);
  endDome.translate(0.84, 0.01, 0.15);
  parts.push(endDome);

  // Angled 5-pin waterproof electrical connector tower on top-right of solenoid cap
  const plugNeck = createRoundedBoxGeometry(0.14, 0.16, 0.13, 0.022);
  plugNeck.translate(0.75, 0.16, 0.17);
  parts.push(plugNeck);

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Multi-Rib Stainless Steel Corrugated Bellows Section along any CatmullRomCurve3
 * (Used on 25611-26010 Front EGR Pipe & DPNR Flex Section!)
 */
export function createCorrugatedBellowsOnCurve(
  curve: THREE.Curve<THREE.Vector3>,
  uStart: number,
  uEnd: number,
  pipeRadius: number,
  ribs: number = 9
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseRing = new THREE.TorusGeometry(pipeRadius * 1.15, pipeRadius * 0.19, 10, 22);
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < ribs; i++) {
    const u = uStart + ((i + 0.5) / ribs) * (uEnd - uStart);
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(zAxis, tan);
    const m = new THREE.Matrix4().compose(pt, q, new THREE.Vector3(1, 1, 1));
    const r = baseRing.clone();
    r.applyMatrix4(m);
    parts.push(r);
  }
  baseRing.dispose();
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Denso MAP / Boost Pressure Sensor (OEM 89421-20200):
 * Rectangular stepped body + dual mounting ears + 3-pin grey connector + bottom barbed vacuum nipple!
 */
export function createMapSensorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(createRoundedBoxGeometry(0.24, 0.14, 0.2, 0.025));
  const ear = new THREE.CylinderGeometry(0.042, 0.042, 0.04, 12);
  for (const sx of [-0.14, 0.14]) {
    const e = ear.clone();
    e.translate(sx, -0.04, 0);
    parts.push(e);
  }
  ear.dispose();
  const plug = createRoundedBoxGeometry(0.16, 0.1, 0.14, 0.018);
  plug.translate(0, 0.02, 0.14);
  parts.push(plug);
  const nipple = new THREE.CylinderGeometry(0.026, 0.032, 0.13, 12);
  nipple.translate(0, -0.11, 0);
  parts.push(nipple);
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Iconic White/Cream Inline MAP Vacuum Gas Filter Drum (OEM 90917-11036 — visible right beside EGR valve in b3iAK_1553k!)
 */
export function createGasFilterDrumGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const drum = new THREE.CylinderGeometry(0.105, 0.105, 0.14, 22);
  parts.push(drum);
  const rim = new THREE.TorusGeometry(0.108, 0.014, 10, 22);
  rim.rotateX(Math.PI / 2);
  parts.push(rim);
  const topNip = new THREE.CylinderGeometry(0.024, 0.028, 0.09, 10);
  topNip.translate(0, 0.105, 0);
  parts.push(topNip);
  const botNip = new THREE.CylinderGeometry(0.024, 0.028, 0.09, 10);
  botNip.translate(0, -0.105, 0);
  parts.push(botNip);
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Finned Die-Cast Aluminum EDU (Electronic Driver Unit — OEM 89871-20080 / Denso 131000-1569):
 * Distinct 7-fin aluminum heatsink body + 3 mounting tabs + twin waterproof multi-pin connector headers!
 */
export function createFinnedEduModuleGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(createRoundedBoxGeometry(0.32, 0.72, 0.96, 0.04));
  // 7 prominent vertical cooling fins on inboard (+X) aluminum heatsink face
  const fin = new THREE.BoxGeometry(0.09, 0.66, 0.036);
  for (let i = -3; i <= 3; i++) {
    const f = fin.clone();
    f.translate(0.18, 0, i * 0.125);
    parts.push(f);
  }
  fin.dispose();
  // Twin waterproof connector headers at bottom
  const conn = createRoundedBoxGeometry(0.22, 0.16, 0.34, 0.02);
  const c1 = conn.clone();
  c1.translate(0, -0.41, -0.2);
  const c2 = conn.clone();
  c2.translate(0, -0.41, 0.2);
  parts.push(c1, c2);
  conn.dispose();
  // 3 mounting ears
  const ear = createRoundedBoxGeometry(0.06, 0.14, 0.14, 0.02);
  for (const [ey, ez] of [
    [0.36, -0.34],
    [0.36, 0.34],
    [-0.32, 0.48],
  ] as const) {
    const e = ear.clone();
    e.translate(-0.14, ey, ez);
    parts.push(e);
  }
  ear.dispose();
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Toyota Engine Room Relay & Fuse Box (No.1 82720-05xxx / No.2):
 * Stepped black ABS lower tub + contoured latched lid with molded strengthening ribs + side harness boots!
 */
export function createFuseRelayBoxGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lower = createRoundedBoxGeometry(w * 0.94, h * 0.72, d * 0.94, 0.045);
  lower.translate(0, -h * 0.14, 0);
  parts.push(lower);
  const lid = createRoundedBoxGeometry(w, h * 0.28, d, 0.05);
  lid.translate(0, h * 0.36, 0);
  parts.push(lid);
  // Top stiffening ribs on lid
  const rib = new THREE.BoxGeometry(w * 0.78, 0.026, 0.045);
  for (const rz of [-d * 0.25, 0, d * 0.25]) {
    const r = rib.clone();
    r.translate(0, h * 0.51, rz);
    parts.push(r);
  }
  rib.dispose();
  // Side snap latches
  const latch = createRoundedBoxGeometry(0.05, 0.14, 0.12, 0.015);
  const l1 = latch.clone();
  l1.translate(w * 0.51, h * 0.24, 0);
  const l2 = latch.clone();
  l2.translate(-w * 0.51, h * 0.24, 0);
  parts.push(l1, l2);
  latch.dispose();
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Brown Denso E-VRV Vacuum Regulating Solenoid (OEM 25819-27050):
 * Square coil block + cylindrical solenoid barrel + round bottom atmospheric breather filter cap + twin vacuum nipples!
 */
export function createEvrvSolenoidGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const coil = createRoundedBoxGeometry(0.22, 0.26, 0.22, 0.03);
  parts.push(coil);
  const cap = new THREE.CylinderGeometry(0.115, 0.125, 0.12, 20);
  cap.translate(0, -0.18, 0);
  parts.push(cap);
  const plug = createRoundedBoxGeometry(0.13, 0.12, 0.15, 0.018);
  plug.translate(0, 0.16, 0.06);
  parts.push(plug);
  const nip = new THREE.CylinderGeometry(0.024, 0.028, 0.14, 10);
  nip.rotateZ(Math.PI / 2);
  const n1 = nip.clone();
  n1.translate(-0.16, 0.05, 0);
  const n2 = nip.clone();
  n2.translate(-0.16, -0.05, 0);
  parts.push(n1, n2);
  nip.dispose();
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Realistic Sculpted Toyota OEM Sensor Probe (CKP / CMP / ECT / Oil Pressure / Fuel Temp / IAT2 / A/C Press):
 * Hex brass nut + O-ring sensing barrel + mounting ear + angled waterproof Denso 2-pin connector!
 */
export function createSculptedSensorProbeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const barrel = new THREE.CylinderGeometry(0.048, 0.042, 0.2, 16);
  barrel.translate(0, -0.06, 0);
  parts.push(barrel);
  const hex = new THREE.CylinderGeometry(0.088, 0.088, 0.065, 6);
  hex.translate(0, 0.05, 0);
  parts.push(hex);
  const conn = createRoundedBoxGeometry(0.11, 0.14, 0.13, 0.02);
  conn.translate(0, 0.145, 0.02);
  parts.push(conn);
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Toyota Brake Master Cylinder + Translucent Brake Fluid Reservoir + Black Ribbed Cap (OEM 47201-05xxx)
 */
export function createBrakeMasterReservoirGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Aluminum master cylinder bore body extending forward (+Z) from vacuum booster
  const cyl = new THREE.CylinderGeometry(0.16, 0.18, 0.68, 22);
  cyl.rotateX(Math.PI / 2);
  cyl.translate(0, -0.32, -0.04);
  parts.push(cyl);
  // Twin flared brake-line outlet bosses on -X side of master cylinder
  const boss = new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10);
  boss.rotateZ(Math.PI / 2);
  const b1 = boss.clone();
  b1.translate(-0.18, -0.32, -0.18);
  const b2 = boss.clone();
  b2.translate(-0.18, -0.32, 0.12);
  parts.push(b1, b2);
  boss.dispose();
  // Stepped translucent upper reservoir tank
  const tank = createRoundedBoxGeometry(0.42, 0.36, 0.56, 0.075);
  tank.translate(0, 0.04, 0);
  parts.push(tank);
  // Raised filler neck + cap
  const neck = new THREE.CylinderGeometry(0.145, 0.155, 0.12, 22);
  neck.translate(0, 0.25, 0.06);
  parts.push(neck);
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Fender-Corner Windshield Washer Fluid Tank + Angled Filler Neck & Flip Cap (OEM 85315-05xxx)
 */
export function createWasherTankGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tank = createRoundedBoxGeometry(0.56, 0.72, 0.62, 0.11);
  tank.translate(0, -0.25, 0);
  parts.push(tank);
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.06, 0.34, 0.06),
    new THREE.Vector3(0.08, 0.52, 0.08),
  ]);
  parts.push(new THREE.TubeGeometry(neckCurve, 14, 0.105, 18, false));
  const cap = new THREE.CylinderGeometry(0.128, 0.122, 0.065, 20);
  cap.translate(0.08, 0.55, 0.08);
  parts.push(cap);
  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Sculpted Molded Black Plastic Engine Wiring Harness Protector Channel (OEM 82121-05xxx)
 * Runs across the front (+Z) and driver (+X) side of the 2AD-FHV valve cover with 2 vertical engine-cover mounting studs!
 */
export function createEngineHarnessDuctGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Front horizontal ribbed plastic cable duct cleanly outside/above valve cover front rim (Z = 0.98, Y = 3.74)
  const frontBar = createRoundedBoxGeometry(3.76, 0.16, 0.2, 0.032);
  frontBar.translate(0.1, 3.74, 0.98);
  parts.push(frontBar);
  // Right-side (+X) return duct cleanly outboard of camshafts & CMP sensor (X = +2.02, Z = -0.35..+0.98)
  const sideBar = createRoundedBoxGeometry(0.18, 0.16, 1.38, 0.032);
  sideBar.translate(2.02, 3.74, 0.34);
  parts.push(sideBar);
  // 2 iconic steel engine-cover mounting brackets with vertical ball studs (visible in b3iAK_1553k 00:38 & mb_avensis_t25_glow_plugs_busbar_location.jpg!)
  const studBase = createRoundedBoxGeometry(0.18, 0.05, 0.24, 0.012);
  const studPin = new THREE.CylinderGeometry(0.028, 0.034, 0.22, 12);
  const studBall = new THREE.SphereGeometry(0.045, 12, 12);
  for (const sx of [-0.72, 1.02]) {
    const sb = studBase.clone();
    sb.translate(sx, 3.84, 1.02);
    const sp = studPin.clone();
    sp.translate(sx, 3.96, 1.04);
    const sbl = studBall.clone();
    sbl.translate(sx, 4.07, 1.04);
    parts.push(sb, sp, sbl);
  }
  studBase.dispose();
  studPin.dispose();
  studBall.dispose();

  // 4 Piezo injector branch boots + 2-pin connector housings snapping cleanly over all 4 cylinder injectors!
  const connPlug = createRoundedBoxGeometry(0.14, 0.11, 0.16, 0.02);
  for (const cx of [-1.44, -0.48, 0.48, 1.44]) {
    const bootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + 0.08, 3.74, 0.9),
      new THREE.Vector3(cx + 0.1, 4.0, 0.48),
      new THREE.Vector3(cx + 0.06, 4.08, 0.14),
    ]);
    parts.push(new THREE.TubeGeometry(bootCurve, 12, 0.032, 10, false));
    const p = connPlug.clone();
    p.translate(cx + 0.04, 4.08, 0.08);
    parts.push(p);
  }
  connPlug.dispose();

  const merged = mergeStaticGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}
