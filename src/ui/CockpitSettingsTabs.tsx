import React from 'react';
import {
  Activity,
  Camera,
  Car,
  Clock,
  CloudRain,
  Disc,
  Eye,
  Flame,
  FlaskConical,
  Focus,
  Fuel,
  Gauge,
  Layers,
  Microscope,
  Monitor,
  Pause,
  Play,
  Power,
  RotateCcw,
  Scissors,
  Search,
  ShieldAlert,
  Sliders,
  Smartphone,
  Snowflake,
  StepBack,
  StepForward,
  Stethoscope,
  Sun,
  Tag,
  Thermometer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useSimulatorStore } from '../store/useSimulatorStore';
import type { CutawayAxis } from '../store/useSimulatorStore';
import { engineAudio } from '../engine/engineAudio';
import { CAMERA_PRESETS } from '../data/dimensions';
import { computeEngineKinematics } from '../engine/kinematics';
import { PARTS_MANIFEST } from '../data/partsManifest';
import type { MicroCutawayType, SubsystemId } from '../data/partsManifest';
import type { CarPaintId, GameCameraMode } from '../engine/types';
import { TELEPORT_SPOTS } from '../engine/worldTerrain';
import { CAR_PAINT_PALETTE } from '../scene/AvensisWagonBody';

const GAME_CAMERA_ITEMS: Array<{ id: GameCameraMode; label: string }> = [
  { id: 'chase', label: 'Takib (Chase)' },
  { id: 'chase_far', label: 'Uzaq Takib' },
  { id: 'hood', label: 'Kapot Üstü' },
  { id: 'interior', label: 'Salon (1-ci)' },
  { id: 'suspension_fl', label: 'Asqı & Təkər' },
  { id: 'orbit', label: 'Sərbəst 360°' },
];

const PAINT_IDS: CarPaintId[] = ['silver_1e7', 'grey_1g3', 'black_209', 'white_040', 'blue_8s6'];

const SUBSYSTEM_ITEMS: Array<{ id: SubsystemId; label: string; color: string }> = [
  { id: 'mechanical', label: 'Mühərrik Nüvəsi & Şarj', color: '#38bdf8' },
  { id: 'intake_turbo', label: 'Hava, VNT Turbo & İnterkuler', color: '#f59e0b' },
  { id: 'fuel', label: 'HP3 Nasos, Rail & Piezo', color: '#4ade80' },
  { id: 'exhaust_dcat', label: 'EGR, NSR+DPNR, DOC & Egzoz', color: '#f87171' },
  { id: 'drivetrain_aux', label: 'EA60 Qutu, Sükan & Təkərlər', color: '#7dd3fc' },
  { id: 'cooling', label: 'Radiator, Fan & Antifriz', color: '#2dd4bf' },
  { id: 'lubrication', label: 'Karter, Filtr & Yağ Soyuducu', color: '#facc15' },
];

const TIME_PRESETS = [
  { val: 0.02, lbl: '0.02×' },
  { val: 0.08, lbl: '0.08×' },
  { val: 0.25, lbl: '0.25×' },
  { val: 1.0, lbl: '1.0× Real' },
];

const MICRO_CUTAWAYS: Array<{ id: MicroCutawayType; label: string }> = [
  { id: 'suspension_loads', label: 'Asqı & Yük Payı' },
  { id: 'drivetrain_diff', label: 'Diferensial & Aks' },
  { id: 'dpf_diff_sensor', label: 'DPF Sensor & Pipe 1' },
  { id: 'egr_throttle_choke', label: 'EGR 3-Kanal & Drossel' },
  { id: 'alternator_charging', label: 'Denso RLO Şarj' },
  { id: 'piezo_injector', label: 'Denso G2P Piezo' },
  { id: 'vnt_turbo', label: 'IHI VNT Turbo' },
  { id: 'balance_shaft_timing', label: 'Balans M6 / "B"' },
  { id: 'head_gasket_cyl2', label: 'GBC Silindr #2' },
];

interface CockpitViewsTabProps {
  onCloseDrawer: () => void;
}

/**
 * TAB 1 — GÖRÜNÜŞ (All 3D Visibility Toggles, 7 Subsystems + Solo Isolate, 17 Cameras, Teardown, Cutaway & 9 Diagrams)
 */
export const CockpitViewsTab: React.FC<CockpitViewsTabProps> = ({ onCloseDrawer }) => {
  const showWagonBody = useSimulatorStore((s) => s.showWagonBody);
  const showEngineCover = useSimulatorStore((s) => s.showEngineCover);
  const showChassisFrame = useSimulatorStore((s) => s.showChassisFrame);
  const showGhostWheels = useSimulatorStore((s) => s.showGhostWheels);
  const showRoadSurface = useSimulatorStore((s) => s.showRoadSurface);
  const showLoadVectors = useSimulatorStore((s) => s.showLoadVectors);
  const show3DBadges = useSimulatorStore((s) => s.show3DBadges);
  const xrayMode = useSimulatorStore((s) => s.xrayMode);
  const thermalViewMode = useSimulatorStore((s) => s.thermalViewMode);
  const visibleSubsystems = useSimulatorStore((s) => s.visibleSubsystems);
  const isolatedSubsystem = useSimulatorStore((s) => s.isolatedSubsystem);
  const isolateSelectedPart = useSimulatorStore((s) => s.isolateSelectedPart);
  const selectedPartId = useSimulatorStore((s) => s.selectedPartId);
  const partSpreadFactor = useSimulatorStore((s) => s.partSpreadFactor);
  const teardownProgress = useSimulatorStore((s) => s.teardownProgress);
  const autoTeardownDir = useSimulatorStore((s) => s.autoTeardownDir);
  const cameraPresetId = useSimulatorStore((s) => s.cameraPresetId);
  const cutawayAxis = useSimulatorStore((s) => s.cutawayAxis);
  const cutawayOffset = useSimulatorStore((s) => s.cutawayOffset);
  const keyOnEngineOff = useSimulatorStore((s) => s.controls.keyOnEngineOff);
  const hoodOpen = useSimulatorStore((s) => s.controls.hoodOpen);
  const headlightsOn = useSimulatorStore((s) => s.controls.headlightsOn);
  const hazardsOn = useSimulatorStore((s) => s.controls.hazardsOn);
  const worldMode = useSimulatorStore((s) => s.worldMode);
  const timeOfDay = useSimulatorStore((s) => s.timeOfDay);
  const graphicsQuality = useSimulatorStore((s) => s.graphicsQuality);
  const gameCameraMode = useSimulatorStore((s) => s.gameCameraMode);
  const carPaintId = useSimulatorStore((s) => s.carPaintId);

  const setShowWagonBody = useSimulatorStore((s) => s.setShowWagonBody);
  const setShowEngineCover = useSimulatorStore((s) => s.setShowEngineCover);
  const setShowChassisFrame = useSimulatorStore((s) => s.setShowChassisFrame);
  const setShowGhostWheels = useSimulatorStore((s) => s.setShowGhostWheels);
  const setShowRoadSurface = useSimulatorStore((s) => s.setShowRoadSurface);
  const setShowLoadVectors = useSimulatorStore((s) => s.setShowLoadVectors);
  const setShow3DBadges = useSimulatorStore((s) => s.setShow3DBadges);
  const setXrayMode = useSimulatorStore((s) => s.setXrayMode);
  const setThermalViewMode = useSimulatorStore((s) => s.setThermalViewMode);
  const toggleSubsystem = useSimulatorStore((s) => s.toggleSubsystem);
  const setIsolatedSubsystem = useSimulatorStore((s) => s.setIsolatedSubsystem);
  const setIsolateSelectedPart = useSimulatorStore((s) => s.setIsolateSelectedPart);
  const setAllSubsystemsVisible = useSimulatorStore((s) => s.setAllSubsystemsVisible);
  const setSelectedPartId = useSimulatorStore((s) => s.setSelectedPartId);
  const setPartSpreadFactor = useSimulatorStore((s) => s.setPartSpreadFactor);
  const setTeardownProgress = useSimulatorStore((s) => s.setTeardownProgress);
  const setAutoTeardownDir = useSimulatorStore((s) => s.setAutoTeardownDir);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setCutawayAxis = useSimulatorStore((s) => s.setCutawayAxis);
  const setCutawayOffset = useSimulatorStore((s) => s.setCutawayOffset);
  const setControl = useSimulatorStore((s) => s.setControl);
  const setActiveMicroCutaway = useSimulatorStore((s) => s.setActiveMicroCutaway);
  const setWorldMode = useSimulatorStore((s) => s.setWorldMode);
  const setTimeOfDay = useSimulatorStore((s) => s.setTimeOfDay);
  const setGraphicsQuality = useSimulatorStore((s) => s.setGraphicsQuality);
  const setGameCameraMode = useSimulatorStore((s) => s.setGameCameraMode);
  const setCarPaintId = useSimulatorStore((s) => s.setCarPaintId);
  const teleportCar = useSimulatorStore((s) => s.teleportCar);
  const resetCarUpright = useSimulatorStore((s) => s.resetCarUpright);

  return (
    <div className="cockpit-drawer-body">
      {/* 0. AÇIQ XƏRİTƏ (OYUN) vs STEND/LAB + ZONA TELEPORTU + QRAFİKA & BOYA */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Car size={12} /> Rejim, Xəritə &amp; Qrafika (Flagship)
          </span>
          <strong className="mono-val" style={{ color: '#4ade80' }}>
            {worldMode === 'open_world' ? 'AÇIQ XƏRİTƏ' : 'STEND / LAB'}
          </strong>
        </div>

        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${worldMode === 'open_world' ? 'active-cyan' : ''}`}
            onClick={() => setWorldMode('open_world')}
          >
            🗺️ Açıq Xəritə (Oyun)
          </button>
          <button
            className={`btn-mini ${worldMode === 'lab_stand' ? 'active-orange' : ''}`}
            onClick={() => setWorldMode('lab_stand')}
          >
            🔬 Stend / Diaqnostika
          </button>
        </div>

        {worldMode === 'open_world' && (
          <>
            <div className="drawer-card-title" style={{ marginTop: 2, fontSize: 10 }}>
              <span>Sürüş Kameraları (Assetto / BeamNG)</span>
            </div>
            <div className="drawer-cam-grid">
              {GAME_CAMERA_ITEMS.map((c) => (
                <button
                  key={c.id}
                  className={`btn-mini ${gameCameraMode === c.id ? 'active-cyan' : ''}`}
                  onClick={() => setGameCameraMode(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="drawer-card-title" style={{ marginTop: 2, fontSize: 10 }}>
              <span>Poliqon Zonalarına Sürətli Keçid (Teleport)</span>
              <button className="btn-link" style={{ fontSize: 9.5 }} onClick={resetCarUpright}>
                Maşını Düzəlt
              </button>
            </div>
            <div className="drawer-cam-grid">
              {TELEPORT_SPOTS.map((sp) => (
                <button
                  key={sp.id}
                  className="btn-mini"
                  onClick={() => {
                    teleportCar(sp.id);
                    onCloseDrawer();
                  }}
                  title={sp.description}
                >
                  📍 {sp.shortLabel}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="drawer-card-title" style={{ marginTop: 2, fontSize: 10 }}>
          <span>Günün Vaxtı &amp; Qrafika Keyfiyyəti</span>
        </div>
        <div className="snapshot-strip">
          <button className={`snap-btn ${timeOfDay === 'day' ? 'active' : ''}`} onClick={() => setTimeOfDay('day')}>
            ☀️ Gündüz
          </button>
          <button className={`snap-btn ${timeOfDay === 'sunset' ? 'active' : ''}`} onClick={() => setTimeOfDay('sunset')}>
            🌅 Qürub
          </button>
          <button className={`snap-btn ${timeOfDay === 'night' ? 'active' : ''}`} onClick={() => setTimeOfDay('night')}>
            🌙 Gecə
          </button>
        </div>
        <div className="snapshot-strip">
          <button className={`snap-btn ${graphicsQuality === 'ultra' ? 'active' : ''}`} onClick={() => setGraphicsQuality('ultra')}>
            Ultra (2x)
          </button>
          <button className={`snap-btn ${graphicsQuality === 'high' ? 'active' : ''}`} onClick={() => setGraphicsQuality('high')}>
            Yüksək
          </button>
          <button className={`snap-btn ${graphicsQuality === 'performance' ? 'active' : ''}`} onClick={() => setGraphicsQuality('performance')}>
            120 FPS
          </button>
        </div>

        <div className="drawer-card-title" style={{ marginTop: 2, fontSize: 10 }}>
          <span>Avensis T25 Boya Rəngi, Kapot &amp; İşıqlar</span>
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {PAINT_IDS.map((pid) => {
            const p = CAR_PAINT_PALETTE[pid];
            return (
              <button
                key={pid}
                className={`btn-mini ${carPaintId === pid ? 'active-cyan' : ''}`}
                style={{ flex: '1 1 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '4px 5px' }}
                onClick={() => setCarPaintId(pid)}
              >
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: p.body, border: '1px solid #fff', display: 'inline-block' }} />
                <span>{p.label.split(' ')[1]}</span>
              </button>
            );
          })}
        </div>
        <div className="snapshot-strip">
          <button
            className={`snap-btn ${hoodOpen ? 'active' : ''}`}
            onClick={() => setControl('hoodOpen', !hoodOpen)}
          >
            {hoodOpen ? 'Kapot Açıq' : 'Kapot Bağlı'}
          </button>
          <button
            className={`snap-btn ${headlightsOn ? 'active' : ''}`}
            onClick={() => setControl('headlightsOn', !headlightsOn)}
          >
            💡 {headlightsOn ? 'Fara AÇIQ' : 'Faralar (L)'}
          </button>
          <button
            className={`snap-btn ${hazardsOn ? 'active' : ''}`}
            onClick={() => setControl('hazardsOn', !hazardsOn)}
          >
            ⚠️ Qəza İşığı
          </button>
        </div>
      </div>

      {/* 1. GÖVDƏ & SƏHNƏ QATLARI (8 Açıb-Bağlama Düyməsi) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Eye size={12} /> Gövdə &amp; Səhnə Qatları
          </span>
          <button
            className="btn-link"
            style={{ fontSize: 10 }}
            onClick={() => {
              setShowWagonBody(true);
              setShowChassisFrame(true);
              setShowGhostWheels(true);
              setShowRoadSurface(true);
              setShowLoadVectors(true);
              setAllSubsystemsVisible();
              setIsolatedSubsystem(null);
              setIsolateSelectedPart(false);
            }}
          >
            Hamısını Aç
          </button>
        </div>
        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${showWagonBody ? 'active-cyan' : ''}`}
            onClick={() => setShowWagonBody(!showWagonBody)}
          >
            <Car size={12} /> Kuzov (Gövdə)
          </button>
          <button
            className={`btn-mini ${showEngineCover ? 'active-cyan' : ''}`}
            onClick={() => setShowEngineCover(!showEngineCover)}
          >
            Üst Qapaq (D-CAT)
          </button>
          <button
            className={`btn-mini ${showChassisFrame ? 'active-cyan' : ''}`}
            onClick={() => setShowChassisFrame(!showChassisFrame)}
          >
            Şassi &amp; Dam Karkası
          </button>
          <button
            className={`btn-mini ${showGhostWheels ? 'active-cyan' : ''}`}
            onClick={() => setShowGhostWheels(!showGhostWheels)}
          >
            <Disc size={12} /> Şəffaf Təkərlər
          </button>
          <button
            className={`btn-mini ${showRoadSurface ? 'active-cyan' : ''}`}
            onClick={() => setShowRoadSurface(!showRoadSurface)}
          >
            Asfalt Yol
          </button>
          <button
            className={`btn-mini ${showLoadVectors ? 'active-cyan' : ''}`}
            onClick={() => setShowLoadVectors(!showLoadVectors)}
          >
            Yük &amp; Tork Oxları
          </button>
          <button
            className={`btn-mini ${show3DBadges ? 'active-cyan' : ''}`}
            onClick={() => setShow3DBadges(!show3DBadges)}
          >
            <Tag size={11} /> 3D Yazılar
          </button>
          <button
            className={`btn-mini ${xrayMode ? 'active-cyan' : ''}`}
            onClick={() => setXrayMode(!xrayMode)}
          >
            <Eye size={12} /> Şəffaf X-Ray
          </button>
          <button
            className={`btn-mini ${thermalViewMode ? 'active-orange' : ''}`}
            onClick={() => setThermalViewMode(!thermalViewMode)}
          >
            <Thermometer size={12} /> İstilik Rəngi
          </button>
        </div>
      </div>

      {/* 2. 7 ALT-SİSTEM (AYRI-AYRI AÇ/BAĞLA + TƏK İZOLYASİYA) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Layers size={12} /> 7 Alt-Sistem (Aç/Bağla &amp; Tək)
          </span>
          {(isolatedSubsystem !== null || isolateSelectedPart) ? (
            <button
              className="btn-link"
              style={{ fontSize: 10, color: '#fde047' }}
              onClick={() => {
                setIsolatedSubsystem(null);
                setIsolateSelectedPart(false);
              }}
            >
              İzolyasiyanı Ləğv Et
            </button>
          ) : (
            <button className="btn-link" style={{ fontSize: 10 }} onClick={setAllSubsystemsVisible}>
              Hamısını Aç
            </button>
          )}
        </div>
        <div className="subsys-list">
          {SUBSYSTEM_ITEMS.map((item) => {
            const isSolo = isolatedSubsystem === item.id;
            return (
              <div key={item.id} className={`subsys-row-card ${isSolo ? 'is-solo' : ''}`}>
                <label className="check-row" style={{ flex: 1, minWidth: 0 }}>
                  <input
                    type="checkbox"
                    checked={visibleSubsystems[item.id]}
                    onChange={() => toggleSubsystem(item.id)}
                  />
                  <span className="color-dot" style={{ background: item.color }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                </label>
                <button
                  className={`solo-pill ${isSolo ? 'active' : ''}`}
                  onClick={() => setIsolatedSubsystem(isSolo ? null : item.id)}
                  title="Yalnız bu alt-sistemi parlaq göstər"
                >
                  <Focus size={10} /> {isSolo ? 'Hamısı' : 'Tək'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. BÜTÜN 17 KAMERA BUCAĞI */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Camera size={12} /> Kamera Bucaqları ({CAMERA_PRESETS.length})
          </span>
        </div>
        <div className="drawer-cam-grid">
          {CAMERA_PRESETS.map((c) => (
            <button
              key={c.id}
              className={`btn-mini ${cameraPresetId === c.id ? 'active-cyan' : ''}`}
              onClick={() => requestCameraPreset(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. PARÇALARI AYIR (SPREAD), ADDIM-ADDIM SÖKÜLMƏ & PARÇA SEÇİCİ */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span>Parçaları Ayır &amp; Sökülmə</span>
          <strong className="mono-val">{Math.round(partSpreadFactor * 100)}%</strong>
        </div>

        <label className="slider-row">
          <div className="slider-label">
            <span>Bütün Parçaları Arala (Spread)</span>
            <span className="mono-val">{Math.round(partSpreadFactor * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={partSpreadFactor}
            onChange={(e) => setPartSpreadFactor(parseFloat(e.target.value))}
          />
        </label>

        <label className="slider-row">
          <div className="slider-label">
            <span>Addım-Addım Sökülmə (1→10)</span>
            <span className="mono-val">{Math.round(teardownProgress * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={teardownProgress}
            onChange={(e) => setTeardownProgress(parseFloat(e.target.value))}
          />
        </label>

        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${autoTeardownDir === 1 ? 'active-cyan' : ''}`}
            onClick={() => setAutoTeardownDir(autoTeardownDir === 1 ? 0 : 1)}
          >
            <Play size={11} /> {autoTeardownDir === 1 ? 'Dayandır' : 'Avto-Sök'}
          </button>
          <button
            className="btn-mini"
            onClick={() => {
              setPartSpreadFactor(0);
              setTeardownProgress(0);
              setAutoTeardownDir(0);
              setIsolatedSubsystem(null);
              setIsolateSelectedPart(false);
            }}
          >
            Tam Yığ (0%)
          </button>
        </div>

        <div style={{ marginTop: 2 }}>
          <div className="section-mini-label">
            <Search size={11} /> İstənilən Parçanı Seç ({PARTS_MANIFEST.length})
          </div>
          <select
            className="part-jump-select"
            value={selectedPartId ?? ''}
            onChange={(e) => setSelectedPartId(e.target.value || null)}
          >
            <option value="">3D parça seç...</option>
            {PARTS_MANIFEST.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.teardownOrder} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 5. 3D KƏSİK MÜSTƏVİSİ (CUTAWAY X / Y / Z) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Scissors size={12} /> 3D Kəsik Müstəvisi (X / Y / Z)
          </span>
          <strong className="mono-val">
            {cutawayAxis === 'none' ? 'Bağlı' : `${cutawayAxis.toUpperCase()} (${cutawayOffset.toFixed(1)})`}
          </strong>
        </div>
        <div className="axis-row">
          {(['none', 'x', 'y', 'z'] as CutawayAxis[]).map((ax) => (
            <button
              key={ax}
              className={`axis-btn ${cutawayAxis === ax ? 'active' : ''}`}
              onClick={() => setCutawayAxis(ax)}
            >
              {ax === 'none' ? 'Off' : ax.toUpperCase()}
            </button>
          ))}
          <button
            className={`axis-btn ${keyOnEngineOff ? 'active' : ''}`}
            onClick={() => setControl('keyOnEngineOff', !keyOnEngineOff)}
            title="0 RPM KOEO sükunət rejimi"
          >
            0 RPM
          </button>
        </div>
        {cutawayAxis !== 'none' && (
          <label className="slider-row" style={{ marginTop: 2 }}>
            <div className="slider-label">
              <span>Kəsik Yeri ({cutawayAxis.toUpperCase()})</span>
              <span className="mono-val">{cutawayOffset.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-3.0}
              max={4.2}
              step={0.05}
              value={cutawayOffset}
              onChange={(e) => setCutawayOffset(parseFloat(e.target.value))}
            />
          </label>
        )}
      </div>

      {/* 6. BÜTÜN 9 MİKRO-KƏSİK SXEMLƏRİ */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Microscope size={12} /> Mikro-Kəsik Sxemləri ({MICRO_CUTAWAYS.length})
          </span>
        </div>
        <div className="drawer-toggle-grid">
          {MICRO_CUTAWAYS.map((mc) => (
            <button
              key={mc.id}
              className="btn-mini"
              onClick={() => {
                setActiveMicroCutaway(mc.id);
                onCloseDrawer();
              }}
            >
              {mc.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface CockpitDriveTabProps {
  onOpenProblem: () => void;
  onCloseDrawer: () => void;
}

/**
 * TAB 2 — SÜRÜŞ & AYAR (Playback, ±5° Crank Step, Audio Volume, Key/Dyno Mode, Weather, Slope, 6-Zone Thermal, Regen, Desktop Switch)
 */
export const CockpitDriveTab: React.FC<CockpitDriveTabProps> = ({
  onOpenProblem,
  onCloseDrawer,
}) => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const paused = useSimulatorStore((s) => s.paused);
  const timeScale = useSimulatorStore((s) => s.timeScale);
  const soundEnabled = useSimulatorStore((s) => s.soundEnabled);
  const soundVolume = useSimulatorStore((s) => s.soundVolume);
  const soundPerspective = useSimulatorStore((s) => s.soundPerspective);
  const steeringControlMode = useSimulatorStore((s) => s.steeringControlMode);
  const fpsEstimate = useSimulatorStore((s) => s.fpsEstimate);
  const uiMode = useSimulatorStore((s) => s.uiMode);

  const setPaused = useSimulatorStore((s) => s.setPaused);
  const stepSingleDegree = useSimulatorStore((s) => s.stepSingleDegree);
  const setTimeScale = useSimulatorStore((s) => s.setTimeScale);
  const setSoundEnabled = useSimulatorStore((s) => s.setSoundEnabled);
  const setSoundVolume = useSimulatorStore((s) => s.setSoundVolume);
  const setSoundPerspective = useSimulatorStore((s) => s.setSoundPerspective);
  const setSteeringControlMode = useSimulatorStore((s) => s.setSteeringControlMode);
  const setControl = useSimulatorStore((s) => s.setControl);
  const turnIgnitionOff = useSimulatorStore((s) => s.turnIgnitionOff);
  const turnIgnitionOn = useSimulatorStore((s) => s.turnIgnitionOn);
  const startEngine = useSimulatorStore((s) => s.startEngine);
  const triggerColdStartDemo = useSimulatorStore((s) => s.triggerColdStartDemo);
  const refuelTank = useSimulatorStore((s) => s.refuelTank);
  const resetHealthy = useSimulatorStore((s) => s.resetHealthy);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const setUiMode = useSimulatorStore((s) => s.setUiMode);
  const setCockpitMode = useSimulatorStore((s) => s.setCockpitMode);
  const setShowPhoneModal = useSimulatorStore((s) => s.setShowPhoneModal);

  const kin = computeEngineKinematics(
    telemetry.crankAngleDeg,
    telemetry.cylinderCombustionQuality,
    [0, 0, 0, 0],
    telemetry.rpm > 100
  );

  return (
    <div className="cockpit-drawer-body">
      {/* DIRECT ENTRY BUTTON TO CURRENT AVENSIS DIAGNOSIS & OEM PART CODES */}
      <button className="drawer-problem-cta" onClick={onOpenProblem}>
        <Stethoscope size={15} />
        <div className="drawer-problem-cta-text">
          <strong>Hal-Hazırkı Problemim &amp; Parça Kodları</strong>
          <small>SCV İlişməsi (20.5 MPa) • P2002 • OEM Kodlar</small>
        </div>
      </button>

      {/* 1. PLAYBACK, ±5° CRANK STEP, AUDIO VOLUME, FPS & RESET */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Clock size={12} /> Simulyasiya, Səs &amp; Zaman
          </span>
          <strong className="mono-val" style={{ color: '#4ade80' }}>
            <Gauge size={10} style={{ display: 'inline', marginRight: 2 }} />
            {fpsEstimate} FPS
          </strong>
        </div>

        <div className="drawer-time-grid">
          <button
            className={`btn-mini ${paused ? 'active-orange' : 'active-cyan'}`}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={11} /> : <Pause size={11} />} {paused ? 'Başlat' : 'Saxla'}
          </button>
          <button className="btn-mini" onClick={() => stepSingleDegree(-5)} title="-5° Dirsəkli Val">
            <StepBack size={11} /> −5°
          </button>
          <button className="btn-mini" onClick={() => stepSingleDegree(5)} title="+5° Dirsəkli Val">
            +5° <StepForward size={11} />
          </button>
          <button className="btn-mini" onClick={resetHealthy} title="Sağlam Zavod Rejiminə Qaytar">
            <RotateCcw size={11} /> Sıfırla
          </button>
        </div>

        {/* Live Crank Angle & 4-Cylinder Stroke Indicator */}
        <div className="crank-readout" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span className="crank-deg">Val: {telemetry.crankAngleDeg.toFixed(0)}°</span>
          <div className="stroke-pills">
            {kin.cylinders.map((c, idx) => (
              <span key={idx} className={`stroke-pill stroke-${c.stroke.toLowerCase()}`}>
                C{idx + 1}:{c.stroke.slice(0, 3)}
              </span>
            ))}
          </div>
        </div>

        <div className="drawer-time-grid">
          {TIME_PRESETS.map((p) => (
            <button
              key={p.val}
              className={`btn-mini ${Math.abs(timeScale - p.val) < 0.015 ? 'active-cyan' : ''}`}
              onClick={() => setTimeScale(p.val)}
            >
              {p.lbl}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0.01}
          max={1.0}
          step={0.01}
          value={timeScale}
          onChange={(e) => setTimeScale(parseFloat(e.target.value))}
        />

        <div className="drawer-toggle-grid" style={{ alignItems: 'center' }}>
          <button
            className={`btn-mini ${soundEnabled ? 'active-cyan' : ''}`}
            onClick={() => setSoundEnabled(!soundEnabled)}
          >
            {soundEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}{' '}
            {soundEnabled ? 'Səs AÇIQ' : 'Mühərrik Səsi'}
          </button>
          <button
            className="btn-mini"
            onPointerDown={(e) => {
              e.preventDefault();
              if (!soundEnabled) setSoundEnabled(true);
              engineAudio.setHorn(true);
            }}
            onPointerUp={() => engineAudio.setHorn(false)}
            onPointerLeave={() => engineAudio.setHorn(false)}
            onPointerCancel={() => engineAudio.setHorn(false)}
            title="Toyota Avensis Dual-Tone Klakson (400+500 Hz, H düyməsi)"
          >
            📢 Klakson (H)
          </button>
        </div>

        <label className="slider-row" style={{ margin: 0 }}>
          <div className="slider-label" style={{ fontSize: 9.5 }}>
            <span>Səs Həcmi (2AD-FHV Realistik DSP)</span>
            <span className="mono-val">{Math.round(soundVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={soundVolume}
            onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
          />
        </label>

        <div className="snapshot-strip">
          <button
            className={`snap-btn ${soundPerspective === 'auto' ? 'active' : ''}`}
            onClick={() => setSoundPerspective('auto')}
            title="Kuzov açıqsa Kapot, bağlısa Salon akustikası"
          >
            Avto (Kuzov)
          </button>
          <button
            className={`snap-btn ${soundPerspective === 'cabin' ? 'active' : ''}`}
            onClick={() => setSoundPerspective('cabin')}
            title="İsti, səssiz salon akustikası"
          >
            Salon İçi
          </button>
          <button
            className={`snap-btn ${soundPerspective === 'hood_open' ? 'active' : ''}`}
            onClick={() => setSoundPerspective('hood_open')}
            title="Tam açıq kapot: piezo klatter, turbo və zəncir səsi"
          >
            Kapot Açıq
          </button>
        </div>

        <div className="drawer-toggle-grid" style={{ marginTop: 4 }}>
          <button
            className={`btn-mini ${steeringControlMode === 'slider' ? 'active-cyan' : ''}`}
            onClick={() => setSteeringControlMode('slider')}
          >
            Sükan: Sürgü (Analog)
          </button>
          <button
            className={`btn-mini ${steeringControlMode === 'buttons' ? 'active-cyan' : ''}`}
            onClick={() => setSteeringControlMode('buttons')}
          >
            Sükan: ◀ / ▶ Düymə
          </button>
        </div>

        <div className="tiny-hint">
          Aktiv qatlar:{' '}
          {telemetry.trip.dfcoActive
            ? 'DFCO (Yanacaq Kəsilib)'
            : telemetry.coolantTempC < 55
            ? 'Soyuq Dizel Klatteri'
            : telemetry.piezoQuietIdleIdloActive
            ? 'IDLO Sakit Rölanti'
            : '2.2 D-CAT Yanma'}
          {telemetry.mapKpa > 118 ? ' • VNT Turbo' : ''}
          {telemetry.selectedGear === -1 && telemetry.vehicleSpeedKmh > 1 ? ' • R-Pillə Vıyıltı' : ''}
          {telemetry.vehicleSpeedKmh > 10 ? ` • Yol (${controls.roadSurface})` : ''}
          {(telemetry.steering?.pasFluidPressureBar ?? 0) > 28 ? ' • PAS Nasos' : ''}
        </div>
      </div>

      {/* 2. AÇAR (OFF / IG-ON / START), REAL SÜRÜŞ vs STEND (DYNO LOCK) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Power size={12} /> Açar &amp; Fizika Rejimi
          </span>
          <strong className="mono-val" style={{ color: '#38bdf8' }}>
            {telemetry.rpm} RPM
          </strong>
        </div>

        <div className="snapshot-strip">
          <button
            className={`snap-btn ${telemetry.ignitionState === 'off' ? 'active' : ''}`}
            onClick={turnIgnitionOff}
          >
            OFF
          </button>
          <button
            className={`snap-btn ${telemetry.ignitionState === 'ig_on' ? 'active' : ''}`}
            onClick={turnIgnitionOn}
          >
            IG-ON (0 RPM)
          </button>
          <button
            className={`snap-btn ${telemetry.ignitionState === 'running' || telemetry.crankingActive ? 'active' : ''}`}
            onClick={startEngine}
          >
            START
          </button>
        </div>

        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${controls.driveMode === 'realistic' ? 'active-cyan' : ''}`}
            onClick={() => setControl('driveMode', 'realistic')}
          >
            Real Sürüş
          </button>
          <button
            className={`btn-mini ${controls.driveMode === 'dyno_lock' ? 'active-orange' : ''}`}
            onClick={() => setControl('driveMode', 'dyno_lock')}
          >
            Stend (Dyno Lock)
          </button>
        </div>

        {controls.driveMode === 'dyno_lock' && (
          <label className="slider-row">
            <div className="slider-label">
              <span>Stend RPM Kilidi</span>
              <span className="mono-val">{controls.keyOnEngineOff ? '0 (KOEO)' : `${controls.targetRpm} RPM`}</span>
            </div>
            <input
              type="range"
              min={750}
              max={4400}
              step={25}
              disabled={controls.keyOnEngineOff}
              value={controls.targetRpm}
              onChange={(e) => setControl('targetRpm', Number(e.target.value))}
            />
          </label>
        )}

        <button
          className="btn-mini full-width"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          onClick={() => {
            triggerColdStartDemo();
            onCloseDrawer();
          }}
        >
          <Snowflake size={12} /> 20°C Soyuqdan İşəsalma Nümayişi
        </button>
      </div>

      {/* 3. HAVA, TUTUŞ (TRC / YANACAQ) & YOL MEYLİ (YOXUŞ / ENİŞ) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span>Hava, Tutuş (TRC) &amp; Yol Meyli</span>
          <strong className="mono-val" style={{ color: '#38bdf8' }}>
            μ={telemetry.traction.surfaceMu.toFixed(2)}
          </strong>
        </div>
        <div className="drawer-cam-grid">
          <button
            className={`btn-mini ${controls.roadSurface === 'dry' ? 'active-cyan' : ''}`}
            onClick={() => setControl('roadSurface', 'dry')}
          >
            <Sun size={11} /> Quru
          </button>
          <button
            className={`btn-mini ${controls.roadSurface === 'wet' ? 'active-cyan' : ''}`}
            onClick={() => setControl('roadSurface', 'wet')}
          >
            <CloudRain size={11} /> Yağış
          </button>
          <button
            className={`btn-mini ${controls.roadSurface === 'snow' ? 'active-cyan' : ''}`}
            onClick={() => setControl('roadSurface', 'snow')}
          >
            <Snowflake size={11} /> Qar/Buz
          </button>
        </div>
        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${
              telemetry.traction.c1201VscTrcDisabled
                ? 'active-orange'
                : controls.trcEnabled
                ? 'active-cyan'
                : ''
            }`}
            onClick={() => setControl('trcEnabled', !controls.trcEnabled)}
            disabled={telemetry.traction.c1201VscTrcDisabled}
          >
            <ShieldAlert size={11} />
            {telemetry.traction.c1201VscTrcDisabled ? 'C1201 Blok' : controls.trcEnabled ? 'TRC AÇIQ' : 'TRC BAĞLI'}
          </button>
          <button className="btn-mini" onClick={() => refuelTank(60)}>
            <Fuel size={11} /> ⛽ {telemetry.trip.fuelTankLiters.toFixed(0)}L (Doldur)
          </button>
        </div>

        <div className="drawer-card-title" style={{ marginTop: 4 }}>
          <span>Yol Meyli (Yoxuş / Eniş)</span>
          <strong
            className="mono-val"
            style={{
              color:
                controls.roadGradePct > 0
                  ? '#fb923c'
                  : controls.roadGradePct < 0
                  ? '#38bdf8'
                  : '#4ade80',
            }}
          >
            {controls.roadGradePct > 0
              ? `+${controls.roadGradePct}% Yoxuş`
              : controls.roadGradePct < 0
              ? `${controls.roadGradePct}% Eniş`
              : '0% Düz'}
          </strong>
        </div>
        <div className="drawer-time-grid">
          {[-8, 0, 10, 15].map((g) => (
            <button
              key={g}
              className={`btn-mini ${controls.roadGradePct === g ? 'active-cyan' : ''}`}
              onClick={() => {
                setControl('roadGradePct', g);
                if (g !== 0) requestCameraPreset('road_slope');
              }}
            >
              {g > 0 ? `+${g}%` : `${g}%`}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={-12}
          max={18}
          step={1}
          value={controls.roadGradePct}
          onChange={(e) => setControl('roadGradePct', Number(e.target.value))}
        />
        <div style={{ fontSize: 10, color: '#cbd5e1', display: 'flex', justifyContent: 'space-between' }}>
          <span>
            Ön: <strong>{telemetry.frontAxleLoadKg}kg ({telemetry.frontWeightPct.toFixed(0)}%)</strong>
          </span>
          <span>
            Arxa: <strong>{telemetry.rearAxleLoadKg}kg ({telemetry.rearWeightPct.toFixed(0)}%)</strong>
          </span>
        </div>
      </div>

      {/* 4. 6-ZONA İSTİLİK, AVTO-QIZMA & DPNR REGENERASİYA */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span>🌡 6-Zona İstilik &amp; Regen</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: '#cbd5e1', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={controls.autoWarmupEnabled}
              onChange={(e) => setControl('autoWarmupEnabled', e.target.checked)}
            />
            Avto-Qızma
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, textAlign: 'center', fontSize: 10 }}>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Antifriz</div>
            <strong className="mono-val" style={{ color: '#4ade80' }}>{telemetry.coolantTempC.toFixed(1)}°C</strong>
          </div>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Termostat</div>
            <strong className="mono-val" style={{ color: telemetry.thermostatOpenPct > 3 ? '#fb923c' : '#7dd3fc' }}>
              {telemetry.thermostatOpenPct > 3 ? `${telemetry.thermostatOpenPct.toFixed(0)}%` : 'Bağlı'}
            </strong>
          </div>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Radiator</div>
            <strong className="mono-val" style={{ color: '#38bdf8' }}>{telemetry.radiatorTempC.toFixed(0)}°C</strong>
          </div>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Yağ</div>
            <strong className="mono-val" style={{ color: '#fde047' }}>{telemetry.oilTempC.toFixed(0)}°C</strong>
          </div>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Şam Ucu</div>
            <strong className="mono-val" style={{ color: '#fb923c' }}>{telemetry.glowPlugTipTempC.toFixed(0)}°C</strong>
          </div>
          <div style={{ background: '#070b11', borderRadius: 4, padding: '3px 4px' }}>
            <div style={{ color: '#94a3b8', fontSize: 8.5 }}>Egzoz B1S1</div>
            <strong className="mono-val" style={{ color: '#f87171' }}>{telemetry.exhaustTempB1S1C.toFixed(0)}°C</strong>
          </div>
        </div>

        <label className="slider-row">
          <div className="slider-label">
            <span>Əl ilə Coolant Temp</span>
            <span className="mono-val">{telemetry.coolantTempC.toFixed(0)}°C</span>
          </div>
          <input
            type="range"
            min={15}
            max={98}
            step={1}
            value={Math.round(telemetry.coolantTempC)}
            onChange={(e) => setControl('engineTempC', Number(e.target.value))}
          />
        </label>

        <div className="drawer-cam-grid">
          <button
            className={`btn-mini ${controls.coldStartMode ? 'active-cyan' : ''}`}
            onClick={() => {
              const next = !controls.coldStartMode;
              setControl('coldStartMode', next);
              if (next) setControl('engineTempC', 22);
            }}
          >
            <Snowflake size={11} /> Soyuq
          </button>
          <button
            className={`btn-mini ${controls.dpnrRegenActive ? 'active-orange' : ''}`}
            onClick={() => setControl('dpnrRegenActive', !controls.dpnrRegenActive)}
          >
            <Flame size={11} /> PM 600°
          </button>
          <button
            className={`btn-mini ${controls.soxSulfurRegenActive ? 'active-orange' : ''}`}
            onClick={() => setControl('soxSulfurRegenActive', !controls.soxSulfurRegenActive)}
          >
            <Flame size={11} /> SOx 680°
          </button>
        </div>
      </div>

      {/* 5. PRO İNTERFEYS, TELEFON QR & MASAÜSTÜ REJİMİ */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Sliders size={12} /> İnterfeys &amp; Masaüstü
          </span>
        </div>
        <div className="drawer-toggle-grid">
          <button
            className={`btn-mini ${uiMode === 'basic' ? 'active-cyan' : ''}`}
            onClick={() => setUiMode('basic')}
          >
            Sadə ECU
          </button>
          <button
            className={`btn-mini ${uiMode === 'advanced' ? 'active-cyan' : ''}`}
            onClick={() => setUiMode('advanced')}
            title="12 Osiloskop, Manual Nasazlıqlar, JSON & CSV alətlərini aç"
          >
            <Sliders size={11} /> Tam (Pro)
          </button>
          <button
            className="btn-mini"
            onClick={() => {
              setShowPhoneModal(true);
              onCloseDrawer();
            }}
          >
            <Smartphone size={12} /> Telefonda Aç
          </button>
          <button className="btn-mini" onClick={() => setCockpitMode(false)}>
            <Monitor size={12} /> Masaüstü
          </button>
        </div>
      </div>
    </div>
  );
};

interface CockpitLabTabProps {
  onOpenNarrator: () => void;
}

/**
 * TAB 3 — TEST / LAB (Real Case Snapshots, RLO Smart Charging Active Test, 4-Bottle Piezo Obratka, PRD Unplug, TSB EG-0170T Lab)
 */
export const CockpitLabTab: React.FC<CockpitLabTabProps> = ({ onOpenNarrator }) => {
  const telemetry = useSimulatorStore((s) => s.telemetry);
  const controls = useSimulatorStore((s) => s.controls);
  const faults = useSimulatorStore((s) => s.faults);
  const activePresetId = useSimulatorStore((s) => s.activePresetId);
  const realCaseMode = useSimulatorStore((s) => s.realCaseMode);
  const realCaseSnapshot = useSimulatorStore((s) => s.realCaseSnapshot);

  const setControl = useSimulatorStore((s) => s.setControl);
  const setFault = useSimulatorStore((s) => s.setFault);
  const applyPreset = useSimulatorStore((s) => s.applyPreset);
  const applyRealCaseSnapshot = useSimulatorStore((s) => s.applyRealCaseSnapshot);
  const requestCameraPreset = useSimulatorStore((s) => s.requestCameraPreset);
  const goToNarratorStep = useSimulatorStore((s) => s.goToNarratorStep);

  const sensorZeroOk = Math.abs(faults.diffPressureSensorOffsetKpa) <= 0.15;
  const pipe1PulseOk = telemetry.pipe1PulsationStrength > 0.35;
  const step9bPass = controls.tsbPluggedHoseRegenTest && telemetry.exhaustTempB1S2C >= 595;
  const step9bClimbing =
    controls.tsbPluggedHoseRegenTest &&
    !step9bPass &&
    faults.dpnrClogRatio < 0.72 &&
    faults.fifthInjectorFault < 0.45;
  const altTestActive = controls.activeTestAltVoltageV !== null;
  const altTestPass =
    altTestActive && telemetry.batteryVoltageV >= (controls.activeTestAltVoltageV ?? 14.8) - 0.6;

  return (
    <div className="cockpit-drawer-body">
      {/* 1. MY AVENSIS REAL CASE & 3 TECHSTREAM SNAPSHOTS */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Activity size={12} /> My Avensis Real Case
          </span>
        </div>
        <button
          className={`btn-flagship ${activePresetId === 'my-avensis-real-case' ? 'is-active' : ''}`}
          onClick={() => applyPreset('my-avensis-real-case')}
        >
          <Activity size={14} />
          <span>My Avensis Real Case (Dec 2026)</span>
        </button>
        <div className="drawer-toggle-grid">
          <button
            className="btn-mini"
            onClick={() => {
              goToNarratorStep(0);
              onOpenNarrator();
            }}
          >
            5-Addım Bələdçi
          </button>
          <button className="btn-mini" onClick={() => applyPreset('healthy-baseline')}>
            Sağlam Rejim
          </button>
        </div>

        {realCaseMode && (
          <div className="snapshot-strip">
            <button
              className={`snap-btn ${realCaseSnapshot === 'load_ffd' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('load_ffd')}
            >
              P2002 Yük
            </button>
            <button
              className={`snap-btn ${realCaseSnapshot === 'idle_p0400' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('idle_p0400')}
            >
              P0400 Idle
            </button>
            <button
              className={`snap-btn ${realCaseSnapshot === 'koeo_b2799' ? 'active' : ''}`}
              onClick={() => applyRealCaseSnapshot('koeo_b2799')}
            >
              B2799 0-RPM
            </button>
          </div>
        )}
      </div>

      {/* 2. TECHSTREAM RLO SMART CHARGING ACTIVE TEST */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Zap size={12} /> Techstream RLO Şarj Testi
          </span>
          <strong className="mono-val">{telemetry.batteryVoltageV.toFixed(2)}V</strong>
        </div>
        <div className="drawer-time-grid">
          <button
            className={`btn-mini ${controls.activeTestAltVoltageV === null ? 'active-cyan' : ''}`}
            onClick={() => setControl('activeTestAltVoltageV', null)}
          >
            Auto
          </button>
          {[12.5, 13.8, 14.8].map((v) => (
            <button
              key={v}
              className={`btn-mini ${controls.activeTestAltVoltageV === v ? 'active-cyan' : ''}`}
              onClick={() => {
                setControl('activeTestAltVoltageV', v);
                requestCameraPreset('charging');
              }}
            >
              {v}V
            </button>
          ))}
        </div>
        <button
          className={`tsb-btn ${controls.electricalLoadOn ? 'tsb-active' : ''}`}
          onClick={() => setControl('electricalLoadOn', !controls.electricalLoadOn)}
        >
          <span>ELS Elektrik Yükü (≥30A)</span>
          <span className="tsb-pill">{controls.electricalLoadOn ? 'ON' : 'OFF'}</span>
        </button>
        <div className="tsb-readout">
          <div>
            ALT Duty: <strong>{telemetry.alternatorDutyPct}%</strong> • IB:{' '}
            <strong className={telemetry.batteryCurrentIbA < 0 ? 'text-red' : 'text-green'}>
              {telemetry.batteryCurrentIbA >= 0 ? '+' : ''}
              {telemetry.batteryCurrentIbA} A
            </strong>
          </div>
          {altTestActive && (
            <div className={altTestPass ? 'text-green' : 'text-red'}>
              {altTestPass
                ? `✓ SAĞLAM: Generator ${controls.activeTestAltVoltageV}V əmrinə cavab verdi`
                : `✗ NASAZ: ${telemetry.batteryVoltageV}V-da qalıb (kömür <4.5mm)`}
            </div>
          )}
        </div>
      </div>

      {/* 3. 2AD-FHV USTA DİAQNOSTİKA STENDİ (4-ŞÜŞƏ OBRATKA & PRD FİŞ) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Microscope size={12} /> Usta Diaqnostika Stendi
          </span>
        </div>

        <button
          className={`tsb-btn ${controls.piezoLeakOffTestActive ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.piezoLeakOffTestActive;
            setControl('piezoLeakOffTestActive', next);
            if (next) requestCameraPreset('fuel_piezo');
          }}
        >
          <span>4-Şüşə Piezo Qayıdış ("Obratka")</span>
          <span className="tsb-pill">{controls.piezoLeakOffTestActive ? 'ON' : 'TEST'}</span>
        </button>

        {controls.piezoLeakOffTestActive && (
          <div className="tsb-readout" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>
              Norma: <strong>16–28 mL/dəq</strong> (&gt;50 mL = sızdıran piezo)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
              {telemetry.injectorLeakOffMlMin.map((ml, idx) => {
                const bad = ml >= 48;
                const pct = Math.min(100, Math.round((ml / 110) * 100));
                return (
                  <div
                    key={idx}
                    style={{
                      background: '#0f172a',
                      border: `1px solid ${bad ? '#f87171' : '#334155'}`,
                      borderRadius: 4,
                      padding: '4px 3px',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: 9, color: '#94a3b8' }}>Cyl #{idx + 1}</div>
                    <div
                      style={{
                        height: 28,
                        background: '#1e293b',
                        borderRadius: 3,
                        margin: '3px 4px',
                        display: 'flex',
                        alignItems: 'flex-end',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: `${pct}%`,
                          background: bad ? '#ef4444' : '#22c55e',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: bad ? '#fca5a5' : '#86efac' }}>
                      {ml.toFixed(0)} mL
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button
          className={`tsb-btn ${controls.prdUnpluggedTest ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.prdUnpluggedTest;
            setControl('prdUnpluggedTest', next);
            if (next) requestCameraPreset('fuel_piezo');
          }}
        >
          <span>Rail PRD Fiş Çıxarma Testi</span>
          <span className="tsb-pill">{controls.prdUnpluggedTest ? 'UNPLUG' : 'RUN'}</span>
        </button>

        {controls.prdUnpluggedTest && (
          <div className="tsb-readout">
            PRD Qayıdış:{' '}
            <strong className={telemetry.prdLeakMlMin > 15 ? 'text-red' : 'text-green'}>
              {telemetry.prdLeakMlMin.toFixed(1)} mL/dəq
            </strong>{' '}
            — {telemetry.prdLeakMlMin > 15 ? '✗ Sızma var!' : '✓ Hermetik (OK)'}
          </div>
        )}

        {((faults.fifthInjectorLeak ?? 0) > 0.2 || (faults.piezoUncodedOrDoubleWasher ?? 0) > 0.2) && (
          <button
            className="tsb-btn tsb-active-ok"
            onClick={() => {
              setFault('fifthInjectorLeak', 0);
              setFault('piezoUncodedOrDoubleWasher', 0);
            }}
          >
            <span>TSB EG-0096T-1011 &amp; Piezo Kodla</span>
            <span className="tsb-pill">FIX</span>
          </button>
        )}
      </div>

      {/* 4. TSB EG-0170T-0311-EN LAB (ALL 3 OFFICIAL TOYOTA TESTS) */}
      <div className="drawer-card">
        <div className="drawer-card-title">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <FlaskConical size={12} /> TSB EG-0170T-0311-EN Lab
          </span>
        </div>

        <button
          className={`tsb-btn ${controls.tsbHosesDisconnected ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.tsbHosesDisconnected;
            setControl('tsbHosesDisconnected', next);
            if (next) {
              setControl('targetRpm', 1000);
              setControl('throttle', 0.08);
              requestCameraPreset('dpnr_diff');
            }
          }}
        >
          <span>Test 1: Şlanq Pulsasiya &amp; Sıfır</span>
          <span className="tsb-pill">{controls.tsbHosesDisconnected ? 'ON' : 'RUN'}</span>
        </button>

        {controls.tsbHosesDisconnected && (
          <div className="tsb-readout">
            <div>
              Pipe No.1:{' '}
              <strong className={pipe1PulseOk ? 'text-green' : 'text-red'}>
                {pipe1PulseOk ? 'PASS (Pulsasiya var)' : 'FAIL (Hislə bağlı)'}
              </strong>
            </div>
            <div>
              Sensor Sıfırı:{' '}
              <strong className={sensorZeroOk ? 'text-green' : 'text-red'}>
                {telemetry.dpfDiffPressureKpa.toFixed(2)} kPa ({sensorZeroOk ? 'OK' : 'SÜRÜŞÜB'})
              </strong>
            </div>
          </div>
        )}

        <button
          className={`tsb-btn ${controls.tsbPluggedHoseRegenTest ? 'tsb-active-ok' : ''}`}
          onClick={() => {
            const next = !controls.tsbPluggedHoseRegenTest;
            setControl('tsbPluggedHoseRegenTest', next);
            if (next) requestCameraPreset('dpnr_diff');
          }}
        >
          <span>Test 2: Step 9B M8-Bolt Regen</span>
          <span className="tsb-pill">{controls.tsbPluggedHoseRegenTest ? 'ON' : 'RUN'}</span>
        </button>

        {controls.tsbPluggedHoseRegenTest && (
          <div className="tsb-readout">
            <div>
              B1S2 Temp:{' '}
              <strong className={step9bPass ? 'text-green' : 'text-amber'}>
                {telemetry.exhaustTempB1S2C.toFixed(1)} °C
              </strong>
            </div>
            <div className={step9bPass ? 'text-green' : step9bClimbing ? 'text-amber' : 'text-red'}>
              {step9bPass
                ? '✓ PASS (>600°C): DPNR Monoliti Sağlamdır!'
                : step9bClimbing
                ? 'DPNR >600°C qızdırılır...'
                : '✗ FAIL: Monolit / 5-ci injektor bağlıdır.'}
            </div>
          </div>
        )}

        <button
          className={`tsb-btn ${controls.tsbMaf3000Test ? 'tsb-active' : ''}`}
          onClick={() => {
            const next = !controls.tsbMaf3000Test;
            setControl('tsbMaf3000Test', next);
            if (next) requestCameraPreset('intake_egr');
          }}
        >
          <span>Test 3: 3,000 RPM Yüksüz MAF</span>
          <span className="tsb-pill">{controls.tsbMaf3000Test ? 'ON' : 'RUN'}</span>
        </button>

        {controls.tsbMaf3000Test && (
          <div className="tsb-readout">
            MAF @ {telemetry.rpm} RPM:{' '}
            <strong
              className={
                telemetry.tsbMaf3000Status === 'pass'
                  ? 'text-green'
                  : telemetry.tsbMaf3000Status === 'stabilizing'
                  ? 'text-amber'
                  : 'text-red'
              }
            >
              {telemetry.mafGs.toFixed(1)} g/s
            </strong>{' '}
            (Norma 49–60)
          </div>
        )}
      </div>
    </div>
  );
};
