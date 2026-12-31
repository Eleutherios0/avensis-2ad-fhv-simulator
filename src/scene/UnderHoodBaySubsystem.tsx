import React from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { POS } from '../data/dimensions';

interface UnderHoodBaySubsystemProps {
  clippingPlanes: THREE.Plane[];
}

/**
 * Interactive Photo-Verified 3D Under-Hood Component Callout Overlay (24 Key + Fine OEM Landmarks).
 * All physical 1:1 high-poly CAD geometry (J2 harness, A/C lines, Relay Box 2, Washer Tank,
 * Thin Top Steel Pipes, Valeo Oil Cooler, Hydraulic Belt Tensioner, ABS/Brake Lines, Open-Hood Framing)
 * is now rendered by <UnderHoodStudioCadAssembly> from our 4 Blender 5.3.1 Studio PBR GLB bundles!
 */
const UnderHoodCalloutPins: React.FC = () => {
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);

  const pins: Array<{ partId: string; pos: [number, number, number]; label: string; color: string }> = [
    { partId: 'hp_injector_lines_clamps', pos: [-0.35, 4.28, 0.45], label: '5× 6mm Polad Borular & P-Klamlar', color: '#e2e8f0' },
    { partId: 'injector_return_rail', pos: [0.45, 4.26, -0.18], label: '4.5mm Obratka Magistralı (23760)', color: '#a3e635' },
    { partId: 'top_vacuum_hardlines', pos: [0.15, 4.18, -0.68], label: 'Qoşa 4mm Polad Vakuum Xətti', color: '#7dd3fc' },
    { partId: 'front_egr_pipe_bellows', pos: [0.42, 3.62, 1.62], label: 'Ön Büzməli EGR Borusu (25611)', color: '#f8fafc' },
    { partId: 'egr_valve', pos: [POS.egrValve[0], POS.egrValve[1] + 0.58, POS.egrValve[2] + 0.15], label: 'EGR Klapanı (25620-26090)', color: '#c084fc' },
    { partId: 'internal_head_egr_passage', pos: [1.85, 3.22, 0.78], label: 'Başlıq Daxili +X EGR Kanalı', color: '#f472b6' },
    { partId: 'diesel_throttle', pos: [POS.dieselThrottle[0] - 0.15, POS.dieselThrottle[1] - 0.25, POS.dieselThrottle[2] + 0.25], label: 'Şaquli Dizel Drosseli (26100)', color: '#fbbf24' },
    { partId: 'valeo_oil_cooler', pos: [POS.valeoOilCooler[0], POS.valeoOilCooler[1] + 0.45, POS.valeoOilCooler[2] + 0.28], label: 'Valeo Yağ Soyuducusu (15710)', color: '#facc15' },
    { partId: 'map_sensor_filter', pos: [POS.mapSensor[0] - 0.15, POS.mapSensor[1] + 0.42, POS.mapSensor[2] + 0.1], label: 'MAP + Ağ Filtr (90917-11036)', color: '#38bdf8' },
    { partId: 'engine_wiring_harness', pos: [-0.35, 4.02, 0.96], label: 'J2 Kabel Kanalı & 4× Piezo Fiş', color: '#94a3b8' },
    { partId: 'hp_pump_scv', pos: [POS.hpPumpScv[0] + 0.25, POS.hpPumpScv[1] + 0.62, POS.hpPumpScv[2]], label: 'HP3 Nasos & SCV (22100)', color: '#22c55e' },
    { partId: 'fuel_filter', pos: [POS.fuelFilter[0], POS.fuelFilter[1] + 0.78, POS.fuelFilter[2]], label: '4-Şlanqlı Yanacaq Filtri', color: '#4ade80' },
    { partId: 'airbox_filter', pos: [POS.airbox[0], POS.airbox[1] + 0.78, POS.airbox[2]], label: 'Hava Qutusu & MAF', color: '#38bdf8' },
    { partId: 'battery_bus', pos: [POS.battery[0], POS.battery[1] + 0.88, POS.battery[2]], label: '75Ah Akkumulyator + B31', color: '#fde047' },
    { partId: 'fuse_box_no1', pos: [POS.fuseRelayBox[0], POS.fuseRelayBox[1] + 0.68, POS.fuseRelayBox[2]], label: 'Fuse Box №1 (EFI/EDU/ALT)', color: '#38bdf8' },
    { partId: 'edu_piezo_driver', pos: [POS.eduModule[0], POS.eduModule[1] + 0.68, POS.eduModule[2]], label: '150V EDU Piezo Sürücü (89871)', color: '#cbd5e1' },
    { partId: 'glow_relay_box2', pos: [POS.relayBoxNo2Glow[0], POS.relayBoxNo2Glow[1] + 0.58, POS.relayBoxNo2Glow[2]], label: 'Relay Box №2 & Şam Relesi', color: '#fbbf24' },
    { partId: 'evrv_vacuum_solenoid', pos: [POS.evrvTurboSolenoid[0], POS.evrvTurboSolenoid[1] + 0.45, POS.evrvTurboSolenoid[2]], label: 'E-VRV & ECBV + Vakuum Çəni', color: '#fb923c' },
    { partId: 'belt_hydraulic_tensioner', pos: [-2.65, 1.82, 0.75], label: '6PK Hidravlik Tarımlayıcı (16620)', color: '#cbd5e1' },
    { partId: 'ac_lines_service_ports', pos: [-1.45, 4.15, -2.82], label: 'Kondisioner Boruları (H/L) & Sensor', color: '#67e8f9' },
    { partId: 'abs_vsc_modulator_lines', pos: [POS.absHydraulicBlock[0], POS.absHydraulicBlock[1] + 0.68, POS.absHydraulicBlock[2]], label: 'Advics ABS/VSC & 6× Əyləc Borusu', color: '#f87171' },
    { partId: 'brake_master_reservoir', pos: [POS.brakeFluidReservoir[0], POS.brakeFluidReservoir[1] + 0.52, POS.brakeFluidReservoir[2]], label: 'Əyləc Çəni & Vakuum Gücləndirici', color: '#f87171' },
    { partId: 'coolant_expansion_tank', pos: [POS.coolantTank[0], POS.coolantTank[1] + 0.68, POS.coolantTank[2]], label: 'SLLC Antifriz Çəni (108 kPa)', color: '#fb7185' },
    { partId: 'pas_fluid_reservoir', pos: [POS.pasReservoir[0], POS.pasReservoir[1] + 0.58, POS.pasReservoir[2]], label: 'HPS Sükan Yağ Çəni & Çubuq', color: '#facc15' },
    { partId: 'washer_tank', pos: [POS.washerTank[0], POS.washerTank[1] + 0.78, POS.washerTank[2]], label: 'Şüşə Yuyan Çən (Mavi Qapaq)', color: '#60a5fa' },
    { partId: 'fifth_injector', pos: [POS.fifthInjector[0] + 0.35, POS.fifthInjector[1] + 0.62, POS.fifthInjector[2] - 0.15], label: '5-ci Egzoz Forsunkası (1 MPa)', color: '#4ade80' },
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

export const UnderHoodBaySubsystem: React.FC<UnderHoodBaySubsystemProps> = React.memo(() => {
  const showMech = useSimulatorStore((s) => s.visibleSubsystems.mechanical);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const activeMicroCutaway = useSimulatorStore((s) => s.activeMicroCutaway);

  if (!showMech) return null;

  return (
    <group name="avensis-t25-underhood-bay-pins">
      {show3DBadges && !activeMicroCutaway && <UnderHoodCalloutPins />}
    </group>
  );
});
