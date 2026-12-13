import React from 'react';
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
  const legendItems =
    uiMode === 'advanced' ? [...BASIC_LEGEND, ...ADVANCED_EXTRA_LEGEND] : BASIC_LEGEND;

  return (
    <div className="app-shell">
      <TopBar />
      <main className={`workspace ${uiMode === 'basic' ? 'workspace-basic' : ''}`}>
        <LeftPanel />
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
            <span className="flow-legend-hint">Click any 3D part to inspect • Drag to orbit</span>
          </div>
        </section>
        <RightPanel />
      </main>
      <MicroCutawayModal />
    </div>
  );
};

export default App;
