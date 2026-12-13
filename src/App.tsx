import React, { useEffect } from 'react';
import { TopBar } from './ui/TopBar';
import { LeftPanel } from './ui/LeftPanel';
import { RightPanel } from './ui/RightPanel';
import { PartInspectorCard } from './ui/PartInspectorCard';
import { EngineScene } from './scene/EngineScene';
import { MicroCutawayModal } from './scene/MicroCutawayModal';
import { useSimulatorStore } from './store/useSimulatorStore';

const BASIC_LEGEND = [
  { label: 'Intake Air', color: '#7dd3fc' },
  { label: 'Boost Air', color: '#f97316' },
  { label: 'HP Diesel', color: '#4ade80' },
  { label: 'Combustion', color: '#fde047' },
  { label: 'EGR Gas', color: '#c084fc' },
  { label: 'Exhaust → Tailpipe', color: '#ef4444' },
];

const ADVANCED_EXTRA_LEGEND = [
  { label: 'Coolant', color: '#2dd4bf' },
  { label: 'Engine Oil', color: '#facc15' },
  { label: '12V Bus', color: '#22d3ee' },
];

export const App: React.FC = () => {
  const uiMode = useSimulatorStore((s) => s.uiMode);
  const leftPanelCollapsed = useSimulatorStore((s) => s.leftPanelCollapsed);
  const rightPanelCollapsed = useSimulatorStore((s) => s.rightPanelCollapsed);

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
      } else if (e.key === 'Escape') {
        if (s.activeMicroCutaway) s.setActiveMicroCutaway(null);
        else if (s.selectedPartId) s.setSelectedPartId(null);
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

  return (
    <div className="app-shell">
      <TopBar />
      <main className={layoutClasses}>
        {!leftPanelCollapsed && <LeftPanel />}
        <section className="viewport-stage">
          <EngineScene />
          <PartInspectorCard />
          <div className="flow-legend-bar">
            {legendItems.map((item) => (
              <span key={item.label} className="flow-legend-item">
                <i style={{ background: item.color }} />
                {item.label}
              </span>
            ))}
            <span className="flow-legend-hint">
              Click 3D part to inspect • Space: Play/Pause • [ / ]: ±5° • M: Real Case
            </span>
          </div>
        </section>
        {!rightPanelCollapsed && <RightPanel />}
      </main>
      <MicroCutawayModal />
    </div>
  );
};

export default App;
