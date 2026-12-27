/**
 * Single-Source-of-Truth Analytical Proving Ground Terrain & Surface Engine
 * for the Toyota Avensis T25 2.2 D-CAT Open-World Driving Simulator.
 *
 * Units: METERS (1.0 m = 10.0 scene units via SCALE_M_TO_SCENE = 10).
 * Coordinate convention:
 *   +Z = North (car spawns at (0, 0) facing +Z)
 *   +X = Left (West when facing +Z)
 *   -X = Right (East when facing +Z)
 *   +Y = Up
 *
 * Compact 220m x 220m Proving Ground (boundaries at ±104m) containing 6 distinct zones:
 *   1. Toyota D-CAT Servis & Başlanğıc Meydançası (Center: X -20..+20, Z -22..+22)
 *   2. BeamNG Asqı Test Poliqonu (Right/East: X -82..-26, Z -58..+62)
 *      - Lane A (X -36..-28): Alternating Left/Right Asymmetric Speed Bumps (11 cm)
 *      - Lane B (X -50..-40): Diagonal Twist Moguls / Articulation Ditch (±16 cm)
 *      - Lane C (X -64..-54): Belgian Pavé Cobblestone Rough Strip (4.5 cm ripples)
 *      - Lane D (X -78..-68): Progressive Full-Width Speed Humps (8 / 12 / 16 cm)
 *   3. Yoxuş & Körpü Rampası (Left/West: X +30..+72, Z -36..+66)
 *      - +14% uphill ramp -> +4.2m elevated plateau -> -12% downhill descent
 *   4. Skidpad, Yağış & Buz Sınaq Meydançası (South-Left: X +28..+82, Z -86..-42)
 *      - 42m diameter skidpad with wet mirror inner ring (μ=0.46) & ice patch (μ=0.22)
 *   5. Sürət Düzlüyü & Yarış Halqası (Perimeter 12m-wide asphalt circuit with red/white apex kerbs)
 *   6. Təhlükəsizlik Baryerləri (Soft-collision walls at ±102m + Garage structure bounds)
 */

export type TerrainSurface =
  | 'asphalt'
  | 'concrete'
  | 'bump'
  | 'cobble'
  | 'kerb'
  | 'wet_pad'
  | 'ice_pad'
  | 'grass';

export interface TerrainSample {
  heightM: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  surface: TerrainSurface;
  gripMu: number;
  roughness: number; // 0..1 micro-vibration intensity
  zoneName: string;
}

export interface TeleportSpot {
  id: string;
  label: string;
  shortLabel: string;
  xM: number;
  zM: number;
  yawRad: number; // 0 = facing +Z
  description: string;
}

export interface BoxObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const WORLD_HALF_SIZE_M = 110;
export const WORLD_BARRIER_LIMIT_M = 101.5;

export const TELEPORT_SPOTS: TeleportSpot[] = [
  {
    id: 'garage',
    label: 'Toyota Servis & Start',
    shortLabel: 'Garaj',
    xM: 0,
    zM: 0,
    yawRad: 0,
    description: 'Mərkəzi servis meydançası — hər zonaya çıxış',
  },
  {
    id: 'suspension_bumps',
    label: 'Asqı Poliqonu (Tumlar)',
    shortLabel: 'Asqı',
    xM: -32,
    zM: -48,
    yawRad: 0,
    description: 'Asimmetrik sürət tumları, çarpaz çuxurlar və daş döşəmə',
  },
  {
    id: 'twist_moguls',
    label: 'Çarpaz Çuxur (Moguls)',
    shortLabel: 'Mogul',
    xM: -45,
    zM: -48,
    yawRad: 0,
    description: 'Diaqonal təkər qalxması və tam asqı əyilmə sınağı',
  },
  {
    id: 'hill_ramp',
    label: '+14% Yoxuş Rampası',
    shortLabel: 'Yoxuş',
    xM: 50,
    zM: -42,
    yawRad: 0,
    description: '4.2m hündürlüklü +14% beton rampa (əl əyləci ilə qalxış)',
  },
  {
    id: 'skidpad',
    label: 'Skidpad (Yağış & Buz)',
    shortLabel: 'Skidpad',
    xM: 55,
    zM: -64,
    yawRad: Math.PI * 0.5,
    description: 'Quru/yağış/buz tutuş keçidi, TRC/ABS və drift testi',
  },
  {
    id: 'straight',
    label: 'Sürət Düzlüyü (0–160)',
    shortLabel: 'Düzlük',
    xM: -88,
    zM: -60,
    yawRad: 0,
    description: '170m asfalt düzlüyü — 0–100, 80–120 və 100–0 əyləc',
  },
];

// Solid architectural pillars/walls (Toyota Service Garage back wall & side walls — open front at +Z so you can drive inside!)
export const WORLD_OBSTACLES: BoxObstacle[] = [
  // Garage rear wall (Z = -20.5 .. -19.2, X = -12 .. +12)
  { id: 'garage_back', minX: -12.4, maxX: 12.4, minZ: -21.0, maxZ: -19.0 },
  // Garage left wall (X = +11.4 .. +12.6, Z = -20.5 .. -5.5)
  { id: 'garage_left', minX: 11.2, maxX: 12.6, minZ: -20.5, maxZ: -5.5 },
  // Garage right wall (X = -12.6 .. -11.2, Z = -20.5 .. -5.5)
  { id: 'garage_right', minX: -12.6, maxX: -11.2, minZ: -20.5, maxZ: -5.5 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Distance to rounded-rectangle perimeter circuit centerline (halfWidth = 88m, cornerRadius = 26m) */
export function distanceToCircuitCenterline(xM: number, zM: number): number {
  const half = 88;
  const r = 26;
  const inner = half - r; // 62
  const ax = Math.abs(xM);
  const az = Math.abs(zM);
  if (ax > inner && az > inner) {
    return Math.abs(Math.hypot(ax - inner, az - inner) - r);
  }
  const dx = Math.abs(ax - half);
  const dz = Math.abs(az - half);
  return Math.min(dx, dz);
}

/** Fast analytical height + surface evaluation at exact world (xM, zM) in meters */
export function evaluateTerrainPoint(
  xM: number,
  zM: number
): { heightM: number; surface: TerrainSurface; zoneName: string; gripMu: number; roughness: number } {
  let heightM = 0;
  let surface: TerrainSurface = 'grass';
  let zoneName = 'Açıq Poliqon';
  let gripMu = 0.68;
  let roughness = 0.22;

  // 1. Perimeter Asphalt Circuit (width = 13m -> ±6.5m from centerline, plus 1.1m kerbs)
  const circuitDist = distanceToCircuitCenterline(xM, zM);
  if (circuitDist <= 6.5) {
    surface = 'asphalt';
    zoneName = xM < -78 ? 'Sürət Düzlüyü (170m)' : 'Yarış Halqası';
    gripMu = 0.96;
    roughness = 0.03;
  } else if (circuitDist <= 7.6) {
    // Raised red-white apex kerbs (3.8 cm height with subtle rumble ridges every 0.8m)
    const kerbEdge = 1 - smoothstep(6.5, 7.6, circuitDist);
    const ripple = 0.5 + 0.5 * Math.sin((xM + zM) * 7.8);
    heightM = Math.max(heightM, 0.036 * (0.45 + 0.55 * kerbEdge) * (0.75 + 0.25 * ripple));
    surface = 'kerb';
    zoneName = 'Yarış Bordürü (Kerb)';
    gripMu = 0.86;
    roughness = 0.45;
  }

  // 2. Connector Roads (Cross avenues linking Center Garage to Circuit, Bumps, Hill & Skidpad)
  const onNSConnector = Math.abs(xM) <= 6.0 && Math.abs(zM) <= 88;
  const onEWConnector = Math.abs(zM) <= 6.0 && Math.abs(xM) <= 88;
  const onSouthConnector = Math.abs(zM + 58) <= 5.5 && xM >= -88 && xM <= 88;
  const onNorthConnector = Math.abs(zM - 62) <= 5.5 && xM >= -88 && xM <= 88;
  if (onNSConnector || onEWConnector || onSouthConnector || onNorthConnector) {
    if (surface === 'grass') {
      surface = 'asphalt';
      zoneName = 'Poliqon Yolu';
      gripMu = 0.95;
      roughness = 0.03;
    }
  }

  // 3. Center Toyota Service Paddock & Garage Concrete Pad (X: -22..+22, Z: -24..+22)
  if (xM >= -22 && xM <= 22 && zM >= -24 && zM <= 22) {
    surface = 'concrete';
    zoneName = zM < -5 && Math.abs(xM) < 12 ? 'Toyota D-CAT Servis Garajı' : 'Başlanğıc Meydançası';
    gripMu = 0.94;
    roughness = 0.02;
  }

  // 4. BEAMNG SUSPENSION PROVING GROUND (East/Right: X: -80..-25, Z: -56..+58)
  if (xM >= -80 && xM <= -25 && zM >= -56 && zM <= 58) {
    surface = 'concrete';
    zoneName = 'Asqı Test Poliqonu';
    gripMu = 0.92;
    roughness = 0.04;

    // --- LANE A (X: -36..-28, Z: -38..+44): ALTERNATING ASYMMETRIC SPEED BUMPS ---
    // Car track is 1.52m; each bump spans ~3.2m half-lane so Left tires climb while Right tires stay flat!
    if (xM >= -36.5 && xM <= -27.5 && zM >= -38 && zM <= 44) {
      zoneName = 'Asimmetrik Sürət Tumları';
      const spacing = 7.6;
      const relZ = zM + 38;
      const idx = Math.floor(relZ / spacing);
      const localZ = relZ - idx * spacing - spacing * 0.5;
      const bumpLen = 1.65; // smooth 1.65m half-width ramp-up/down
      if (Math.abs(localZ) < bumpLen && idx >= 0 && idx < 10) {
        const isLeftBump = idx % 2 === 0;
        const xBlend = isLeftBump
          ? smoothstep(-32.2, -31.4, xM) * (1 - smoothstep(-28.4, -27.6, xM))
          : smoothstep(-36.4, -35.6, xM) * (1 - smoothstep(-32.6, -31.8, xM));
        if (xBlend > 0.01) {
          const zProfile = 0.5 * (1 + Math.cos((localZ / bumpLen) * Math.PI));
          const h = 0.125 * zProfile * xBlend; // 12.5 cm crisp suspension articulation!
          if (h > heightM) {
            heightM = h;
            surface = 'bump';
            gripMu = 0.88;
            roughness = 0.25;
          }
        }
      }
    }

    // --- LANE B (X: -50..-40, Z: -38..+44): DIAGONAL ARTICULATION MOGULS / TWIST DITCH ---
    if (xM >= -50 && xM <= -40 && zM >= -38 && zM <= 44) {
      zoneName = 'Çarpaz Çuxur (Twist Moguls)';
      const envZ = smoothstep(-38, -32, zM) * (1 - smoothstep(38, 44, zM));
      const envX = smoothstep(-50, -48.6, xM) * (1 - smoothstep(-41.4, -40, xM));
      const env = envZ * envX;
      if (env > 0.005) {
        // Out-of-phase sinusoidal hills between Left & Right wheel tracks -> pure chassis twist!
        const phaseX = ((xM + 45) / 2.2) * Math.PI;
        const phaseZ = (zM / 4.2) * Math.PI;
        const mogulH = 0.165 * Math.sin(phaseZ) * Math.sin(phaseX) * env;
        heightM += mogulH;
        surface = 'bump';
        gripMu = 0.85;
        roughness = 0.3;
      }
    }

    // --- LANE C (X: -64..-54, Z: -38..+44): BELGIAN PAVÉ COBBLESTONE ROUGH ROAD ---
    if (xM >= -64 && xM <= -54 && zM >= -38 && zM <= 44) {
      zoneName = 'Daş Döşəmə (Belgian Pavé)';
      const envZ = smoothstep(-38, -35, zM) * (1 - smoothstep(41, 44, zM));
      const envX = smoothstep(-64, -63, xM) * (1 - smoothstep(-55, -54, xM));
      const env = envZ * envX;
      if (env > 0.005) {
        const wave1 = Math.sin(zM * 5.2 + Math.cos(xM * 2.1) * 1.4);
        const wave2 = Math.cos(zM * 8.7 - xM * 3.8) * 0.55;
        heightM += (0.032 * wave1 + 0.018 * wave2) * env;
        surface = 'cobble';
        gripMu = 0.82;
        roughness = 0.85;
      }
    }

    // --- LANE D (X: -78..-68, Z: -38..+44): 4 PROGRESSIVE FULL-WIDTH SPEED HUMPS ---
    if (xM >= -78 && xM <= -68 && zM >= -38 && zM <= 44) {
      zoneName = 'Böyük Sürət Tumları (Humps)';
      const envX = smoothstep(-78, -77, xM) * (1 - smoothstep(-69, -68, xM));
      const humps = [
        { z: -24, h: 0.09, len: 1.5 },
        { z: -6, h: 0.13, len: 1.75 },
        { z: 12, h: 0.17, len: 2.0 },
        { z: 30, h: 0.21, len: 2.35 },
      ];
      for (const hp of humps) {
        const dz = Math.abs(zM - hp.z);
        if (dz < hp.len && envX > 0.01) {
          const prof = 0.5 * (1 + Math.cos((dz / hp.len) * Math.PI));
          const h = hp.h * prof * envX;
          if (h > heightM) {
            heightM = h;
            surface = 'bump';
            gripMu = 0.88;
            roughness = 0.2;
          }
        }
      }
    }
  }

  // 5. +14% HILL CLIMB RAMP & ELEVATED BRIDGE PLATEAU (Left/West: X: +38..+62, Z: -34..+56)
  // C1-continuous quadratic-linear-quadratic ramp profile (ZERO step discontinuity!):
  // Climbs smoothly Z=-32..-2 (h=0..4.2m -> ~14% grade), plateau Z=-2..+20 (h=4.2m), descends Z=+20..+55 (h=4.2..0m).
  if (xM >= 36 && xM <= 64 && zM >= -34 && zM <= 56) {
    const xEnv = smoothstep(36, 40.5, xM) * (1 - smoothstep(59.5, 64, xM));
    const smoothRamp = (u: number) =>
      u < 0.15
        ? (u * u) / 0.255
        : u > 0.85
        ? 1 - ((1 - u) * (1 - u)) / 0.255
        : (u - 0.075) / 0.85;
    let rampH = 0;
    if (zM >= -32 && zM < -2) {
      rampH = 4.2 * smoothRamp((zM - -32) / 30);
    } else if (zM >= -2 && zM <= 20) {
      rampH = 4.2;
    } else if (zM > 20 && zM <= 55) {
      rampH = 4.2 * smoothRamp(1 - (zM - 20) / 35);
    }
    if (xEnv > 0.01 && rampH > 0.005) {
      heightM = Math.max(heightM, rampH * xEnv);
      if (xM >= 40 && xM <= 60) {
        surface = 'concrete';
        zoneName =
          zM < -2
            ? '+14% Yoxuş Rampası'
            : zM <= 20
            ? 'Körpü Platforması (+4.2m)'
            : '-12% Eniş Rampası';
        gripMu = 0.93;
        roughness = 0.05;
      }
    }
  }

  // 6. SKIDPAD & WET / ICE GRIP ARENA (South-Left: Center (55, -64), Radius 22m)
  const skidDist = Math.hypot(xM - 55, zM - -64);
  if (skidDist <= 22.5) {
    if (skidDist <= 8.5) {
      surface = 'ice_pad';
      zoneName = 'Buz / Qar Tutuş Zonası (μ=0.24)';
      gripMu = 0.24;
      roughness = 0.12;
    } else if (skidDist <= 15.5) {
      surface = 'wet_pad';
      zoneName = 'Yaş Güzgü Skidpad (μ=0.48)';
      gripMu = 0.48;
      roughness = 0.04;
    } else {
      surface = 'asphalt';
      zoneName = 'Skidpad & Drift Halqası';
      gripMu = 0.95;
      roughness = 0.03;
    }
  }

  return { heightM, surface, zoneName, gripMu, roughness };
}

/**
 * Full terrain query with exact central-difference surface normal (unit vector).
 * Used at 60Hz for each of the 4 tire contact patches (FL, FR, RL, RR)!
 */
export function sampleTerrain(xM: number, zM: number): TerrainSample {
  const center = evaluateTerrainPoint(xM, zM);
  const eps = 0.18; // 18 cm contact patch sample span
  const hPosX = evaluateTerrainPoint(xM + eps, zM).heightM;
  const hNegX = evaluateTerrainPoint(xM - eps, zM).heightM;
  const hPosZ = evaluateTerrainPoint(xM, zM + eps).heightM;
  const hNegZ = evaluateTerrainPoint(xM, zM - eps).heightM;

  const dhdx = (hPosX - hNegX) / (2 * eps);
  const dhdz = (hPosZ - hNegZ) / (2 * eps);

  const nx = -dhdx;
  const ny = 1.0;
  const nz = -dhdz;
  const invLen = 1 / Math.hypot(nx, ny, nz);

  return {
    heightM: center.heightM,
    normalX: nx * invLen,
    normalY: ny * invLen,
    normalZ: nz * invLen,
    surface: center.surface,
    gripMu: center.gripMu,
    roughness: center.roughness,
    zoneName: center.zoneName,
  };
}
