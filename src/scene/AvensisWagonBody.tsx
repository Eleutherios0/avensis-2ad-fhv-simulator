import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { createAvensisWagonGeometries } from './avensisBodyBuilder';

interface AvensisWagonBodyProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * True 1:100mm Scale Multi-Panel 3D 2007 Toyota Avensis T25 Facelift Station Wagon (ADT251):
 * - Built from 14 real reference photographs of the 2006–2008 Avensis T250 Combi / Estate
 * - Separate architectural body panels, true open window cutouts, flush curved glass panes,
 *   A/B/C/D pillars, circular wheel-arch cutouts with stamped flat flare lips & inner wheelhouse liners,
 *   2006–2008 Facelift front bumper, V-dip chrome grille + 3-ellipse Toyota emblem, recessed fog lamps,
 *   flush quadrilateral twin-barrel projector headlights, closed sculpted tailgate with license pocket & wiper,
 *   vertical 2-circle T25 Wagon taillights with upper dog-leg quarter wrap, 2-foot arched aluminum roof rails,
 *   facelift LED-blinker door mirrors, 4x pull door handles, left (+X) fuel filler flap,
 *   and permanently propped-open V-creased T25 Hood (Kapot Açıq at ~52°).
 */
export const AvensisWagonBody: React.FC<AvensisWagonBodyProps> = ({ clippingPlanes }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);

  const geos = useMemo(() => createAvensisWagonGeometries(), []);

  if (!showWagonBody) return null;

  // Translucent automotive clearcoat balances unmistakable 1:1 exterior realism with full visibility of engine, exhaust, tank & suspension!
  const bodyOpacity = xrayMode ? 0.11 : 0.34;
  const glassOpacity = xrayMode ? 0.06 : 0.18;
  const blackTrimOpacity = xrayMode ? 0.14 : 0.46;
  const linerOpacity = xrayMode ? 0.08 : 0.28;
  const chromeOpacity = xrayMode ? 0.28 : 0.78;
  const shutlineOpacity = xrayMode ? 0.18 : 0.42;

  const BodyPaintMat = (
    <meshPhysicalMaterial
      color="#94a3b8"
      emissive="#0f172a"
      emissiveIntensity={0.12}
      transparent
      opacity={bodyOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.22}
      metalness={0.62}
      clearcoat={1.0}
      clearcoatRoughness={0.12}
      clippingPlanes={clippingPlanes}
    />
  );

  const BodyArchTrimMat = (
    <meshPhysicalMaterial
      color="#cbd5e1"
      transparent
      opacity={Math.min(0.55, bodyOpacity * 1.22)}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.2}
      metalness={0.68}
      clearcoat={1.0}
      clippingPlanes={clippingPlanes}
    />
  );

  const TintedWindowGlassMat = (
    <meshPhysicalMaterial
      color="#38bdf8"
      emissive="#082f49"
      emissiveIntensity={0.18}
      transparent
      opacity={glassOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.08}
      metalness={0.15}
      clearcoat={1.0}
      clearcoatRoughness={0.05}
      clippingPlanes={clippingPlanes}
    />
  );

  const SatinBlackTrimMat = (
    <meshStandardMaterial
      color="#0f172a"
      transparent
      opacity={blackTrimOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.48}
      metalness={0.25}
      clippingPlanes={clippingPlanes}
    />
  );

  const WheelhouseLinerMat = (
    <meshStandardMaterial
      color="#090d16"
      transparent
      opacity={linerOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.85}
      metalness={0.1}
      clippingPlanes={clippingPlanes}
    />
  );

  const BrightChromeMat = (
    <meshStandardMaterial
      color="#f8fafc"
      emissive="#cbd5e1"
      emissiveIntensity={0.12}
      transparent
      opacity={chromeOpacity}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.14}
      metalness={0.92}
      clippingPlanes={clippingPlanes}
    />
  );

  const ClearHeadlightLensMat = (
    <meshPhysicalMaterial
      color="#e0f2fe"
      transparent
      opacity={xrayMode ? 0.14 : 0.36}
      depthWrite={false}
      side={THREE.DoubleSide}
      roughness={0.06}
      metalness={0.1}
      clearcoat={1.0}
      clippingPlanes={clippingPlanes}
    />
  );

  return (
    <group name="avensis-t25-facelift-wagon-1to1-body">
      {/* =====================================================================
          1. MAIN SHEET-METAL BODYWORK (LOWER FLANKS, ENGINE APRONS, ROOF, PILLARS, BUMPERS & TAILGATE)
         ===================================================================== */}
      <mesh geometry={geos.sideBodyLeft}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.sideBodyRight}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.engineBayApronLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.engineBayApronRight}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.slamPanelGeo}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.cowlPanelGeo}>{SatinBlackTrimMat}</mesh>

      {/* Open-Frame Greenhouse Sheet Metal: Crowned Roof + A-Pillars + Cantrails + Forward-Raked Wagon D-Pillars */}
      <mesh geometry={geos.roofPanelGeo}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.aPillarLeft}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.aPillarRight}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.cantrailLeft}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.cantrailRight}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.dPillarLeft}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.dPillarRight}>{BodyPaintMat}</mesh>

      {/* Sculpted Wrap-Around Front & Rear Bumpers, Upper Nose Surround Bridge, Lower Skirt, Closed Tailgate & Roof Spoiler */}
      <mesh geometry={geos.frontBumperGeo}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.frontNoseBridgeGeo}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.frontLowerLipSkirtGeo}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.rearBumperGeo}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.tailgatePanelGeo}>{BodyPaintMat}</mesh>
      <mesh geometry={geos.rearSpoilerGeo}>{BodyPaintMat}</mesh>

      {/* Stamped Wheel-Arch Flat Flare Borders & Inner 3D Wheelhouse Liners */}
      <mesh geometry={geos.wheelArchLipFrontLeft}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.wheelArchLipFrontRight}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.wheelArchLipRearLeft}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.wheelArchLipRearRight}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.wheelhouseLinerFrontLeft}>{WheelhouseLinerMat}</mesh>
      <mesh geometry={geos.wheelhouseLinerFrontRight}>{WheelhouseLinerMat}</mesh>
      <mesh geometry={geos.wheelhouseLinerRearLeft}>{WheelhouseLinerMat}</mesh>
      <mesh geometry={geos.wheelhouseLinerRearRight}>{WheelhouseLinerMat}</mesh>

      {/* Crisp Stamped Door Seams, Sill Lines, Horizontal Shoulder Crease & Left (+X) Fuel Filler Flap */}
      <lineSegments geometry={geos.panelShutlinesGeo}>
        <lineBasicMaterial color="#cbd5e1" transparent opacity={shutlineOpacity} clippingPlanes={clippingPlanes} />
      </lineSegments>

      {/* =====================================================================
          2. FIVE SEPARATE CURVED TINTED AUTOMOTIVE WINDOW GLASS PANES + BLACK PILLARS
         ===================================================================== */}
      <mesh geometry={geos.windshieldGlass}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.frontDoorGlassLeft}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.frontDoorGlassRight}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.rearDoorGlassLeft}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.rearDoorGlassRight}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.quarterGlassLeft}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.quarterGlassRight}>{TintedWindowGlassMat}</mesh>
      <mesh geometry={geos.rearTailgateGlass}>{TintedWindowGlassMat}</mesh>

      {/* Flush Gloss-Black B-Pillars, C-Pillars, Rear Door Window Dividers & Mirror Corner Gussets */}
      <mesh geometry={geos.bPillarLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.bPillarRight}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.cPillarLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.cPillarRight}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.rearDoorDividerLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.rearDoorDividerRight}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.mirrorGussetLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.mirrorGussetRight}>{SatinBlackTrimMat}</mesh>

      {/* Chrome Lower Window Beltline Trim */}
      <mesh geometry={geos.chromeWindowBeltLeft}>{BrightChromeMat}</mesh>
      <mesh geometry={geos.chromeWindowBeltRight}>{BrightChromeMat}</mesh>

      {/* =====================================================================
          3. PERMANENTLY OPEN SCULPTED T25 HOOD (KAPOT AÇIQ AT 52° WITH V-CREASES & EXACT PROP ROD)
         ===================================================================== */}
      <group position={[0, 5.26, -3.24]} rotation={[-0.91, 0, 0]}>
        <mesh geometry={geos.openHoodGeo}>{BodyPaintMat}</mesh>
        <mesh geometry={geos.openHoodRibsGeo}>{SatinBlackTrimMat}</mesh>
      </group>
      <mesh geometry={geos.hoodPropRodGeo}>{BrightChromeMat}</mesh>

      {/* =====================================================================
          4. 2006–2008 FACELIFT FRONT FASCIA: V-DIP CHROME GRILLE, 3-ELLIPSE EMBLEM, HEADLIGHTS & FOGS
         ===================================================================== */}
      <mesh geometry={geos.upperGrilleCavity}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.lowerGrilleCavity}>{SatinBlackTrimMat}</mesh>
      {geos.lowerGrilleSlats.map((slat, idx) => (
        <mesh key={`lg-slat-${idx}`} geometry={slat}>
          {SatinBlackTrimMat}
        </mesh>
      ))}
      <mesh geometry={geos.grilleChromeSurround}>{BrightChromeMat}</mesh>
      <mesh geometry={geos.grilleUpperChromeWing}>{BrightChromeMat}</mesh>
      {geos.grilleSlats.map((slat, idx) => (
        <mesh key={idx} geometry={slat}>
          {SatinBlackTrimMat}
        </mesh>
      ))}
      {/* Front 3-Ellipse Toyota Badge centered in the upper grille V-dip */}
      <group position={[0, 2.9, 8.98]}>
        {geos.toyotaRingsFront.map((ring, idx) => (
          <mesh key={idx} geometry={ring}>
            {BrightChromeMat}
          </mesh>
        ))}
      </group>
      {/* Front European License Plate */}
      <mesh geometry={geos.licensePlateGeo} position={[0, 0.82, 8.98]}>
        <meshStandardMaterial color="#f8fafc" transparent opacity={chromeOpacity * 0.85} depthWrite={false} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Recessed Fog-Light Bezels + Round Projector Fog Lamps */}
      <mesh geometry={geos.fogBezelLeft}>{SatinBlackTrimMat}</mesh>
      <mesh geometry={geos.fogBezelRight}>{SatinBlackTrimMat}</mesh>
      {([-1, 1] as const).map((sign) => (
        <group key={`fog-${sign}`} position={[sign * 5.28, -0.82, 8.12]} rotation={[0, sign * 0.28, 0]}>
          <mesh geometry={geos.fogLampLensGeo}>
            <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={0.4} transparent opacity={chromeOpacity} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}

      {/* Tall Swept Quadrilateral Facelift Headlights with Twin Internal Chrome Reflectors & Low-Beam Projectors */}
      <mesh geometry={geos.headlightReflectorHousingLeft}>{BrightChromeMat}</mesh>
      <mesh geometry={geos.headlightReflectorHousingRight}>{BrightChromeMat}</mesh>
      {([-1, 1] as const).map((sign) => (
        <group key={`hl-${sign}`}>
          {/* Outer Low-Beam Projector Barrel + Glowing Glass Dome */}
          <group position={[sign * 5.88, 2.76, 7.08]} rotation={[0.04, sign * 0.36, 0]}>
            <mesh geometry={geos.projectorBarrelGeo}>{BrightChromeMat}</mesh>
            <mesh geometry={geos.projectorLensDomeGeo} position={[0, 0, 0.16]}>
              <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.55} transparent opacity={chromeOpacity} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>
          {/* Inner High-Beam Chrome Barrel */}
          <group position={[sign * 4.55, 2.58, 7.76]} rotation={[0.04, sign * 0.24, 0]} scale={[1.18, 1.18, 0.85]}>
            <mesh geometry={geos.projectorBarrelGeo}>{BrightChromeMat}</mesh>
          </group>
          {/* Upper-Inner Facelift Turn-Signal Amber Bulb */}
          <mesh geometry={geos.fogLampLensGeo} position={[sign * 4.18, 3.12, 7.82]} scale={[0.56, 0.56, 0.56]}>
            <meshStandardMaterial color="#fdba74" emissive="#f97316" emissiveIntensity={0.48} transparent opacity={chromeOpacity * 0.88} depthWrite={false} clippingPlanes={clippingPlanes} />
          </mesh>
        </group>
      ))}
      <mesh geometry={geos.headlightLensLeft}>{ClearHeadlightLensMat}</mesh>
      <mesh geometry={geos.headlightLensRight}>{ClearHeadlightLensMat}</mesh>

      {/* =====================================================================
          5. REAR TAILGATE DETAILS, 2-CIRCLE VERTICAL WAGON TAILLIGHTS & ROOF SPOILER CHMSL
         ===================================================================== */}
      {/* Rear 3-Ellipse Toyota Badge + Rear License Plate + Resting Rear Wiper */}
      <group position={[0, 4.78, -37.76]} rotation={[0.12, Math.PI, 0]}>
        {geos.toyotaRingsRear.map((ring, idx) => (
          <mesh key={idx} geometry={ring}>
            {BrightChromeMat}
          </mesh>
        ))}
      </group>
      <mesh geometry={geos.licensePlateGeo} position={[0, 3.05, -37.62]} rotation={[0.08, 0, 0]}>
        <meshStandardMaterial color="#f8fafc" transparent opacity={chromeOpacity * 0.85} depthWrite={false} roughness={0.35} clippingPlanes={clippingPlanes} />
      </mesh>
      {/* Rear Tailgate Wiper Arm resting horizontally on right (-X) side of rear glass (matching real photos!) */}
      <mesh geometry={geos.wiperArmGeo} position={[-1.25, 6.22, -37.26]} rotation={[0.25, 0.14, 0.06]}>
        {SatinBlackTrimMat}
      </mesh>
      {/* Twin Front Windshield Wipers at Cowl */}
      <mesh geometry={geos.wiperArmGeo} position={[2.15, 5.26, -3.32]} rotation={[0.35, -0.1, -0.06]}>
        {SatinBlackTrimMat}
      </mesh>
      <mesh geometry={geos.wiperArmGeo} position={[-1.95, 5.26, -3.34]} rotation={[0.35, 0.08, -0.05]}>
        {SatinBlackTrimMat}
      </mesh>

      {/* High-Mount Red LED 3rd Brake Light (CHMSL) integrated into Rear Roof Spoiler */}
      <mesh geometry={geos.chmslBrakeStripGeo}>
        <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.65} transparent opacity={chromeOpacity} depthWrite={false} clippingPlanes={clippingPlanes} />
      </mesh>

      {/* Flush Vertical T25 Wagon Taillights + Chrome Base Trim + Dual Clear/Silver Inner Roundels! */}
      <mesh geometry={geos.taillightLensLeft}>
        <meshPhysicalMaterial
          color="#dc2626"
          emissive="#b91c1c"
          emissiveIntensity={0.42}
          transparent
          opacity={xrayMode ? 0.22 : 0.68}
          depthWrite={false}
          side={THREE.DoubleSide}
          roughness={0.12}
          clearcoat={1.0}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh geometry={geos.taillightLensRight}>
        <meshPhysicalMaterial
          color="#dc2626"
          emissive="#b91c1c"
          emissiveIntensity={0.42}
          transparent
          opacity={xrayMode ? 0.22 : 0.68}
          depthWrite={false}
          side={THREE.DoubleSide}
          roughness={0.12}
          clearcoat={1.0}
          clippingPlanes={clippingPlanes}
        />
      </mesh>
      <mesh geometry={geos.taillightChromeStripLeft}>{BrightChromeMat}</mesh>
      <mesh geometry={geos.taillightChromeStripRight}>{BrightChromeMat}</mesh>
      {([-1, 1] as const).map((sign) => (
        <group key={`tl-roundels-${sign}`}>
          {/* Upper Large Clear Turn/Reverse Roundel (flush proud on taillight wrap corner — zero clipping!) */}
          <mesh geometry={geos.taillightRoundelBig} position={[sign * 6.56, 3.35, -37.54]} rotation={[0.06, sign * -0.34, 0]}>
            {BrightChromeMat}
          </mesh>
          {/* Lower Smaller Inner Roundel */}
          <mesh geometry={geos.taillightRoundelSmall} position={[sign * 6.18, 2.38, -37.66]} rotation={[0.06, sign * -0.24, 0]}>
            {BrightChromeMat}
          </mesh>
        </group>
      ))}

      {/* =====================================================================
          6. 2-FOOT ARCHED ALUMINUM ROOF RAILS, FACELIFT LED MIRRORS, 4x DOOR HANDLES & RUB STRIPS
         ===================================================================== */}
      <mesh geometry={geos.roofRailBarLeft}>{BrightChromeMat}</mesh>
      <mesh geometry={geos.roofRailBarRight}>{BrightChromeMat}</mesh>
      {([-1, 1] as const).map((sign) => (
        <group key={`ext-${sign}`}>
          {/* Front & Rear Sculpted Boomerang Roof-Rail Feet */}
          <mesh geometry={geos.roofRailFootGeo} position={[sign * 5.84, 10.72, -11.35]} rotation={[-0.25, 0, 0]}>
            {BrightChromeMat}
          </mesh>
          <mesh geometry={geos.roofRailFootGeo} position={[sign * 5.42, 10.35, -33.55]} rotation={[0.28, 0, 0]}>
            {BrightChromeMat}
          </mesh>

          {/* 2006 Facelift Aerodynamic Door Mirrors + Horizontal Clear LED Blinker Strips */}
          <group position={[sign * 7.82, 6.02, -6.15]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.mirrorShellGeo}>{BodyPaintMat}</mesh>
            <mesh geometry={geos.mirrorLedStripGeo}>
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.45} transparent opacity={chromeOpacity} depthWrite={false} clippingPlanes={clippingPlanes} />
            </mesh>
          </group>

          {/* Front Door & Rear Door Recessed Pull Handles */}
          <group position={[sign * 8.48, 4.58, -13.65]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.doorHandleBowlGeo}>{SatinBlackTrimMat}</mesh>
            <mesh geometry={geos.doorHandleGeo}>{BodyArchTrimMat}</mesh>
          </group>
          <group position={[sign * 8.46, 4.82, -22.35]} scale={[sign, 1, 1]}>
            <mesh geometry={geos.doorHandleBowlGeo}>{SatinBlackTrimMat}</mesh>
            <mesh geometry={geos.doorHandleGeo}>{BodyArchTrimMat}</mesh>
          </group>
        </group>
      ))}

      {/* Protective Door & Bumper Corner Rub Strips */}
      <mesh geometry={geos.sideRubStripLeft}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.sideRubStripRight}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.frontRubStripLeft}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.frontRubStripRight}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.rearRubStripLeft}>{BodyArchTrimMat}</mesh>
      <mesh geometry={geos.rearRubStripRight}>{BodyArchTrimMat}</mesh>

      {/* Rear Roof Center Radio Whip Antenna */}
      <group position={[0, 11.05, -31.8]}>
        <mesh geometry={geos.antennaBaseGeo}>{SatinBlackTrimMat}</mesh>
        <mesh geometry={geos.antennaMastGeo} position={[0, 0.72, -0.46]} rotation={[-0.58, 0, 0]}>
          {SatinBlackTrimMat}
        </mesh>
      </group>
    </group>
  );
};
