import React, { useEffect, useState } from 'react';
import {
  Microscope,
  Wrench,
  X,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Focus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { PARTS_BY_ID } from '../data/partsManifest';

function getRecommendedCameraForPart(partId: string, subsystem: string): string {
  if (partId === 'alternator' || partId === 'battery_bus' || partId === 'ecu_edu_auxiliaries') return 'charging';
  if (partId === 'gearbox_transaxle' || partId === 'front_wheels_axles') return 'gearbox_wheels';
  if (partId === 'front_suspension_subframe' || partId === 'steering_system') return 'suspension_front';
  if (partId === 'rear_suspension_wheels') return 'rear_axle';
  if (partId === 'hydraulic_brake_system') return 'underbody';
  if (
    partId.startsWith('dpf_') ||
    partId.startsWith('egt_') ||
    partId === 'dpnr_catalyst' ||
    partId === 'fifth_injector'
  ) {
    return 'dpnr_diff';
  }
  if (partId === 'engine_block' || partId === 'rotating_assembly' || partId === 'camshafts_valves' || partId === 'cylinder_head') {
    return 'cylinders';
  }
  if (subsystem === 'fuel') return 'fuel_piezo';
  if (subsystem === 'cooling') return 'cooling';
  if (subsystem === 'intake_turbo' || partId.startsWith('egr_')) return 'intake_egr';
  return 'overview';
}

export const PartInspectorCard: React.FC = () => {
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
  const setIsolateSelectedPart = useSimulatorStore((s) => s.setIsolateSelectedPart);
  const setActiveMicroCutaway = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const [minimized, setMinimized] = useState(false);

  // Automatically restore full view when picking a new part
  useEffect(() => {
    setMinimized(false);
  }, [selectedPartId]);

  if (!selectedPartId) return null;
  const part = PARTS_BY_ID[selectedPartId];
  if (!part) return null;

  const getLiveReading = (): string => {
    switch (part.id) {
      case 'alternator':
      case 'battery_bus':
        return `Bus: ${telemetry.batteryVoltageV.toFixed(2)}V (RLO Tgt ${telemetry.rloTargetVoltageV.toFixed(1)}V) | ALT Duty: ${telemetry.alternatorDutyPct}% | IB: ${telemetry.batteryCurrentIbA >= 0 ? '+' : ''}${telemetry.batteryCurrentIbA}A`;
      case 'dpf_diff_pressure_sensor':
      case 'dpf_pipe_no1':
      case 'dpf_pipe_no2':
        return `ΔP: ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa (${telemetry.dpfDiffSensorVoltV.toFixed(2)}V) | Up ${telemetry.dpfUpstreamKpa.toFixed(1)} / Down ${telemetry.dpfDownstreamKpa.toFixed(1)} kPa`;
      case 'egt_b1s1':
      case 'egt_b1s2':
      case 'dpnr_catalyst':
        return `B1S1: ${telemetry.exhaustTempB1S1C.toFixed(1)}°C → B1S2: ${telemetry.exhaustTempB1S2C.toFixed(1)}°C | ${telemetry.dpfPmBlockStatus}${telemetry.noxRichSpikeActive ? ' • NOx Spike!' : ''}`;
      case 'fifth_injector':
        return `FB: ${telemetry.exhaustFuelAdditionFb.toFixed(2)} (<1.4 OK) | Dosing: ${telemetry.fifthInjectorDosing ? (telemetry.noxRichSpikeActive ? 'NOx SPIKE' : 'REGEN') : 'OFF'}`;
      case 'egr_valve':
      case 'egr_cooler':
        return `EGR Cmd: ${telemetry.targetEgrPct.toFixed(1)}% | Actual Flow: ${telemetry.actualEgrFlowPct.toFixed(1)}% | Idle MAF: ${telemetry.mafGs.toFixed(1)} g/s (Spec 2.8–5.2)`;
      case 'diesel_throttle':
      case 'intake_manifold':
        return `Throttle Closed: ${telemetry.actualThrottlePct.toFixed(1)}% | MAP: ${telemetry.mapKpa.toFixed(1)} kPa | MAF: ${telemetry.mafGs.toFixed(2)} g/s`;
      case 'maf_sensor':
      case 'airbox_filter':
        return `MAF: ${telemetry.mafGs.toFixed(2)} g/s | MAP: ${telemetry.mapKpa.toFixed(1)} kPa`;
      case 'vnt_turbo':
      case 'intercooler':
        return `VNT Cmd: ${telemetry.vntVanePct.toFixed(0)}% (E-VRV ${telemetry.vntVacuumKpa} kPa) | MAP: ${telemetry.mapKpa.toFixed(1)} kPa`;
      case 'piezo_injectors':
        return `Trims: ${telemetry.injectorCorrections.map((v, i) => `#${i + 1} ${v >= 0 ? '+' : ''}${v.toFixed(1)}`).join(' | ')} | IDLO Quiet: ${telemetry.piezoQuietIdleIdloActive ? 'ON (4.8V)' : 'OFF'}`;
      case 'hp_pump_scv':
      case 'common_rail':
      case 'fuel_filter':
      case 'fuel_tank_lines':
        return `Rail: ${telemetry.actualRailPressureMpa.toFixed(1)} / ${telemetry.targetRailPressureMpa.toFixed(1)} MPa | SCV: ${telemetry.targetScvCurrentMa} mA`;
      case 'radiator_fans':
      case 'coolant_pump_thermostat':
        return `Coolant (ECT): ${telemetry.coolantTempC.toFixed(0)}°C (Open 80–84°C) | Fans: ${telemetry.coolantTempC >= 85 ? 'HIGH' : 'LOW'}`;
      case 'lubrication_system':
        return `Oil Temp Est: ${(telemetry.coolantTempC + 6).toFixed(0)}°C | Spec: Low-SAPS ACEA C2 5W-30 (5.9 L)`;
      case 'gearbox_transaxle':
      case 'front_wheels_axles':
        return `EA60 [${telemetry.gearLabel}] (Val #${telemetry.activeOutputShaft || '-'}, Nisbət ${telemetry.gearOverallRatio || '-'}) | Mühərrik ${telemetry.engineTorqueNm} Nm → Təkər ${telemetry.wheelTorqueNm ?? 0} Nm | ${telemetry.vehicleSpeedKmh.toFixed(0)} km/h`;
      case 'front_suspension_subframe':
        return `Ön Ox Yükü: ${Math.round(telemetry.frontAxleLoadKg ?? 930)} kg (${(telemetry.frontWeightPct ?? 61).toFixed(1)}%) | Sıxılma: ${(telemetry.frontSuspCompMm ?? 0) >= 0 ? '+' : ''}${(telemetry.frontSuspCompMm ?? 0).toFixed(1)} mm | MacPherson`;
      case 'rear_suspension_wheels':
        return `Arxa Ox Yükü: ${Math.round(telemetry.rearAxleLoadKg ?? 595)} kg (${(telemetry.rearWeightPct ?? 39).toFixed(1)}%) | Sıxılma: ${(telemetry.rearSuspCompMm ?? 0) >= 0 ? '+' : ''}${(telemetry.rearSuspCompMm ?? 0).toFixed(1)} mm | Double-Wishbone FWD`;
      case 'steering_system':
        return `Hidravlik Rack & Pinion (PAS) • Ön İz: 1,516 mm • Təkər Sürəti: ${telemetry.vehicleSpeedKmh.toFixed(0)} km/h`;
      case 'hydraulic_brake_system':
        return `Disk Temp: ${telemetry.brakeRotorTempC}°C | Ön 295mm Ventilyasiyalı (~70% yük) • Arxa 280mm + Drum-in-Hat`;
      case 'exhaust_tailpipe':
        return `Outlet B1S2: ${telemetry.exhaustTempB1S2C.toFixed(0)}°C | Backpressure: +${telemetry.dpfDownstreamKpa.toFixed(2)} kPa`;
      default:
        return `Engine: ${telemetry.rpm} RPM | Speed: ${telemetry.vehicleSpeedKmh.toFixed(0)} km/h | Bus: ${telemetry.batteryVoltageV.toFixed(1)}V`;
    }
  };

  return (
    <div
      className={`inspector-card ${minimized ? 'is-minimized' : ''}`}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* ALWAYS-VISIBLE NON-SCROLLING HEADER WITH LARGE CLOSE & MINIMIZE BUTTONS */}
      <div className="inspector-header">
        <div className="inspector-header-left">
          {!minimized && (
            <div className="inspector-meta">
              <span className="tag-chip tag-neutral">ADDIM #{part.teardownOrder}</span>
              <span className="tag-chip tag-info">{part.subsystem.replace('_', ' ').toUpperCase()}</span>
              {realCaseMode && part.realCaseStatus === 'healthy' && (
                <span className="tag-chip tag-ok">
                  <CheckCircle2 size={11} /> SAĞLAM
                </span>
              )}
              {realCaseMode && part.realCaseStatus === 'fault' && (
                <span className="tag-chip tag-danger">
                  <AlertTriangle size={11} /> REAL NASAZLIQ
                </span>
              )}
            </div>
          )}
          <h4 className="inspector-title">{part.name}</h4>
        </div>

        <div className="inspector-header-btns">
          <button
            type="button"
            className="inspector-min-btn"
            onClick={(e) => {
              e.stopPropagation();
              setMinimized((m) => !m);
            }}
            title={minimized ? 'Açıqlamanı Genişləndir' : 'Kiçilt (3D-yə rahat bax)'}
            aria-label={minimized ? 'Expand inspector' : 'Minimize inspector'}
          >
            {minimized ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          <button
            type="button"
            className="inspector-close-btn"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPartId(null);
            }}
            title="Açıqlamanı Bağla (ESC)"
            aria-label="Close inspector"
          >
            <X size={15} />
            <span>Bağla</span>
          </button>
        </div>
      </div>

      {minimized ? (
        <div className="inspector-live inspector-live-compact">{getLiveReading()}</div>
      ) : (
        <div className="inspector-scroll-body">
          <div className="inspector-live">{getLiveReading()}</div>

          <div className="inspector-actions-top">
            <button
              type="button"
              className={`btn-mini ${isolateSelectedPart ? 'active-cyan' : ''}`}
              onClick={() => setIsolateSelectedPart(!isolateSelectedPart)}
              title="Digər bütün hissələri şəffaf kölgəyə çevirib yalnız bu parçanı göstər"
            >
              <Focus size={12} /> {isolateSelectedPart ? 'Hamısını Göstər' : 'Tək Göstər'}
            </button>
            <button
              type="button"
              className="btn-mini"
              onClick={() => requestCameraPreset(getRecommendedCameraForPart(part.id, part.subsystem))}
            >
              <Camera size={12} /> Yaxınlaş
            </button>
            {part.microCutaway && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => setActiveMicroCutaway(part.microCutaway!)}
              >
                <Microscope size={13} /> Kəsik
              </button>
            )}
          </div>

          <p className="inspector-desc">{part.functionSummary}</p>

          {realCaseMode && part.realCaseNote && (
            <div className={`real-case-callout ${part.realCaseStatus === 'healthy' ? 'callout-ok' : 'callout-fault'}`}>
              <strong>My Avensis Tapıntısı:</strong> {part.realCaseNote}
            </div>
          )}

          <div className="inspector-section">
            <div className="section-mini-label">Tipik Nasazlıq Əlamətləri</div>
            <ul className="mini-list">
              {part.faultSymptoms.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="inspector-section">
            <div className="section-mini-label">
              <Wrench size={11} /> Zavod &amp; Usta Təmir Təlimatı
            </div>
            <p className="inspector-repair">{part.repairGuidance}</p>
          </div>
        </div>
      )}
    </div>
  );
};
