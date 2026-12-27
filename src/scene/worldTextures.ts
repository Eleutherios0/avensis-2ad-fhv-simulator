import * as THREE from 'three';

export type DistanceBoardKey = '0m' | '50m' | '100m' | '150m';

export interface WorldTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  bumpHazardMap: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  garageSignMap: THREE.CanvasTexture;
  gantrySignMap: THREE.CanvasTexture;
  rampSignMap: THREE.CanvasTexture;
  iceMap: THREE.CanvasTexture;
  distanceBoardMaps: Record<DistanceBoardKey, THREE.CanvasTexture>;
}

let cachedTextures: WorldTextures | null = null;

/** Fast deterministic PRNG (Mulberry32) so procedural PBR maps are 100% reproducible */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for procedural world textures');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: {
    repeatX?: number;
    repeatY?: number;
    wrap?: boolean;
    srgb?: boolean;
    anisotropy?: number;
  } = {}
): THREE.CanvasTexture {
  const {
    repeatX = 1,
    repeatY = 1,
    wrap = true,
    srgb = true,
    anisotropy = 8,
  } = options;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Weathered Proving-Ground Tarmac (Diffuse + Granular Aggregate Bump)
 */
function buildAsphaltTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const rng = createRng(202601);

  // Base weathered dark tarmac
  ctxMap.fillStyle = '#2b2f36';
  ctxMap.fillRect(0, 0, size, size);

  ctxBump.fillStyle = '#808080';
  ctxBump.fillRect(0, 0, size, size);

  // Broad mineral / bitumen mottling (seamless via wrapped stamps)
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 14 + rng() * 44;
    const shade = Math.floor(34 + rng() * 24);
    const alpha = 0.08 + rng() * 0.1;
    const bumpShade = Math.floor(110 + rng() * 38);

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = x + ox * size;
        const py = y + oy * size;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        ctxMap.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 6}, ${alpha})`;
        ctxMap.beginPath();
        ctxMap.arc(px, py, r, 0, Math.PI * 2);
        ctxMap.fill();

        ctxBump.fillStyle = `rgba(${bumpShade}, ${bumpShade}, ${bumpShade}, 0.12)`;
        ctxBump.beginPath();
        ctxBump.arc(px, py, r * 0.8, 0, Math.PI * 2);
        ctxBump.fill();
      }
    }
  }

  // Subtle longitudinal tire rubber tracks along V axis (2 twin wheel ruts)
  const trackCenters = [size * 0.28, size * 0.72];
  for (const cx of trackCenters) {
    const grad = ctxMap.createLinearGradient(cx - 58, 0, cx + 58, 0);
    grad.addColorStop(0, 'rgba(14, 16, 20, 0)');
    grad.addColorStop(0.5, 'rgba(14, 16, 20, 0.22)');
    grad.addColorStop(1, 'rgba(14, 16, 20, 0)');
    ctxMap.fillStyle = grad;
    ctxMap.fillRect(cx - 58, 0, 116, size);
  }

  // Fine stone aggregate speckle (crisp quartz & basalt chips)
  const imgMap = ctxMap.getImageData(0, 0, size, size);
  const imgBump = ctxBump.getImageData(0, 0, size, size);
  const dMap = imgMap.data;
  const dBump = imgBump.data;

  for (let i = 0; i < size * size; i++) {
    const n1 = rng();
    const n2 = rng();
    const idx = i * 4;

    let delta = (n1 - 0.5) * 26;
    let bDelta = (n1 - 0.5) * 90;

    // Occasional bright mineral aggregate glint
    if (n2 > 0.965) {
      delta += 36;
      bDelta += 68;
    } else if (n2 < 0.04) {
      delta -= 22;
      bDelta -= 58;
    }

    dMap[idx] = Math.max(0, Math.min(255, dMap[idx] + delta));
    dMap[idx + 1] = Math.max(0, Math.min(255, dMap[idx + 1] + delta));
    dMap[idx + 2] = Math.max(0, Math.min(255, dMap[idx + 2] + delta + 1));

    const bv = Math.max(0, Math.min(255, dBump[idx] + bDelta));
    dBump[idx] = bv;
    dBump[idx + 1] = bv;
    dBump[idx + 2] = bv;
  }

  ctxMap.putImageData(imgMap, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);

  // Subtle weathered tar micro-seams
  ctxMap.strokeStyle = 'rgba(18, 20, 24, 0.42)';
  ctxMap.lineWidth = 1.4;
  ctxBump.strokeStyle = 'rgba(42, 42, 42, 0.55)';
  ctxBump.lineWidth = 1.8;
  for (let c = 0; c < 4; c++) {
    let x = rng() * size;
    let y = rng() * size;
    ctxMap.beginPath();
    ctxBump.beginPath();
    ctxMap.moveTo(x, y);
    ctxBump.moveTo(x, y);
    for (let s = 0; s < 10; s++) {
      x += (rng() - 0.5) * 34;
      y += 10 + rng() * 24;
      ctxMap.lineTo(x, y);
      ctxBump.lineTo(x, y);
    }
    ctxMap.stroke();
    ctxBump.stroke();
  }

  return {
    map: finalizeTexture(cMap, { srgb: true }),
    bump: finalizeTexture(cBump, { srgb: false }),
  };
}

/**
 * 2. Poured Proving-Ground Concrete Slabs with Expansion Joints
 */
function buildConcreteTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(202602);

  // Warm neutral poured concrete base
  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(0, 0, size, size);

  // 2x2 slightly varied slab tones
  const slabTones = [
    'rgba(148, 154, 162, 0.45)',
    'rgba(160, 165, 172, 0.42)',
    'rgba(154, 159, 166, 0.44)',
    'rgba(142, 148, 156, 0.45)',
  ];
  const half = size / 2;
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      ctx.fillStyle = slabTones[gx * 2 + gy];
      ctx.fillRect(gx * half, gy * half, half, half);
    }
  }

  // Subtle trowel / broom finish striations & weathering patches
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 16 + rng() * 52;
    const v = Math.floor(132 + rng() * 44);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.09)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral concrete grain
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const grain = (rng() - 0.5) * 18;
    d[idx] = Math.max(0, Math.min(255, d[idx] + grain));
    d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + grain));
    d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + grain));
  }
  ctx.putImageData(img, 0, 0);

  // Subtle broom finish lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Crisp expansion joints with chamfer highlight & dark sealant groove
  const jointPositions = [0, half];
  for (const pos of jointPositions) {
    // Horizontal joint
    ctx.fillStyle = 'rgba(38, 42, 48, 0.72)';
    ctx.fillRect(0, pos, size, 4);
    ctx.fillStyle = 'rgba(218, 224, 232, 0.38)';
    ctx.fillRect(0, pos + 4, size, 2);

    // Vertical joint
    ctx.fillStyle = 'rgba(38, 42, 48, 0.72)';
    ctx.fillRect(pos, 0, 4, size);
    ctx.fillStyle = 'rgba(218, 224, 232, 0.38)';
    ctx.fillRect(pos + 4, 0, 2, size);
  }

  return finalizeTexture(canvas, { srgb: true });
}

/**
 * 3. Belgian Pavé Granite Cobblestone Pavers (Diffuse + Pillowed Height Bump)
 */
function buildCobbleTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const [cMap, ctxMap] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const rng = createRng(202603);

  // Dark compacted sand/mortar joints
  ctxMap.fillStyle = '#2d2b28';
  ctxMap.fillRect(0, 0, size, size);

  ctxBump.fillStyle = '#242424';
  ctxBump.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;
  const gap = 5;

  const drawRoundedStone = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const jitterX = (rng() - 0.5) * 2.5;
      const jitterY = (rng() - 0.5) * 2.0;
      const x = c * colW + stagger + gap * 0.5 + jitterX;
      const y = r * rowH + gap * 0.5 + jitterY;
      const w = colW - gap;
      const h = rowH - gap;

      // Natural European granite hue variation (warm grey, cool slate, subtle ochre-stone)
      const base = 92 + Math.floor(rng() * 54);
      const warm = Math.floor((rng() - 0.45) * 18);
      const cr = Math.max(52, Math.min(180, base + warm));
      const cg = Math.max(50, Math.min(176, base + Math.floor(warm * 0.45)));
      const cb = Math.max(48, Math.min(172, base - Math.floor(warm * 0.4)));

      // Stone base fill
      drawRoundedStone(ctxMap, x, y, w, h, 7);
      const gMap = ctxMap.createLinearGradient(x, y, x + w, y + h);
      gMap.addColorStop(0, `rgb(${Math.min(255, cr + 18)}, ${Math.min(255, cg + 16)}, ${Math.min(255, cb + 14)})`);
      gMap.addColorStop(0.55, `rgb(${cr}, ${cg}, ${cb})`);
      gMap.addColorStop(1, `rgb(${Math.max(0, cr - 22)}, ${Math.max(0, cg - 22)}, ${Math.max(0, cb - 20)})`);
      ctxMap.fillStyle = gMap;
      ctxMap.fill();

      // Pillowed cobblestone height map
      drawRoundedStone(ctxBump, x, y, w, h, 8);
      const bCenterX = x + w * 0.46;
      const bCenterY = y + h * 0.44;
      const gBump = ctxBump.createRadialGradient(bCenterX, bCenterY, 4, x + w * 0.5, y + h * 0.5, w * 0.68);
      const peak = 215 + Math.floor(rng() * 38);
      gBump.addColorStop(0, `rgb(${peak}, ${peak}, ${peak})`);
      gBump.addColorStop(0.75, 'rgb(172, 172, 172)');
      gBump.addColorStop(1, 'rgb(75, 75, 75)');
      ctxBump.fillStyle = gBump;
      ctxBump.fill();
    }
  }

  // Granite crystalline micro-speckle
  const imgMap = ctxMap.getImageData(0, 0, size, size);
  const imgBump = ctxBump.getImageData(0, 0, size, size);
  const dM = imgMap.data;
  const dB = imgBump.data;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const sp = (rng() - 0.5) * 20;
    dM[idx] = Math.max(0, Math.min(255, dM[idx] + sp));
    dM[idx + 1] = Math.max(0, Math.min(255, dM[idx + 1] + sp));
    dM[idx + 2] = Math.max(0, Math.min(255, dM[idx + 2] + sp));
    const bsp = (rng() - 0.5) * 24;
    const bv = Math.max(0, Math.min(255, dB[idx] + bsp));
    dB[idx] = bv;
    dB[idx + 1] = bv;
    dB[idx + 2] = bv;
  }
  ctxMap.putImageData(imgMap, 0, 0);
  ctxBump.putImageData(imgBump, 0, 0);

  return {
    map: finalizeTexture(cMap, { srgb: true }),
    bump: finalizeTexture(cBump, { srgb: false }),
  };
}

/**
 * 4. Natural Alpine / Mediterranean Grass & Soil Variation (Never Neon Flat Green!)
 */
function buildGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(202604);

  // Neutral-rich Mediterranean olive-meadow base (designed to multiply cleanly with terrain vertex colors)
  ctx.fillStyle = '#5e7346';
  ctx.fillRect(0, 0, size, size);

  // Seamless organic meadow / dry-earth / moss patches
  for (let i = 0; i < 260; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 16 + rng() * 54;
    const kind = rng();
    let color: string;
    if (kind < 0.34) {
      // Sun-warmed dry Mediterranean grass
      color = `rgba(128, 134, 82, ${0.11 + rng() * 0.1})`;
    } else if (kind < 0.68) {
      // Rich deep alpine turf
      color = `rgba(64, 92, 50, ${0.12 + rng() * 0.12})`;
    } else {
      // Subtle soil / loam undertone
      color = `rgba(102, 92, 68, ${0.1 + rng() * 0.09})`;
    }

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const px = x + ox * size;
        const py = y + oy * size;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp grass-blade tufts & directional micro-strokes
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 4800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 3 + rng() * 7;
    const angle = -Math.PI * 0.5 + (rng() - 0.5) * 1.1;
    const tone = rng();
    if (tone < 0.35) {
      ctx.strokeStyle = 'rgba(146, 158, 96, 0.28)';
    } else if (tone < 0.72) {
      ctx.strokeStyle = 'rgba(72, 102, 54, 0.32)';
    } else {
      ctx.strokeStyle = 'rgba(48, 68, 38, 0.28)';
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Subtle pixel-level organic noise
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const n = (rng() - 0.5) * 14;
    d[idx] = Math.max(0, Math.min(255, d[idx] + n));
    d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + n));
    d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + n * 0.8));
  }
  ctx.putImageData(img, 0, 0);

  return finalizeTexture(canvas, { srgb: true });
}

/**
 * 5. Yellow-and-Black Diagonal Hazard Warning Stripes for Speed Bumps & Humps
 */
function buildBumpHazardTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(202605);

  // High-visibility safety yellow base
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, size, size);

  // Seamless 45-degree diagonal black warning stripes
  ctx.fillStyle = '#171a20';
  const stripePeriod = 128; // Divides 512 cleanly -> 100% seamless tiling!
  const stripeWidth = 62;
  for (let offset = -size; offset < size * 2; offset += stripePeriod) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + stripeWidth, 0);
    ctx.lineTo(offset + stripeWidth - size, size);
    ctx.lineTo(offset - size, size);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle rubber tire scuff wear & granular surface grip texture
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 14 + rng() * 38;
    const h = 4 + rng() * 14;
    ctx.fillStyle = `rgba(22, 24, 28, ${0.07 + rng() * 0.1})`;
    ctx.fillRect(x, y, w, h);
  }

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const n = (rng() - 0.5) * 16;
    d[idx] = Math.max(0, Math.min(255, d[idx] + n));
    d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + n));
    d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  return finalizeTexture(canvas, { srgb: true });
}

/**
 * 6. Crisp Red-and-White FIA Racing Apex Kerb Stripes
 */
function buildKerbTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const [canvas, ctx] = makeCanvas(width, height);
  const rng = createRng(202606);

  // Two alternating blocks along V (seamless)
  ctx.fillStyle = '#cc2222';
  ctx.fillRect(0, 0, width, height / 2);

  ctx.fillStyle = '#edf1f5';
  ctx.fillRect(0, height / 2, width, height / 2);

  // Subtle concrete kerb rumble grooves across U
  for (let y = 0; y < height; y += 32) {
    ctx.fillStyle = 'rgba(15, 20, 28, 0.16)';
    ctx.fillRect(0, y, width, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(0, y + 4, width, 2);
  }

  // Subtle painted edge bevel & tire rubber marks along track-facing edge
  const edgeGrad = ctx.createLinearGradient(0, 0, width, 0);
  edgeGrad.addColorStop(0, 'rgba(10, 12, 16, 0.35)');
  edgeGrad.addColorStop(0.14, 'rgba(10, 12, 16, 0.0)');
  edgeGrad.addColorStop(0.86, 'rgba(10, 12, 16, 0.0)');
  edgeGrad.addColorStop(1, 'rgba(10, 12, 16, 0.32)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, width, height);

  // Micro concrete roughness
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    const n = (rng() - 0.5) * 14;
    d[idx] = Math.max(0, Math.min(255, d[idx] + n));
    d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + n));
    d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + n));
  }
  ctx.putImageData(img, 0, 0);

  return finalizeTexture(canvas, { srgb: true });
}

/**
 * 7. Toyota Avensis 2.2 D-CAT Service Garage Fascia Sign
 */
function buildGarageSignTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  // Brushed dark metallic automotive panel background
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#182234');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#090e1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Brushed metallic horizontal micro-sheen
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Signature Toyota motorsport red accent bars (top & bottom)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, width, 16);
  ctx.fillRect(0, height - 16, width, 16);

  // Silver anodized aluminum frame lines
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 16, width, 4);
  ctx.fillRect(0, height - 20, width, 4);

  // Left red dealership crest badge
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(28, 42, 18, 172);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(54, 42, 6, 172);

  // Subtitle / Engineering Spec tag
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 26px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2AD-FHV  •  177 PS / 400 Nm  •  EA60 6MT  •  D-CAT ENGINEERING CENTER', width / 2 + 16, 78);

  // Primary bold fascia title
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 41px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TOYOTA AVENSIS 2.2 D-CAT • SERVİS & TEST POLİQONU', width / 2 + 16, 152);

  // Subtle bottom glow accent bar
  const accent = ctx.createLinearGradient(120, 0, width - 120, 0);
  accent.addColorStop(0, 'rgba(56, 189, 248, 0)');
  accent.addColorStop(0.5, 'rgba(56, 189, 248, 0.65)');
  accent.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = accent;
  ctx.fillRect(120, 198, width - 240, 4);

  return finalizeTexture(canvas, { wrap: false, srgb: true });
}

/**
 * 8. Suspension Proving Ground Overhead Gantry Sign ("ASQI TEST POLİQONU")
 */
function buildGantrySignTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  // High-contrast proving ground gantry plate
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, width, height);

  // Yellow & black hazard border stripes on left and right edges
  ctx.save();
  for (const bx of [0, width - 72]) {
    ctx.beginPath();
    ctx.rect(bx, 0, 72, height);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx, 0, 72, height);
    ctx.fillStyle = '#111827';
    for (let y = -height; y < height * 2; y += 48) {
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + 72, y + 36);
      ctx.lineTo(bx + 72, y + 60);
      ctx.lineTo(bx, y + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
  }
  ctx.restore();

  // Amber top & bottom framing rails
  ctx.fillStyle = '#facc15';
  ctx.fillRect(72, 0, width - 144, 14);
  ctx.fillRect(72, height - 14, width - 144, 14);

  // Main Headline
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 66px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASQI TEST POLİQONU', width / 2, 102);

  // 4 Lane callouts aligned across the gantry width
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 25px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'A: ASİMMETRİK TUMLAR   •   B: ÇARPAZ MOGUL   •   C: DAŞ DÖŞƏMƏ   •   D: BÖYÜK TUMLAR',
    width / 2,
    186
  );

  return finalizeTexture(canvas, { wrap: false, srgb: true });
}

/**
 * 9. +14% Hill Climb Ramp Entry Sign
 */
function buildRampSignTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Upward slope wedge icon
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(46, 152);
  ctx.lineTo(156, 84);
  ctx.lineTo(156, 152);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('+14%', 182, 100);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 32px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('YOXUŞ RAMPASI', 182, 156);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KÖRPÜ PLATFORMASI  +4.2m  •  -12% ENİŞ', width / 2, 212);

  return finalizeTexture(canvas, { wrap: false, srgb: true });
}

/**
 * 10. Frosted Crystalline Ice / Snow Texture for Skidpad Inner Disc
 */
function buildIceTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = createRng(202610);

  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(0, 0, size, size);

  // Frosted snow-pack drifts & glacial blue veins
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 18 + rng() * 64;
    const isSnow = rng() > 0.45;
    ctx.fillStyle = isSnow
      ? `rgba(248, 252, 255, ${0.18 + rng() * 0.2})`
      : `rgba(147, 197, 253, ${0.12 + rng() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline ice stress cracks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < 14; c++) {
    let x = rng() * size;
    let y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (rng() - 0.5) * 70;
      y += (rng() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

/**
 * 11. Back Straight FIA-Style Distance Marker Boards (0m, 50m, 100m, 150m)
 */
function buildDistanceBoardTexture(label: DistanceBoardKey): THREE.CanvasTexture {
  const width = 256;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // Racing red or high-vis amber header bar
  ctx.fillStyle = label === '0m' ? '#16a34a' : label === '150m' ? '#dc2626' : '#f59e0b';
  ctx.fillRect(0, 0, width, 44);

  // Crisp white border
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, width - 10, height - 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label === '0m' ? 'START' : 'SÜRƏT DÜZLÜYÜ', width / 2, 26);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 84px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(label, width / 2, 146);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('0–100 / 100–0 TEST', width / 2, 220);

  return finalizeTexture(canvas, { wrap: false, srgb: true });
}

/**
 * Cached singleton accessor so all offline procedural PBR textures are generated once per session.
 */
export function getWorldTextures(): WorldTextures {
  if (cachedTextures) return cachedTextures;

  const asphalt = buildAsphaltTextures();
  const cobble = buildCobbleTextures();

  cachedTextures = {
    asphaltMap: asphalt.map,
    asphaltBump: asphalt.bump,
    concreteMap: buildConcreteTexture(),
    cobbleMap: cobble.map,
    cobbleBump: cobble.bump,
    grassMap: buildGrassTexture(),
    bumpHazardMap: buildBumpHazardTexture(),
    kerbMap: buildKerbTexture(),
    garageSignMap: buildGarageSignTexture(),
    gantrySignMap: buildGantrySignTexture(),
    rampSignMap: buildRampSignTexture(),
    iceMap: buildIceTexture(),
    distanceBoardMaps: {
      '0m': buildDistanceBoardTexture('0m'),
      '50m': buildDistanceBoardTexture('50m'),
      '100m': buildDistanceBoardTexture('100m'),
      '150m': buildDistanceBoardTexture('150m'),
    },
  };

  return cachedTextures;
}
