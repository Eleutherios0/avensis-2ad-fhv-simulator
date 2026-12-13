import React from 'react';
import { Microscope, Wrench, X, CheckCircle2, AlertTriangle, Camera } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import { PARTS_BY_ID } from '../data/partsManifest';

function getRecommendedCameraForPart(partId: string, subsystem: string): string {
  if (partId === 'alternator' || partId === 'battery_bus' || partId === 'ecu_edu_auxiliaries') return 'charging';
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
  const setActiveMicroCutaway = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);

  if (!selectedPartId) return null;
  const part = PARTS_BY_ID[selectedPartId];
  if (!part) return null;

  const getLiveReading = (): string => {
    switch (part.id) {
      case 'alternator':
      case 'battery_bus':
        return `Battery Bus: ${telemetry.batteryVoltageV.toFixed(2)} V (Spec 13.8–14.4 V running)`;
      case 'dpf_diff_pressure_sensor':
      case 'dpf_pipe_no1':
      case 'dpf_pipe_no2':
        return `Live ΔP: ${telemetry.dpfDiffPressureKpa >= 0 ? '+' : ''}${telemetry.dpfDiffPressureKpa.toFixed(2)} kPa | Up ${telemetry.dpfUpstreamKpa.toFixed(1)} / Down ${telemetry.dpfDownstreamKpa.toFixed(1)} kPa`;
      case 'egt_b1s1':
      case 'egt_b1s2':
      case 'dpnr_catalyst':
        return `B1S1: ${telemetry.exhaustTempB1S1C.toFixed(1)}°C → B1S2: ${telemetry.exhaustTempB1S2C.toFixed(1)}°C | Status: ${telemetry.dpfPmBlockStatus}`;
      case 'fifth_injector':
        return `Exhaust Fuel Addition FB: ${telemetry.exhaustFuelAdditionFb.toFixed(2)} (TSB OK < 1.4) | Dosing: ${telemetry.fifthInjectorDosing ? 'ACTIVE' : 'OFF'}`;
      case 'egr_valve':
      case 'egr_cooler':
        return `Target EGR: ${telemetry.targetEgrPct.toFixed(1)}% | Lift Sensor: ${telemetry.egrLiftSensorVoltPct.toFixed(1)}% | Actual Flow: ${telemetry.actualEgrFlowPct.toFixed(1)}%`;
      case 'diesel_throttle':
      case 'intake_manifold':
        return `Throttle Closed: ${telemetry.actualThrottlePct.toFixed(1)}% | MAP: ${telemetry.mapKpa.toFixed(1)} kPa | MAF: ${telemetry.mafGs.toFixed(2)} g/s`;
      case 'maf_sensor':
      case 'airbox_filter':
        return `MAF: ${telemetry.mafGs.toFixed(2)} g/s | MAP: ${telemetry.mapKpa.toFixed(1)} kPa`;
      case 'vnt_turbo':
      case 'intercooler':
        return `VNT Command: ${telemetry.vntVanePct.toFixed(0)}% | MAP: ${telemetry.mapKpa.toFixed(1)} kPa | MAF: ${telemetry.mafGs.toFixed(1)} g/s`;
      case 'piezo_injectors':
        return `Trims: ${telemetry.injectorCorrections.map((v, i) => `#${i + 1} ${v >= 0 ? '+' : ''}${v.toFixed(1)}`).join(' | ')} mm³/st`;
      case 'hp_pump_scv':
      case 'common_rail':
      case 'fuel_filter':
      case 'fuel_tank_lines':
        return `Rail: ${telemetry.actualRailPressureMpa.toFixed(1)} / ${telemetry.targetRailPressureMpa.toFixed(1)} MPa | SCV: ${telemetry.targetScvCurrentMa} mA`;
      case 'radiator_fans':
      case 'coolant_pump_thermostat':
        return `Coolant (ECT): ${telemetry.coolantTempC.toFixed(0)}°C (Spec 86–92°C) | Fans: ${telemetry.coolantTempC >= 85 ? 'HIGH' : 'LOW'}`;
      case 'lubrication_system':
        return `Oil Temp Est: ${(telemetry.coolantTempC + 6).toFixed(0)}°C | Spec: ACEA C2 Low-SAPS 5W-30 (5.9 L)`;
      case 'exhaust_tailpipe':
        return `Outlet B1S2: ${telemetry.exhaustTempB1S2C.toFixed(0)}°C | Downpipe Backpressure: +${telemetry.dpfDownstreamKpa.toFixed(2)} kPa`;
      case 'gearbox_transaxle':
      case 'ecu_edu_auxiliaries':
        return `RPM: ${telemetry.rpm} | Battery Bus: ${telemetry.batteryVoltageV.toFixed(1)}V | DTCs: ${telemetry.activeDtcs.length}`;
      default:
        return `Engine Speed: ${telemetry.rpm} RPM | Coolant: ${telemetry.coolantTempC.toFixed(0)}°C | Crank: ${telemetry.crankAngleDeg.toFixed(0)}°`;
    }
  };

  return (
    <div className="inspector-card">
      <div className="inspector-header">
        <div>
          <div className="inspector-meta">
            <span className="tag-chip tag-neutral">TEARDOWN STEP #{part.teardownOrder}</span>
            <span className="tag-chip tag-info">{part.subsystem.replace('_', ' ').toUpperCase()}</span>
            {realCaseMode && part.realCaseStatus === 'healthy' && (
              <span className="tag-chip tag-ok">
                <CheckCircle2 size={11} /> VERIFIED HEALTHY
              </span>
            )}
            {realCaseMode && part.realCaseStatus === 'fault' && (
              <span className="tag-chip tag-danger">
                <AlertTriangle size={11} /> ACTIVE REAL FAULT
              </span>
            )}
          </div>
          <h4 className="inspector-title">{part.name}</h4>
        </div>
        <button className="icon-btn" onClick={() => setSelectedPartId(null)} aria-label="Close inspector">
          <X size={14} />
        </button>
      </div>

      <div className="inspector-live">{getLiveReading()}</div>

      <p className="inspector-desc">{part.functionSummary}</p>

      {realCaseMode && part.realCaseNote && (
        <div className={`real-case-callout ${part.realCaseStatus === 'healthy' ? 'callout-ok' : 'callout-fault'}`}>
          <strong>My Avensis Finding:</strong> {part.realCaseNote}
        </div>
      )}

      <div className="inspector-section">
        <div className="section-mini-label">Common Fault Symptoms</div>
        <ul className="mini-list">
          {part.faultSymptoms.map((s, idx) => (
            <li key={idx}>{s}</li>
          ))}
        </ul>
      </div>

      <div className="inspector-section">
        <div className="section-mini-label">
          <Wrench size={11} /> Repair & Verification Guidance
        </div>
        <p className="inspector-repair">{part.repairGuidance}</p>
      </div>

      <div className="flagship-subrow">
        <button
          className="btn-mini"
          onClick={() => requestCameraPreset(getRecommendedCameraForPart(part.id, part.subsystem))}
        >
          <Camera size={12} /> Focus Camera
        </button>
        {part.microCutaway ? (
          <button
            className="btn-primary"
            onClick={() => setActiveMicroCutaway(part.microCutaway!)}
          >
            <Microscope size={13} /> Micro-Cutaway
          </button>
        ) : (
          <button className="btn-mini" onClick={() => setSelectedPartId(null)}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
};
