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
      if (e.key === ' ') {
        e.preventDefault();
        s.setPaused(!s.paused);
      } else if (e.key === '[') {
        s.stepSingleDegree(-5);
      } else if (e.key === ']') {
        s.stepSingleDegree(5);
      } else if (e.key === 'm' || e.key === 'M') {
        s.applyPreset('my-avensis-real-case');
      } else if (e.key === 'h' || e.key === 'H') {
        s.resetHealthy();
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
