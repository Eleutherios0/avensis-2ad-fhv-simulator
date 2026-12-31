import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { POS } from '../data/dimensions';
import {
  createEngineHarnessDuctGeometry,
  createFuseRelayBoxGeometry,
  createRoundedBoxGeometry,
  createSculptedSensorProbeGeometry,
  createWasherTankGeometry,
  mergeStaticGeometries,
} from './SculptedGeometries';
import { PartGroup, WireMesh } from './WireframeHelpers';

interface UnderHoodBaySubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Photo-Verified Toyota Avensis T25 (ADT251, 2AD-FHV 2.2 D-CAT) Under-Hood Engine Bay Details:
 * Verified directly against real engine-bay photos (mb_avensis_t25_top_bay_piezo_rail.jpg,
 * mb_avensis_t25_egr_bay_location.jpg, mb_avensis_t25_glow_plugs_busbar_location.jpg,
 * b3iAK_1553k, UwsfrwwVKFk & RM01N3E parts_location_engine_room_1.png):
 *  1. Rigid Molded Black Plastic Engine Wiring Harness Protector (82121-05xxx) + 4× Piezo Plugs + 2 Engine-Cover Studs
 *  2. Firewall Twin Aluminum A/C Refrigerant Hard-Lines + H/L Service Ports + 88719-33020 A/C Pressure Switch
 *  3. Engine Room Relay Block No. 2 + Aluminum-Cased Glow Plug Relay (28610-67010, -X Passenger Fender)
 *  4. Windshield Washer Fluid Tank & Blue Flip-Cap Filler Neck (85315-05xxx, -X Front Corner)
 *  5. Front Upper Radiator Plastic Slam-Panel Shroud (53295-05xxx), Hood Latch, Twin Disc Horns & Strut Tower Top Hats
 *     (shown automatically when showWagonBody is ON so opening the Assetto Corsa hood reveals a 100% framed T25 bay!)
 *  6. Optional Interactive Under-Hood 3D Component Callout Labels (when show3DBadges is ON!)
 */
const UnderHoodCalloutPins: React.FC = () => {
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);

  const pins: Array<{ partId: string; pos: [number, number, number]; label: string; color: string }> = [
    { partId: 'egr_valve', pos: [POS.egrValve[0] + 0.15, POS.egrValve[1] + 0.62, POS.egrValve[2] + 0.15], label: 'EGR Klapanı (25620-26090)', color: '#c084fc' },
    { partId: 'map_sensor_filter', pos: [POS.mapSensor[0] - 0.15, POS.mapSensor[1] + 0.42, POS.mapSensor[2] + 0.1], label: 'MAP + Filtr (90917-11036)', color: '#38bdf8' },
    { partId: 'engine_wiring_harness', pos: [0.0, 4.35, 0.95], label: 'Mühərrik Kabel Kanalı & Piezo Fişləri', color: '#94a3b8' },
    { partId: 'piezo_injectors', pos: [-0.48, 4.45, -0.1], label: '4× Denso Piezo (23670-0R040)', color: '#4ade80' },
    { partId: 'hp_pump_scv', pos: [POS.hpPumpScv[0] + 0.2, POS.hpPumpScv[1] + 0.62, POS.hpPumpScv[2]], label: 'HP3 Nasos & SCV', color: '#22c55e' },
    { partId: 'fuel_filter', pos: [POS.fuelFilter[0], POS.fuelFilter[1] + 0.62, POS.fuelFilter[2]], label: 'Yanacaq Filtri & Pompa', color: '#4ade80' },
    { partId: 'airbox_filter', pos: [POS.airbox[0], POS.airbox[1] + 0.72, POS.airbox[2]], label: 'Hava Qutusu & MAF', color: '#38bdf8' },
    { partId: 'battery_bus', pos: [POS.battery[0], POS.battery[1] + 0.82, POS.battery[2]], label: '12V Akkumulyator + B31', color: '#fde047' },
    { partId: 'ecu_edu_auxiliaries', pos: [POS.fuseRelayBox[0], POS.fuseRelayBox[1] + 0.65, POS.fuseRelayBox[2]], label: 'Fuse Box №1 (EFI/EDU/ALT)', color: '#38bdf8' },
    { partId: 'ecu_edu_auxiliaries', pos: [POS.eduModule[0], POS.eduModule[1] + 0.68, POS.eduModule[2]], label: 'EDU Piezo Sürücü (89871)', color: '#cbd5e1' },
    { partId: 'glow_relay_box2', pos: [POS.relayBoxNo2Glow[0], POS.relayBoxNo2Glow[1] + 0.58, POS.relayBoxNo2Glow[2]], label: 'Relay Box №2 & Şam Relesi', color: '#fbbf24' },
    { partId: 'evrv_vacuum_solenoid', pos: [POS.evrvTurboSolenoid[0], POS.evrvTurboSolenoid[1] + 0.45, POS.evrvTurboSolenoid[2]], label: 'E-VRV VNT Solenoid & Vakuum Çəni', color: '#fb923c' },
    { partId: 'ac_lines_service_ports', pos: [-1.45, 4.1, -2.75], label: 'Kondisioner Boruları (H/L) & Sensor', color: '#67e8f9' },
    { partId: 'brake_master_reservoir', pos: [POS.brakeFluidReservoir[0], POS.brakeFluidReservoir[1] + 0.52, POS.brakeFluidReservoir[2]], label: 'Əyləc Çəni & Vakuum Gücləndirici', color: '#f87171' },
    { partId: 'coolant_pump_thermostat', pos: [POS.coolantTank[0], POS.coolantTank[1] + 0.65, POS.coolantTank[2]], label: 'Antifriz Çəni (SLLC)', color: '#fb7185' },
    { partId: 'oil_system', pos: [POS.pasReservoir[0], POS.pasReservoir[1] + 0.58, POS.pasReservoir[2]], label: 'HPS Sükan Yağ Çəni', color: '#facc15' },
    { partId: 'washer_tank', pos: [POS.washerTank[0], POS.washerTank[1] + 0.72, POS.washerTank[2]], label: 'Şüşə Yuyan Çən', color: '#60a5fa' },
    { partId: 'fifth_injector', pos: [POS.fifthInjector[0] + 0.35, POS.fifthInjector[1] + 0.62, POS.fifthInjector[2] - 0.15], label: '5-ci Egzoz İnjiektoru (1 MPa)', color: '#4ade80' },
  ];

  return (
    <>
      {pins.map((p, idx) => {
        const isSel = selectedPartId === p.partId;
        return (
          <Html key={`${p.partId}-${idx}`} position={p.pos} center zIndexRange={[6, 0]}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedPartId(p.partId);
              }}
              style={{
                background: isSel ? 'rgba(14, 116, 144, 0.96)' : 'rgba(9, 14, 24, 0.88)',
                border: `1px solid ${isSel ? '#38bdf8' : p.color}`,
                color: '#f8fafc',
                padding: '2px 6px',
                borderRadius: '4px',
                fontSize: '9px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
              }}
            >
              {p.label}
            </button>
          </Html>
        );
      })}
    </>
  );
};

export const UnderHoodBaySubsystem: React.FC<UnderHoodBaySubsystemProps> = React.memo(({ clippingPlanes }) => {
  const showMech = useSimulatorStore((s) => s.visibleSubsystems.mechanical);
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  const geos = useMemo(() => {
    // 1. Rigid Molded Black Plastic Engine Wiring Harness Duct (82121-05xxx) + 4 Piezo Plugs + 2 Engine Cover Studs
    const harnessDuct = createEngineHarnessDuctGeometry();

    // 2. Firewall Twin Aluminum A/C Refrigerant Hard-Lines (High + Low Pressure) + H/L Service Ports + 88719-33020 Pressure Switch
    const acLine1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.55, 3.68, -2.85),
      new THREE.Vector3(-1.45, 3.74, -2.85),
      new THREE.Vector3(-3.68, 3.56, -2.55),
      new THREE.Vector3(-3.78, 3.12, -0.45),
      new THREE.Vector3(-3.72, 2.55, 2.65),
      new THREE.Vector3(-2.65, 1.85, 4.45),
      new THREE.Vector3(-1.68, 1.52, POS.acCondenser[2] - 0.08),
    ]);
    const acLine2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.55, 3.48, -2.85),
      new THREE.Vector3(-1.45, 3.54, -2.85),
      new THREE.Vector3(-3.55, 3.36, -2.42),
      new THREE.Vector3(-3.66, 2.94, 0.65),
      new THREE.Vector3(-3.45, 1.55, 1.65),
      new THREE.Vector3(POS.acCompressor[0], POS.acCompressor[1] + 0.25, POS.acCompressor[2] + 0.08),
    ]);
    const acFirewallLine1 = new THREE.TubeGeometry(acLine1Curve, 56, 0.044, 14, false);
    const acFirewallLine2 = new THREE.TubeGeometry(acLine2Curve, 52, 0.056, 14, false);

    // Rubber-damped firewall clips holding the twin aluminum A/C pipes
    const clipBox = createRoundedBoxGeometry(0.14, 0.34, 0.14, 0.02);
    const clipParts: THREE.BufferGeometry[] = [];
    for (const cx of [-2.8, -0.8, 0.8]) {
      const c = clipBox.clone();
      c.translate(cx, 3.6, -2.85);
      clipParts.push(c);
    }
    const mergedAcClips = mergeStaticGeometries(clipParts);
    clipBox.dispose();
    clipParts.forEach((p) => p.dispose());

    const acServicePort = new THREE.CylinderGeometry(0.068, 0.062, 0.18, 16);
    const acPressureSensor = createSculptedSensorProbeGeometry();

    // 3. Engine Room Relay Block No. 2 + Aluminum-Cased Glow Plug Relay (28610-67010, -X Passenger Fender)
    const relayBoxNo2 = createFuseRelayBoxGeometry(0.54, 0.44, 0.78);
    const glowRelayBody = createRoundedBoxGeometry(0.26, 0.32, 0.28, 0.035);

    // 4. Windshield Washer Fluid Tank & Blue Flip Cap (85315-05xxx, -X Front Corner)
    const washerTank = createWasherTankGeometry();

    // 5. Front Upper Radiator Plastic Slam-Panel Shroud (53295-05xxx), Hood Latch, Twin Disc Horns & Strut Tower Top Hats
    const slamPanelCenter = createRoundedBoxGeometry(9.2, 0.16, 1.32, 0.05);
    const hoodLatchBox = createRoundedBoxGeometry(0.68, 0.42, 0.36, 0.04);
    const discHorn = new THREE.CylinderGeometry(0.32, 0.34, 0.14, 22);
    discHorn.rotateX(Math.PI / 2);

    // Strut tower top hat (3 mounting studs + central shock nut + rubber cap)
    const hatParts: THREE.BufferGeometry[] = [];
    const ring = new THREE.CylinderGeometry(0.68, 0.78, 0.18, 24);
    hatParts.push(ring);
    const centerCap = new THREE.CylinderGeometry(0.18, 0.22, 0.14, 16);
    centerCap.translate(0, 0.14, 0);
    hatParts.push(centerCap);
    const stud = new THREE.CylinderGeometry(0.038, 0.038, 0.18, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.35;
      const s = stud.clone();
      s.translate(Math.cos(a) * 0.46, 0.14, Math.sin(a) * 0.46);
      hatParts.push(s);
    }
    stud.dispose();
    const strutTowerHat = mergeStaticGeometries(hatParts);
    hatParts.forEach((p) => p.dispose());

    return {
      harnessDuct,
      acFirewallLine1,
      acFirewallLine2,
      mergedAcClips,
      acServicePort,
      acPressureSensor,
      relayBoxNo2,
      glowRelayBody,
      washerTank,
      slamPanelCenter,
      hoodLatchBox,
      discHorn,
      strutTowerHat,
    };
  }, []);

  if (!showMech) return null;

  return (
    <group name="avensis-t25-underhood-bay-details">
      {show3DBadges && !activeMicroCutaway && <UnderHoodCalloutPins />}

      {/* 1. RIGID MOLDED BLACK PLASTIC ENGINE WIRING HARNESS PROTECTOR (82121-05xxx) + 4× PIEZO PLUGS + 2 COVER STUDS */}
      <PartGroup partId="engine_wiring_harness" badgeOffset={[0.05, 4.18, 0.92]}>
        <WireMesh
          geometry={geos.harnessDuct}
          edgeColor="#94a3b8"
          fillColor="#0f172a"
          fillOpacity={0.78}
          selected={selectedPartId === 'engine_wiring_harness'}
          xrayMode={xrayMode}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 2. FIREWALL TWIN ALUMINUM A/C REFRIGERANT LINES + H/L SERVICE PORTS + 88719-33020 PRESSURE SWITCH */}
      <PartGroup partId="ac_lines_service_ports" badgeOffset={[-1.4, 4.02, -2.8]}>
        <WireMesh
          geometry={geos.acFirewallLine1}
          edgeColor="#e2e8f0"
          fillColor="#cbd5e1"
          fillOpacity={0.85}
          selected={selectedPartId === 'ac_lines_service_ports'}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh
          geometry={geos.acFirewallLine2}
          edgeColor="#bae6fd"
          fillColor="#94a3b8"
          fillOpacity={0.85}
          selected={selectedPartId === 'ac_lines_service_ports'}
          clippingPlanes={clippingPlanes}
        />
        <WireMesh geometry={geos.mergedAcClips} edgeColor="#475569" fillColor="#0f172a" fillOpacity={0.86} clippingPlanes={clippingPlanes} />
        {/* Low-Pressure (L) Service Port Cap (Black/Blue) */}
        <WireMesh geometry={geos.acServicePort} position={[-3.78, 3.24, -0.45]} edgeColor="#38bdf8" fillColor="#0284c7" fillOpacity={0.9} selected={selectedPartId === 'ac_lines_service_ports'} clippingPlanes={clippingPlanes} />
        {/* High-Pressure (H) Service Port Cap (Red/Black) */}
        <WireMesh geometry={geos.acServicePort} position={[-3.66, 3.06, 0.65]} edgeColor="#f87171" fillColor="#991b1b" fillOpacity={0.9} selected={selectedPartId === 'ac_lines_service_ports'} clippingPlanes={clippingPlanes} />
        {/* A/C Refrigerant Pressure Sensor (OEM 88719-33020) */}
        <WireMesh geometry={geos.acPressureSensor} position={POS.acPressureSensor} edgeColor="#67e8f9" fillColor="#164e63" fillOpacity={0.88} selected={selectedPartId === 'ac_lines_service_ports'} clippingPlanes={clippingPlanes} />
      </PartGroup>

      {/* 3. ENGINE ROOM RELAY BLOCK NO. 2 + GLOW PLUG RELAY (28610-67010, -X PASSENGER FENDER) */}
      <PartGroup partId="glow_relay_box2" badgeOffset={[POS.relayBoxNo2Glow[0], POS.relayBoxNo2Glow[1] + 0.52, POS.relayBoxNo2Glow[2]]}>
        <WireMesh
          geometry={geos.relayBoxNo2}
          position={POS.relayBoxNo2Glow}
          edgeColor="#94a3b8"
          fillColor="#0f172a"
          fillOpacity={0.78}
          selected={selectedPartId === 'glow_relay_box2'}
          clippingPlanes={clippingPlanes}
        />
        {/* Aluminum-Cased Toyota Glow Plug Relay (28610-67010 / Denso 156700-0671) */}
        <WireMesh
          geometry={geos.glowRelayBody}
          position={[POS.relayBoxNo2Glow[0] + 0.12, POS.relayBoxNo2Glow[1] + 0.18, POS.relayBoxNo2Glow[2] - 0.62]}
          edgeColor="#fde047"
          fillColor="#713f12"
          fillOpacity={0.84}
          selected={selectedPartId === 'glow_relay_box2'}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 4. WINDSHIELD WASHER FLUID RESERVOIR & BLUE FLIP CAP (85315-05xxx, -X FRONT FENDER CORNER) */}
      <PartGroup partId="washer_tank" badgeOffset={[POS.washerTank[0], POS.washerTank[1] + 0.72, POS.washerTank[2]]}>
        <WireMesh
          geometry={geos.washerTank}
          position={POS.washerTank}
          edgeColor="#60a5fa"
          fillColor="#1e3a8a"
          fillOpacity={0.56}
          selected={selectedPartId === 'washer_tank'}
          clippingPlanes={clippingPlanes}
        />
      </PartGroup>

      {/* 5. REAL AVENSIS T25 OPEN-HOOD ENGINE BAY FRAMING (Shown cleanly when Kuzov / AC Body is toggled ON!) */}
      {showWagonBody && (
        <group name="avensis-open-hood-bay-framing">
          {/* Front Upper Plastic Slam-Panel / Radiator Shroud (53295-05xxx, mb_avensis_t25_top_bay_piezo_rail.jpg!) */}
          <WireMesh geometry={geos.slamPanelCenter} position={[0.0, 3.45, 5.18]} edgeColor="#475569" fillColor="#0b0f18" fillOpacity={0.82} xrayMode={xrayMode} clippingPlanes={clippingPlanes} />
          {/* Front Hood Latch Mechanism */}
          <WireMesh geometry={geos.hoodLatchBox} position={[0.0, 3.15, 5.62]} edgeColor="#cbd5e1" fillColor="#334155" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
          {/* Twin Front Disc Horns (High + Low Tone 86510/86520) behind Grille */}
          <WireMesh geometry={geos.discHorn} position={[-1.45, 2.25, 5.42]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.discHorn} position={[1.45, 2.25, 5.42]} edgeColor="#94a3b8" fillColor="#1e293b" fillOpacity={0.88} clippingPlanes={clippingPlanes} />
          {/* Left (+X) & Right (-X) Front MacPherson Strut Tower Top Hats (3 Studs + Center Nut) */}
          <WireMesh geometry={geos.strutTowerHat} position={[5.68, 3.72, -0.55]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
          <WireMesh geometry={geos.strutTowerHat} position={[-5.68, 3.72, -0.55]} edgeColor="#94a3b8" fillColor="#334155" fillOpacity={0.84} clippingPlanes={clippingPlanes} />
        </group>
      )}
    </group>
  );
});
