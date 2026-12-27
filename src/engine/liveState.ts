import {
  DEFAULT_ENGINE_CONTROLS,
  DEFAULT_FAULT_STATE,
} from './types';
import type { TelemetryFrame } from './types';
import {
  createInitialRuntimeState,
  stepEngineSimulation,
} from './simulation';
import type { SimulationRuntimeState } from './simulation';

export interface HistoryPoint {
  t: number;
  rpm: number;
  batteryV: number;
  targetRailMpa: number;
  actualRailMpa: number;
  mafGs: number;
  mapKpa: number;
  targetEgrPct: number;
  actualThrottlePct: number;
  dpfDiffKpa: number;
  b1s1C: number;
  b1s2C: number;
}

const MAX_HISTORY = 200;

const bootRuntime = createInitialRuntimeState();
const bootStep = stepEngineSimulation(
  bootRuntime,
  { ...DEFAULT_ENGINE_CONTROLS, targetRpm: 800, throttle: 0.0 },
  DEFAULT_FAULT_STATE,
  1 / 60,
  1.0,
  false,
  'open_world'
);

/**
 * High-frequency mutable simulation state read directly by Three.js useFrame
 * loops and HTML5 Canvas oscilloscopes at 60 FPS WITHOUT triggering React
 * component re-renders on every animation frame.
 *
 * This eliminates the main Chrome FPS bottleneck (60Hz React reconciliation).
 */
export const liveSim: {
  runtime: SimulationRuntimeState;
  telemetry: TelemetryFrame;
  history: HistoryPoint[];
  historyVersion: number;
  uiSyncAccumSec: number;
  fpsEstimate: number;
  frameCount: number;
  fpsAccumSec: number;
} = {
  runtime: bootStep.nextRuntime,
  telemetry: bootStep.telemetry,
  history: [],
  historyVersion: 0,
  uiSyncAccumSec: 0,
  fpsEstimate: 60,
  frameCount: 0,
  fpsAccumSec: 0,
};

export function pushHistorySample(pt: HistoryPoint): void {
  if (liveSim.history.length >= MAX_HISTORY) {
    liveSim.history.shift();
  }
  liveSim.history.push(pt);
  liveSim.historyVersion++;
}
