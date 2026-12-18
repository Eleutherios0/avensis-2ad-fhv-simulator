import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { FRONT_AXLE_Z, REAR_AXLE_Z } from '../data/dimensions';

interface AvensisWagonBodyProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * True 1:100mm Scale 2007 Toyota Avensis T25 Facelift Station Wagon (ADT251) Translucent Body Shell:
 * - Factory Dimensions: Length 4,715 mm (Z = +8.70 .. -38.45), Width 1,760 mm (X = ±8.80), Height 1,525 mm (Roof Y = +11.45)
 * - Wheelbase: 2,700 mm (Front Z = -0.55, Rear Z = -27.55) with true semicircular wheel-arch cutouts
 * - Engine Hood (Kapot) is ALWAYS PROPPED OPEN at ~58° with a metal support rod so the engine bay is 100% unobstructed!
 * - Non-blocking translucent glass + subtle silver-blue contour lines (never intercepts clicks on internal mechanical parts).
 */
export const AvensisWagonBody: React.FC<AvensisWagonBodyProps> = ({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);

  const geos = useMemo(() => {
    const halfW = 8.75; // 1,750 mm body width
    const archR = 3.68; // clears 3.16 radius 205/55 R16 tires cleanly

    // 1. Sculpted 2007 Avensis T25 Wagon Side Body Profile (in Z-Y plane, extruded thin along X for Left & Right sides)
    // Shape X maps to world Z, Shape Y maps to world Y; then rotateY(-Math.PI/2) maps Shape +X -> World +Z!
    const sideShape = new THREE.Shape();
    // Start at front bumper lower lip (Z = +8.45, Y = -2.05)
    sideShape.moveTo(8.45, -2.05);
    // Front bumper bottom -> Front wheel arch front edge
    sideShape.lineTo(FRONT_AXLE_Z + archR, -2.05);
    // Front semicircular wheel arch cutout (centered at Z = -0.55, Y = -0.55)
    sideShape.absarc(FRONT_AXLE_Z, -0.55, archR, 0, Math.PI, false);
    // Rocker sill between front & rear arches
    sideShape.lineTo(REAR_AXLE_Z + archR, -2.05);
    // Rear semicircular wheel arch cutout (centered at Z = -27.55, Y = -0.55)
    sideShape.absarc(REAR_AXLE_Z, -0.55, archR, 0, Math.PI, false);
    // Rear overhang bottom -> Rear bumper lower corner (Z = -38.15)
    sideShape.lineTo(-37.85, -1.9);
    // Rear bumper & vertical Avensis T25 Wagon tailgate
    sideShape.lineTo(-38.4, 0.8);
    sideShape.lineTo(-38.0, 4.9);
    sideShape.lineTo(-35.6, 10.75); // Iconic sloped T25 Wagon D-pillar tailgate glass
    // Long flat Wagon Roofline from D-pillar forward to Windshield top
    sideShape.lineTo(-10.8, 11.45);
    // Sloped A-pillar down to hood cowl (Z = -3.4, Y = 5.25)
    sideShape.lineTo(-3.4, 5.25);
    // Engine bay fender top rail sloping forward to facelift nose
    sideShape.lineTo(6.8, 3.85);
    sideShape.lineTo(8.65, 2.25);
    sideShape.lineTo(8.7, -0.45);
    sideShape.closePath();

    // Side window greenhouse cutout (Front door + Rear door + Long Wagon Cargo Quarter Window!)
    const winHole = new THREE.Path();
    winHole.moveTo(-4.6, 5.45);
    winHole.lineTo(-10.9, 10.65);
    winHole.lineTo(-34.2, 10.15);
    winHole.lineTo(-35.5, 5.95);
    winHole.closePath();
    sideShape.holes.push(winHole);

    const sidePanelGeo = new THREE.ExtrudeGeometry(sideShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    sidePanelGeo.translate(0, 0, -0.16);
    // Rotate so Shape +X -> World +Z, Shape +Y -> World +Y
    sidePanelGeo.rotateY(-Math.PI / 2);
    sidePanelGeo.computeVertexNormals();

    // 2. Front Facelift Bumper, Grille & Swept Headlights (Z = +8.35)
    const frontBumper = new THREE.BoxGeometry(halfW * 2 - 0.25, 2.55, 0.65);
    const frontGrille = new THREE.BoxGeometry(5.8, 1.35, 0.35);
    const headlight = new THREE.BoxGeometry(3.2, 1.15, 0.95);
    const frontRadiatorCoreSupport = new THREE.BoxGeometry(halfW * 2 - 0.6, 0.38, 0.45);

    // 3. Permanently OPEN Engine Hood (Kapot) — hinged at Cowl (Z = -3.4, Y = 5.25), length ~10.8 units!
    const hoodPanel = new THREE.BoxGeometry(halfW * 2 - 1.1, 0.22, 10.6);
    // Shift geometry so local Z = 0 is the rear hinge line at the cowl!
    hoodPanel.translate(0, 0, 5.3);
    const hoodPropRod = new THREE.CylinderGeometry(0.055, 0.055, 7.6, 8);

    // 4. Windshield, Wagon Roof Panel, Silver Roof Rails, B/C Pillars & Rear Tailgate/Bumper
    const windshield = new THREE.BoxGeometry(halfW * 2 - 1.4, 0.14, 9.25);
    const roofPanel = new THREE.BoxGeometry(halfW * 2 - 2.1, 0.22, 24.8);
    const roofRail = new THREE.CylinderGeometry(0.11, 0.11, 22.8, 10);
    roofRail.rotateX(Math.PI / 2);
    const roofRailPost = new THREE.CylinderGeometry(0.09, 0.11, 0.45, 8);
    const pillarBar = new THREE.BoxGeometry(0.26, 4.95, 0.48);

    const rearTailgateLower = new THREE.BoxGeometry(halfW * 2 - 0.5, 5.4, 0.45);
    const rearTailgateGlass = new THREE.BoxGeometry(halfW * 2 - 2.0, 6.25, 0.16);
    const rearBumper = new THREE.BoxGeometry(halfW * 2 - 0.2, 2.75, 0.85);
    const taillight = new THREE.BoxGeometry(1.15, 3.35, 0.55);
    const sideMirror = new THREE.BoxGeometry(1.35, 0.92, 0.72);
    const cabinFloor = new THREE.BoxGeometry(halfW * 2 - 1.8, 0.16, 26.5);

    return {
      halfW,
      sidePanelGeo,
      sideEdges: new THREE.EdgesGeometry(sidePanelGeo, 24),
      frontBumper,
      frontBumperEdges: new THREE.EdgesGeometry(frontBumper, 24),
      frontGrille,
      headlight,
      frontRadiatorCoreSupport,
      hoodPanel,
      hoodEdges: new THREE.EdgesGeometry(hoodPanel, 24),
      hoodPropRod,
      windshield,
      roofPanel,
      roofEdges: new THREE.EdgesGeometry(roofPanel, 24),
      roofRail,
      roofRailPost,
      pillarBar,
      rearTailgateLower,
      rearTailgateGlass,
      rearBumper,
      rearBumperEdges: new THREE.EdgesGeometry(rearBumper, 24),
      taillight,
      sideMirror,
      cabinFloor,
    };
  }, []);

  if (!showWagonBody) return null;

  const glassOpacity = xrayMode ? 0.05 : 0.11;
  const edgeOpacity = xrayMode ? 0.24 : 0.34;

  const BodyMat = (
    <meshStandardMaterial
      color="#94a3b8"
      transparent
      opacity={glassOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.22}
      metalness={0.55}
      clippingPlanes={clippingPlanes}
    />
  );

  const WindowMat = (
    <meshStandardMaterial
      color="#38bdf8"
      transparent
      opacity={xrayMode ? 0.04 : 0.09}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.1}
      metalness={0.2}
      clippingPlanes={clippingPlanes}
    />
  );

  const EdgeMat = (
    <lineBasicMaterial
      color="#7dd3fc"
      transparent
      opacity={edgeOpacity}
      clippingPlanes={clippingPlanes}
    />
  );

  return (
    <group name="avensis-t25-wagon-body">
      {/* 1. LEFT (+X) & RIGHT (-X) SCULPTED AVENSIS T25 WAGON SIDE PANELS WITH WHEEL-ARCH CUTOUTS */}
      {([-1, 1] as const).map((sign) => (
        <group key={sign}>
          <mesh geometry={geos.sidePanelGeo} position={[sign * (geos.halfW - 0.18), 0, 0]}>
            {BodyMat}
          </mesh>
          <lineSegments geometry={geos.sideEdges} position={[sign * (geos.halfW - 0.18), 0, 0]}>
            {EdgeMat}
          </lineSegments>

          {/* B-Pillar & C-Pillar dividing Front Door, Rear Door & Wagon Cargo Window */}
          <mesh geometry={geos.pillarBar} position={[sign * (geos.halfW - 0.25), 8.2, -14.8]}>
            {BodyMat}
          </mesh>
          <mesh geometry={geos.pillarBar} position={[sign * (geos.halfW - 0.25), 8.1, -25.2]}>
            {BodyMat}
          </mesh>

          {/* Silver Aluminum Avensis Wagon Roof Rails */}
          <mesh geometry={geos.roofRail} position={[sign * 6.85, 11.92, -22.6]}>
            <meshStandardMaterial color="#e2e8f0" transparent opacity={0.42} metalness={0.7} roughness={0.25} clippingPlanes={clippingPlanes} />
          </mesh>
          {[-12.2, -22.6, -33.0].map((rz) => (
            <mesh key={rz} geometry={geos.roofRailPost} position={[sign * 6.85, 11.65, rz]}>
              <meshStandardMaterial color="#94a3b8" transparent opacity={0.45} clippingPlanes={clippingPlanes} />
            </mesh>
          ))}

          {/* Wing Mirrors */}
          <mesh geometry={geos.sideMirror} position={[sign * (geos.halfW + 0.65), 6.2, -6.4]}>
            {BodyMat}
          </mesh>

          {/* Swept Facelift Headlights (2006–2009 T25) */}
          <mesh geometry={geos.headlight} position={[sign * 6.45, 2.35, 7.75]} rotation={[0, sign * -0.22, 0]}>
            <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.22} transparent opacity={0.28} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>

          {/* Iconic Vertical Avensis T25 Wagon Taillights */}
          <mesh geometry={geos.taillight} position={[sign * 7.85, 3.65, -38.15]}>
            <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.32} transparent opacity={0.34} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}

      {/* 2. FRONT FACELIFT BUMPER, TOYOTA GRILLE & UPPER RADIATOR SUPPORT BAR */}
      <mesh geometry={geos.frontBumper} position={[0, -0.55, 8.4]}>
        {BodyMat}
      </mesh>
      <lineSegments geometry={geos.frontBumperEdges} position={[0, -0.55, 8.4]}>
        {EdgeMat}
      </lineSegments>
      <mesh geometry={geos.frontGrille} position={[0, 2.35, 8.52]}>
        <meshStandardMaterial color="#334155" transparent opacity={0.32} depthWrite={false} clippingPlanes={clippingPlanes} />
      </mesh>
      <mesh geometry={geos.frontRadiatorCoreSupport} position={[0, 3.65, 5.45]}>
        {BodyMat}
      </mesh>

      {/* 3. PERMANENTLY OPEN ENGINE HOOD (KAPOT AÇIQ AT ~58°) + METAL PROP ROD! */}
      <group position={[0, 5.28, -3.45]} rotation={[-1.02, 0, 0]}>
        <mesh geometry={geos.hoodPanel}>
          <meshStandardMaterial
            color="#cbd5e1"
            transparent
            opacity={xrayMode ? 0.06 : 0.14}
            depthWrite={false}
            side={THREE.DoubleSide}
            roughness={0.25}
            metalness={0.55}
            clippingPlanes={clippingPlanes}
          />
        </mesh>
        <lineSegments geometry={geos.hoodEdges}>
          <lineBasicMaterial color="#bae6fd" transparent opacity={0.46} clippingPlanes={clippingPlanes} />
        </lineSegments>
      </group>
      {/* Hood Support Prop Rod (-X Passenger Side) */}
      <mesh geometry={geos.hoodPropRod} position={[-6.45, 7.15, 2.25]} rotation={[-0.36, 0, 0]}>
        <meshStandardMaterial color="#e2e8f0" transparent opacity={0.55} metalness={0.75} roughness={0.25} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* 4. WINDSHIELD, LONG FLAT WAGON ROOF, REAR TAILGATE & REAR BUMPER */}
      <mesh geometry={geos.windshield} position={[0, 8.35, -7.1]} rotation={[0.72, 0, 0]}>
        {WindowMat}
      </mesh>
      <mesh geometry={geos.roofPanel} position={[0, 11.42, -23.1]}>
        {BodyMat}
      </mesh>
      <lineSegments geometry={geos.roofEdges} position={[0, 11.42, -23.1]}>
        {EdgeMat}
      </lineSegments>

      {/* Rear Wagon Tailgate (Lower Metal + Sloped Rear Glass) & Rear Bumper */}
      <mesh geometry={geos.rearTailgateLower} position={[0, 2.35, -38.15]}>
        {BodyMat}
      </mesh>
      <mesh geometry={geos.rearTailgateGlass} position={[0, 7.85, -36.85]} rotation={[-0.38, 0, 0]}>
        {WindowMat}
      </mesh>
      <mesh geometry={geos.rearBumper} position={[0, -0.55, -38.1]}>
        {BodyMat}
      </mesh>
      <lineSegments geometry={geos.rearBumperEdges} position={[0, -0.55, -38.1]}>
        {EdgeMat}
      </lineSegments>

      {/* Ultra-subtle Translucent Floor Reference Pan (keeps underbody 100% visible from below!) */}
      <mesh geometry={geos.cabinFloor} position={[0, -1.65, -16.8]}>
        <meshStandardMaterial color="#1e293b" transparent opacity={0.045} depthWrite={false} side={THREE.DoubleSide} clippingPlanes={clippingPlanes} />
      </mesh>
    </group>
  );
};
