import React, { useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { liveSim } from '../engine/liveState';
import {
  TELEPORT_SPOTS,
  WORLD_BARRIER_LIMIT_M,
  WORLD_HALF_SIZE_M,
  WORLD_OBSTACLES,
  type TerrainSurface,
} from '../engine/worldTerrain';

export interface OpenWorldMinimapProps {
  onQuickTeleport?: (spotId: string) => void;
}

const CANVAS_CSS_SIZE = 96;
const CANVAS_PX_SIZE = 192; // 2x HiDPI internal resolution
const MAP_CENTER = CANVAS_PX_SIZE / 2; // 96
const MAP_PADDING_PX = 8; // 4 CSS px margin inside radar frame
const MAP_SCALE = (MAP_CENTER - MAP_PADDING_PX) / WORLD_HALF_SIZE_M; // 88 / 110 = 0.8 px/m

const FRAME_INTERVAL_MS = 36; // ~28 FPS smooth radar & suspension telemetry
const MAX_DROOP_MM = -95;
const MAX_BUMP_MM = 105;
const TOTAL_TRAVEL_MM = MAX_BUMP_MM - MAX_DROOP_MM; // 200 mm
const ZERO_TICK_BOTTOM_PCT = ((0 - MAX_DROOP_MM) / TOTAL_TRAVEL_MM) * 100; // 47.5%

const CORNER_LABELS = ['FL', 'FR', 'RL', 'RR'] as const;

const SPOT_ACCENT_COLORS: Record<string, string> = {
  garage: '#38bdf8',
  suspension_bumps: '#facc15',
  twist_moguls: '#fb923c',
  hill_ramp: '#f59e0b',
  skidpad: '#22d3ee',
  straight: '#94a3b8',
};

/**
 * World -> 2D Canvas coordinate mapping:
 *  +Z (North / car spawn heading) -> UP on minimap (canvasY decreases)
 *  +X (West / Left when facing +Z) -> LEFT on minimap (canvasX decreases)
 *  -X (East / Right when facing +Z) -> RIGHT on minimap (canvasX increases)
 */
function toCanvasX(xM: number): number {
  return MAP_CENTER - xM * MAP_SCALE;
}

function toCanvasY(zM: number): number {
  return MAP_CENTER - zM * MAP_SCALE;
}

function worldRectToCanvas(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): [number, number, number, number] {
  return [
    toCanvasX(maxX),
    toCanvasY(maxZ),
    (maxX - minX) * MAP_SCALE,
    (maxZ - minZ) * MAP_SCALE,
  ];
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function getSurfaceColor(surface: TerrainSurface): string {
  switch (surface) {
    case 'ice_pad':
      return '#67e8f9';
    case 'wet_pad':
      return '#3b82f6';
    case 'bump':
      return '#fbbf24';
    case 'cobble':
      return '#c084fc';
    case 'kerb':
      return '#f87171';
    case 'concrete':
      return '#cbd5e1';
    case 'asphalt':
      return '#38bdf8';
    case 'grass':
    default:
      return '#4ade80';
  }
}

/**
 * Pre-render the static proving ground map once onto an offscreen 192x192 canvas
 * so every rAF tick blits the terrain in a single GPU drawImage() call.
 */
function buildStaticProvingGroundCanvas(): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_PX_SIZE;
  offscreen.height = CANVAS_PX_SIZE;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  // 1. Deep cockpit radar base
  const bgGrad = ctx.createRadialGradient(
    MAP_CENTER,
    MAP_CENTER,
    12,
    MAP_CENTER,
    MAP_CENTER,
    MAP_CENTER * 1.3
  );
  bgGrad.addColorStop(0, '#0c1624');
  bgGrad.addColorStop(1, '#060b13');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_PX_SIZE, CANVAS_PX_SIZE);

  // Subtle proving-ground grass tint inside barrier walls
  const [bx, by, bw, bh] = worldRectToCanvas(
    -WORLD_BARRIER_LIMIT_M,
    WORLD_BARRIER_LIMIT_M,
    -WORLD_BARRIER_LIMIT_M,
    WORLD_BARRIER_LIMIT_M
  );
  ctx.fillStyle = 'rgba(20, 44, 36, 0.42)';
  ctx.fillRect(bx, by, bw, bh);

  // Subtle radar coordinate grid every 50m
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (const m of [-50, 0, 50]) {
    const gx = Math.round(toCanvasX(m)) + 0.5;
    const gy = Math.round(toCanvasY(m)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(gx, by);
    ctx.lineTo(gx, by + bh);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, gy);
    ctx.lineTo(bx + bw, gy);
    ctx.stroke();
  }

  // 2. Connector Cross Avenues (N-S, E-W, North Z=+62, South Z=-58)
  ctx.fillStyle = '#253244';
  const connectors: Array<[number, number, number, number]> = [
    [-6, 6, -88, 88],
    [-88, 88, -6, 6],
    [-88, 88, -63.5, -52.5],
    [-88, 88, 56.5, 67.5],
  ];
  for (const [x0, x1, z0, z1] of connectors) {
    const [rx, ry, rw, rh] = worldRectToCanvas(x0, x1, z0, z1);
    ctx.fillRect(rx, ry, rw, rh);
  }

  // 3. Outer Perimeter Rounded-Rectangle Asphalt Circuit (±88m, R=26m, width=13m)
  const [cx, cy, cw, ch] = worldRectToCanvas(-88, 88, -88, 88);
  const cornerR = 26 * MAP_SCALE;

  // Kerb outer/inner trim
  traceRoundedRect(ctx, cx, cy, cw, ch, cornerR);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.48)';
  ctx.lineWidth = 15.2 * MAP_SCALE;
  ctx.stroke();

  // Main dark asphalt ribbon
  traceRoundedRect(ctx, cx, cy, cw, ch, cornerR);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 13.0 * MAP_SCALE;
  ctx.stroke();

  // Crisp subtle circuit centerline dash
  traceRoundedRect(ctx, cx, cy, cw, ch, cornerR);
  ctx.save();
  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 4. Center Toyota Service Garage Pad (X: -22..+22, Z: -24..+22)
  const [gx, gy, gw, gh] = worldRectToCanvas(-22, 22, -24, 22);
  ctx.fillStyle = '#475569';
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

  // Garage Bay Roof/Floor highlight & Solid U-Shaped Walls from WORLD_OBSTACLES
  const [bayX, bayY, bayW, bayH] = worldRectToCanvas(-12, 12, -20.5, -5.5);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fillRect(bayX, bayY, bayW, bayH);
  ctx.fillStyle = '#cbd5e1';
  for (const obs of WORLD_OBSTACLES) {
    const [ox, oy, ow, oh] = worldRectToCanvas(obs.minX, obs.maxX, obs.minZ, obs.maxZ);
    ctx.fillRect(ox, oy, Math.max(2, ow), Math.max(2, oh));
  }

  // 5. East Suspension Arena (Right on map: X: -80..-25, Z: -56..+58)
  const [sx, sy, sw, sh] = worldRectToCanvas(-80, -25, -56, 58);
  ctx.fillStyle = '#3b485b';
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);

  // 4 Color-Coded BeamNG Test Lanes (Z: -38..+44)
  // Lane A (X: -36.5..-27.5): Yellow asymmetric speed bumps
  const [laX, laY, laW, laH] = worldRectToCanvas(-36.5, -27.5, -38, 44);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.fillRect(laX, laY, laW, laH);
  ctx.fillStyle = '#facc15';
  for (let i = 0; i < 10; i++) {
    const zCenter = -38 + (i + 0.5) * 7.6;
    const isLeftBump = i % 2 === 0;
    const [bx0, by0, bw0, bh0] = worldRectToCanvas(
      isLeftBump ? -32 : -36.2,
      isLeftBump ? -27.8 : -32.2,
      zCenter - 1.3,
      zCenter + 1.3
    );
    ctx.fillRect(bx0, by0, bw0, Math.max(1.8, bh0));
  }

  // Lane B (X: -50..-40): Orange diagonal twist moguls
  const [lbX, lbY, lbW, lbH] = worldRectToCanvas(-50, -40, -38, 44);
  ctx.fillStyle = 'rgba(251, 146, 60, 0.24)';
  ctx.fillRect(lbX, lbY, lbW, lbH);
  ctx.fillStyle = '#fb923c';
  for (let i = 0; i < 9; i++) {
    const zPos = -33 + i * 8.4;
    const xOff = i % 2 === 0 ? -43.2 : -46.8;
    ctx.beginPath();
    ctx.arc(toCanvasX(xOff), toCanvasY(zPos), 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lane C (X: -64..-54): Purple Belgian Pavé cobble strip
  const [lcX, lcY, lcW, lcH] = worldRectToCanvas(-64, -54, -38, 44);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.28)';
  ctx.fillRect(lcX, lcY, lcW, lcH);
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(lcX + 0.5, lcY + 0.5, lcW - 1, lcH - 1);
  // Subtle cobble dots
  ctx.fillStyle = 'rgba(216, 180, 254, 0.65)';
  for (let z = -34; z <= 40; z += 7.4) {
    ctx.fillRect(lcX + 2, toCanvasY(z), lcW - 4, 1.3);
  }

  // Lane D (X: -78..-68): Red 4 progressive full-width speed humps
  const [ldX, ldY, ldW, ldH] = worldRectToCanvas(-78, -68, -38, 44);
  ctx.fillStyle = 'rgba(248, 113, 113, 0.22)';
  ctx.fillRect(ldX, ldY, ldW, ldH);
  ctx.fillStyle = '#f87171';
  for (const hz of [-24, -6, 12, 30]) {
    const [hx0, hy0, hw0, hh0] = worldRectToCanvas(-77.5, -68.5, hz - 1.8, hz + 1.8);
    ctx.fillRect(hx0, hy0, hw0, Math.max(2.6, hh0));
  }

  // 6. West +14% Hill Climb Ramp (Left on map: X: +38..+62, Z: -32..+55)
  const [hx, hy, hw, hh] = worldRectToCanvas(38, 62, -32, 55);
  // Gradient along Z (canvas Y goes top=+55 down to bottom=-32)
  const rampGrad = ctx.createLinearGradient(0, hy + hh, 0, hy);
  rampGrad.addColorStop(0.0, 'rgba(180, 83, 9, 0.55)');   // Z = -32 (base)
  rampGrad.addColorStop(0.34, 'rgba(245, 158, 11, 0.92)'); // Z = -2 (plateau start)
  rampGrad.addColorStop(0.60, 'rgba(251, 191, 36, 0.96)'); // Z = +20 (plateau end)
  rampGrad.addColorStop(1.0, 'rgba(180, 83, 9, 0.55)');   // Z = +55 (descent end)
  ctx.fillStyle = rampGrad;
  ctx.fillRect(hx, hy, hw, hh);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(hx + 0.5, hy + 0.5, hw - 1, hh - 1);

  // Elevated plateau crisp divider ticks (Z = -2 and Z = +20)
  const plateauTopY = toCanvasY(20);
  const plateauBotY = toCanvasY(-2);
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx + 1, plateauTopY);
  ctx.lineTo(hx + hw - 1, plateauTopY);
  ctx.moveTo(hx + 1, plateauBotY);
  ctx.lineTo(hx + hw - 1, plateauBotY);
  ctx.stroke();

  // Tiny uphill chevron marker on the +14% ramp face
  const rampMidX = toCanvasX(50);
  const rampUpY = toCanvasY(-17);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(rampMidX - 4.5, rampUpY + 3);
  ctx.lineTo(rampMidX, rampUpY - 2.5);
  ctx.lineTo(rampMidX + 4.5, rampUpY + 3);
  ctx.stroke();

  // 7. South-West Skidpad (Center (55, -64), R = 22.5m)
  const skidX = toCanvasX(55);
  const skidY = toCanvasY(-64);

  // Outer dry asphalt ring (R = 22.5m)
  ctx.beginPath();
  ctx.arc(skidX, skidY, 22.5 * MAP_SCALE, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Blue wet mirror ring (R = 15.5m)
  ctx.beginPath();
  ctx.arc(skidX, skidY, 15.5 * MAP_SCALE, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Icy cyan center (R = 8.5m)
  ctx.beginPath();
  ctx.arc(skidX, skidY, 8.5 * MAP_SCALE, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(103, 232, 249, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 8. Perimeter Safety Barrier Border (±101.5m)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(bx, by, bw, bh);

  // 9. Subtle Teleport Spot Beacons
  for (const spot of TELEPORT_SPOTS) {
    const px = toCanvasX(spot.xM);
    const py = toCanvasY(spot.zM);
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = SPOT_ACCENT_COLORS[spot.id] ?? '#38bdf8';
    ctx.globalAlpha = 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 10. Crisp North ("N") Compass Indicator
  ctx.fillStyle = 'rgba(7, 12, 20, 0.78)';
  ctx.fillRect(MAP_CENTER - 9, 2, 18, 13);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', MAP_CENTER, 9);

  return offscreen;
}

export const OpenWorldMinimap: React.FC<OpenWorldMinimapProps> = ({ onQuickTeleport }) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [popoverAnchor, setPopoverAnchor] = useState<{ alignRight: boolean; openUp: boolean }>({
    alignRight: false,
    openUp: false,
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoneNameRef = useRef<HTMLSpanElement | null>(null);
  const surfaceDotRef = useRef<HTMLSpanElement | null>(null);
  const elevBadgeRef = useRef<HTMLSpanElement | null>(null);
  const suspHeaderRef = useRef<HTMLSpanElement | null>(null);

  // Direct DOM refs for 4-corner BeamNG suspension mini-widget (zero React re-renders!)
  const barFillRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const barTrackRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const barValRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);

  // Close popover on outside tap or Escape key
  useEffect(() => {
    if (!popoverOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  // High-frequency rAF loop (~28 FPS) updating Canvas + DOM refs directly from liveSim
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const staticMap = buildStaticProvingGroundCanvas();
    const trail: Array<{ x: number; z: number }> = [];

    let rafId = 0;
    let lastDrawTs = 0;
    let lastZoneText = '';
    let lastSurface: TerrainSurface | '' = '';
    let lastElevText = '';

    const renderFrame = (ts: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (lastDrawTs !== 0 && ts - lastDrawTs < FRAME_INTERVAL_MS) return;
      lastDrawTs = ts;

      const ow = liveSim.telemetry.openWorld;
      const posX = ow.posXM;
      const posZ = ow.posZM;
      const yaw = ow.yawRad;

      // Update short breadcrumb trail (auto-reset on teleport jump > 16m)
      const prevPt = trail.length > 0 ? trail[trail.length - 1] : null;
      if (!prevPt) {
        trail.push({ x: posX, z: posZ });
      } else {
        const dist = Math.hypot(posX - prevPt.x, posZ - prevPt.z);
        if (dist > 16) {
          trail.length = 0;
          trail.push({ x: posX, z: posZ });
        } else if (dist >= 1.8) {
          trail.push({ x: posX, z: posZ });
          if (trail.length > 24) trail.shift();
        }
      }

      // 1. Blit pre-rendered static proving ground map
      ctx.drawImage(staticMap, 0, 0);

      // 2. Draw subtle fading path trail
      if (trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const alpha = (i / trail.length) * 0.45;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(toCanvasX(trail[i - 1].x), toCanvasY(trail[i - 1].z));
          ctx.lineTo(toCanvasX(trail[i].x), toCanvasY(trail[i].z));
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Draw glowing directional player car triangle arrow at (posXM, posZM)
      // At yawRad=0 car faces +Z (UP); positive yawRad turns Left (+X = canvas LEFT) -> rotate(-yawRad)
      const carCx = toCanvasX(posX);
      const carCy = toCanvasY(posZ);
      const isDriftingOrHandbrake = ow.handbrakeActive || Math.abs(ow.driftAngleDeg) > 10;
      const primaryColor = isDriftingOrHandbrake ? '#fbbf24' : '#38bdf8';
      const glowColor = isDriftingOrHandbrake
        ? 'rgba(251, 191, 36, 0.55)'
        : 'rgba(56, 189, 248, 0.55)';

      ctx.save();
      ctx.translate(carCx, carCy);
      ctx.rotate(-yaw);

      // Subtle forward radar cone
      const coneGrad = ctx.createLinearGradient(0, -4, 0, -24);
      coneGrad.addColorStop(0, isDriftingOrHandbrake ? 'rgba(251, 191, 36, 0.28)' : 'rgba(56, 189, 248, 0.28)');
      coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(-9, -24);
      ctx.lineTo(9, -24);
      ctx.closePath();
      ctx.fill();

      // Glowing directional arrow triangle
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 10;
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.moveTo(0, -10.5);   // Nose tip
      ctx.lineTo(7.2, 7.8);   // Right rear corner
      ctx.lineTo(0, 4.4);     // Tail notch
      ctx.lineTo(-7.2, 7.8);  // Left rear corner
      ctx.closePath();
      ctx.fill();

      // Crisp bright core & outline for high contrast against amber/cyan zones
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();

      // 4. Update Live Zone Name Strip & Elevation badge (only on change)
      const nextZone = ow.zoneName || 'Açıq Poliqon';
      if (nextZone !== lastZoneText && zoneNameRef.current) {
        zoneNameRef.current.textContent = nextZone;
        lastZoneText = nextZone;
      }

      if (ow.surface !== lastSurface && surfaceDotRef.current) {
        const surfColor = getSurfaceColor(ow.surface);
        surfaceDotRef.current.style.backgroundColor = surfColor;
        surfaceDotRef.current.style.boxShadow = `0 0 6px ${surfColor}`;
        lastSurface = ow.surface;
      }

      const nextElevText = ow.posYM >= 0.45 ? `+${ow.posYM.toFixed(1)}m` : `μ${ow.effectiveMu.toFixed(2)}`;
      if (nextElevText !== lastElevText && elevBadgeRef.current) {
        elevBadgeRef.current.textContent = nextElevText;
        elevBadgeRef.current.style.color =
          ow.posYM >= 0.45
            ? '#fbbf24'
            : ow.effectiveMu <= 0.35
            ? '#67e8f9'
            : ow.effectiveMu <= 0.6
            ? '#60a5fa'
            : '#94a3b8';
        lastElevText = nextElevText;
      }

      // 5. Update BeamNG 4-Corner Suspension Travel Bars directly via DOM refs
      const travels = ow.wheelSuspTravelMm;
      const contacts = ow.wheelContact;
      let anyAirborne = false;
      let anyBottomOut = false;

      for (let i = 0; i < 4; i++) {
        const fillEl = barFillRefs.current[i];
        const trackEl = barTrackRefs.current[i];
        const valEl = barValRefs.current[i];
        if (!fillEl || !trackEl || !valEl) continue;

        const mm = travels[i] ?? 0;
        const contact = contacts[i] ?? true;

        // Normalize -95mm (0%) .. +105mm (100%)
        const pct = Math.max(4, Math.min(100, ((mm - MAX_DROOP_MM) / TOTAL_TRAVEL_MM) * 100));

        let barColor: string;
        let trackBorder: string;
        let valColor: string;

        if (!contact) {
          // Airborne / wheel lift -> electric cyan!
          anyAirborne = true;
          barColor = '#22d3ee';
          trackBorder = 'rgba(34, 211, 238, 0.85)';
          valColor = '#22d3ee';
        } else if (mm >= 76) {
          // Bottom-out bump-stop hit -> crisp red!
          anyBottomOut = true;
          barColor = '#ef4444';
          trackBorder = 'rgba(239, 68, 68, 0.78)';
          valColor = '#f87171';
        } else if (mm >= 40) {
          // High compression -> amber!
          barColor = '#f59e0b';
          trackBorder = 'rgba(245, 158, 11, 0.52)';
          valColor = '#fbbf24';
        } else {
          // Normal travel -> motorsport green!
          barColor = '#22c55e';
          trackBorder = 'rgba(148, 163, 184, 0.22)';
          valColor = '#94a3b8';
        }

        fillEl.style.height = `${!contact ? 14 : pct.toFixed(1)}%`;
        fillEl.style.backgroundColor = barColor;
        fillEl.style.boxShadow = !contact || mm >= 76 ? `0 0 6px ${barColor}` : 'none';
        trackEl.style.borderColor = trackBorder;
        valEl.textContent = !contact ? 'AIR' : `${mm >= 0 ? '+' : ''}${Math.round(mm)}`;
        valEl.style.color = valColor;
      }

      if (suspHeaderRef.current) {
        if (anyAirborne) {
          suspHeaderRef.current.textContent = 'LIFT';
          suspHeaderRef.current.style.color = '#22d3ee';
        } else if (anyBottomOut || ow.suspensionImpact > 0.55) {
          suspHeaderRef.current.textContent = 'BUMP';
          suspHeaderRef.current.style.color = '#f87171';
        } else {
          suspHeaderRef.current.textContent = 'SUSP';
          suspHeaderRef.current.style.color = '#64748b';
        }
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleTogglePopover = () => {
    if (!popoverOpen && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const alignRight = rect.left + 216 > window.innerWidth - 8;
      const openUp = rect.bottom + 150 > window.innerHeight - 8;
      setPopoverAnchor({ alignRight, openUp });
    }
    setPopoverOpen((prev) => !prev);
  };

  const handleSelectSpot = (spotId: string) => {
    setPopoverOpen(false);
    onQuickTeleport?.(spotId);
  };

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexDirection: 'column',
        gap: 5,
        padding: 6,
        borderRadius: 11,
        background: 'rgba(7, 12, 20, 0.84)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        border: '1px solid rgba(56, 189, 248, 0.24)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        color: '#e2e8f0',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        pointerEvents: 'auto',
        width: 'fit-content',
      }}
    >
      {/* Top Row: 96x96 Radar Minimap + BeamNG 4-Corner Suspension Mini-Widget */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 7 }}>
        {/* Clickable 96x96 HiDPI Radar Canvas */}
        <button
          type="button"
          onClick={handleTogglePopover}
          title="Xəritə & Sürətli Teleport"
          aria-label="Open World Minimap — Tap for Quick Teleport"
          aria-expanded={popoverOpen}
          style={{
            position: 'relative',
            width: CANVAS_CSS_SIZE,
            height: CANVAS_CSS_SIZE,
            padding: 0,
            border: popoverOpen
              ? '1px solid rgba(56, 189, 248, 0.8)'
              : '1px solid rgba(56, 189, 248, 0.32)',
            borderRadius: 8,
            overflow: 'hidden',
            background: '#060b13',
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: popoverOpen
              ? '0 0 0 2px rgba(56, 189, 248, 0.22)'
              : 'inset 0 0 12px rgba(0, 0, 0, 0.5)',
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_PX_SIZE}
            height={CANVAS_PX_SIZE}
            style={{
              display: 'block',
              width: CANVAS_CSS_SIZE,
              height: CANVAS_CSS_SIZE,
            }}
          />
          {/* Subtle Teleport Pin Chip */}
          <span
            style={{
              position: 'absolute',
              right: 3,
              bottom: 3,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 15,
              height: 15,
              borderRadius: 4,
              background: popoverOpen ? 'rgba(56, 189, 248, 0.92)' : 'rgba(7, 12, 20, 0.78)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: popoverOpen ? '#060b13' : '#38bdf8',
              pointerEvents: 'none',
            }}
          >
            <MapPin size={9} strokeWidth={2.5} />
          </span>
        </button>

        {/* BeamNG 4-Corner Suspension Travel Telemetry Widget */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 76,
            height: CANVAS_CSS_SIZE,
            padding: '3px 4px 2px',
            borderRadius: 7,
            background: 'rgba(15, 23, 42, 0.58)',
            border: '1px solid rgba(148, 163, 184, 0.16)',
            boxSizing: 'border-box',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              lineHeight: 1,
            }}
          >
            <span
              ref={suspHeaderRef}
              style={{
                fontSize: 8,
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: '#64748b',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              SUSP
            </span>
            <span
              style={{
                fontSize: 7.5,
                fontWeight: 600,
                color: '#475569',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              mm
            </span>
          </div>

          {/* 4 Vertical Spring Travel Bars: FL FR | RL RR */}
          <div
            style={{
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'space-between',
              gap: 3,
              flex: 1,
              marginTop: 3,
            }}
          >
            {CORNER_LABELS.map((label, idx) => (
              <React.Fragment key={label}>
                {idx === 2 && (
                  <div
                    style={{
                      width: 1,
                      alignSelf: 'stretch',
                      margin: '9px 0 10px',
                      background: 'rgba(148, 163, 184, 0.16)',
                      flexShrink: 0,
                    }}
                  />
                )}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: 7.5,
                      fontWeight: 700,
                      color: idx < 2 ? '#94a3b8' : '#64748b',
                      lineHeight: 1,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    }}
                  >
                    {label}
                  </span>

                  {/* Vertical Spring Channel */}
                  <div
                    ref={(el) => {
                      barTrackRefs.current[idx] = el;
                    }}
                    style={{
                      position: 'relative',
                      width: 10,
                      height: 54,
                      borderRadius: 3,
                      background: 'rgba(2, 6, 23, 0.82)',
                      border: '1px solid rgba(148, 163, 184, 0.22)',
                      overflow: 'hidden',
                    }}
                  >
                    {/* Neutral 0mm Static Ride-Height Tick */}
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: `${ZERO_TICK_BOTTOM_PCT}%`,
                        height: 1,
                        background: 'rgba(226, 232, 240, 0.34)',
                        zIndex: 2,
                        pointerEvents: 'none',
                      }}
                    />
                    {/* Live Spring Travel Fill */}
                    <div
                      ref={(el) => {
                        barFillRefs.current[idx] = el;
                      }}
                      style={{
                        position: 'absolute',
                        left: 1,
                        right: 1,
                        bottom: 1,
                        height: `${ZERO_TICK_BOTTOM_PCT}%`,
                        borderRadius: 2,
                        backgroundColor: '#22c55e',
                        willChange: 'height, background-color',
                      }}
                    />
                  </div>

                  {/* Numeric mm / AIR Readout */}
                  <span
                    ref={(el) => {
                      barValRefs.current[idx] = el;
                    }}
                    style={{
                      fontSize: 7,
                      fontWeight: 700,
                      color: '#94a3b8',
                      lineHeight: 1,
                      fontVariantNumeric: 'tabular-nums',
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      letterSpacing: '-0.03em',
                    }}
                  >
                    0
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Live Zone Name Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          width: CANVAS_CSS_SIZE + 7 + 76,
          padding: '3px 6px',
          borderRadius: 6,
          background: 'rgba(15, 23, 42, 0.72)',
          border: '1px solid rgba(56, 189, 248, 0.16)',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            ref={surfaceDotRef}
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: '#cbd5e1',
              flexShrink: 0,
            }}
          />
          <span
            ref={zoneNameRef}
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: '#e2e8f0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              lineHeight: 1.2,
            }}
          >
            Başlanğıc Meydançası
          </span>
        </div>
        <span
          ref={elevBadgeRef}
          style={{
            fontSize: 9,
            fontWeight: 700,
            color: '#94a3b8',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontVariantNumeric: 'tabular-nums',
            flexShrink: 0,
          }}
        >
          μ0.94
        </span>
      </div>

      {/* Quick Teleport Popover (toggled on minimap tap) */}
      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Proving Ground Teleport Spots"
          style={{
            position: 'absolute',
            ...(popoverAnchor.openUp
              ? { bottom: 'calc(100% + 6px)' }
              : { top: 'calc(100% + 6px)' }),
            ...(popoverAnchor.alignRight ? { right: 0 } : { left: 0 }),
            width: 214,
            padding: 8,
            borderRadius: 10,
            background: 'rgba(7, 12, 20, 0.96)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            border: '1px solid rgba(56, 189, 248, 0.38)',
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.65)',
            zIndex: 60,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
              paddingBottom: 5,
              borderBottom: '1px solid rgba(148, 163, 184, 0.15)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={11} color="#38bdf8" />
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#38bdf8',
                }}
              >
                Sürətli Teleport
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              aria-label="Bağla"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 18,
                height: 18,
                padding: 0,
                border: '1px solid rgba(148, 163, 184, 0.22)',
                borderRadius: 5,
                background: 'rgba(30, 41, 59, 0.7)',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
            >
              <X size={11} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 5,
            }}
          >
            {TELEPORT_SPOTS.map((spot) => {
              const dotColor = SPOT_ACCENT_COLORS[spot.id] ?? '#38bdf8';
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => handleSelectSpot(spot.id)}
                  title={spot.description}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                    padding: '6px 7px',
                    borderRadius: 7,
                    border: '1px solid rgba(56, 189, 248, 0.18)',
                    background: 'rgba(15, 23, 42, 0.82)',
                    color: '#f1f5f9',
                    cursor: 'pointer',
                    textAlign: 'left',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#f8fafc',
                      lineHeight: 1.1,
                    }}
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        backgroundColor: dotColor,
                        boxShadow: `0 0 6px ${dotColor}`,
                        flexShrink: 0,
                      }}
                    />
                    {spot.shortLabel}
                  </span>
                  <span
                    style={{
                      fontSize: 8.5,
                      color: '#94a3b8',
                      lineHeight: 1.15,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      width: '100%',
                    }}
                  >
                    {spot.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
