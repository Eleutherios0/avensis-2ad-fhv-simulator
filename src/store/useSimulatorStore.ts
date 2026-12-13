import { create } from 'zustand';
import {
  DEFAULT_ENGINE_CONTROLS,
  DEFAULT_FAULT_STATE,
} from '../engine/types';
import type {
  DiagnosticScenarioJSON,
  EngineControls,
  FaultState,
  TechstreamLog,
  TelemetryFrame,
} from '../engine/types';
import { stepEngineSimulation } from '../engine/simulation';
import { liveSim, pushHistorySample } from '../engine/liveState';
import {
  FAULT_PRESETS,
  buildControlsFromPreset,
  buildFaultStateFromPreset,
} from '../data/faultPresets';
import type { MicroCutawayType, SubsystemId } from '../data/partsManifest';
import { AVENSIS_NARRATOR_STEPS } from '../data/narratorSteps';

export type CutawayAxis = 'none' | 'x' | 'y' | 'z';
export type RightPanelTab = 'oscilloscope' | 'presets' | 'narrator' | 'json' | 'csv';
export type UiMode = 'basic' | 'advanced';

interface SimulatorStore {
  // Mode (Basic = clean core engine + full exhaust; Advanced = complete vehicle powertrain & all tools)
  uiMode: UiMode;

  // Core simulation state (UI snapshot throttled to ~8 Hz; 3D & scopes read liveSim at 60 FPS!)
  controls: EngineControls;
  faults: FaultState;
  telemetry: TelemetryFrame;
  fpsEstimate: number;
  activePresetId: string;
  realCaseMode: boolean;

  // Playback & Time
  paused: boolean;
  timeScale: number;
  soundEnabled: boolean;
  soundVolume: number;

  // Camera & View
  cameraPresetId: string;
  cameraRequestCounter: number;
  cutawayAxis: CutawayAxis;
  cutawayOffset: number;
  xrayMode: boolean;
  show3DBadges: boolean;
  visibleSubsystems: Record<SubsystemId, boolean>;

  // Teardown & Inspector
  teardownProgress: number;
  autoTeardownDir: -1 | 0 | 1;
  selectedPartId: string | null;
  activeMicroCutaway: MicroCutawayType | null;

  // UI Navigation
  rightTab: RightPanelTab;
  narratorStepIndex: number;
  narratorActive: boolean;

  // Techstream CSV Playback
  csvLog: TechstreamLog | null;
  csvPlaybackActive: boolean;
  csvPlaying: boolean;
  csvSampleIndex: number;
  csvPlaybackAccumSec: number;
  csvActiveFfdIndex: number | null;

  // Actions
  setUiMode: (mode: UiMode) => void;
  tick: (dtSec: number) => void;
  stepSingleDegree: (deltaDeg: number) => void;
  setControl: <K extends keyof EngineControls>(key: K, value: EngineControls[K]) => void;
  setFault: <K extends keyof FaultState>(key: K, value: FaultState[K]) => void;
  setInjectorFault: (cylIndex: number, value: number) => void;
  setCompressionLoss: (cylIndex: number, value: number) => void;
  applyPreset: (presetId: string) => void;
  applyJsonScenario: (scenario: DiagnosticScenarioJSON, mergedFaults: FaultState) => void;
  resetHealthy: () => void;

  setPaused: (paused: boolean) => void;
  setTimeScale: (scale: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  requestCameraPreset: (presetId: string) => void;
  setCutawayAxis: (axis: CutawayAxis) => void;
  setCutawayOffset: (offset: number) => void;
  setXrayMode: (xray: boolean) => void;
  setShow3DBadges: (show: boolean) => void;
  toggleSubsystem: (sub: SubsystemId) => void;
  setAllSubsystemsVisible: () => void;

  setTeardownProgress: (progress: number) => void;
  setAutoTeardownDir: (dir: -1 | 0 | 1) => void;
  setSelectedPartId: (partId: string | null) => void;
  setActiveMicroCutaway: (type: MicroCutawayType | null) => void;

  setRightTab: (tab: RightPanelTab) => void;
  goToNarratorStep: (index: number) => void;
  setNarratorActive: (active: boolean) => void;

  loadCsvLog: (log: TechstreamLog) => void;
  clearCsvLog: () => void;
  setCsvSampleIndex: (idx: number) => void;
  setCsvPlaying: (playing: boolean) => void;
  selectCsvFreezeFrame: (ffdIdx: number | null) => void;
}

const BASIC_VISIBILITY: Record<SubsystemId, boolean> = {
  mechanical: true,
  intake_turbo: true,
  fuel: true,
  exhaust_dcat: true,
  cooling: false,
  lubrication: false,
  drivetrain_aux: false,
};

const ADVANCED_VISIBILITY: Record<SubsystemId, boolean> = {
  mechanical: true,
  intake_turbo: true,
  fuel: true,
  exhaust_dcat: true,
  cooling: true,
  lubrication: true,
  drivetrain_aux: true,
};

export const useSimulatorStore = create<SimulatorStore>((set, get) => ({
  uiMode: 'basic',

  controls: { ...DEFAULT_ENGINE_CONTROLS, targetRpm: 1650, throttle: 0.32 },
  faults: { ...DEFAULT_FAULT_STATE },
  telemetry: liveSim.telemetry,
  fpsEstimate: 60,
  activePresetId: 'healthy-baseline',
  realCaseMode: false,

  paused: false,
  timeScale: 0.08,
  soundEnabled: false,
  soundVolume: 0.65,

  cameraPresetId: 'overview',
  cameraRequestCounter: 0,
  cutawayAxis: 'none',
  cutawayOffset: 0.45,
  xrayMode: false,
  show3DBadges: false,
  visibleSubsystems: { ...BASIC_VISIBILITY },

  teardownProgress: 0,
  autoTeardownDir: 0,
  selectedPartId: null,
  activeMicroCutaway: null,

  rightTab: 'oscilloscope',
  narratorStepIndex: 0,
  narratorActive: false,

  csvLog: null,
  csvPlaybackActive: false,
  csvPlaying: false,
  csvSampleIndex: 0,
  csvPlaybackAccumSec: 0,
  csvActiveFfdIndex: null,

  setUiMode: (mode) =>
    set((s) => ({
      uiMode: mode,
      visibleSubsystems: mode === 'advanced' ? { ...ADVANCED_VISIBILITY } : { ...BASIC_VISIBILITY },
      rightTab: mode === 'basic' && (s.rightTab === 'json' || s.rightTab === 'csv') ? 'oscilloscope' : s.rightTab,
      cameraPresetId: mode === 'advanced' ? 'full_vehicle' : 'overview',
      cameraRequestCounter: s.cameraRequestCounter + 1,
    })),

  tick: (dtSec) => {
    const state = get();
    const dt = Math.min(0.05, Math.max(0.001, dtSec));

    // FPS estimator
    liveSim.frameCount++;
    liveSim.fpsAccumSec += dtSec;
    if (liveSim.fpsAccumSec >= 0.6) {
      liveSim.fpsEstimate = Math.round(liveSim.frameCount / liveSim.fpsAccumSec);
      liveSim.frameCount = 0;
      liveSim.fpsAccumSec = 0;
    }

    // Smooth auto-teardown
    let nextTeardown = state.teardownProgress;
    let nextAutoDir = state.autoTeardownDir;
    let teardownChanged = false;
    if (nextAutoDir !== 0) {
      nextTeardown = Math.max(0, Math.min(1, nextTeardown + nextAutoDir * dt * 0.28));
      teardownChanged = true;
      if (nextTeardown <= 0 || nextTeardown >= 1) {
        nextAutoDir = 0;
      }
    }

    // Techstream CSV playback
    let effectiveControls = state.controls;
    let nextCsvIdx = state.csvSampleIndex;
    let nextCsvAccum = state.csvPlaybackAccumSec;
    let csvIdxChanged = false;
    let csvOverrideSample = null;

    if (state.csvPlaybackActive && state.csvLog) {
      if (state.csvActiveFfdIndex !== null && state.csvLog.freezeFrames[state.csvActiveFfdIndex]) {
        csvOverrideSample = state.csvLog.freezeFrames[state.csvActiveFfdIndex].sample;
      } else if (state.csvLog.snapshotSamples.length > 0) {
        if (state.csvPlaying && !state.paused) {
          nextCsvAccum += dt;
          if (nextCsvAccum >= 0.75) {
            nextCsvAccum = 0;
            nextCsvIdx = (nextCsvIdx + 1) % state.csvLog.snapshotSamples.length;
            csvIdxChanged = true;
          }
        }
        csvOverrideSample = state.csvLog.snapshotSamples[nextCsvIdx] ?? null;
      }

      if (csvOverrideSample) {
        effectiveControls = {
          ...state.controls,
          targetRpm: csvOverrideSample.engineSpeedRpm ?? state.controls.targetRpm,
          keyOnEngineOff: (csvOverrideSample.engineSpeedRpm ?? 1) === 0,
          engineTempC: csvOverrideSample.coolantTempC ?? state.controls.engineTempC,
          throttle:
            csvOverrideSample.mapKpa !== undefined
              ? Math.max(0.05, Math.min(1, (csvOverrideSample.mapKpa - 96) / 135))
              : state.controls.throttle,
        };
      }
    }

    const { nextRuntime, telemetry: rawTelemetry } = stepEngineSimulation(
      liveSim.runtime,
      effectiveControls,
      state.faults,
      dt,
      state.timeScale,
      state.paused
    );

    let telemetry = rawTelemetry;
    if (csvOverrideSample) {
      const s = csvOverrideSample;
      const battV = s.batteryVoltageV ?? rawTelemetry.batteryVoltageV;
      const rpm = s.engineSpeedRpm !== undefined ? Math.round(s.engineSpeedRpm) : rawTelemetry.rpm;
      const chargingFaultActive = rpm > 120 && battV < 13.5;
      telemetry = {
        ...rawTelemetry,
        rpm,
        batteryVoltageV: battV,
        chargingFaultActive,
        coolantTempC: s.coolantTempC ?? rawTelemetry.coolantTempC,
        mafGs: s.mafGs ?? rawTelemetry.mafGs,
        mapKpa: s.mapKpa ?? rawTelemetry.mapKpa,
        actualRailPressureMpa: s.fuelPressMpa ?? rawTelemetry.actualRailPressureMpa,
        targetEgrPct: s.targetEgrPct ?? rawTelemetry.targetEgrPct,
        egrLiftSensorVoltPct: s.egrLiftSensorVoltPct ?? rawTelemetry.egrLiftSensorVoltPct,
        egrCloseLrnValV: s.egrCloseLrnValV ?? rawTelemetry.egrCloseLrnValV,
        actualThrottlePct: s.actualThrottlePct ?? rawTelemetry.actualThrottlePct,
        vntVanePct: s.vntCommandPct ?? rawTelemetry.vntVanePct,
        dpfDiffPressureKpa: s.dpfDiffPressureKpa ?? rawTelemetry.dpfDiffPressureKpa,
        exhaustTempB1S1C: s.exhaustTempB1S1C ?? rawTelemetry.exhaustTempB1S1C,
        exhaustTempB1S2C: s.exhaustTempB1S2C ?? rawTelemetry.exhaustTempB1S2C,
        exhaustFuelAdditionFb: s.exhaustFuelAdditionFb ?? rawTelemetry.exhaustFuelAdditionFb,
        injectorCorrections: s.injectorFeedback ?? rawTelemetry.injectorCorrections,
        statusLevel: chargingFaultActive ? 'charging_alert' : rawTelemetry.statusLevel,
        statusLabel: chargingFaultActive
          ? `CSV PLAYBACK — CHARGING FAULT: ${battV.toFixed(1)}V`
          : `CSV PLAYBACK (${rpm} RPM)`,
      };
    }

    // Mutate high-frequency liveSim directly (ZERO React render cost!)
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;

    if (!state.paused) {
      pushHistorySample({
        t: telemetry.timestampSec,
        rpm: telemetry.rpm,
        batteryV: telemetry.batteryVoltageV,
        targetRailMpa: telemetry.targetRailPressureMpa,
        actualRailMpa: telemetry.actualRailPressureMpa,
        mafGs: telemetry.mafGs,
        mapKpa: telemetry.mapKpa,
        targetEgrPct: telemetry.targetEgrPct,
        actualThrottlePct: telemetry.actualThrottlePct,
        dpfDiffKpa: telemetry.dpfDiffPressureKpa,
        b1s1C: telemetry.exhaustTempB1S1C,
        b1s2C: telemetry.exhaustTempB1S2C,
      });
    }

    // Throttle React HUD state updates to ~8 Hz (every 125ms) unless teardown/CSV index changed!
    liveSim.uiSyncAccumSec += dt;
    if (liveSim.uiSyncAccumSec >= 0.125 || teardownChanged || csvIdxChanged) {
      liveSim.uiSyncAccumSec = 0;
      set({
        telemetry,
        fpsEstimate: liveSim.fpsEstimate,
        ...(teardownChanged ? { teardownProgress: nextTeardown, autoTeardownDir: nextAutoDir } : {}),
        ...(csvIdxChanged ? { csvSampleIndex: nextCsvIdx, csvPlaybackAccumSec: nextCsvAccum } : { csvPlaybackAccumSec: nextCsvAccum }),
      });
    } else if (state.csvPlaybackActive && state.csvPlaying) {
      // keep accumulator advancing quietly
      state.csvPlaybackAccumSec = nextCsvAccum;
    }
  },

  stepSingleDegree: (deltaDeg) => {
    const nextAngle = (liveSim.runtime.crankAngleDeg + deltaDeg + 720) % 720;
    liveSim.runtime = { ...liveSim.runtime, crankAngleDeg: nextAngle };
    liveSim.telemetry = { ...liveSim.telemetry, crankAngleDeg: nextAngle };
    set({
      paused: true,
      telemetry: liveSim.telemetry,
    });
  },

  setControl: (key, value) =>
    set((s) => {
      const nextControls = { ...s.controls, [key]: value };
      if (key === 'tsbHosesDisconnected' && value === true) {
        nextControls.tsbPluggedHoseRegenTest = false;
      }
      if (key === 'tsbPluggedHoseRegenTest' && value === true) {
        nextControls.tsbHosesDisconnected = false;
        nextControls.dpnrRegenActive = true;
        nextControls.keyOnEngineOff = false;
        if (nextControls.targetRpm < 1800) nextControls.targetRpm = 2200;
      }
      if (key === 'keyOnEngineOff' && value === true) {
        nextControls.dpnrRegenActive = false;
        nextControls.tsbPluggedHoseRegenTest = false;
      }
      return { controls: nextControls, csvPlaybackActive: false };
    }),

  setFault: (key, value) =>
    set((s) => ({
      faults: { ...s.faults, [key]: value },
      activePresetId: 'custom',
    })),

  setInjectorFault: (cylIndex, value) =>
    set((s) => {
      const next: [number, number, number, number] = [...s.faults.injectorFaults];
      next[cylIndex] = value;
      return { faults: { ...s.faults, injectorFaults: next }, activePresetId: 'custom' };
    }),

  setCompressionLoss: (cylIndex, value) =>
    set((s) => {
      const next: [number, number, number, number] = [...s.faults.compressionLoss];
      next[cylIndex] = value;
      return { faults: { ...s.faults, compressionLoss: next }, activePresetId: 'custom' };
    }),

  applyPreset: (presetId) => {
    const preset = FAULT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const isRealCase = preset.id === 'my-avensis-real-case';
    set((s) => ({
      activePresetId: preset.id,
      realCaseMode: isRealCase,
      controls: buildControlsFromPreset(preset),
      faults: buildFaultStateFromPreset(preset),
      csvPlaybackActive: false,
      cameraPresetId: preset.recommendedCamera ?? s.cameraPresetId,
      cameraRequestCounter: preset.recommendedCamera
        ? s.cameraRequestCounter + 1
        : s.cameraRequestCounter,
    }));
  },

  applyJsonScenario: (scenario, mergedFaults) =>
    set((s) => ({
      activePresetId: scenario.id ?? 'custom-json',
      realCaseMode: (scenario.verifiedHealthySystems?.length ?? 0) > 0,
      faults: mergedFaults,
      controls: { ...DEFAULT_ENGINE_CONTROLS, ...(scenario.controls ?? {}) },
      csvPlaybackActive: false,
      cameraRequestCounter: s.cameraRequestCounter + 1,
    })),

  resetHealthy: () => {
    get().applyPreset('healthy-baseline');
  },

  setPaused: (paused) => set({ paused }),
  setTimeScale: (timeScale) => set({ timeScale }),
  setSoundEnabled: (soundEnabled) => {
    set({ soundEnabled });
  },
  setSoundVolume: (soundVolume) => set({ soundVolume: Math.max(0, Math.min(1, soundVolume)) }),
  requestCameraPreset: (cameraPresetId) =>
    set((s) => ({
      cameraPresetId,
      cameraRequestCounter: s.cameraRequestCounter + 1,
      cutawayAxis:
        cameraPresetId === 'cylinders'
          ? 'z'
          : cameraPresetId === 'overview' || cameraPresetId === 'full_vehicle'
          ? 'none'
          : s.cutawayAxis,
      cutawayOffset: cameraPresetId === 'cylinders' ? 0.48 : s.cutawayOffset,
    })),
  setCutawayAxis: (cutawayAxis) => set({ cutawayAxis }),
  setCutawayOffset: (cutawayOffset) => set({ cutawayOffset }),
  setXrayMode: (xrayMode) => set({ xrayMode }),
  setShow3DBadges: (show3DBadges) => set({ show3DBadges }),
  toggleSubsystem: (sub) =>
    set((s) => ({
      visibleSubsystems: {
        ...s.visibleSubsystems,
        [sub]: !s.visibleSubsystems[sub],
      },
    })),
  setAllSubsystemsVisible: () =>
    set({
      visibleSubsystems: { ...ADVANCED_VISIBILITY },
    }),

  setTeardownProgress: (teardownProgress) =>
    set({ teardownProgress: Math.max(0, Math.min(1, teardownProgress)), autoTeardownDir: 0 }),
  setAutoTeardownDir: (autoTeardownDir) => set({ autoTeardownDir }),
  setSelectedPartId: (selectedPartId) => set({ selectedPartId }),
  setActiveMicroCutaway: (activeMicroCutaway) => set({ activeMicroCutaway }),

  setRightTab: (rightTab) => set({ rightTab }),
  goToNarratorStep: (index) => {
    const clamped = Math.max(0, Math.min(AVENSIS_NARRATOR_STEPS.length - 1, index));
    const step = AVENSIS_NARRATOR_STEPS[clamped];
    const avensisPreset = FAULT_PRESETS[0];
    set((s) => ({
      narratorStepIndex: clamped,
      narratorActive: true,
      activePresetId: avensisPreset.id,
      realCaseMode: true,
      faults: buildFaultStateFromPreset(avensisPreset),
      controls: {
        ...buildControlsFromPreset(avensisPreset),
        ...(step.controlsOverride ?? {}),
      },
      cameraPresetId: step.cameraPresetId,
      cameraRequestCounter: s.cameraRequestCounter + 1,
      selectedPartId: step.highlightPartIds[0] ?? s.selectedPartId,
      csvPlaybackActive: false,
    }));
  },
  setNarratorActive: (narratorActive) => set({ narratorActive }),

  loadCsvLog: (log) => {
    const avensisPreset = FAULT_PRESETS[0];
    set({
      csvLog: log,
      csvPlaybackActive: true,
      csvPlaying: log.snapshotSamples.length > 0,
      csvSampleIndex: 0,
      csvPlaybackAccumSec: 0,
      csvActiveFfdIndex: log.snapshotSamples.length === 0 && log.freezeFrames.length > 0 ? 0 : null,
      faults: buildFaultStateFromPreset(avensisPreset),
      realCaseMode: true,
    });
  },
  clearCsvLog: () =>
    set({
      csvLog: null,
      csvPlaybackActive: false,
      csvPlaying: false,
      csvSampleIndex: 0,
      csvActiveFfdIndex: null,
    }),
  setCsvSampleIndex: (idx) =>
    set((s) => ({
      csvSampleIndex: Math.max(
        0,
        Math.min((s.csvLog?.snapshotSamples.length ?? 1) - 1, idx)
      ),
      csvActiveFfdIndex: null,
      csvPlaybackActive: true,
    })),
  setCsvPlaying: (csvPlaying) =>
    set({ csvPlaying, csvActiveFfdIndex: null, csvPlaybackActive: true }),
  selectCsvFreezeFrame: (ffdIdx) =>
    set({
      csvActiveFfdIndex: ffdIdx,
      csvPlaying: false,
      csvPlaybackActive: ffdIdx !== null,
    }),
}));
