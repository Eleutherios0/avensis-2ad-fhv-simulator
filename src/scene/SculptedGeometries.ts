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
  geo.rotateY(Math.PI / 2);
  geo.translate(xCenter, 0, 0);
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
 * Forged Roller Rocker Arm (replaces plain BoxGeometry stick in DOHC 16V valvetrain!)
 */
export function createSculptedRockerArmGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, -0.025);
  shape.quadraticCurveTo(-0.06, -0.045, 0.0, -0.048);
  shape.quadraticCurveTo(0.07, -0.042, 0.13, -0.022);
  shape.lineTo(0.135, 0.018);
  shape.quadraticCurveTo(0.05, 0.046, 0.0, 0.048);
  shape.quadraticCurveTo(-0.05, 0.046, -0.135, 0.018);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0275);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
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
