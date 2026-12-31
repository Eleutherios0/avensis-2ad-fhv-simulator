import React from 'react';
import { AlertTriangle, Car, Disc, Eye, Flame, Focus, Layers, Power, Snowflake, Tag, Thermometer, X } from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { GearSelection } from '../engine/types';
import { PARTS_BY_ID } from '../data/partsManifest';

const GEARS: Array<{ g: GearSelection; lbl: string }> = [
  { g: -1, lbl: 'R' },
  { g: 0, lbl: 'N' },
  { g: 1, lbl: '1' },
  { g: 2, lbl: '2' },
  { g: 3, lbl: '3' },
  { g: 4, lbl: '4' },
  { g: 5, lbl: '5' },
  { g: 6, lbl: '6' },
];

export const ViewportQuickDock: React.FC = () => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const showEngineCover = useSimulatorStore((s) => s.showEngineCover);
  const showChassisFrame = useSimulatorStore((s) => s.showChassisFrame);
  const showLoadVectors = useSimulatorStore((s) => s.showLoadVectors);
  const showRoadSurface = useSimulatorStore((s) => s.showRoadSurface);
  const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);
  const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);

  const setControl = useSimulatorStore((s) => s.setControl);
  const startEngine = useSimulatorStore((s) => s.startEngine);
  const turnIgnitionOff = useSimulatorStore((s) => s.turnIgnitionOff);
  const triggerColdStartDemo = useSimulatorStore((s) => s.triggerColdStartDemo);
  const setThermalViewMode = useSimulatorStore((s) => s.setThermalViewMode);
  const setPartSpreadFactor = useSimulatorStore((s) => s.setPartSpreadFactor);
  const setTeardownProgress = useSimulatorStore((s) => s.setTeardownProgress);
  const setXrayMode = useSimulatorStore((s) => s.setXrayMode);
  const setShow3DBadges = useSimulatorStore((s) => s.setShow3DBadges);
  const setShowGhostWheels = useSimulatorStore((s) => s.setShowGhostWheels);
  const setShowWagonBody = useSimulatorStore((s) => s.setShowWagonBody);
  const setShowEngineCover = useSimulatorStore((s) => s.setShowEngineCover);
  const setShowChassisFrame = useSimulatorStore((s) => s.setShowChassisFrame);
  const setShowLoadVectors = useSimulatorStore((s) => s.setShowLoadVectors);
  const setShowRoadSurface = useSimulatorStore((s) => s.setShowRoadSurface);
  const setIsolatedSubsystem = useSimulatorStore((s) => s.setIsolatedSubsystem);
  const setIsolateSelectedPart = useSimulatorStore((s) => s.setIsolateSelectedPart);

  const hasIsolation = isolatedSubsystem !== null || (isolateSelectedPart && selectedPartId !== null);
  const isolatedLabel =
    isolateSelectedPart && selectedPartId
      ? PARTS_BY_ID[selectedPartId]?.name.split('(')[0].trim() ?? selectedPartId
      : isolatedSubsystem
      ? isolatedSubsystem.replace('_', ' ').toUpperCase()
      : '';

  return (
    <div className="quick-dock-wrap">
      {/* Unmistakable Red Stall / Ignition Banner right over the 3D Viewport! */}
      {telemetry.stalled && (
        <div
          className="isolation-active-pill"
          style={{
            background: 'rgba(127, 29, 29, 0.94)',
            borderColor: '#ef4444',
            color: '#fee2e2',
          }}
        >
          <AlertTriangle size={14} color="#fca5a5" />
          <span>
            <strong>MÜHƏRRİK SÖNDÜ (STALL)!</strong> {telemetry.stallReason}
          </span>
          <button
            className="iso-clear-btn"
            style={{ background: '#16a34a', color: '#fff', borderColor: '#4ade80' }}
            onClick={() => {
              setControl('selectedGear', 0);
              setControl('throttle', 0);
              startEngine();
            }}
          >
            <Power size={11} /> Neytrala At &amp; İşə Sal
          </button>
        </div>
      )}

      {telemetry.ignitionState === 'glow_preheat' && (
        <div
          className="isolation-active-pill"
          style={{
            background: 'rgba(154, 52, 18, 0.94)',
            borderColor: '#fb923c',
            color: '#ffedd5',
          }}
        >
          <Flame size={13} color="#fdba74" />
          <span>
            <strong>MƏRHƏLƏ 1/2 — ŞAMLAR QIZIR:</strong> 12V Batareya 4× közərmə şamını{' '}
            <strong>{telemetry.glowPlugTipTempC}°C</strong> qızdırır (Battery Voltage: {telemetry.batteryVoltageV}V)
          </span>
        </div>
      )}

      {telemetry.crankingActive && (
        <div
          className="isolation-active-pill"
          style={{
            background: 'rgba(120, 53, 15, 0.94)',
            borderColor: '#f59e0b',
            color: '#fef3c7',
          }}
        >
          <Power size={13} color="#fbbf24" />
          <span>
            <strong>MƏRHƏLƏ 2/2 — STARTER BENDİX → NAZİMÇARX:</strong> {telemetry.rpm} RPM ({telemetry.starterCurrentA}A) • Fuel Press:{' '}
            {(telemetry.actualRailPressureMpa * 1000).toFixed(0)} kPa ({telemetry.actualRailPressureMpa} MPa) • Sıxılma ~580°C
          </span>
        </div>
      )}

      {thermalViewMode && (
        <div
          className="isolation-active-pill"
          style={{
            background: 'rgba(15, 23, 42, 0.93)',
            borderColor: '#fb923c',
            color: '#f8fafc',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <Thermometer size={13} color="#fb923c" />
          <span style={{ fontWeight: 800, fontSize: 10.5, color: '#fed7aa' }}>3D İSTİLİK ŞKALASI:</span>
          <div
            style={{
              width: 155,
              height: 10,
              borderRadius: 999,
              background:
                'linear-gradient(90deg, #1d4ed8 0%, #06b6d4 18%, #10b981 34%, #84cc16 48%, #eab308 60%, #f97316 74%, #ef4444 88%, #fef08a 100%)',
              border: '1px solid rgba(255,255,255,0.28)',
            }}
          />
          <span style={{ fontSize: 10, color: '#cbd5e1' }}>
            20°C Göy → 65°C Yaşıl → 88°C Sarı → 250°C Narıncı → 550°C+ Qırmızı → 950°C Közərmə
          </span>
          <span style={{ fontSize: 10, color: '#7dd3fc', fontWeight: 700 }}>
            | Blok {telemetry.coolantTempC.toFixed(0)}°C • Rad {telemetry.radiatorTempC.toFixed(0)}°C • Egzoz {telemetry.exhaustTempB1S1C.toFixed(0)}°C
          </span>
        </div>
      )}

      {hasIsolation && (
        <div className="isolation-active-pill">
          <Focus size={12} />
          <span>Tək göstərilir: <strong>{isolatedLabel}</strong></span>
          <button
            className="iso-clear-btn"
            onClick={() => {
              setIsolatedSubsystem(null);
              setIsolateSelectedPart(false);
            }}
          >
            Hamısını Göstər <X size={11} />
          </button>
        </div>
      )}

      <div className="quick-dock-bar">
        {/* 0. Quick Engine Start / Stop + 20°C Cold Start Demo Toggle */}
        <div className="dock-group">
          <button
            className={`dock-toggle ${telemetry.ignitionState === 'running' ? 'on' : ''}`}
            style={{
              borderColor: telemetry.stalled
                ? '#ef4444'
                : telemetry.ignitionState === 'glow_preheat'
                ? '#fb923c'
                : telemetry.ignitionState === 'running'
                ? '#22c55e'
                : '#f59e0b',
              color: telemetry.stalled
                ? '#fca5a5'
                : telemetry.ignitionState === 'glow_preheat'
                ? '#fed7aa'
                : telemetry.ignitionState === 'running'
                ? '#86efac'
                : '#fde68a',
            }}
            onClick={() => (telemetry.ignitionState === 'running' ? turnIgnitionOff() : startEngine())}
            title="Mühərriki İşə Sal (START) və ya Söndür (OFF)"
          >
            <Power size={12} />
            <span>
              {telemetry.ignitionState === 'glow_preheat'
                ? 'Şamlar...'
                : telemetry.crankingActive
                ? 'Starter...'
                : telemetry.ignitionState === 'running'
                ? 'Söndür'
                : 'İşə Sal'}
            </span>
          </button>
          <button
            className="dock-toggle"
            style={{ borderColor: '#38bdf8', color: '#bae6fd' }}
            onClick={() => triggerColdStartDemo()}
            title="20°C Soyuqdan İşə Salma və Qızma Nümayişi (Starter Bendix + Şamlar + Termostat 82°C)"
          >
            <Snowflake size={12} />
            <span className="hide-xs">20°C Start</span>
          </button>
        </div>

        {/* 1. EA60 6-Speed Gear Shifter + Live Road Speed + Ghost Wheels Toggle */}
        <div className="dock-group">
          <span className="dock-lbl">EA60 Qutu:</span>
          <div className="gear-strip">
            {GEARS.map(({ g, lbl }) => (
              <button
                key={lbl}
                className={`gear-btn ${controls.selectedGear === g ? (g === -1 ? 'active-rev' : 'active') : ''}`}
                onClick={() => setControl('selectedGear', g)}
                title={`EA60 Ötürmə: ${lbl}`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <span className="speed-readout">{telemetry.vehicleSpeedKmh.toFixed(0)} km/h</span>
          <button
            className={`dock-toggle ${showGhostWheels ? 'on' : ''}`}
            onClick={() => setShowGhostWheels(!showGhostWheels)}
            title="Şəffaf Ön və Arxa Təkərləri Göstər / Gizlət"
          >
            <Disc size={12} />
            <span className="hide-xs">Təkərlər</span>
          </button>
          <button
            className={`dock-toggle ${showWagonBody ? 'on' : ''}`}
            onClick={() => setShowWagonBody(!showWagonBody)}
            title="2007 Avensis T25 Wagon Gövdəsini (Kapot Açıq) Göstər / Gizlət"
          >
            <Car size={12} />
            <span className="hide-xs">Kuzov</span>
          </button>
          <button
            className={`dock-toggle ${showEngineCover ? 'on' : ''}`}
            onClick={() => setShowEngineCover(!showEngineCover)}
            title="TOYOTA D-CAT Üst Plastik Mühərrik Qapağını (12601-26010) Tax / Çıxar"
          >
            <span>D-CAT Qapaq</span>
          </button>
          <button
            className={`dock-toggle ${showChassisFrame ? 'on' : ''}`}
            onClick={() => setShowChassisFrame(!showChassisFrame)}
            title="Əsas Monokok Şassi Karkasını (Lonjeronlar, Stakanlar, Döşəmə, Poroqlar) Göstər / Gizlət"
          >
            <span>Şassi</span>
          </button>
          <button
            className={`dock-toggle ${showRoadSurface ? 'on' : ''}`}
            onClick={() => setShowRoadSurface(!showRoadSurface)}
            title="Asfalt Yolu və Yoxuş/Eniş Meylini Göstər / Gizlət"
          >
            <span>Yol</span>
          </button>
          <button
            className={`dock-toggle ${showLoadVectors ? 'on' : ''}`}
            onClick={() => setShowLoadVectors(!showLoadVectors)}
            title="4-Təkərli Çəki Paylanması və FWD Çəkmə Oxlarını Göstər / Gizlət"
          >
            <span>Yük Oxları</span>
          </button>
        </div>

        {/* 2. Easy Part Separation Slider ("Parçaları Ayır") + Visual Clarity Toggles */}
        <div className="dock-group dock-spread-group">
          <Layers size={12} className="text-cyan" />
          <span className="dock-lbl">Parçaları Ayır:</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={partSpreadFactor}
            onChange={(e) => setPartSpreadFactor(parseFloat(e.target.value))}
            className="dock-slider"
          />
          <span className="mono-val" style={{ minWidth: 32, fontSize: 10.5 }}>
            {Math.round(partSpreadFactor * 100)}%
          </span>
          {partSpreadFactor > 0.01 && (
            <button
              className="dock-toggle"
              onClick={() => {
                setPartSpreadFactor(0);
                setTeardownProgress(0);
              }}
              title="Bütün parçaları yerinə yığ (0%)"
            >
              Yığ
            </button>
          )}
          <button
            className={`dock-toggle ${thermalViewMode ? 'on' : ''}`}
            style={thermalViewMode ? { borderColor: '#fb923c', color: '#fed7aa', background: 'rgba(234, 88, 12, 0.28)' } : undefined}
            onClick={() => setThermalViewMode(!thermalViewMode)}
            title="3D FLIR İstilik Rəngləri (T): Mühərrikin soyuqdan qızmasını rənglərlə göstər"
          >
            <Thermometer size={12} />
            <span className="hide-xs">İstilik</span>
          </button>
          <button
            className={`dock-toggle ${xrayMode ? 'on' : ''}`}
            onClick={() => setXrayMode(!xrayMode)}
            title="Şəffaf X-Ray Rejimi (X)"
          >
            <Eye size={12} />
            <span className="hide-xs">Şəffaf</span>
          </button>
          <button
            className={`dock-toggle ${show3DBadges ? 'on' : ''}`}
            onClick={() => setShow3DBadges(!show3DBadges)}
            title="Bütün 3D Yazıları və Etiketləri Göstər / Gizlət"
          >
            <Tag size={12} />
            <span>Yazılar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
