import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { FRONT_AXLE_Z, REAR_AXLE_Z } from '../data/dimensions';

interface AvensisWagonBodyProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Parametric 3D Lofted Surface Builder (zero BoxGeometry!):
 * Given N longitudinal stations along Z, each with M cross-section (x, y) control points,
 * builds a smooth double-curved automotive skin BufferGeometry with smooth vertex normals.
 */
function buildLoftedSurface(stations: Array<Array<[number, number, number]>>): THREE.BufferGeometry {
  const nZ = stations.length;
  const nU = stations[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < nZ; i++) {
    for (let j = 0; j < nU; j++) {
      const [x, y, z] = stations[i][j];
      positions.push(x, y, z);
    }
  }

  for (let i = 0; i < nZ - 1; i++) {
    for (let j = 0; j < nU - 1; j++) {
      const a = i * nU + j;
      const b = (i + 1) * nU + j;
      const c = (i + 1) * nU + (j + 1);
      const d = i * nU + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True 1:100mm Scale Sculpted 2007 Toyota Avensis T25 Facelift Station Wagon (ADT251):
 * - Factory Dimensions: 4,715 mm length (Z = +8.75 .. -38.40), 1,760 mm width (X = ±8.80), 1,525 mm height (Roof Y = +11.48)
 * - Smooth multi-station double-curved automotive body skin (tumblehome, shoulder crease, crowned roof, tapered facelift nose,
 *   sloped Wagon tailgate with roof spoiler, flared wheel-arch fender lips, swept almond headlights, sculpted Toyota grille,
 *   curved aluminum roof rails, aerodynamic mirrors) — ZERO blocky BoxGeometry slabs!
 * - Sculpted contoured Hood (Kapot) with center power bulge is ALWAYS PROPPED OPEN at ~56° with a metal prop rod!
 */
export const AvensisWagonBody: React.FC<AvensisWagonBodyProps> = ({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);

  const geos = useMemo(() => {
    // Helper: generate half-width cross-section (from bottom sill -> flared lower door -> beltline shoulder -> greenhouse -> roof edge -> roof crown)
    // Station tuple: [z, yBottom, wBottom, yBelt, wBelt, yRoof, wRoof, roofCrownAdd, openBay]
    // For Z > -3.4 (engine bay), the top is OPEN (no roof/hood skin on main shell; hood is separate and propped open!).
    type BodyStation = {
      z: number;
      yBot: number;
      wBot: number;
      yMid: number;
      wMid: number;
      yBelt: number;
      wBelt: number;
      yRoof: number;
      wRoof: number;
      crown: number;
    };

    const cabinStations: BodyStation[] = [
      // Cowl / Windshield base (Z = -3.4)
      { z: -3.4, yBot: -2.05, wBot: 8.15, yMid: 1.45, wMid: 8.78, yBelt: 5.15, wBelt: 8.35, yRoof: 5.35, wRoof: 7.45, crown: 0.25 },
      // Mid-windshield (Z = -6.8)
      { z: -6.8, yBot: -2.08, wBot: 8.22, yMid: 1.55, wMid: 8.8, yBelt: 5.45, wBelt: 8.42, yRoof: 8.45, wRoof: 6.95, crown: 0.35 },
      // Top of windshield / A-pillar header (Z = -10.6)
      { z: -10.6, yBot: -2.08, wBot: 8.25, yMid: 1.65, wMid: 8.8, yBelt: 5.65, wBelt: 8.45, yRoof: 11.15, wRoof: 6.32, crown: 0.36 },
      // B-pillar / Front door rear (Z = -15.5)
      { z: -15.5, yBot: -2.08, wBot: 8.25, yMid: 1.75, wMid: 8.8, yBelt: 5.82, wBelt: 8.45, yRoof: 11.28, wRoof: 6.28, crown: 0.36 },
      // C-pillar / Rear door rear (Z = -23.5)
      { z: -23.5, yBot: -2.05, wBot: 8.22, yMid: 1.85, wMid: 8.8, yBelt: 6.02, wBelt: 8.4, yRoof: 11.18, wRoof: 6.22, crown: 0.34 },
      // Over Rear Wheel Arch (Z = -27.55)
      { z: -27.55, yBot: -1.65, wBot: 8.32, yMid: 2.05, wMid: 8.82, yBelt: 6.18, wBelt: 8.35, yRoof: 10.98, wRoof: 6.12, crown: 0.3 },
      // Rear Quarter D-pillar (Z = -34.0)
      { z: -34.0, yBot: -1.85, wBot: 7.95, yMid: 1.95, wMid: 8.45, yBelt: 6.15, wBelt: 7.92, yRoof: 10.55, wRoof: 5.85, crown: 0.24 },
      // Rear Tailgate Spoiler & Upper Glass Edge (Z = -36.8)
      { z: -36.8, yBot: -1.75, wBot: 7.35, yMid: 1.75, wMid: 7.85, yBelt: 5.65, wBelt: 7.45, yRoof: 9.75, wRoof: 5.35, crown: 0.16 },
      // Rear Bumper / Tailgate Face (Z = -38.35)
      { z: -38.35, yBot: -1.45, wBot: 5.8, yMid: 1.35, wMid: 6.65, yBelt: 4.85, wBelt: 6.15, yRoof: 5.45, wRoof: 4.8, crown: 0.08 },
    ];

    // Build full left-to-right cross-section curves for cabin + wagon body (13 smooth profile points per station)
    const buildCabinRows = () =>
      cabinStations.map((s) => {
        // Compute wheel-arch lift on bottom edge near rear axle Z = -27.55
        const dRear = Math.abs(s.z - REAR_AXLE_Z);
        const archLift = dRear < 3.65 ? Math.sqrt(Math.max(0, 3.65 * 3.65 - dRear * dRear)) - 0.15 : 0;
        const yB = Math.max(s.yBot, -0.55 + archLift * 0.72);
        return [
          [-s.wBot, yB, s.z],
          [-s.wMid, s.yMid, s.z],
          [-s.wBelt, s.yBelt, s.z],
          [-(s.wBelt * 0.55 + s.wRoof * 0.45), (s.yBelt + s.yRoof) * 0.52, s.z],
          [-s.wRoof, s.yRoof, s.z],
          [-s.wRoof * 0.5, s.yRoof + s.crown * 0.78, s.z],
          [0, s.yRoof + s.crown, s.z],
          [s.wRoof * 0.5, s.yRoof + s.crown * 0.78, s.z],
          [s.wRoof, s.yRoof, s.z],
          [s.wBelt * 0.55 + s.wRoof * 0.45, (s.yBelt + s.yRoof) * 0.52, s.z],
          [s.wBelt, s.yBelt, s.z],
          [s.wMid, s.yMid, s.z],
          [s.wBot, yB, s.z],
        ] as Array<[number, number, number]>;
      });

    const cabinSkinGeo = buildLoftedSurface(buildCabinRows());

    // 2. Sculpted Front Fenders (Left & Right) + Curved Facelift Front Bumper Wrap (Z = -3.4 .. +8.75, TOP OPEN for Engine Bay!)
    const buildFenderSkin = (sign: 1 | -1) => {
      const fStations = [
        { z: -3.4, yBot: -2.05, wBot: 8.15, yMid: 1.45, wMid: 8.78, yTop: 5.15, wTop: 8.35, wIn: 7.35 },
        { z: -0.55, yBot: 2.95, wBot: 8.65, yMid: 3.45, wMid: 8.78, yTop: 4.82, wTop: 8.22, wIn: 7.25 }, // Cleans over front wheel arch!
        { z: 3.1, yBot: -1.95, wBot: 8.05, yMid: 1.35, wMid: 8.62, yTop: 4.35, wTop: 8.0, wIn: 7.05 },
        { z: 6.2, yBot: -1.85, wBot: 7.55, yMid: 1.15, wMid: 8.15, yTop: 3.72, wTop: 7.42, wIn: 6.45 },
        { z: 7.9, yBot: -1.65, wBot: 6.45, yMid: 0.95, wMid: 7.15, yTop: 2.95, wTop: 6.35, wIn: 5.45 },
      ];
      return buildLoftedSurface(
        fStations.map((s) => [
          [sign * s.wBot, s.yBot, s.z],
          [sign * s.wMid, s.yMid, s.z],
          [sign * s.wTop, s.yTop, s.z],
          [sign * s.wIn, s.yTop - 0.08, s.z],
        ])
      );
    };
    const leftFenderGeo = buildFenderSkin(1);
    const rightFenderGeo = buildFenderSkin(-1);

    // Curved Facelift Front Bumper & Nose Apron (wraps smoothly from X=-7.4 to X=+7.4 with tapered chin!)
    const bumperRows: Array<Array<[number, number, number]>> = [];
    for (let k = 0; k <= 14; k++) {
      const u = (k / 14) * 2 - 1; // -1 .. +1
      const x = u * 7.55;
      const curveZ = 8.72 - u * u * 1.45; // Rounded aerodynamic nose!
      bumperRows.push([
        [x * 0.94, -1.78 + u * u * 0.12, curveZ - 0.45],
        [x * 0.99, -0.55, curveZ + 0.08],
        [x * 1.0, 1.15, curveZ],
        [x * 0.96, 2.75 - u * u * 0.15, curveZ - 0.55],
        [x * 0.92, 3.22 - u * u * 0.18, curveZ - 1.15],
      ]);
    }
    const frontBumperGeo = buildLoftedSurface(bumperRows);

    // 3. Sculpted Curved Engine Hood (Kapot) with Avensis T25 Center Power Bulge — HINGED AT COWL (local Z=0), PROPPED OPEN!
    const hoodRows: Array<Array<[number, number, number]>> = [];
    const hoodZ = [0.0, 2.4, 5.2, 7.8, 9.8, 10.75];
    for (const hz of hoodZ) {
      const t = hz / 10.75; // 0 = cowl, 1 = nose tip
      const halfW = 7.35 - t * 1.35 - t * t * 0.85;
      const dropY = -t * 1.65 - t * t * 0.45;
      const row: Array<[number, number, number]> = [];
      for (let k = 0; k <= 10; k++) {
        const u = (k / 10) * 2 - 1;
        const x = u * halfW;
        // Iconic Avensis T25 V-creased center hood dome
        const dome = (1 - u * u) * (0.48 - t * 0.14);
        const crease = Math.exp(-Math.pow((Math.abs(u) - 0.42) * 5, 2)) * 0.1;
        row.push([x, dropY + dome + crease, hz]);
      }
      hoodRows.push(row);
    }
    const openHoodGeo = buildLoftedSurface(hoodRows);
    const hoodPropRod = new THREE.CylinderGeometry(0.055, 0.055, 7.6, 10);

    // 4. Sculpted Wheel Arch Flare Lips (4 curved semicircular tubular arches framing all 4 tires!)
    const makeArchLip = (centerZ: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const ang = (i / 18) * Math.PI;
        pts.push(new THREE.Vector3(0, -0.55 + Math.sin(ang) * 3.68, centerZ + Math.cos(ang) * 3.68));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.14, 8, false);
    };
    const frontArchLip = makeArchLip(FRONT_AXLE_Z);
    const rearArchLip = makeArchLip(REAR_AXLE_Z);

    // 5. Swept Facelift Almond Headlights, Trapezoidal Grille, Aerodynamic Mirrors, Curved Roof Rails, Rear Spoiler & Vertical Wagon Taillights
    const headlightGeo = new THREE.SphereGeometry(1.15, 16, 12);
    headlightGeo.scale(1.45, 0.52, 0.82);

    const grilleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.65, 2.25, 8.38),
      new THREE.Vector3(0.0, 2.28, 8.76),
      new THREE.Vector3(2.65, 2.25, 8.38),
    ]);
    const grilleBarTop = new THREE.TubeGeometry(grilleCurve, 18, 0.14, 8, false);
    const grilleEmblemRing = new THREE.TorusGeometry(0.42, 0.08, 8, 20);

    const mirrorGeo = new THREE.SphereGeometry(0.68, 14, 12);
    mirrorGeo.scale(1.15, 0.72, 0.65);

    const roofRailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 11.42, -11.5),
      new THREE.Vector3(0, 11.88, -14.5),
      new THREE.Vector3(0, 11.82, -24.5),
      new THREE.Vector3(0, 11.48, -32.8),
      new THREE.Vector3(0, 10.95, -34.8),
    ]);
    const roofRailGeo = new THREE.TubeGeometry(roofRailCurve, 24, 0.12, 8, false);

    // Contoured Wagon Rear Roof Spoiler
    const rearSpoilerGeo = new THREE.CylinderGeometry(0.28, 0.34, 11.2, 12);
    rearSpoilerGeo.rotateZ(Math.PI / 2);

    // Iconic Sculpted Vertical T25 Wagon Taillight Lens
    const taillightGeo = new THREE.CapsuleGeometry(0.46, 2.25, 8, 14);

    // Crisp Character Accent Beltline & Window Trim Curves (gives instant 2007 Avensis T25 Wagon recognition!)
    const windowTrimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 5.45, -4.6),
      new THREE.Vector3(0, 10.75, -10.8),
      new THREE.Vector3(0, 10.55, -24.0),
      new THREE.Vector3(0, 10.05, -34.2),
      new THREE.Vector3(0, 6.25, -35.6),
      new THREE.Vector3(0, 5.95, -23.5),
      new THREE.Vector3(0, 5.55, -10.5),
      new THREE.Vector3(0, 5.45, -4.6),
    ]);
    const windowTrimTube = new THREE.TubeGeometry(windowTrimCurve, 44, 0.065, 6, false);

    return {
      cabinSkinGeo,
      cabinEdges: new THREE.EdgesGeometry(cabinSkinGeo, 26),
      leftFenderGeo,
      rightFenderGeo,
      frontBumperGeo,
      openHoodGeo,
      hoodEdges: new THREE.EdgesGeometry(openHoodGeo, 22),
      hoodPropRod,
      frontArchLip,
      rearArchLip,
      headlightGeo,
      grilleBarTop,
      grilleEmblemRing,
      mirrorGeo,
      roofRailGeo,
      rearSpoilerGeo,
      taillightGeo,
      windowTrimTube,
    };
  }, []);

  if (!showWagonBody) return null;

  const skinOpacity = xrayMode ? 0.06 : 0.15;
  const edgeOpacity = xrayMode ? 0.2 : 0.3;

  const SculptedGlassMat = (
    <meshPhysicalMaterial
      color="#93c5fd"
      transparent
      opacity={skinOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.18}
      metalness={0.38}
      clearcoat={0.85}
      clearcoatRoughness={0.15}
      clippingPlanes={clippingPlanes}
    />
  );

  return (
    <group name="avensis-t25-wagon-sculpted-body">
      {/* 1. CONTINUOUS DOUBLE-CURVED WAGON CABIN, ROOF, QUARTER PANELS & TAILGATE SKIN */}
      <mesh geometry={geos.cabinSkinGeo}>{SculptedGlassMat}</mesh>
      <lineSegments geometry={geos.cabinEdges}>
        <lineBasicMaterial color="#7dd3fc" transparent opacity={edgeOpacity} clippingPlanes={clippingPlanes} />
      </lineSegments>

      {/* 2. SCULPTED FRONT FENDERS (TOP OPEN FOR ENGINE BAY) & CURVED FACELIFT FRONT BUMPER */}
      <mesh geometry={geos.leftFenderGeo}>{SculptedGlassMat}</mesh>
      <mesh geometry={geos.rightFenderGeo}>{SculptedGlassMat}</mesh>
      <mesh geometry={geos.frontBumperGeo}>{SculptedGlassMat}</mesh>

      {/* Toyota Facelift Chrome Grille Bars & Emblem Ring */}
      <mesh geometry={geos.grilleBarTop} position={[0, 0.25, 0]}>
        <meshStandardMaterial color="#e2e8f0" transparent opacity={0.52} metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh geometry={geos.grilleBarTop} position={[0, -0.35, 0.08]}>
        <meshStandardMaterial color="#94a3b8" transparent opacity={0.45} metalness={0.75} roughness={0.25} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh geometry={geos.grilleEmblemRing} position={[0, 2.22, 8.85]}>
        <meshStandardMaterial color="#f8fafc" transparent opacity={0.62} metalness={0.85} roughness={0.15} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* 3. PERMANENTLY OPEN SCULPTED HOOD (KAPOT AÇIQ AT 56° WITH CENTER POWER BULGE + PROP ROD!) */}
      <group position={[0, 5.22, -3.45]} rotation={[-0.98, 0, 0]}>
        <mesh geometry={geos.openHoodGeo}>
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={xrayMode ? 0.07 : 0.17}
            depthWrite={false}
            side={THREE.DoubleSide}
            roughness={0.16}
            metalness={0.42}
            clearcoat={0.9}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <lineSegments geometry={geos.hoodEdges}>
          <lineBasicMaterial color="#bae6fd" transparent opacity={0.44} clippingPlanes={clippingPlanes} />
        </lineSegments>
      </group>
      <mesh geometry={geos.hoodPropRod} position={[-6.45, 7.1, 2.15]} rotation={[-0.36, 0, 0]}>
        <meshStandardMaterial color="#e2e8f0" transparent opacity={0.62} metalness={0.8} roughness={0.2} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* 4. LEFT & RIGHT SCULPTED FENDER ARCHES, ROOF RAILS, WINDOW TRIM, HEADLIGHTS, MIRRORS & VERTICAL WAGON TAILLIGHTS */}
      {([-1, 1] as const).map((sign) => (
        <group key={sign}>
          <mesh geometry={geos.frontArchLip} position={[sign * 8.74, 0, 0]}>
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.42} metalness={0.6} roughness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh geometry={geos.rearArchLip} position={[sign * 8.74, 0, 0]}>
            <meshStandardMaterial color="#7dd3fc" transparent opacity={0.42} metalness={0.6} roughness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh geometry={geos.roofRailGeo} position={[sign * 6.08, 0, 0]}>
            <meshStandardMaterial color="#e2e8f0" transparent opacity={0.58} metalness={0.85} roughness={0.2} clippingPlanes={clippingPlanes} />
          </mesh>
          <mesh geometry={geos.windowTrimTube} position={[sign * 7.85, 0, 0]}>
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.48} metalness={0.7} roughness={0.2} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Swept Facelift Almond Headlights */}
          <mesh geometry={geos.headlightGeo} position={[sign * 5.75, 2.45, 7.55]} rotation={[0.12, sign * -0.42, sign * -0.08]}>
            <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.28} transparent opacity={0.38} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
          {/* Aerodynamic Curved Wing Mirrors */}
          <mesh geometry={geos.mirrorGeo} position={[sign * 9.15, 6.25, -6.4]} rotation={[0, sign * -0.25, 0]}>
            {SculptedGlassMat}
          </mesh>
          {/* Iconic Vertical Avensis T25 Wagon Taillights */}
          <mesh geometry={geos.taillightGeo} position={[sign * 7.35, 3.85, -37.25]} rotation={[-0.22, sign * 0.25, 0]}>
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.38} transparent opacity={0.46} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}

      {/* Contoured Wagon Rear Roof Spoiler */}
      <mesh geometry={geos.rearSpoilerGeo} position={[0, 10.45, -35.85]}>
        {SculptedGlassMat}
      </mesh>
    </group>
  );
};
