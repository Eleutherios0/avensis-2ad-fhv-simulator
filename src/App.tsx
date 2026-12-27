import React, { useEffect } from 'react';
import { Activity, AlertTriangle, Box, Sliders, X } from 'lucide-react';
import { TopBar } from './ui/TopBar';
import { LeftPanel } from './ui/LeftPanel';
import { RightPanel } from './ui/RightPanel';
import { PartInspectorCard } from './ui/PartInspectorCard';
import { ViewportQuickDock } from './ui/ViewportQuickDock';
import { DrivingCockpitOverlay } from './ui/DrivingCockpitOverlay';
import { PhoneConnectModal } from './ui/PhoneConnectModal';
import { EngineScene } from './scene/EngineScene';
import { MicroCutawayModal } from './scene/MicroCutawayModal';
import { useSimulatorStore } from './store/useSimulatorStore';

const BASIC_LEGEND = [
  { label: 'Təmiz Hava', color: '#7dd3fc' },
  { label: 'Turbo Boost', color: '#f97316' },
  { label: 'HP3 Dizel', color: '#4ade80' },
  { label: 'Yanma', color: '#fde047' },
  { label: 'EGR Qazı', color: '#c084fc' },
  { label: 'Egzoz (NSR→DPNR→DOC)', color: '#ef4444' },
];

const ADVANCED_EXTRA_LEGEND = [
  { label: 'Antifriz (EGR→Turbo)', color: '#2dd4bf' },
  { label: 'ACEA C2 Yağ', color: '#facc15' },
  { label: 'RLO 12V Şin', color: '#22d3ee' },
];

export const App: React.FC = () => {
  const isCinemaMode =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('cinema') === '1';
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const leftPanelCollapsed = useSimulatorStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = useSimulatorStore((s) => s.rightPanelCollapsed);
  const cockpitMode = useSimulatorStore((s) => s.cockpitMode);
  const mobileSheetTab = useSimulatorStore((s) => s.mobileSheetTab);
  const setMobileSheetTab = useSimulatorStore((s) => s.setMobileSheetTab);
  const setRightTab = useSimulatorStore((s) => s.setRightTab);

  useEffect(() => {
    // Auto-enter Fullscreen Landscape Cockpit & Open World when launched as Native Android APK!
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      const s = useSimulatorStore.getState();
      if (!s.cockpitMode) s.setCockpitMode(true);
    }

    const onAndroidBack = (e: Event) => {
      if (e.defaultPrevented) return;
      const s = useSimulatorStore.getState();
      if (s.showPhoneModal) {
        e.preventDefault();
        s.setShowPhoneModal(false);
      } else if (s.activeMicroCutaway) {
        e.preventDefault();
        s.setActiveMicroCutaway(null);
      } else if (s.selectedPartId) {
        e.preventDefault();
        s.setSelectedPartId(null);
      } else if (s.mobileSheetTab !== 'none') {
        e.preventDefault();
        s.setMobileSheetTab('none');
      }
    };
    window.addEventListener('androidBackButton', onAndroidBack);

    const steerKeys = { left: false, right: false };
    let steerRaf = 0;

    const stepSteerLoop = () => {
      const s = useSimulatorStore.getState();
      const cur = s.controls.steeringInput ?? 0;
      let next = cur;

      if (steerKeys.left && !steerKeys.right) {
        next = Math.max(-1, cur - 0.045);
      } else if (steerKeys.right && !steerKeys.left) {
        next = Math.min(1, cur + 0.045);
      } else if (!s.steeringLocked && Math.abs(cur) > 0.005) {
        // Speed-sensitive self-centering caster torque when steering keys are released!
        const speedMult = 1 + Math.min(1.6, s.telemetry.vehicleSpeedKmh / 45);
        const returnStep = 0.055 * speedMult;
        next = Math.abs(cur) <= returnStep ? 0 : cur - Math.sign(cur) * returnStep;
      }

      if (Math.abs(next - cur) > 0.0005) {
        s.setControl('steeringInput', Number(next.toFixed(3)));
      }

      if (steerKeys.left || steerKeys.right || (!s.steeringLocked && Math.abs(next) > 0.005)) {
        steerRaf = requestAnimationFrame(stepSteerLoop);
      } else {
        steerRaf = 0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const s = useSimulatorStore.getState();
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        steerKeys.left = true;
        if (!steerRaf) steerRaf = requestAnimationFrame(stepSteerLoop);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        steerKeys.right = true;
        if (!steerRaf) steerRaf = requestAnimationFrame(stepSteerLoop);
      } else if (e.key === ' ') {
        if (!s.cockpitMode) {
          e.preventDefault();
          s.setPaused(!s.paused);
        }
      } else if (e.key === '[') {
        s.stepSingleDegree(-5);
      } else if (e.key === ']') {
        s.stepSingleDegree(5);
      } else if (e.key === 'm' || e.key === 'M') {
        s.applyPreset('my-avensis-real-case');
      } else if (e.key === 'h' || e.key === 'H') {
        if (!s.cockpitMode) {
          s.resetHealthy();
        }
      } else if (e.key === 'x' || e.key === 'X') {
        s.setXrayMode(!s.xrayMode);
      } else if (e.key === 't' || e.key === 'T') {
        s.setThermalViewMode(!s.thermalViewMode);
      } else if (e.key === 'Escape') {
        if (s.showPhoneModal) s.setShowPhoneModal(false);
        else if (s.activeMicroCutaway) s.setActiveMicroCutaway(null);
        else if (s.selectedPartId) s.setSelectedPartId(null);
        else if (s.isolatedSubsystem) s.setIsolatedSubsystem(null);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        steerKeys.left = false;
        if (!steerRaf) steerRaf = requestAnimationFrame(stepSteerLoop);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        steerKeys.right = false;
        if (!steerRaf) steerRaf = requestAnimationFrame(stepSteerLoop);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('androidBackButton', onAndroidBack);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (steerRaf) cancelAnimationFrame(steerRaf);
    };
  }, []);

  const legendItems =
    uiMode === 'advanced' ? [...BASIC_LEGEND, ...ADVANCED_EXTRA_LEGEND] : BASIC_LEGEND;

  const layoutClasses = [
    'workspace',
    uiMode === 'basic' ? 'workspace-basic' : '',
    leftPanelCollapsed ? 'workspace-no-left' : '',
    rightPanelCollapsed ? 'workspace-no-right' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (isCinemaMode) {
    return (
      <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#070c14' }}>
        <EngineScene cinemaMode />
      </div>
    );
  }

  // FULL-SCREEN LANDSCAPE DRIVING COCKPIT MODE (Default on phones & 1-tap toggle on desktop!)
  if (cockpitMode) {
    return (
      <div className="app-shell cockpit-shell">
        <section className="viewport-stage cockpit-stage">
          <EngineScene />
          <PartInspectorCard />
          <DrivingCockpitOverlay />
        </section>
        <MicroCutawayModal />
        <PhoneConnectModal />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TopBar />
      <main className={layoutClasses}>
        {!leftPanelCollapsed && (
          <div className="desktop-panel-slot">
            <LeftPanel />
          </div>
        )}
        <section className="viewport-stage">
          <EngineScene />
          <PartInspectorCard />
          <ViewportQuickDock />
          <div className="flow-legend-bar desktop-only">
            {legendItems.map((item) => (
              <span key={item.label} className="flow-legend-item">
                <i style={{ background: item.color }} />
                {item.label}
              </span>
            ))}
            <span className="flow-legend-hint">
              Parçaya kliklə: İnspektor &amp; &ldquo;Tək Göstər&rdquo; • Space: Saxla • T: İstilik Rəngləri • X: Şəffaf
            </span>
          </div>
        </section>
        {!rightPanelCollapsed && (
          <div className="desktop-panel-slot">
            <RightPanel />
          </div>
        )}
      </main>

      {/* Mobile Touch Half-Height Drawer (keeps 3D Engine spinning live in top half of phone screen!) */}
      {mobileSheetTab !== 'none' && (
        <div className="mobile-sheet-drawer mobile-only">
          <div className="mobile-sheet-handle">
            <span>
              {mobileSheetTab === 'controls'
                ? 'İdarəetmə, EA60 Qutu & Parça Ayırma'
                : mobileSheetTab === 'telemetry'
                ? 'Canlı Data & 12 Zavod Osiloskopu'
                : 'Nasazlıqlar (Real Case) & Bələdçi'}
            </span>
            <button className="icon-btn" onClick={() => setMobileSheetTab('none')}>
              <X size={14} />
            </button>
          </div>
          <div className="mobile-sheet-body">
            {mobileSheetTab === 'controls' ? <LeftPanel /> : <RightPanel />}
          </div>
        </div>
      )}

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav className="mobile-bottom-nav mobile-only">
        <button
          className={`mob-nav-btn ${mobileSheetTab === 'none' ? 'active' : ''}`}
          onClick={() => setMobileSheetTab('none')}
        >
          <Box size={16} />
          <span>3D Səhnə</span>
        </button>
        <button
          className={`mob-nav-btn ${mobileSheetTab === 'controls' ? 'active' : ''}`}
          onClick={() => setMobileSheetTab(mobileSheetTab === 'controls' ? 'none' : 'controls')}
        >
          <Sliders size={16} />
          <span>İdarə &amp; Ayır</span>
        </button>
        <button
          className={`mob-nav-btn ${mobileSheetTab === 'telemetry' ? 'active' : ''}`}
          onClick={() => {
            setRightTab('oscilloscope');
            setMobileSheetTab(mobileSheetTab === 'telemetry' ? 'none' : 'telemetry');
          }}
        >
          <Activity size={16} />
          <span>Canlı Data</span>
        </button>
        <button
          className={`mob-nav-btn ${mobileSheetTab === 'faults' ? 'active' : ''}`}
          onClick={() => {
            setRightTab('presets');
            setMobileSheetTab(mobileSheetTab === 'faults' ? 'none' : 'faults');
          }}
        >
          <AlertTriangle size={16} />
          <span>Nasazlıqlar</span>
        </button>
      </nav>

      <MicroCutawayModal />
      <PhoneConnectModal />
    </div>
  );
};

export default App;
