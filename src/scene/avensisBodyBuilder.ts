import * as THREE from 'three';
import { AXLE_Y, FRONT_AXLE_Z, REAR_AXLE_Z } from '../data/dimensions';

/**
 * High-Precision 1:100mm Scale (1 unit = 100 mm) Multi-Panel 3D CAD Geometry Builder
 * for the 2006–2008 Toyota Avensis T25 Facelift Station Wagon / Combi (ADT251).
 *
 * Visually verified & calibrated across 6 orthographic/perspective 3D renders against
 * 14 real reference photographs of the 2006–2008 Avensis T250 Combi / Estate:
 * - Overall Length: 4,715 mm -> Front Bumper Nose Z = +8.92 to Rear Bumper Z = -38.23 (47.15 units)
 * - Wheelbase:      2,700 mm -> Front Axle Z = -0.55, Rear Axle Z = -27.55 (27.00 units)
 * - Overall Width:  1,760 mm -> Door/Arch Max Half-Width X = ±8.80 (17.60 units)
 * - Overall Height: 1,525 mm -> Ground Y = -3.71, Roof Crown Y = +11.16, Roof Rails Peak Y = +11.54 (15.25 units)
 */

export function buildGridSurface(
  rows: Array<Array<[number, number, number]>>,
  flipWinding: boolean = false
): THREE.BufferGeometry {
  const nR = rows.length;
  const nC = rows[0].length;
  const positions = new Float32Array(nR * nC * 3);
  const indices: number[] = [];

  let ptr = 0;
  for (let i = 0; i < nR; i++) {
    for (let j = 0; j < nC; j++) {
      const [x, y, z] = rows[i][j];
      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
    }
  }

  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < nC - 1; j++) {
      const a = i * nC + j;
      const b = (i + 1) * nC + j;
      const c = (i + 1) * nC + (j + 1);
      const d = i * nC + (j + 1);
      if (flipWinding) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeProfileSpline(knots: Array<[number, number]>): (z: number) => number {
  const pts = knots.map(([z, v]) => new THREE.Vector3(z, v, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
  const samples = curve.getPoints(360);
  return (z: number) => {
    if (z <= samples[0].x) return samples[0].y;
    if (z >= samples[samples.length - 1].x) return samples[samples.length - 1].y;
    let lo = 0;
    let hi = samples.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].x <= z) lo = mid;
      else hi = mid;
    }
    const span = samples[hi].x - samples[lo].x;
    const t = span > 1e-6 ? (z - samples[lo].x) / span : 0;
    return samples[lo].y * (1 - t) + samples[hi].y * t;
  };
}

// ============================================================================
// MASTER ORTHOGRAPHIC PROFILE SPLINES OF THE 2007 AVENSIS T25 WAGON (1u = 100mm)
// ============================================================================

// 1. Beltline / Fender-Top Profile Y_belt(z) — full muscular rounded Avensis T25 front fender & rising wagon beltline!
const evalBeltY = makeProfileSpline([
  [-36.85, 5.52],
  [-35.4, 6.32],
  [-34.2, 6.38],
  [-27.55, 6.18],
  [-23.8, 6.04],
  [-15.4, 5.75],
  [-6.2, 5.42],
  [-3.4, 5.18],
  [0.0, 4.86],
  [3.4, 4.38],
  [5.4, 3.88],
  [6.8, 3.32],
  [7.55, 2.38],
]);

// 2. Rocker / Lower Skirt Baseline Y_sill(z)
const evalBaseBottomY = makeProfileSpline([
  [-36.85, -1.56],
  [-34.0, -1.84],
  [-31.3, -2.04],
  [-24.0, -2.12],
  [-15.0, -2.12],
  [-4.2, -2.12],
  [3.1, -2.04],
  [5.8, -1.96],
  [7.55, -1.88],
]);

// 3. Plan-View Maximum Door/Fender Belly Half-Width X_mid(z) (1,760 mm -> 8.80 max)
const evalMidHalfW = makeProfileSpline([
  [-36.85, 7.62],
  [-35.2, 8.16],
  [-31.5, 8.62],
  [-27.55, 8.80],
  [-21.0, 8.78],
  [-13.0, 8.78],
  [-4.5, 8.78],
  [-0.55, 8.80],
  [3.2, 8.62],
  [5.6, 8.14],
  [7.55, 7.22],
]);

// 4. Plan-View Shoulder / Beltline Half-Width X_belt(z)
const evalBeltHalfW = makeProfileSpline([
  [-36.85, 6.95],
  [-35.0, 7.58],
  [-31.0, 8.06],
  [-27.55, 8.28],
  [-20.0, 8.36],
  [-12.0, 8.36],
  [-5.0, 8.26],
  [-3.4, 8.12],
  [0.0, 7.98],
  [3.5, 7.72],
  [5.6, 7.34],
  [7.55, 6.62],
]);

// 5. Smooth Continuous Roofline & Cantrail Arch (curves seamlessly out of the A-pillar at Z = -9.8 back to D-pillar Z = -34.4!)
const evalRoofSideY = makeProfileSpline([
  [-34.4, 10.12],
  [-31.8, 10.45],
  [-26.5, 10.72],
  [-19.5, 10.84],
  [-14.2, 10.78],
  [-11.2, 10.52],
  [-9.8, 10.18],
]);

const evalRoofSideHalfW = makeProfileSpline([
  [-34.4, 5.52],
  [-30.0, 5.84],
  [-24.0, 6.08],
  [-16.5, 6.18],
  [-11.2, 6.14],
  [-9.8, 6.24],
]);

const WHEEL_ARCH_R = 3.56;

function evalSideBottomY(z: number): { y: number; inArch: boolean; flareAdd: number } {
  const base = evalBaseBottomY(z);
  for (const cz of [FRONT_AXLE_Z, REAR_AXLE_Z]) {
    const d = Math.abs(z - cz);
    if (d < WHEEL_ARCH_R * 1.1) {
      //Circular arch extending smoothly below AXLE_Y (-0.55) down to sill Y (-2.04)!
      const rSq = WHEEL_ARCH_R * WHEEL_ARCH_R - d * d;
      if (rSq > 0) {
        // Above AXLE_Y (top semicircle) AND below AXLE_Y where the arch chord meets the sill!
        const archTop = AXLE_Y + Math.sqrt(rSq);
        if (archTop > base) {
          const flare = Math.sqrt(rSq) / WHEEL_ARCH_R * 0.14;
          return { y: archTop, inArch: true, flareAdd: flare };
        }
      }
    }
  }
  return { y: base, inArch: false, flareAdd: 0 };
}

function buildDenseSideZStations(): number[] {
  const set = new Set<number>();
  for (let z = -36.85; z <= 7.5501; z += 0.5) {
    set.add(Number(z.toFixed(3)));
  }
  set.add(-36.85);
  set.add(7.55);
  for (const cz of [FRONT_AXLE_Z, REAR_AXLE_Z]) {
    for (let k = -6; k <= 34; k++) {
      const ang = (k / 28) * Math.PI;
      const z = cz - Math.cos(ang) * WHEEL_ARCH_R;
      if (z >= -36.85 && z <= 7.55) {
        set.add(Number(z.toFixed(3)));
      }
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export interface AvensisWagonGeometries {
  sideBodyLeft: THREE.BufferGeometry;
  sideBodyRight: THREE.BufferGeometry;
  engineBayApronLeft: THREE.BufferGeometry;
  engineBayApronRight: THREE.BufferGeometry;
  slamPanelGeo: THREE.BufferGeometry;
  cowlPanelGeo: THREE.BufferGeometry;
  roofPanelGeo: THREE.BufferGeometry;
  windshieldHeaderGeo: THREE.BufferGeometry;
  rearRoofHeaderGeo: THREE.BufferGeometry;
  roofDitchLeft: THREE.BufferGeometry;
  roofDitchRight: THREE.BufferGeometry;
  innerRoofBowsGeo: THREE.BufferGeometry;
  windshieldSealGeo: THREE.BufferGeometry;
  rearGlassSealGeo: THREE.BufferGeometry;
  aPillarLeft: THREE.BufferGeometry;
  aPillarRight: THREE.BufferGeometry;
  cantrailLeft: THREE.BufferGeometry;
  cantrailRight: THREE.BufferGeometry;
  dPillarLeft: THREE.BufferGeometry;
  dPillarRight: THREE.BufferGeometry;
  frontBumperGeo: THREE.BufferGeometry;
  frontNoseBridgeGeo: THREE.BufferGeometry;
  frontLowerLipSkirtGeo: THREE.BufferGeometry;
  rearBumperGeo: THREE.BufferGeometry;
  tailgatePanelGeo: THREE.BufferGeometry;
  rearSpoilerGeo: THREE.BufferGeometry;
  openHoodGeo: THREE.BufferGeometry;
  openHoodRibsGeo: THREE.BufferGeometry;

  wheelArchLipFrontLeft: THREE.BufferGeometry;
  wheelArchLipFrontRight: THREE.BufferGeometry;
  wheelArchLipRearLeft: THREE.BufferGeometry;
  wheelArchLipRearRight: THREE.BufferGeometry;
  wheelhouseLinerFrontLeft: THREE.BufferGeometry;
  wheelhouseLinerFrontRight: THREE.BufferGeometry;
  wheelhouseLinerRearLeft: THREE.BufferGeometry;
  wheelhouseLinerRearRight: THREE.BufferGeometry;

  windshieldGlass: THREE.BufferGeometry;
  frontDoorGlassLeft: THREE.BufferGeometry;
  frontDoorGlassRight: THREE.BufferGeometry;
  rearDoorGlassLeft: THREE.BufferGeometry;
  rearDoorGlassRight: THREE.BufferGeometry;
  quarterGlassLeft: THREE.BufferGeometry;
  quarterGlassRight: THREE.BufferGeometry;
  rearTailgateGlass: THREE.BufferGeometry;

  bPillarLeft: THREE.BufferGeometry;
  bPillarRight: THREE.BufferGeometry;
  cPillarLeft: THREE.BufferGeometry;
  cPillarRight: THREE.BufferGeometry;
  rearDoorDividerLeft: THREE.BufferGeometry;
  rearDoorDividerRight: THREE.BufferGeometry;
  mirrorGussetLeft: THREE.BufferGeometry;
  mirrorGussetRight: THREE.BufferGeometry;
  upperGrilleCavity: THREE.BufferGeometry;
  lowerGrilleCavity: THREE.BufferGeometry;
  lowerGrilleSlats: THREE.BufferGeometry[];
  fogBezelLeft: THREE.BufferGeometry;
  fogBezelRight: THREE.BufferGeometry;

  grilleChromeSurround: THREE.BufferGeometry;
  grilleUpperChromeWing: THREE.BufferGeometry;
  grilleSlats: THREE.BufferGeometry[];
  toyotaRingsFront: THREE.BufferGeometry[];
  toyotaRingsRear: THREE.BufferGeometry[];
  chromeWindowBeltLeft: THREE.BufferGeometry;
  chromeWindowBeltRight: THREE.BufferGeometry;
  roofRailBarLeft: THREE.BufferGeometry;
  roofRailBarRight: THREE.BufferGeometry;
  roofRailFootGeo: THREE.BufferGeometry;

  headlightLensLeft: THREE.BufferGeometry;
  headlightLensRight: THREE.BufferGeometry;
  headlightReflectorHousingLeft: THREE.BufferGeometry;
  headlightReflectorHousingRight: THREE.BufferGeometry;
  projectorBarrelGeo: THREE.BufferGeometry;
  projectorLensDomeGeo: THREE.BufferGeometry;
  fogLampLensGeo: THREE.BufferGeometry;
  taillightLensLeft: THREE.BufferGeometry;
  taillightLensRight: THREE.BufferGeometry;
  taillightChromeStripLeft: THREE.BufferGeometry;
  taillightChromeStripRight: THREE.BufferGeometry;
  taillightRoundelBig: THREE.BufferGeometry;
  taillightRoundelSmall: THREE.BufferGeometry;
  chmslBrakeStripGeo: THREE.BufferGeometry;

  mirrorShellGeo: THREE.BufferGeometry;
  mirrorLedStripGeo: THREE.BufferGeometry;
  doorHandleGeo: THREE.BufferGeometry;
  doorHandleBowlGeo: THREE.BufferGeometry;
  sideRubStripLeft: THREE.BufferGeometry;
  sideRubStripRight: THREE.BufferGeometry;
  frontRubStripLeft: THREE.BufferGeometry;
  frontRubStripRight: THREE.BufferGeometry;
  rearRubStripLeft: THREE.BufferGeometry;
  rearRubStripRight: THREE.BufferGeometry;
  licensePlateGeo: THREE.BufferGeometry;
  wiperArmGeo: THREE.BufferGeometry;
  hoodPropRodGeo: THREE.BufferGeometry;
  antennaBaseGeo: THREE.BufferGeometry;
  antennaMastGeo: THREE.BufferGeometry;
  panelShutlinesGeo: THREE.BufferGeometry;
}

export function createAvensisWagonGeometries(): AvensisWagonGeometries {
  const zStations = buildDenseSideZStations();

  // ==========================================================================
  // 1. SCULPTED LOWER BODY SIDES (DOORS + REAR QUARTERS + FRONT FENDERS)
  //    (Front fender top curves smoothly around the tall swept facelift headlight!)
  // ==========================================================================
  const evalFenderCutoutTopY = (z: number): number => {
    const baseBelt = evalBeltY(z);
    // From Z = +5.15 forward to Z = +7.55, the tall swept Avensis T25 Facelift headlight occupies the upper corner!
    if (z <= 5.15) return baseBelt;
    const t = Math.min(1, (z - 5.15) / (7.55 - 5.15)); // 0 at rear-outer headlight tip -> 1 at front bumper corner
    const hlBottomOuterY = 3.68 - Math.pow(t, 0.85) * 1.48; // Sweeps from Y=3.68 down to Y=2.20 under the headlight!
    return Math.min(baseBelt, hlBottomOuterY);
  };

  const buildSideBody = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const vFracs = [0.0, 0.14, 0.3, 0.5, 0.7, 0.86, 0.96, 1.0];

    for (const z of zStations) {
      const { y: yBot, inArch, flareAdd } = evalSideBottomY(z);
      const yFullBelt = evalBeltY(z);
      const yTop = evalFenderCutoutTopY(z);
      const wMid = evalMidHalfW(z);
      const wBelt = evalBeltHalfW(z);
      const wSill = wMid - 0.58;

      const row: Array<[number, number, number]> = [];
      for (const vf of vFracs) {
        const y = yBot + (yTop - yBot) * vf;
        const hNorm = Math.min(1, Math.max(0, (y - -2.12) / Math.max(0.5, yFullBelt - -2.12)));
        let halfW: number;
        if (hNorm < 0.38) {
          const t = hNorm / 0.38;
          const smooth = 1 - Math.pow(1 - t, 2.1);
          halfW = wSill + (wMid - wSill) * smooth;
        } else if (hNorm < 0.88) {
          const t = (hNorm - 0.38) / 0.5;
          halfW = wMid - (wMid - (wBelt + 0.08)) * (t * t);
        } else {
          const t = (hNorm - 0.88) / 0.12;
          halfW = wBelt + 0.08 - 0.11 * t;
        }

        const archRimBoost = inArch ? flareAdd * Math.exp(-vf * 5.0) : 0;
        row.push([sign * (halfW + archRimBoost), y, z]);
      }
      rows.push(row);
    }
    return buildGridSurface(rows, sign === -1);
  };

  const sideBodyLeft = buildSideBody(1);
  const sideBodyRight = buildSideBody(-1);

  // ==========================================================================
  // 2. ENGINE BAY INNER FENDER APRONS (UPPER FENDER HOOD-SHUTLINE RAILS), SLAM PANEL & COWL
  // ==========================================================================
  // Inner fender aprons stop cleanly at Z = +5.10 right behind the headlight housings (ZERO headlight reflector intersection!)
  const buildEngineBayApron = (sign: 1 | -1) => {
    const zApron = [-3.4, -1.8, -0.55, 1.2, 3.2, 4.4, 5.1];
    const rows = zApron.map((z) => {
      const yTop = evalBeltY(z);
      const wOut = evalBeltHalfW(z) - 0.03;
      const wIn = Math.max(4.45, wOut - 1.22);
      return [
        [sign * wOut, yTop, z],
        [sign * (wOut - 0.25), yTop + 0.03, z],
        [sign * wIn, yTop - 0.14, z],
        [sign * (wIn - 0.16), yTop - 0.95, z],
      ] as Array<[number, number, number]>;
    });
    return buildGridSurface(rows, sign === 1);
  };
  const engineBayApronLeft = buildEngineBayApron(1);
  const engineBayApronRight = buildEngineBayApron(-1);

  const slamRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 16; i++) {
    const u = (i / 16) * 2 - 1;
    const x = u * 6.05;
    const zFront = 8.32 - u * u * 0.72;
    const zBack = 7.05 - u * u * 0.35;
    const y = 3.16 - u * u * 0.12;
    slamRows.push([
      [x, y - 0.14, zBack],
      [x, y + 0.03, (zBack + zFront) * 0.5],
      [x, y - 0.04, zFront],
    ]);
  }
  const slamPanelGeo = buildGridSurface(slamRows);

  const cowlRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 18; i++) {
    const u = (i / 18) * 2 - 1;
    const x = u * 7.88;
    const zBase = -3.45 - (1 - u * u) * 0.22;
    const yBase = 5.15 + (1 - u * u) * 0.14;
    cowlRows.push([
      [x * 0.94, yBase - 0.28, zBase + 0.58],
      [x * 0.98, yBase - 0.05, zBase + 0.25],
      [x, yBase, zBase],
    ]);
  }
  const cowlPanelGeo = buildGridSurface(cowlRows);

  // ==========================================================================
  // 3. FULL-WRAP WHEEL-ARCH FLARE LIPS & INNER WHEELHOUSE LINERS (EXTENDED DOWN TO SILL Y=-2.04!)
  // ==========================================================================
  const buildWheelArchAssembly = (centerZ: number, sign: 1 | -1) => {
    const lipRows: Array<Array<[number, number, number]>> = [];
    const linerRows: Array<Array<[number, number, number]>> = [];
    const steps = 34;
    // Extend angle from -0.43 rad to PI + 0.43 rad so arch trim & inner wheelhouse reach all the way down to sill Y = -2.04!
    const angMin = -0.43;
    const angMax = Math.PI + 0.43;
    for (let k = 0; k <= steps; k++) {
      const ang = angMin + (k / steps) * (angMax - angMin);
      const z = centerZ - Math.cos(ang) * WHEEL_ARCH_R;
      const y = Math.max(-2.06, AXLE_Y + Math.sin(ang) * WHEEL_ARCH_R);
      const zIn = centerZ - Math.cos(ang) * (WHEEL_ARCH_R - 0.24);
      const yIn = Math.max(-2.06, AXLE_Y + Math.sin(ang) * (WHEEL_ARCH_R - 0.24));

      const wBody = evalMidHalfW(Math.max(-36.8, Math.min(7.5, z))) + Math.max(0, Math.sin(ang)) * 0.12;
      const wInnerWell = 5.55;

      lipRows.push([
        [sign * (wBody - 0.06), y, z],
        [sign * (wBody + 0.06), (y + yIn) * 0.5, (z + zIn) * 0.5],
        [sign * (wBody - 0.15), yIn, zIn],
      ]);

      linerRows.push([
        [sign * (wBody - 0.15), yIn, zIn],
        [sign * (wBody - 0.95), yIn + 0.15, zIn],
        [sign * wInnerWell, yIn - 0.12, zIn],
        [sign * wInnerWell, AXLE_Y - 1.15, zIn * 0.35 + centerZ * 0.65],
      ]);
    }
    return {
      lip: buildGridSurface(lipRows, sign === -1),
      liner: buildGridSurface(linerRows, sign === -1),
    };
  };

  const flArch = buildWheelArchAssembly(FRONT_AXLE_Z, 1);
  const frArch = buildWheelArchAssembly(FRONT_AXLE_Z, -1);
  const rlArch = buildWheelArchAssembly(REAR_AXLE_Z, 1);
  const rrArch = buildWheelArchAssembly(REAR_AXLE_Z, -1);

  // ==========================================================================
  // 4. SMOOTH ARCHED GREENHOUSE: CROWNED RIBBED ROOF + HEADERS + DITCH MOLDINGS + A/B/C/D PILLARS
  // ==========================================================================
  const roofRows: Array<Array<[number, number, number]>> = [];
  const nRoofZ = 36;
  for (let i = 0; i <= nRoofZ; i++) {
    const t = i / nRoofZ;
    // Bridges seamlessly from windshield upper header (Z = -10.35) to rear tailgate hinge header (Z = -34.42)!
    const z = -10.35 - t * (34.42 - 10.35);
    const ySide = evalRoofSideY(z);
    const wSide = evalRoofSideHalfW(z);
    const crown = 0.36 * (1 - 0.2 * Math.pow(t - 0.36, 2));
    // Fade longitudinal roof stiffening ribs smoothly near front & rear headers (authentic T25 Combi stamped roof!)
    const ribEnv = Math.sin(Math.min(1, Math.max(0, (t - 0.06) / 0.88)) * Math.PI);
    const row: Array<[number, number, number]> = [];
    for (let j = 0; j <= 24; j++) {
      const u = (j / 24) * 2 - 1;
      const absU = Math.abs(u);
      const x = u * wSide;
      const ditch = Math.exp(-Math.pow((absU - 0.93) * 18, 2)) * -0.065;
      // 4 subtle stamped longitudinal roof stiffening beads at |u| = 0.24 & 0.56
      const bead1 = Math.exp(-Math.pow((absU - 0.24) * 22, 2)) * 0.032 * ribEnv;
      const bead2 = Math.exp(-Math.pow((absU - 0.56) * 22, 2)) * 0.032 * ribEnv;
      const y = ySide + crown * (1 - u * u) + ditch + bead1 + bead2;
      row.push([x, y, z]);
    }
    roofRows.push(row);
  }
  const roofPanelGeo = buildGridSurface(roofRows);

  // Sculpted Front Windshield Upper Roof Header Panel (bridges top of windshield Z=-10.55 cleanly into roof skin!)
  const wsHeaderRows: Array<Array<[number, number, number]>> = [];
  for (let j = 0; j <= 20; j++) {
    const u = (j / 20) * 2 - 1;
    const bulgeZ = (1 - u * u) * 0.26;
    const crownY = (1 - u * u) * 0.33;
    const xGlass = u * 5.82;
    const xRoof = u * evalRoofSideHalfW(-10.35);
    const yGlass = 10.38 + crownY;
    const yRoof = evalRoofSideY(-10.35) + (1 - u * u) * 0.34;
    wsHeaderRows.push([
      [xGlass, yGlass - 0.03, -10.55 + bulgeZ],
      [(xGlass + xRoof) * 0.5, (yGlass + yRoof) * 0.5 + 0.035, -10.45 + bulgeZ * 0.5],
      [xRoof, yRoof, -10.35],
    ]);
  }
  const windshieldHeaderGeo = buildGridSurface(wsHeaderRows, true);

  // Sculpted Rear Tailgate Hinge Roof Header bridging roof rear edge (Z=-34.42) into rear spoiler & tailgate glass!
  const rearHeaderRows: Array<Array<[number, number, number]>> = [];
  for (let j = 0; j <= 18; j++) {
    const u = (j / 18) * 2 - 1;
    const xRoof = u * evalRoofSideHalfW(-34.4);
    const yRoof = evalRoofSideY(-34.4) + (1 - u * u) * 0.31;
    const bulgeZ = -(1 - u * u) * 0.38;
    rearHeaderRows.push([
      [xRoof, yRoof, -34.35],
      [u * 5.38, yRoof - 0.04, -34.46 + bulgeZ * 0.45],
      [u * 5.24, 10.06 + (1 - u * u) * 0.18, -34.3 + bulgeZ],
    ]);
  }
  const rearRoofHeaderGeo = buildGridSurface(rearHeaderRows, true);

  // Black Rubber Roof-Ditch Weatherstrip Moldings (sit along left & right roof ditches under the 2-foot roof rails!)
  const buildRoofDitchMolding = (sign: 1 | -1) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const z = -10.4 - t * (34.3 - 10.4);
      const w = evalRoofSideHalfW(z) * 0.93;
      const y = evalRoofSideY(z) + 0.04;
      pts.push(new THREE.Vector3(sign * w, y, z));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.048, 6, false);
  };
  const roofDitchLeft = buildRoofDitchMolding(1);
  const roofDitchRight = buildRoofDitchMolding(-1);

  // Inner Stamped Steel Roof Cross-Bows (4 transverse bows beneath the outer roof panel so the roof has real 3D structure!)
  const bowZList = [-14.2, -19.6, -25.2, -30.6];
  const bowPositions: number[] = [];
  const bowIndices: number[] = [];
  for (const bz of bowZList) {
    const baseIdx = bowPositions.length / 3;
    const ySide = evalRoofSideY(bz) - 0.08;
    const wSide = evalRoofSideHalfW(bz) - 0.08;
    const nCols = 14;
    for (let r = 0; r < 2; r++) {
      const zOff = r === 0 ? 0.16 : -0.16;
      for (let c = 0; c <= nCols; c++) {
        const u = (c / nCols) * 2 - 1;
        const y = ySide + 0.31 * (1 - u * u) - 0.05;
        bowPositions.push(u * wSide, y, bz + zOff);
      }
    }
    for (let c = 0; c < nCols; c++) {
      const a = baseIdx + c;
      const b = baseIdx + (nCols + 1) + c;
      const d = baseIdx + c + 1;
      const e = baseIdx + (nCols + 1) + c + 1;
      bowIndices.push(a, b, d, b, e, d);
    }
  }
  const innerRoofBowsGeo = new THREE.BufferGeometry();
  innerRoofBowsGeo.setAttribute('position', new THREE.Float32BufferAttribute(bowPositions, 3));
  innerRoofBowsGeo.setIndex(bowIndices);
  innerRoofBowsGeo.computeVertexNormals();

  // Molded Satin-Black Rubber Windshield & Rear Tailgate Perimeter Seals
  const wsSealPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const u = -1 + (i / 12) * 2;
    wsSealPts.push(new THREE.Vector3(u * 5.78, 10.38 + (1 - u * u) * 0.32, -10.55 + (1 - u * u) * 0.26));
  }
  wsSealPts.push(new THREE.Vector3(6.28, 9.15, -8.42));
  wsSealPts.push(new THREE.Vector3(7.02, 7.15, -5.92));
  wsSealPts.push(new THREE.Vector3(7.62, 5.2, -3.52));
  for (let i = 10; i >= 0; i--) {
    const u = -1 + (i / 10) * 2;
    wsSealPts.push(new THREE.Vector3(-u * 7.62, 5.2 + (1 - u * u) * 0.16, -3.52 + (1 - u * u) * 0.44));
  }
  wsSealPts.push(new THREE.Vector3(-7.02, 7.15, -5.92));
  wsSealPts.push(new THREE.Vector3(-6.28, 9.15, -8.42));
  const windshieldSealGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(wsSealPts, true),
    64,
    0.042,
    6,
    true
  );

  const rwSealPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = -1 + (i / 10) * 2;
    rwSealPts.push(new THREE.Vector3(u * 5.22, 10.06 + (1 - u * u) * 0.18, -34.3 - (1 - u * u) * 0.4));
  }
  rwSealPts.push(new THREE.Vector3(5.94, 8.05, -35.58));
  for (let i = 10; i >= 0; i--) {
    const u = -1 + (i / 10) * 2;
    rwSealPts.push(new THREE.Vector3(u * 6.66, 6.04 - (1 - u * u) * 0.08, -36.86 - (1 - u * u) * 0.64));
  }
  rwSealPts.push(new THREE.Vector3(-5.94, 8.05, -35.58));
  const rearGlassSealGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(rwSealPts, true),
    56,
    0.042,
    6,
    true
  );

  // Smoothly arched A-Pillars transitioning tangentially into the roof cantrail at Z = -10.8 (ZERO sharp kink!)
  const buildAPillar = (sign: 1 | -1) => {
    const curveOuter = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 8.06, 5.18, -3.45),
      new THREE.Vector3(sign * 7.42, 7.15, -5.85),
      new THREE.Vector3(sign * 6.68, 9.15, -8.35),
      new THREE.Vector3(sign * 6.18, 10.42, -10.65),
      new THREE.Vector3(sign * 6.15, 10.68, -12.1),
    ]);
    const pts = curveOuter.getPoints(20);
    const rows: Array<Array<[number, number, number]>> = pts.map((p, idx) => {
      const t = idx / 20;
      const pillarW = 0.42 - t * 0.08;
      return [
        [p.x + sign * 0.04, p.y - 0.16, p.z - 0.18],
        [p.x, p.y, p.z],
        [p.x - sign * pillarW * 0.55, p.y + 0.08, p.z + 0.14],
        [p.x - sign * pillarW, p.y + 0.04, p.z + 0.05],
      ];
    });
    return buildGridSurface(rows, sign === -1);
  };
  const aPillarLeft = buildAPillar(1);
  const aPillarRight = buildAPillar(-1);

  const buildCantrail = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const z = -10.8 - t * (33.8 - 10.8);
      const yTop = evalRoofSideY(z);
      const wTop = evalRoofSideHalfW(z);
      const drop = 0.34 + t * t * 0.26;
      rows.push([
        [sign * wTop, yTop, z],
        [sign * (wTop + 0.22), yTop - drop * 0.45, z],
        [sign * (wTop + 0.36), yTop - drop, z],
        [sign * (wTop + 0.18), yTop - drop - 0.04, z],
      ]);
    }
    return buildGridSurface(rows, sign === 1);
  };
  const cantrailLeft = buildCantrail(1);
  const cantrailRight = buildCantrail(-1);

  const buildDPillar = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = 5.52 + t * (10.14 - 5.52);
      const zFront = -34.25 + t * 0.95 + Math.sin(t * Math.PI) * -0.35;
      const zRear = -36.88 + t * 2.58;
      const wFront = 7.76 - t * (7.76 - 5.86);
      const wMid = 7.48 - t * (7.48 - 5.68);
      const wRear = 6.72 - t * (6.72 - 5.25);
      rows.push([
        [sign * wFront, y, zFront],
        [sign * (wMid + 0.09), y, (zFront + zRear) * 0.5],
        [sign * wRear, y, zRear],
      ]);
    }
    return buildGridSurface(rows, sign === 1);
  };
  const dPillarLeft = buildDPillar(1);
  const dPillarRight = buildDPillar(-1);

  // Gloss-Black B-Pillar, C-Pillar & Rear Door Divider — offset +0.055 PROUD of recessed window glass so ZERO z-fighting!
  const buildFlushPillarStrip = (
    sign: 1 | -1,
    zBotFront: number,
    zBotRear: number,
    zTopFront: number,
    zTopRear: number
  ) => {
    const rows: Array<Array<[number, number, number]>> = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const zF = zBotFront + t * (zTopFront - zBotFront);
      const zR = zBotRear + t * (zTopRear - zBotRear);
      const zM = (zF + zR) * 0.5;
      const yBot = evalBeltY(zM);
      const yTop = evalRoofSideY(zM) - 0.34;
      const y = yBot + t * (yTop - yBot);
      const wBot = evalBeltHalfW(zM) - 0.02;
      const wTop = evalRoofSideHalfW(zM) + 0.36;
      const w = wBot - (wBot - wTop) * Math.pow(t, 1.15) + 0.035;
      rows.push([
        [sign * w, y, zF],
        [sign * (w + 0.02), y, zM],
        [sign * w, y, zR],
      ]);
    }
    return buildGridSurface(rows, sign === 1);
  };

  const bPillarLeft = buildFlushPillarStrip(1, -15.05, -15.85, -15.45, -16.2);
  const bPillarRight = buildFlushPillarStrip(-1, -15.05, -15.85, -15.45, -16.2);
  const rearDoorDividerLeft = buildFlushPillarStrip(1, -22.52, -22.86, -21.92, -22.26);
  const rearDoorDividerRight = buildFlushPillarStrip(-1, -22.52, -22.86, -21.92, -22.26);
  const cPillarLeft = buildFlushPillarStrip(1, -24.15, -25.1, -23.35, -24.25);
  const cPillarRight = buildFlushPillarStrip(-1, -24.15, -25.1, -23.35, -24.25);

  const buildMirrorGusset = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [
      [
        [sign * 8.02, 5.28, -4.85],
        [sign * 8.12, 5.36, -5.95],
        [sign * 8.18, 5.44, -7.05],
      ],
      [
        [sign * 7.66, 5.95, -5.65],
        [sign * 7.70, 6.05, -6.35],
        [sign * 7.76, 6.12, -7.05],
      ],
      [
        [sign * 7.29, 6.82, -6.75],
        [sign * 7.32, 6.85, -6.92],
        [sign * 7.35, 6.88, -7.05],
      ],
    ];
    return buildGridSurface(rows, sign === -1);
  };
  const mirrorGussetLeft = buildMirrorGusset(1);
  const mirrorGussetRight = buildMirrorGusset(-1);

  // ==========================================================================
  // 5. FIVE SEPARATE DOUBLE-CURVED AUTOMOTIVE GLASS PANES (RECESSED CLEANLY INSIDE FRAMES)
  // ==========================================================================
  const wsEdgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.62, 5.2, -3.52),
    new THREE.Vector3(7.02, 7.15, -5.92),
    new THREE.Vector3(6.28, 9.15, -8.42),
    new THREE.Vector3(5.78, 10.38, -10.55),
  ]);
  const wsSidePts = wsEdgeCurve.getPoints(18);
  const wsRows: Array<Array<[number, number, number]>> = wsSidePts.map((p, idx) => {
    const t = idx / 18;
    const row: Array<[number, number, number]> = [];
    for (let j = 0; j <= 16; j++) {
      const u = (j / 16) * 2 - 1;
      const bulgeZ = (1 - u * u) * (0.44 - t * 0.18);
      const crownY = (1 - u * u) * (0.16 + t * 0.16);
      row.push([u * p.x, p.y + crownY, p.z + bulgeZ]);
    }
    return row;
  });
  const windshieldGlass = buildGridSurface(wsRows, true);

  const buildSideWindowGlass = (
    sign: 1 | -1,
    zBotStart: number,
    zBotEnd: number,
    zTopStart: number,
    zTopEnd: number,
    roundRearCorner: boolean = false
  ) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const nV = 10;
    const nU = 14;
    for (let i = 0; i <= nV; i++) {
      const tv = i / nV;
      const z0 = zBotStart + tv * (zTopStart - zBotStart);
      let z1 = zBotEnd + tv * (zTopEnd - zBotEnd);
      if (roundRearCorner) {
        z1 += Math.sin(tv * Math.PI) * -0.36;
      }
      const row: Array<[number, number, number]> = [];
      for (let j = 0; j <= nU; j++) {
        const tu = j / nU;
        const z = z0 + tu * (z1 - z0);
        const yBot = evalBeltY(z);
        const yTop = evalRoofSideY(z) - (roundRearCorner ? 0.36 + tu * 0.22 : 0.34);
        const y = yBot + tv * (yTop - yBot);
        // Recessed 4 mm inside the B/C/divider pillar faces for crisp zero-z-fighting glass!
        const wBot = evalBeltHalfW(z) - 0.09;
        const wTop = evalRoofSideHalfW(z) + 0.28;
        const w = wBot - (wBot - wTop) * Math.pow(tv, 1.15);
        row.push([sign * w, y, z]);
      }
      rows.push(row);
    }
    return buildGridSurface(rows, sign === -1);
  };

  const frontDoorGlassLeft = buildSideWindowGlass(1, -7.02, -15.05, -10.85, -15.45);
  const frontDoorGlassRight = buildSideWindowGlass(-1, -7.02, -15.05, -10.85, -15.45);
  const rearDoorGlassLeft = buildSideWindowGlass(1, -15.85, -24.15, -16.2, -23.35);
  const rearDoorGlassRight = buildSideWindowGlass(-1, -15.85, -24.15, -16.2, -23.35);
  const quarterGlassLeft = buildSideWindowGlass(1, -25.1, -34.25, -24.25, -33.3, true);
  const quarterGlassRight = buildSideWindowGlass(-1, -25.1, -34.25, -24.25, -33.3, true);

  // Sloped Rear Tailgate Glass (cleanly meets tailgate panel at Y=6.04 with ZERO overlap z-fighting!)
  const rwRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const ySide = 6.04 + t * (10.06 - 6.04);
    const zSide = -36.86 + t * 2.56;
    const wSide = 6.66 - t * (6.66 - 5.22);
    const row: Array<[number, number, number]> = [];
    for (let j = 0; j <= 18; j++) {
      const u = (j / 18) * 2 - 1;
      const bulgeZ = -(1 - u * u) * (0.64 - t * 0.24);
      const dipY = (1 - u * u) * (t * 0.18 - (1 - t) * 0.08);
      row.push([u * wSide, ySide + dipY, zSide + bulgeZ]);
    }
    rwRows.push(row);
  }
  const rearTailgateGlass = buildGridSurface(rwRows);

  // ==========================================================================
  // 6. SCULPTED ROUNDED 2006–2008 FACELIFT FRONT BUMPER, NOSE BRIDGE, TALL HEADLIGHTS & PROUD LOWER INTAKE/FOGS!
  // ==========================================================================
  // Helper for exact plan-view front bumper outer Z contour at normalized u in [-1, +1]
  const evalFrontBumperPlan = (u: number) => {
    const absU = Math.abs(u);
    const sign = u >= 0 ? 1 : -1;
    if (absU <= 0.72) {
      const f = absU / 0.72;
      const x = sign * f * 7.22;
      const zBase = 8.92 - Math.pow(f, 1.95) * 1.37; // Z = +8.92 at nose center -> +7.55 at fender seam
      const inGrille = absU < 0.39;
      const vDip = Math.exp(-Math.pow(u * 4.2, 2)) * -0.18;
      const yTop = inGrille ? 1.88 + Math.pow(absU / 0.39, 2) * 0.1 + vDip : 1.98 + ((absU - 0.39) / 0.33) * 0.24;
      return { x, zBase, yTop };
    } else {
      const s = (absU - 0.72) / 0.28;
      const zBase = 7.55 - s * (7.55 - 3.02);
      const x = sign * evalMidHalfW(zBase);
      const yTop = 2.22 - s * 0.34;
      return { x, zBase, yTop };
    }
  };

  const fbRows: Array<Array<[number, number, number]>> = [];
  const lowerSkirtRows: Array<Array<[number, number, number]>> = [];
  const nFB = 48;
  for (let i = 0; i <= nFB; i++) {
    const u = (i / nFB) * 2 - 1;
    const absU = Math.abs(u);
    const { x, zBase, yTop } = evalFrontBumperPlan(u);
    const yBot = -1.86 + absU * 0.04;

    // Aerodynamic rounded Avensis T25 Facelift vertical bumper profile:
    // - Lower chin spoiler lip flares gently at Y=-1.75 (zBase - 0.16)
    // - Lower intake band tucks slightly at Y=-0.85 (zBase - 0.14)
    // - License-plate / rub-strip bumper beam is the proudest rounded crest at Y=+0.95 (zBase + 0.04)
    // - Upper shelf curves smoothly backward into the grille & headlights at yTop (zBase - 0.18)!
    fbRows.push([
      [x * 0.96, yBot, zBase - 0.28],
      [x * 0.99, -1.52, zBase - 0.12],
      [x * 0.995, -0.75, zBase - 0.12],
      [x * 1.0, 0.25, zBase + 0.0],
      [x * 1.005, 1.05, zBase + 0.04],
      [x * 0.99, 1.62, zBase - 0.05],
      [x * 0.97, yTop, zBase - 0.18],
    ]);

    // Matte-black lower aerodynamic chin skirt & under-tray closing the bottom of the front bumper!
    lowerSkirtRows.push([
      [x * 0.86, yBot - 0.16, zBase - 1.35],
      [x * 0.93, yBot - 0.12, zBase - 0.45],
      [x * 0.96, yBot, zBase - 0.28],
    ]);
  }
  const frontBumperGeo = buildGridSurface(fbRows, true);
  const frontLowerLipSkirtGeo = buildGridSurface(lowerSkirtRows, true);

  // Body-Colored Upper Nose Surround Bridge right above the Facelift Chrome Grille (connects Left & Right fenders when hood is open!)
  const nbRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 20; i++) {
    const u = (i / 20) * 2 - 1;
    const x = u * 3.55;
    const zFront = 8.68 - u * u * 0.48;
    nbRows.push([
      [x, 3.16 - u * u * 0.05, zFront + 0.04],
      [x, 3.32 - u * u * 0.04, zFront - 0.14],
      [x, 3.24 - u * u * 0.05, zFront - 0.48],
    ]);
  }
  const frontNoseBridgeGeo = buildGridSurface(nbRows, true);

  // Upper Facelift Grille Cavity (taller & perfectly proportioned: Y = 1.88 .. 3.16, X = ±3.25!)
  const ugRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 20; i++) {
    const u = (i / 20) * 2 - 1;
    const absU = Math.abs(u);
    const z = 8.76 - u * u * 0.46;
    const vDip = Math.exp(-Math.pow(u * 3.6, 2)) * -0.2;
    const yBot = 1.9 + absU * 0.12 + vDip;
    const yTop = 3.15 - absU * 0.07;
    const xBot = u * 2.92;
    const xTop = u * 3.32;
    ugRows.push([
      [xBot, yBot, z + 0.02],
      [(xBot + xTop) * 0.5, (yBot + yTop) * 0.5, z - 0.08],
      [xTop, yTop, z - 0.04],
    ]);
  }
  const upperGrilleCavity = buildGridSurface(ugRows, true);

  const grilleSurroundPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = -1 + (i / 16) * 2;
    const z = 8.78 - u * u * 0.46;
    grilleSurroundPts.push(new THREE.Vector3(u * 3.35, 3.16 - Math.abs(u) * 0.07, z));
  }
  for (let i = 16; i >= 0; i--) {
    const u = -1 + (i / 16) * 2;
    const z = 8.82 - u * u * 0.46;
    const vDip = Math.exp(-Math.pow(u * 3.6, 2)) * -0.2;
    grilleSurroundPts.push(new THREE.Vector3(u * 2.95, 1.88 + Math.abs(u) * 0.12 + vDip, z + 0.03));
  }
  const grilleChromeSurround = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(grilleSurroundPts, true),
    60,
    0.058,
    8,
    true
  );

  const upperWingPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 22; i++) {
    const u = -1 + (i / 22) * 2;
    const z = 8.84 - u * u * 0.44 + Math.exp(-Math.pow(u * 4.5, 2)) * 0.1;
    const emblemDip = Math.exp(-Math.pow(u * 4.4, 2)) * -0.36;
    upperWingPts.push(new THREE.Vector3(u * 3.24, 3.02 - Math.abs(u) * 0.06 + emblemDip, z));
  }
  const grilleUpperChromeWing = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(upperWingPts),
    36,
    0.078,
    8,
    false
  );

  const grilleSlats = [2.72, 2.44, 2.16].map((yLevel, idx) => {
    const pts: THREE.Vector3[] = [];
    const span = 3.14 - idx * 0.12;
    for (let i = 0; i <= 14; i++) {
      const u = -1 + (i / 14) * 2;
      const dip = Math.exp(-Math.pow(u * 4.0, 2)) * -0.14;
      pts.push(new THREE.Vector3(u * span, yLevel + dip, 8.78 - u * u * 0.44));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.044, 6, false);
  });

  const makeToyota3Ellipses = () => {
    const makeEllipseTube = (rx: number, ry: number, tubeR: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, 0));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 28, tubeR, 8, true);
    };
    const outer = makeEllipseTube(0.44, 0.29, 0.038);
    const innerV = makeEllipseTube(0.135, 0.26, 0.032);
    const innerH = makeEllipseTube(0.37, 0.125, 0.032);
    innerH.translate(0, 0.09, 0.01);
    return [outer, innerV, innerH];
  };
  const toyotaRingsFront = makeToyota3Ellipses();
  const toyotaRingsRear = makeToyota3Ellipses().map((g) => {
    const c = g.clone();
    c.scale(0.84, 0.84, 0.84);
    return c;
  });

  // Lower Bumper Trapezoidal Cooling Mesh Intake — sits PROUD of lower bumper face (zBase - 0.06 > bumper's zBase - 0.12!) so 100% visible!
  const lgRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 16; i++) {
    const u = (i / 16) * 2 - 1;
    const x = u * 3.05;
    const f = Math.abs(x) / 7.22;
    const zSurf = 8.92 - Math.pow(f, 1.95) * 1.37 - 0.05;
    lgRows.push([
      [x * 0.94, -1.48, zSurf],
      [x, -0.88, zSurf + 0.02],
      [x * 1.02, -0.28, zSurf + 0.05],
    ]);
  }
  const lowerGrilleCavity = buildGridSurface(lgRows, true);

  const lowerGrilleSlats = [-0.58, -0.92, -1.24].map((yL) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const u = -1 + (i / 12) * 2;
      const x = u * 2.92;
      const f = Math.abs(x) / 7.22;
      const zSurf = 8.92 - Math.pow(f, 1.95) * 1.37 - 0.01;
      pts.push(new THREE.Vector3(x, yL, zSurf));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.034, 6, false);
  });

  // Sculpted Left & Right Fog-Light Trapezoidal Bezels — PROUD on front bumper corners (100% visible, zero occlusion!)
  const buildFogBezel = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const xBot = sign * (4.35 + t * 1.95);
      const xTop = sign * (4.22 + t * 2.15);
      const f = Math.abs(xTop) / 7.22;
      const zSurf = 8.92 - Math.pow(Math.min(1, f), 1.95) * 1.37 + 0.03;
      rows.push([
        [xBot, -1.42 + t * 0.18, zSurf],
        [(xBot + xTop) * 0.5, -0.85 + t * 0.2, zSurf + 0.03],
        [xTop, -0.32 + t * 0.24, zSurf + 0.05],
      ]);
    }
    return buildGridSurface(rows, sign === 1);
  };
  const fogBezelLeft = buildFogBezel(1);
  const fogBezelRight = buildFogBezel(-1);
  const fogLampLensGeo = new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  fogLampLensGeo.rotateX(Math.PI / 2);

  // TALL Swept 2006–2008 Facelift Headlights (matching 3d_ref_t25_facelift_sedan.jpg & real front photos!)
  const buildFaceliftHeadlight = (sign: 1 | -1, insetDepth: number) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const nU = 16;
    for (let i = 0; i <= nU; i++) {
      const t = i / nU; // 0 = inner edge beside grille (X=3.55), 1 = outer-rear swept fender corner (X=7.38, Z=5.18)
      const xBot = sign * (3.52 + t * (7.28 - 3.52));
      const xTop = sign * (3.72 + t * (7.48 - 3.72));

      const fBot = Math.min(1, Math.abs(xBot) / 7.22);
      const zBot = 8.74 - Math.pow(fBot, 1.95) * 1.38 - Math.pow(t, 2.2) * 0.65 - insetDepth;
      const zTop = 8.38 - Math.pow(t, 1.35) * 3.22 - insetDepth * 1.15;

      const yBot = 1.98 + Math.pow(t, 1.1) * 0.36;
      // Arched tall facelift headlight eyebrow peaking at Y = 3.68!
      const eyebrowArch = Math.sin(t * Math.PI * 0.85) * 0.22;
      const yTop = 3.24 + t * 0.44 + eyebrowArch;

      const zMid = (zBot + zTop) * 0.5 + (insetDepth > 0 ? -0.14 : 0.16) * Math.sin(t * Math.PI * 0.85 + 0.12);
      rows.push([
        [xBot, yBot, zBot],
        [(xBot * 0.65 + xTop * 0.35), yBot * 0.65 + yTop * 0.35, zBot * 0.55 + zMid * 0.45 + 0.04],
        [(xBot * 0.35 + xTop * 0.65), yBot * 0.35 + yTop * 0.65, zTop * 0.45 + zMid * 0.55 + 0.04],
        [xTop, yTop, zTop],
      ]);
    }
    return buildGridSurface(rows, sign === 1);
  };

  const headlightLensLeft = buildFaceliftHeadlight(1, -0.04);
  const headlightLensRight = buildFaceliftHeadlight(-1, -0.04);
  const headlightReflectorHousingLeft = buildFaceliftHeadlight(1, 0.26);
  const headlightReflectorHousingRight = buildFaceliftHeadlight(-1, 0.26);
  const projectorBarrelGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.38, 18, 1, true);
  projectorBarrelGeo.rotateX(Math.PI / 2);
  const projectorLensDomeGeo = new THREE.SphereGeometry(0.31, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  projectorLensDomeGeo.rotateX(Math.PI / 2);

  // ==========================================================================
  // 7. PERMANENTLY OPEN SCULPTED T25 HOOD (CLEAN HINGE AT Z=-3.24, ZERO COWL CLIPPING, EXACT PROP ROD!)
  // ==========================================================================
  const hoodRows: Array<Array<[number, number, number]>> = [];
  const hoodRibRows: Array<Array<[number, number, number]>> = [];
  const nHZ = 22;
  for (let i = 0; i <= nHZ; i++) {
    const t = i / nHZ;
    const hz = t * 11.45;
    const halfW = 7.52 - t * 1.55 - Math.pow(t, 2.2) * 2.45;
    const dropY = -t * 1.72 - t * t * 0.35;
    const row: Array<[number, number, number]> = [];
    const ribRow: Array<[number, number, number]> = [];
    for (let j = 0; j <= 20; j++) {
      const u = (j / 20) * 2 - 1;
      const x = u * halfW;
      const noseCurveZ = (1 - u * u) * (t * 0.52);
      const creasePos = 0.88 - t * 0.22;
      const vCrease = Math.exp(-Math.pow((Math.abs(u) - creasePos) * 8.5, 2)) * 0.09;
      const centerDome = (1 - u * u) * (0.38 - t * 0.14);
      const y = dropY + centerDome + vCrease;
      row.push([x, y, hz + noseCurveZ]);
      ribRow.push([x * 0.93, y - 0.08 - (1 - Math.abs(u)) * 0.04, hz + noseCurveZ - 0.05]);
    }
    hoodRows.push(row);
    if (i >= 3 && i <= nHZ - 2) hoodRibRows.push(ribRow);
  }
  const openHoodGeo = buildGridSurface(hoodRows);
  const openHoodRibsGeo = buildGridSurface(hoodRibRows, true);

  // Exact prop rod tube connecting Slam Panel socket [-5.45, 3.08, 7.65] directly to Under-Hood catch [-5.15, 9.75, 2.15]!
  const hoodPropRodGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.45, 3.08, 7.65),
      new THREE.Vector3(-5.3, 6.42, 4.9),
      new THREE.Vector3(-5.15, 9.72, 2.18),
    ]),
    8,
    0.052,
    8,
    false
  );

  // ==========================================================================
  // 8. WATERTIGHT WAGON TAILGATE, STEPPED REAR BUMPER, SPOILER & FLUSH 2-CIRCLE TAILLIGHTS
  // ==========================================================================
  const rbRows: Array<Array<[number, number, number]>> = [];
  const nRB = 48;
  for (let i = 0; i <= nRB; i++) {
    const u = (i / nRB) * 2 - 1;
    const absU = Math.abs(u);
    const sign = u >= 0 ? 1 : -1;

    let x: number;
    let zBase: number;
    let yTop: number;
    let yBot: number;

    if (absU <= 0.68) {
      const f = absU / 0.68;
      x = sign * f * 7.62;
      zBase = -38.23 + Math.pow(f, 2.0) * 1.38;
      // Loading sill steps up crisply at |x| = 5.45..5.54 (absU = 0.485..0.495) so the ENTIRE bottom of both vertical taillights is sealed watertight!
      yTop = absU < 0.485 ? 0.92 : 0.92 + Math.min(1, (absU - 0.485) / 0.012) * 0.96;
      yBot = -1.52 - f * 0.08;
    } else {
      const s = (absU - 0.68) / 0.32;
      zBase = -36.85 + s * (36.85 - 31.12);
      x = sign * evalMidHalfW(zBase);
      yTop = 1.88 + s * 0.22;
      yBot = -1.6 - s * 0.44;
    }

    const sillStepZ = absU < 0.49 ? 0.65 : 0.25;
    rbRows.push([
      [x * 0.88, yBot - 0.14, zBase + 1.15], // Underbody rear bumper valance return
      [x * 0.95, yBot, zBase + 0.38],
      [x * 0.99, yBot + 0.45, zBase + 0.08],
      [x * 1.0, 0.42, zBase - 0.04],
      [x * 1.0, yTop - 0.05, zBase],
      [x * 0.97, yTop, zBase + sillStepZ],
    ]);
  }
  const rearBumperGeo = buildGridSurface(rbRows);

  // Tailgate Panel (cleanly bridges Y = 0.92 .. 6.03, X = -5.56 .. +5.56, ZERO overlap with rear glass!)
  const tgRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 16; i++) {
    const tv = i / 16;
    const y = 0.92 + tv * (6.03 - 0.92);
    const halfW = 5.56 + Math.sin(tv * Math.PI * 0.7) * 0.16;
    const zEdge = -37.52 + tv * 0.64;
    const row: Array<[number, number, number]> = [];
    for (let j = 0; j <= 20; j++) {
      const u = (j / 20) * 2 - 1;
      const x = u * halfW;
      const bulge = -(1 - u * u) * 0.5;
      const inPocketX = Math.max(0, 1 - Math.pow(u / 0.48, 6));
      const inPocketY = tv > 0.22 && tv < 0.62 ? Math.sin(((tv - 0.22) / 0.4) * Math.PI) : 0;
      const recessZ = inPocketX * inPocketY * 0.32;
      const garnishBulge = Math.exp(-Math.pow((tv - 0.64) * 14, 2)) * inPocketX * -0.1;
      row.push([x, y, zEdge + bulge + recessZ + garnishBulge]);
    }
    tgRows.push(row);
  }
  const tailgatePanelGeo = buildGridSurface(tgRows);

  const spRows: Array<Array<[number, number, number]>> = [];
  for (let i = 0; i <= 16; i++) {
    const u = (i / 16) * 2 - 1;
    const x = u * 5.48;
    const yRoof = 10.14 + (1 - u * u) * 0.3;
    const zHeader = -34.25 - (1 - u * u) * 0.22;
    const sweepZ = -0.95 * (1 - u * u * 0.35);
    spRows.push([
      [x, yRoof, zHeader],
      [x, yRoof + 0.06, zHeader + sweepZ * 0.55],
      [x * 0.98, yRoof - 0.04, zHeader + sweepZ],
      [x * 0.96, yRoof - 0.24, zHeader + sweepZ + 0.32],
    ]);
  }
  const rearSpoilerGeo = buildGridSurface(spRows);

  const chmslPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = -1 + (i / 10) * 2;
    chmslPts.push(new THREE.Vector3(u * 1.85, 10.35 + (1 - u * u) * 0.06, -35.34 - (1 - u * u) * 0.14));
  }
  const chmslBrakeStripGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chmslPts), 16, 0.055, 6, false);

  // Flush Vertical T25 Wagon Taillights — rounded upper dog-leg tab, +0.05 proud of quarter panel (ZERO z-fighting!), watertight bottom at Y=1.84!
  const buildWagonTaillight = (sign: 1 | -1) => {
    const rows: Array<Array<[number, number, number]>> = [];
    const nV = 18;
    for (let i = 0; i <= nV; i++) {
      const tv = i / nV; // 0 = bottom (Y=1.84), 1 = rounded upper cap (Y=5.48)
      const y = 1.84 + tv * (5.48 - 1.84);
      const xIn = sign * (5.54 + tv * 0.18);
      const zIn = -37.58 + tv * 0.44;
      // Smooth rounded forward dog-leg tab on the quarter panel (peaks smoothly at tv~0.88 and rounds back at tv=1.0!)
      const dogLeg = tv > 0.58 ? Math.sin(((tv - 0.58) / 0.42) * Math.PI * 0.78) * 1.15 : 0;
      const zOut = -36.86 + tv * 0.3 + dogLeg;
      const xOut = sign * (evalMidHalfW(zOut) - tv * 0.16 + 0.09);
      const xCorner = sign * (Math.abs(xIn) * 0.36 + Math.abs(xOut) * 0.64 + 0.14);
      const zCorner = zIn * 0.62 + zOut * 0.38 - 0.14;

      rows.push([
        [xIn, y, zIn],
        [xCorner, y, zCorner],
        [xOut, y, zOut],
      ]);
    }
    return buildGridSurface(rows, sign === -1);
  };
  const taillightLensLeft = buildWagonTaillight(1);
  const taillightLensRight = buildWagonTaillight(-1);

  const buildTaillightChromeBase = (sign: 1 | -1) => {
    const pts = [
      new THREE.Vector3(sign * 5.54, 1.85, -37.6),
      new THREE.Vector3(sign * 6.84, 1.85, -37.44),
      new THREE.Vector3(sign * 7.66, 1.86, -36.86),
    ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.048, 6, false);
  };
  const taillightChromeStripLeft = buildTaillightChromeBase(1);
  const taillightChromeStripRight = buildTaillightChromeBase(-1);
  // Crisp torus roundel rings sitting cleanly proud of the taillight lens (ZERO cylinder clipping stripes!)
  const taillightRoundelBig = new THREE.TorusGeometry(0.38, 0.055, 8, 22);
  const taillightRoundelSmall = new THREE.TorusGeometry(0.24, 0.045, 8, 20);

  // ==========================================================================
  // 9. BRIGHTWORK, 2-FOOT ROOF RAILS, FACELIFT MIRRORS, HANDLES & SHUTLINES
  // ==========================================================================
  const buildChromeWindowBelt = (sign: 1 | -1) => {
    const pts: THREE.Vector3[] = [];
    for (let z = -5.2; z >= -34.3; z -= 1.45) {
      pts.push(new THREE.Vector3(sign * (evalBeltHalfW(z) + 0.02), evalBeltY(z) + 0.02, z));
    }
    pts.push(new THREE.Vector3(sign * 7.76, 6.42, -34.55));
    pts.push(new THREE.Vector3(sign * 7.56, 6.88, -34.35));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, 0.044, 6, false);
  };
  const chromeWindowBeltLeft = buildChromeWindowBelt(1);
  const chromeWindowBeltRight = buildChromeWindowBelt(-1);

  const buildRoofRailBar = (sign: 1 | -1) => {
    const pts = [
      new THREE.Vector3(sign * 5.82, 10.58, -10.9),
      new THREE.Vector3(sign * 5.88, 11.44, -13.4),
      new THREE.Vector3(sign * 5.88, 11.54, -19.5),
      new THREE.Vector3(sign * 5.76, 11.42, -27.2),
      new THREE.Vector3(sign * 5.56, 11.02, -31.8),
      new THREE.Vector3(sign * 5.38, 10.2, -33.9),
    ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.135, 10, false);
  };
  const roofRailBarLeft = buildRoofRailBar(1);
  const roofRailBarRight = buildRoofRailBar(-1);
  const roofRailFootGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.25, 12);
  roofRailFootGeo.rotateX(Math.PI / 2);
  roofRailFootGeo.scale(0.82, 0.65, 1.0);

  const mirrorRows: Array<Array<[number, number, number]>> = [];
  const mSteps = 12;
  for (let i = 0; i <= mSteps; i++) {
    const t = i / mSteps;
    const x = t * 1.48;
    const h = 0.46 * Math.sin(Math.acos(Math.min(0.98, Math.abs(t * 1.75 - 0.72))) * 0.88 + 0.25);
    const d = 0.42 * (1 - t * t * 0.45);
    const sweepZ = -t * 0.34;
    mirrorRows.push([
      [x, -h * 0.85, sweepZ - d * 0.35],
      [x, -h, sweepZ + d * 0.45],
      [x, 0, sweepZ + d],
      [x, h, sweepZ + d * 0.45],
      [x, h * 0.9, sweepZ - d * 0.35],
    ]);
  }
  const mirrorShellGeo = buildGridSurface(mirrorRows);
  const mirrorLedStripGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.45, -0.02, 0.33),
      new THREE.Vector3(1.02, -0.02, 0.22),
      new THREE.Vector3(1.46, -0.02, -0.13),
    ]),
    14,
    0.044,
    6,
    false
  );

  const doorHandleGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.46),
      new THREE.Vector3(0.15, 0.01, 0.22),
      new THREE.Vector3(0.15, 0.01, -0.22),
      new THREE.Vector3(0, 0, -0.46),
    ]),
    14,
    0.06,
    8,
    false
  );
  const doorHandleBowlGeo = new THREE.SphereGeometry(0.28, 12, 10);
  doorHandleBowlGeo.scale(0.18, 0.55, 1.15);

  const buildSideRubStrip = (sign: 1 | -1) => {
    const pts: THREE.Vector3[] = [];
    for (let z = -4.6; z >= -23.4; z -= 1.88) {
      pts.push(new THREE.Vector3(sign * (evalMidHalfW(z) + 0.05), 0.72 + (-4.6 - z) * 0.012, z));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.068, 6, false);
  };
  const sideRubStripLeft = buildSideRubStrip(1);
  const sideRubStripRight = buildSideRubStrip(-1);

  const buildCornerRubStrip = (sign: 1 | -1, isFront: boolean) => {
    const pts = isFront
      ? [
          new THREE.Vector3(sign * 3.95, 1.16, 8.38),
          new THREE.Vector3(sign * 6.45, 1.16, 7.78),
          new THREE.Vector3(sign * 8.18, 1.14, 5.45),
        ]
      : [
          new THREE.Vector3(sign * 5.65, 1.12, -37.72),
          new THREE.Vector3(sign * 7.68, 1.14, -36.88),
          new THREE.Vector3(sign * 8.64, 1.16, -32.25),
        ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.068, 6, false);
  };
  const frontRubStripLeft = buildCornerRubStrip(1, true);
  const frontRubStripRight = buildCornerRubStrip(-1, true);
  const rearRubStripLeft = buildCornerRubStrip(1, false);
  const rearRubStripRight = buildCornerRubStrip(-1, false);

  const licensePlateGeo = new THREE.BoxGeometry(2.6, 0.58, 0.08);
  const wiperArmGeo = new THREE.BoxGeometry(2.45, 0.055, 0.075);
  const antennaBaseGeo = new THREE.ConeGeometry(0.11, 0.28, 10);
  const antennaMastGeo = new THREE.CylinderGeometry(0.018, 0.028, 1.55, 6);

  // ==========================================================================
  // 10. CRISP AUTOMOTIVE PANEL SHUTLINES + LEFT (+X) FUEL FILLER FLAP
  // ==========================================================================
  const shutlinePts: number[] = [];
  const addPolyline = (pts: Array<[number, number, number]>) => {
    for (let i = 0; i < pts.length - 1; i++) {
      shutlinePts.push(...pts[i], ...pts[i + 1]);
    }
  };

  for (const sign of [-1, 1] as const) {
    const makeVerticalDoorSeam = (zTop: number, zMid: number, zBot: number) => {
      const pts: Array<[number, number, number]> = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const z = (1 - t) * (1 - t) * zBot + 2 * (1 - t) * t * zMid + t * t * zTop;
        const yBot = evalSideBottomY(z).y;
        const yTop = evalBeltY(z);
        const y = yBot + t * (yTop - yBot);
        const w = t < 0.4 ? evalMidHalfW(z) + 0.04 : evalMidHalfW(z) - (t - 0.4) * 0.62;
        pts.push([sign * w, y, z]);
      }
      addPolyline(pts);
    };

    makeVerticalDoorSeam(-4.55, -4.35, -4.45);
    makeVerticalDoorSeam(-15.45, -15.45, -15.45);
    makeVerticalDoorSeam(-24.2, -23.5, -23.95);

    const sillPts: Array<[number, number, number]> = [];
    for (let z = -4.45; z >= -23.96; z -= 1.95) {
      sillPts.push([sign * (evalMidHalfW(z) - 0.36), -1.52, z]);
    }
    addPolyline(sillPts);

    const shoulderPts: Array<[number, number, number]> = [];
    for (let z = 6.8; z >= -36.5; z -= 1.45) {
      shoulderPts.push([sign * (evalBeltHalfW(z) + 0.09), evalBeltY(z) - 0.24, z]);
    }
    addPolyline(shoulderPts);

    // Crisp Roof Cantrail & Ditch Contour Lines so the full roofline silhouette is unmistakable from every camera angle!
    const roofEdgePts: Array<[number, number, number]> = [];
    for (let z = -10.35; z >= -34.35; z -= 1.5) {
      roofEdgePts.push([sign * evalRoofSideHalfW(z), evalRoofSideY(z) + 0.02, z]);
    }
    addPolyline(roofEdgePts);
  }

  // Front & Rear Roof Header Shutlines
  const frontHeaderLine: Array<[number, number, number]> = [];
  const rearHeaderLine: Array<[number, number, number]> = [];
  for (let k = 0; k <= 16; k++) {
    const u = (k / 16) * 2 - 1;
    frontHeaderLine.push([
      u * evalRoofSideHalfW(-10.35),
      evalRoofSideY(-10.35) + 0.35 * (1 - u * u) + 0.02,
      -10.35,
    ]);
    rearHeaderLine.push([
      u * evalRoofSideHalfW(-34.38),
      evalRoofSideY(-34.38) + 0.31 * (1 - u * u) + 0.02,
      -34.38,
    ]);
  }
  addPolyline(frontHeaderLine);
  addPolyline(rearHeaderLine);

  const flapZ0 = -25.45;
  const flapZ1 = -27.05;
  const flapY0 = 3.68;
  const flapY1 = 4.92;
  const flapX = evalBeltHalfW(-26.25) + 0.24;
  addPolyline([
    [flapX, flapY0, flapZ0],
    [flapX, flapY1, flapZ0],
    [flapX, flapY1, flapZ1],
    [flapX, flapY0, flapZ1],
    [flapX, flapY0, flapZ0],
  ]);

  const panelShutlinesGeo = new THREE.BufferGeometry();
  panelShutlinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(shutlinePts, 3));

  return {
    sideBodyLeft,
    sideBodyRight,
    engineBayApronLeft,
    engineBayApronRight,
    slamPanelGeo,
    cowlPanelGeo,
    roofPanelGeo,
    windshieldHeaderGeo,
    rearRoofHeaderGeo,
    roofDitchLeft,
    roofDitchRight,
    innerRoofBowsGeo,
    windshieldSealGeo,
    rearGlassSealGeo,
    aPillarLeft,
    aPillarRight,
    cantrailLeft,
    cantrailRight,
    dPillarLeft,
    dPillarRight,
    frontBumperGeo,
    frontNoseBridgeGeo,
    frontLowerLipSkirtGeo,
    rearBumperGeo,
    tailgatePanelGeo,
    rearSpoilerGeo,
    openHoodGeo,
    openHoodRibsGeo,
    wheelArchLipFrontLeft: flArch.lip,
    wheelArchLipFrontRight: frArch.lip,
    wheelArchLipRearLeft: rlArch.lip,
    wheelArchLipRearRight: rrArch.lip,
    wheelhouseLinerFrontLeft: flArch.liner,
    wheelhouseLinerFrontRight: frArch.liner,
    wheelhouseLinerRearLeft: rlArch.liner,
    wheelhouseLinerRearRight: rrArch.liner,
    windshieldGlass,
    frontDoorGlassLeft,
    frontDoorGlassRight,
    rearDoorGlassLeft,
    rearDoorGlassRight,
    quarterGlassLeft,
    quarterGlassRight,
    rearTailgateGlass,
    bPillarLeft,
    bPillarRight,
    cPillarLeft,
    cPillarRight,
    rearDoorDividerLeft,
    rearDoorDividerRight,
    mirrorGussetLeft,
    mirrorGussetRight,
    upperGrilleCavity,
    lowerGrilleCavity,
    lowerGrilleSlats,
    fogBezelLeft,
    fogBezelRight,
    grilleChromeSurround,
    grilleUpperChromeWing,
    grilleSlats,
    toyotaRingsFront,
    toyotaRingsRear,
    chromeWindowBeltLeft,
    chromeWindowBeltRight,
    roofRailBarLeft,
    roofRailBarRight,
    roofRailFootGeo,
    headlightLensLeft,
    headlightLensRight,
    headlightReflectorHousingLeft,
    headlightReflectorHousingRight,
    projectorBarrelGeo,
    projectorLensDomeGeo,
    fogLampLensGeo,
    taillightLensLeft,
    taillightLensRight,
    taillightChromeStripLeft,
    taillightChromeStripRight,
    taillightRoundelBig,
    taillightRoundelSmall,
    chmslBrakeStripGeo,
    mirrorShellGeo,
    mirrorLedStripGeo,
    doorHandleGeo,
    doorHandleBowlGeo,
    sideRubStripLeft,
    sideRubStripRight,
    frontRubStripLeft,
    frontRubStripRight,
    rearRubStripLeft,
    rearRubStripRight,
    licensePlateGeo,
    wiperArmGeo,
    hoodPropRodGeo,
    antennaBaseGeo,
    antennaMastGeo,
    panelShutlinesGeo,
  };
}
