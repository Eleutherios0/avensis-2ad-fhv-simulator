import { create } from 'zustand';
import {
  DEFAULT_ENGINE_CONTROLS,
  DEFAULT_FAULT_STATE,
} from '../engine/types';
import type {
  CarPaintId,
  DiagnosticScenarioJSON,
  EngineControls,
  FaultState,
  GameCameraMode,
  GraphicsQuality,
  SteeringControlMode,
  TechstreamLog,
  TelemetryFrame,
  TimeOfDayMode,
  WorldMode,
} from '../engine/types';
import { stepEngineSimulation } from '../engine/simulation';
import { createInitialOpenWorldState } from '../engine/worldVehiclePhysics';
import { TELEPORT_SPOTS } from '../engine/worldTerrain';
import { liveSim, pushHistorySample } from '../engine/liveState';
import { engineAudio, type AcousticPerspective } from '../engine/engineAudio';
import {
  FAULT_PRESETS,
  buildControlsFromPreset,
  buildFaultStateFromPreset,
} from '../data/faultPresets';
import type { MicroCutawayType, SubsystemId } from '../data/partsManifest';
import { AVENSIS_NARRATOR_STEPS } from '../data/narratorSteps';

export type CutawayAxis = 'none' | 'x' | 'y' | 'z';
export type RightPanelTab = 'oscilloscope' | 'dyno' | 'my_problem' | 'damage' | 'presets' | 'narrator' | 'json' | 'csv';
export type UiMode = 'basic' | 'advanced';
export type RealCaseSnapshotId = 'load_ffd' | 'idle_p0400' | 'koeo_b2799';
export type MobileSheetTab = 'none' | 'controls' | 'parts' | 'telemetry' | 'faults';

function lerpOpt(a: number | undefined, b: number | undefined, t: number): number | undefined {
  if (a === undefined && b === undefined) return undefined;
  if (a === undefined) return b;
  if (b === undefined) return a;
  return a + (b - a) * t;
}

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
  realCaseSnapshot: RealCaseSnapshotId;

  // Panel Layout
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;

  // Playback & Time
  paused: boolean;
  timeScale: number;
  soundEnabled: boolean;
  soundVolume: number;
  soundPerspective: AcousticPerspective;

  // Camera & View
  cameraPresetId: string;
  cameraRequestCounter: number;
  cutawayAxis: CutawayAxis;
  cutawayOffset: number;
  xrayMode: boolean;
  thermalViewMode: boolean;
  show3DBadges: boolean;
  visibleSubsystems: Record<SubsystemId, boolean>;

  // Teardown, Easy Part Separation & Ghost Isolation
  teardownProgress: number;
  partSpreadFactor: number;
  autoTeardownDir: -1 | 0 | 1;
  selectedPartId: string | null;
  isolatedSubsystem: SubsystemId | null;
  isolateSelectedPart: boolean;
  showGhostWheels: boolean;
  showWagonBody: boolean;
  showEngineCover: boolean;
  showChassisFrame: boolean;
  showLoadVectors: boolean;
  showRoadSurface: boolean;
  activeMicroCutaway: MicroCutawayType | null;

  // Mobile Responsive Drawer, Fullscreen Driving Cockpit & Phone Access Modal
  cockpitMode: boolean;
  steeringLocked: boolean;
  mobileSheetTab: MobileSheetTab;
  showPhoneModal: boolean;

  // Open-World Proving Ground, Flagship Graphics & Driving Cameras
  worldMode: WorldMode;
  timeOfDay: TimeOfDayMode;
  graphicsQuality: GraphicsQuality;
  gameCameraMode: GameCameraMode;
  carPaintId: CarPaintId;
  steeringControlMode: SteeringControlMode;

  // UI Navigation
  rightTab: RightPanelTab;
  narratorStepIndex: number;
  narratorActive: boolean;

  // Techstream CSV Playback
  csvLog: TechstreamLog | null;
  csvPlaybackActive: boolean;
  csvPlaying: boolean;
  csvSpeed: number;
  csvSampleIndex: number;
  csvPlaybackAccumSec: number;
  csvActiveFfdIndex: number | null;

  // Actions
  setUiMode: (mode: UiMode) => void;
  setLeftPanelCollapsed: (collapsed: boolean) => void;
  setRightPanelCollapsed: (collapsed: boolean) => void;
  tick: (dtSec: number) => void;
  stepSingleDegree: (deltaDeg: number) => void;
  setControl: <K extends keyof EngineControls>(key: K, value: EngineControls[K]) => void;
  turnIgnitionOff: () => void;
  turnIgnitionOn: () => void;
  startEngine: () => void;
  triggerColdStartDemo: () => void;
  setThermalViewMode: (thermal: boolean) => void;
  setFault: <K extends keyof FaultState>(key: K, value: FaultState[K]) => void;
  setInjectorFault: (cylIndex: number, value: number) => void;
  setCompressionLoss: (cylIndex: number, value: number) => void;
  applyPreset: (presetId: string) => void;
  applyRealCaseSnapshot: (snapshot: RealCaseSnapshotId) => void;
  applyJsonScenario: (scenario: DiagnosticScenarioJSON, mergedFaults: FaultState) => void;
  repairAllDamage: () => void;
  refuelTank: (liters?: number) => void;
  resetPerformanceTimers: () => void;
  toggleCruiseSet: () => void;
  nudgeCruiseSpeed: (deltaKmh: number) => void;
  resetHealthy: () => void;

  setPaused: (paused: boolean) => void;
  setTimeScale: (scale: number) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setSoundPerspective: (perspective: AcousticPerspective) => void;
  requestCameraPreset: (presetId: string) => void;
  setCutawayAxis: (axis: CutawayAxis) => void;
  setCutawayOffset: (offset: number) => void;
  setXrayMode: (xray: boolean) => void;
  setShow3DBadges: (show: boolean) => void;
  toggleSubsystem: (sub: SubsystemId) => void;
  setAllSubsystemsVisible: () => void;

  setTeardownProgress: (progress: number) => void;
  setPartSpreadFactor: (spread: number) => void;
  setAutoTeardownDir: (dir: -1 | 0 | 1) => void;
  setSelectedPartId: (partId: string | null) => void;
  setIsolatedSubsystem: (sub: SubsystemId | null) => void;
  setIsolateSelectedPart: (isolate: boolean) => void;
  setShowGhostWheels: (show: boolean) => void;
  setShowWagonBody: (show: boolean) => void;
  setShowEngineCover: (show: boolean) => void;
  setShowChassisFrame: (show: boolean) => void;
  setShowLoadVectors: (show: boolean) => void;
  setShowRoadSurface: (show: boolean) => void;
  setActiveMicroCutaway: (type: MicroCutawayType | null) => void;
  setMobileSheetTab: (tab: MobileSheetTab) => void;
  setCockpitMode: (enabled: boolean) => void;
  setSteeringLocked: (locked: boolean) => void;
  setShowPhoneModal: (show: boolean) => void;
  setWorldMode: (mode: WorldMode) => void;
  setTimeOfDay: (tod: TimeOfDayMode) => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  setGameCameraMode: (cam: GameCameraMode) => void;
  cycleGameCamera: () => void;
  setCarPaintId: (paint: CarPaintId) => void;
  setSteeringControlMode: (mode: SteeringControlMode) => void;
  teleportCar: (spotId: string) => void;
  resetCarUpright: () => void;

  setRightTab: (tab: RightPanelTab) => void;
  goToNarratorStep: (index: number) => void;
  setNarratorActive: (active: boolean) => void;

  loadCsvLog: (log: TechstreamLog) => void;
  clearCsvLog: () => void;
  setCsvSampleIndex: (idx: number) => void;
  setCsvPlaying: (playing: boolean) => void;
  setCsvSpeed: (speed: number) => void;
  selectCsvFreezeFrame: (ffdIdx: number | null) => void;
}

const BASIC_VISIBILITY: Record<SubsystemId, boolean> = {
  mechanical: true,
  intake_turbo: true,
  fuel: true,
  exhaust_dcat: true,
  cooling: true, // Radiator, Fans, Water Pump, Thermostat & Hoses visible by default!
  lubrication: true, // Oil Sump, Oil Pump, Pickup, Filter & Cooler visible by default!
  drivetrain_aux: true, // EA60 6-speed gearbox, clutch, differential, CV axles & wheels visible right away!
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

  controls: { ...DEFAULT_ENGINE_CONTROLS },
  faults: { ...DEFAULT_FAULT_STATE },
  telemetry: liveSim.telemetry,
  fpsEstimate: 60,
  activePresetId: 'healthy-baseline',
  realCaseMode: false,
  realCaseSnapshot: 'load_ffd',

  leftPanelCollapsed: false,
  rightPanelCollapsed: false,

  paused: false,
  timeScale: 1.0,
  soundEnabled: false,
  soundVolume: 0.78,
  soundPerspective: 'auto',

  cameraPresetId: 'open_hood',
  cameraRequestCounter: 0,
  cutawayAxis: 'none',
  cutawayOffset: 0.1,
  xrayMode: false,
  thermalViewMode: false,
  show3DBadges: false,
  visibleSubsystems: { ...ADVANCED_VISIBILITY },

  teardownProgress: 0,
  partSpreadFactor: 0,
  autoTeardownDir: 0,
  selectedPartId: null,
  isolatedSubsystem: null,
  isolateSelectedPart: false,
  showGhostWheels: false,
  showWagonBody: false,
  showEngineCover: false,
  showChassisFrame: false,
  showLoadVectors: false,
  showRoadSurface: false,
  activeMicroCutaway: null,
  cockpitMode:
    typeof window !== 'undefined' &&
    (window.innerWidth <= 960 || window.innerHeight <= 540),
  steeringLocked: false,
  mobileSheetTab: 'none',
  showPhoneModal: false,

  worldMode: 'lab_stand',
  timeOfDay: 'day',
  graphicsQuality: 'ultra',
  gameCameraMode: 'chase',
  carPaintId: 'blue_8s6',
  steeringControlMode: 'slider',

  rightTab: 'dyno',
  narratorStepIndex: 0,
  narratorActive: false,

  csvLog: null,
  csvPlaybackActive: false,
  csvPlaying: false,
  csvSpeed: 1.0,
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

  setLeftPanelCollapsed: (leftPanelCollapsed) => set({ leftPanelCollapsed }),
  setRightPanelCollapsed: (rightPanelCollapsed) => set({ rightPanelCollapsed }),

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

    // Techstream CSV playback with smooth sample-to-sample interpolation
    let effectiveControls = state.controls;
    let nextCsvIdx = state.csvSampleIndex;
    let nextCsvAccum = state.csvPlaybackAccumSec;
    let csvIdxChanged = false;
    let csvOverrideSample = null;
    let csvAlpha = 0;
    let csvNextSample = null;

    if (state.csvPlaybackActive && state.csvLog) {
      const stepInterval = 0.85 / Math.max(0.25, state.csvSpeed);
      if (state.csvActiveFfdIndex !== null && state.csvLog.freezeFrames[state.csvActiveFfdIndex]) {
        csvOverrideSample = state.csvLog.freezeFrames[state.csvActiveFfdIndex].sample;
      } else if (state.csvLog.snapshotSamples.length > 0) {
        if (state.csvPlaying && !state.paused) {
          nextCsvAccum += dt;
          if (nextCsvAccum >= stepInterval) {
            nextCsvAccum -= stepInterval;
            nextCsvIdx = (nextCsvIdx + 1) % state.csvLog.snapshotSamples.length;
            csvIdxChanged = true;
          }
          csvAlpha = Math.max(0, Math.min(1, nextCsvAccum / stepInterval));
        }
        csvOverrideSample = state.csvLog.snapshotSamples[nextCsvIdx] ?? null;
        csvNextSample =
          state.csvPlaying && state.csvLog.snapshotSamples.length > 1
            ? state.csvLog.snapshotSamples[(nextCsvIdx + 1) % state.csvLog.snapshotSamples.length] ?? null
            : null;
      }

      if (csvOverrideSample) {
        const interpRpm = lerpOpt(csvOverrideSample.engineSpeedRpm, csvNextSample?.engineSpeedRpm, csvAlpha);
        const interpEct = lerpOpt(csvOverrideSample.coolantTempC, csvNextSample?.coolantTempC, csvAlpha);
        const interpMap = lerpOpt(csvOverrideSample.mapKpa, csvNextSample?.mapKpa, csvAlpha);
        effectiveControls = {
          ...state.controls,
          targetRpm: interpRpm ?? state.controls.targetRpm,
          keyOnEngineOff: (interpRpm ?? 1) < 50,
          engineTempC: interpEct ?? state.controls.engineTempC,
          throttle:
            interpMap !== undefined
              ? Math.max(0.05, Math.min(1, (interpMap - 96) / 135))
              : state.controls.throttle,
        };
      }
    }

    const prevDamageEventId = liveSim.runtime.lastDamageEvent?.id ?? 0;

    const { nextRuntime, telemetry: rawTelemetry } = stepEngineSimulation(
      liveSim.runtime,
      effectiveControls,
      state.faults,
      dt,
      state.timeScale,
      state.paused,
      state.worldMode
    );

    const newDamageEv = rawTelemetry.damage.lastEvent;
    const damageEventTriggered = Boolean(newDamageEv && newDamageEv.id !== prevDamageEventId);
    if (damageEventTriggered && newDamageEv && state.soundEnabled) {
      if (newDamageEv.part === 'valvetrain') {
        engineAudio.playDamageSound('money_shift');
      } else if (newDamageEv.part === 'gearbox') {
        engineAudio.playDamageSound('gear_grind');
      } else if (newDamageEv.part === 'clutch') {
        engineAudio.playDamageSound('clutch_burn');
      } else {
        engineAudio.playDamageSound('warning');
      }
    }

    let telemetry = rawTelemetry;
    if (csvOverrideSample) {
      const s = csvOverrideSample;
      const n = csvNextSample;
      const battV = Number((lerpOpt(s.batteryVoltageV, n?.batteryVoltageV, csvAlpha) ?? rawTelemetry.batteryVoltageV).toFixed(2));
      const rpmFloat = lerpOpt(s.engineSpeedRpm, n?.engineSpeedRpm, csvAlpha);
      const rpm = rpmFloat !== undefined ? Math.round(rpmFloat) : rawTelemetry.rpm;
      const chargingFaultActive = rpm > 120 && battV < 13.5;
      const dpfDiff = Number((lerpOpt(s.dpfDiffPressureKpa, n?.dpfDiffPressureKpa, csvAlpha) ?? rawTelemetry.dpfDiffPressureKpa).toFixed(3));
      const b1s1 = Number((lerpOpt(s.exhaustTempB1S1C, n?.exhaustTempB1S1C, csvAlpha) ?? rawTelemetry.exhaustTempB1S1C).toFixed(1));
      const b1s2 = Number((lerpOpt(s.exhaustTempB1S2C, n?.exhaustTempB1S2C, csvAlpha) ?? rawTelemetry.exhaustTempB1S2C).toFixed(1));
      telemetry = {
        ...rawTelemetry,
        rpm,
        batteryVoltageV: battV,
        chargingFaultActive,
        coolantTempC: Number((lerpOpt(s.coolantTempC, n?.coolantTempC, csvAlpha) ?? rawTelemetry.coolantTempC).toFixed(1)),
        mafGs: Number((lerpOpt(s.mafGs, n?.mafGs, csvAlpha) ?? rawTelemetry.mafGs).toFixed(2)),
        mapKpa: Number((lerpOpt(s.mapKpa, n?.mapKpa, csvAlpha) ?? rawTelemetry.mapKpa).toFixed(1)),
        actualRailPressureMpa: Number((lerpOpt(s.fuelPressMpa, n?.fuelPressMpa, csvAlpha) ?? rawTelemetry.actualRailPressureMpa).toFixed(1)),
        targetEgrPct: Number((lerpOpt(s.targetEgrPct, n?.targetEgrPct, csvAlpha) ?? rawTelemetry.targetEgrPct).toFixed(1)),
        egrLiftSensorVoltPct: Number((lerpOpt(s.egrLiftSensorVoltPct, n?.egrLiftSensorVoltPct, csvAlpha) ?? rawTelemetry.egrLiftSensorVoltPct).toFixed(1)),
        egrCloseLrnValV: s.egrCloseLrnValV ?? rawTelemetry.egrCloseLrnValV,
        actualThrottlePct: Number((lerpOpt(s.actualThrottlePct, n?.actualThrottlePct, csvAlpha) ?? rawTelemetry.actualThrottlePct).toFixed(1)),
        vntVanePct: Number((lerpOpt(s.vntCommandPct, n?.vntCommandPct, csvAlpha) ?? rawTelemetry.vntVanePct).toFixed(1)),
        dpfDiffPressureKpa: dpfDiff,
        exhaustTempB1S1C: b1s1,
        exhaustTempB1S2C: b1s2,
        exhaustFuelAdditionFb: s.exhaustFuelAdditionFb ?? rawTelemetry.exhaustFuelAdditionFb,
        injectorCorrections: s.injectorFeedback ?? rawTelemetry.injectorCorrections,
        statusLevel: chargingFaultActive ? 'charging_alert' : rawTelemetry.statusLevel,
        statusLabel: chargingFaultActive
          ? `CSV PLAYBACK — CHARGING FAULT: ${battV.toFixed(1)}V`
          : `CSV PLAYBACK (${rpm} RPM)`,
      };
    }

    // Spring-loaded ignition key: automatically release 'start' back to 'ig_on' once cranking catches or stalls!
    const keySpringReturn =
      state.controls.ignitionKey === 'start' &&
      (nextRuntime.ignitionState === 'running' || nextRuntime.ignitionState === 'stalled');

    // Authentic Toyota Cruise Control auto-cancel latch (Brake, Clutch, Gear<3, Speed<36, C1201 fault, TRC/ABS slip!)
    const cruiseAutoCancelled =
      state.controls.cruiseActive && !rawTelemetry.traction.cruiseActive;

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

    // Throttle React HUD state updates to ~8 Hz (every 125ms) unless teardown/CSV/ignition/damage/cruise state changed!
    liveSim.uiSyncAccumSec += dt;
    if (
      liveSim.uiSyncAccumSec >= 0.125 ||
      teardownChanged ||
      csvIdxChanged ||
      keySpringReturn ||
      damageEventTriggered ||
      cruiseAutoCancelled
    ) {
      liveSim.uiSyncAccumSec = 0;
      set((s) => ({
        telemetry,
        fpsEstimate: liveSim.fpsEstimate,
        ...(keySpringReturn || cruiseAutoCancelled
          ? {
              controls: {
                ...s.controls,
                ...(keySpringReturn ? { ignitionKey: 'ig_on' as const } : {}),
                ...(cruiseAutoCancelled ? { cruiseActive: false } : {}),
              },
            }
          : {}),
        ...(teardownChanged ? { teardownProgress: nextTeardown, autoTeardownDir: nextAutoDir } : {}),
        ...(csvIdxChanged ? { csvSampleIndex: nextCsvIdx, csvPlaybackAccumSec: nextCsvAccum } : { csvPlaybackAccumSec: nextCsvAccum }),
      }));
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
        nextControls.tsbMaf3000Test = false;
      }
      if (key === 'tsbPluggedHoseRegenTest' && value === true) {
        nextControls.tsbHosesDisconnected = false;
        nextControls.tsbMaf3000Test = false;
        nextControls.dpnrRegenActive = true;
        nextControls.keyOnEngineOff = false;
        if (nextControls.targetRpm < 1800) nextControls.targetRpm = 2200;
      }
      if (key === 'tsbMaf3000Test' && value === true) {
        nextControls.tsbHosesDisconnected = false;
        nextControls.tsbPluggedHoseRegenTest = false;
        nextControls.dpnrRegenActive = false;
        nextControls.keyOnEngineOff = false;
        nextControls.targetRpm = 3000;
        nextControls.throttle = 0.06;
      }
      if ((key === 'targetRpm' || key === 'throttle') && s.controls.tsbMaf3000Test) {
        nextControls.tsbMaf3000Test = false;
      }
      if (key === 'keyOnEngineOff' && value === true) {
        nextControls.dpnrRegenActive = false;
        nextControls.tsbPluggedHoseRegenTest = false;
        nextControls.tsbMaf3000Test = false;
      }
      return { controls: nextControls, csvPlaybackActive: false };
    }),

  turnIgnitionOff: () =>
    set((s) => ({
      controls: {
        ...s.controls,
        ignitionKey: 'off',
        keyOnEngineOff: true,
        throttle: 0,
      },
    })),

  turnIgnitionOn: () =>
    set((s) => ({
      controls: {
        ...s.controls,
        ignitionKey: 'ig_on',
        keyOnEngineOff: true,
        throttle: 0,
      },
    })),

  startEngine: () =>
    set((s) => ({
      paused: false,
      controls: {
        ...s.controls,
        ignitionKey: 'start',
        keyOnEngineOff: false,
      },
    })),

  triggerColdStartDemo: () => {
    // Reset entire engine thermal state to 20°C ambient cold, show cooling/lubrication + thermal colors, and trigger full startup!
    liveSim.runtime.ignitionState = 'ig_on';
    liveSim.runtime.currentRpm = 0;
    liveSim.runtime.vehicleSpeedMps = 0;
    liveSim.runtime.preheatTimerSec = 0;
    liveSim.runtime.crankTimerSec = 0;
    liveSim.runtime.starterBendixEngagement = 0;
    liveSim.runtime.currentCoolantC = 20;
    liveSim.runtime.lastControlTempC = 20;
    liveSim.runtime.currentRadiatorC = 20;
    liveSim.runtime.currentOilC = 20;
    liveSim.runtime.currentCylWallC = 20;
    liveSim.runtime.currentExhManifoldC = 20;
    liveSim.runtime.currentGlowTipC = 20;
    liveSim.runtime.currentBrakeRotorC = 20;
    liveSim.runtime.currentB1S1C = 20;
    liveSim.runtime.currentB1S2C = 20;
    liveSim.runtime.currentRailMpa = 0.39;
    liveSim.runtime.stallReason = null;

    set((s) => ({
      paused: false,
      thermalViewMode: true,
      showWagonBody: false, // Clear unobstructed view of Starter Bendix, Glow Plugs, Pistons & Thermostat Warm-up!
      visibleSubsystems: {
        ...s.visibleSubsystems,
        mechanical: true,
        fuel: true,
        intake_turbo: true,
        exhaust_dcat: true,
        cooling: true,
        lubrication: true,
        drivetrain_aux: true,
      },
      cameraPresetId: 'starter_startup',
      cameraRequestCounter: s.cameraRequestCounter + 1,
      controls: {
        ...s.controls,
        driveMode: 'realistic',
        autoWarmupEnabled: true,
        engineTempC: 20,
        coldStartMode: true,
        selectedGear: 0,
        throttle: 0,
        brakePedalPct: 0,
        clutchPedalPct: 0,
        ignitionKey: 'start',
        keyOnEngineOff: false,
      },
    }));
  },

  setThermalViewMode: (thermal) =>
    set((s) => ({
      thermalViewMode: thermal,
      visibleSubsystems: thermal
        ? { ...s.visibleSubsystems, cooling: true, lubrication: true }
        : s.visibleSubsystems,
    })),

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
    const isHealthy = preset.id === 'healthy-baseline';
    const nextControls = buildControlsFromPreset(preset);
    if (isHealthy) {
      nextControls.driveMode = 'realistic';
      nextControls.selectedGear = 0;
      nextControls.throttle = 0;
      nextControls.brakePedalPct = 0;
      nextControls.clutchPedalPct = 0;
      nextControls.ignitionKey = 'ig_on';
      nextControls.keyOnEngineOff = false;
      liveSim.runtime.ignitionState = 'running';
      liveSim.runtime.currentRpm = 800;
      liveSim.runtime.vehicleSpeedMps = 0;
      liveSim.runtime.stallReason = null;
    } else {
      nextControls.driveMode = 'dyno_lock';
      nextControls.ignitionKey = 'ig_on';
      liveSim.runtime.ignitionState = nextControls.keyOnEngineOff ? 'ig_on' : 'running';
      liveSim.runtime.stallReason = null;
    }
    set((s) => ({
      activePresetId: preset.id,
      realCaseMode: isRealCase,
      realCaseSnapshot: 'load_ffd',
      controls: nextControls,
      faults: buildFaultStateFromPreset(preset),
      csvPlaybackActive: false,
      cameraPresetId: preset.recommendedCamera ?? s.cameraPresetId,
      cameraRequestCounter: preset.recommendedCamera
        ? s.cameraRequestCounter + 1
        : s.cameraRequestCounter,
    }));
  },

  applyRealCaseSnapshot: (snapshot) => {
    const avensisPreset = FAULT_PRESETS[0];
    const baseFaults = buildFaultStateFromPreset(avensisPreset);
    const baseControls = buildControlsFromPreset(avensisPreset);

    const snapshotConfig: Record<
      RealCaseSnapshotId,
      { controls: Partial<EngineControls>; cam: string }
    > = {
      load_ffd: {
        controls: {
          driveMode: 'dyno_lock',
          ignitionKey: 'ig_on',
          targetRpm: 2693,
          throttle: 0.705,
          engineTempC: 89,
          dpnrRegenActive: true,
          keyOnEngineOff: false,
          tsbHosesDisconnected: false,
          tsbPluggedHoseRegenTest: false,
          tsbMaf3000Test: false,
        },
        cam: 'dpnr_diff',
      },
      idle_p0400: {
        controls: {
          driveMode: 'dyno_lock',
          ignitionKey: 'ig_on',
          targetRpm: 1000,
          throttle: 0.08,
          engineTempC: 54,
          dpnrRegenActive: false,
          keyOnEngineOff: false,
          tsbHosesDisconnected: false,
          tsbPluggedHoseRegenTest: false,
          tsbMaf3000Test: false,
        },
        cam: 'intake_egr',
      },
      koeo_b2799: {
        controls: {
          driveMode: 'dyno_lock',
          ignitionKey: 'ig_on',
          targetRpm: 0,
          throttle: 0,
          engineTempC: 43,
          dpnrRegenActive: false,
          keyOnEngineOff: true,
          tsbHosesDisconnected: false,
          tsbPluggedHoseRegenTest: false,
          tsbMaf3000Test: false,
        },
        cam: 'charging',
      },
    };

    const cfg = snapshotConfig[snapshot];
    set((s) => ({
      activePresetId: avensisPreset.id,
      realCaseMode: true,
      realCaseSnapshot: snapshot,
      faults: baseFaults,
      controls: { ...baseControls, ...cfg.controls },
      csvPlaybackActive: false,
      cameraPresetId: cfg.cam,
      cameraRequestCounter: s.cameraRequestCounter + 1,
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

  repairAllDamage: () => {
    const rt = liveSim.runtime;
    const wasDestroyed = rt.valvetrainHealth <= 0 || rt.headGasketHealth <= 0;
    rt.valvetrainHealth = 100;
    rt.gearboxHealth = 100;
    rt.clutchHealth = 100;
    rt.headGasketHealth = 100;
    rt.turboHealth = 100;
    rt.brakesHealth = 100;
    rt.clutchTempC = 28;
    rt.currentBrakeRotorC = 22;
    rt.peakOverRevRpm = 0;
    rt.damageCooldowns = {};
    rt.lastDamageEvent = null;
    rt.damageEventLog = [];
    rt.stallShudder = 0;
    if (wasDestroyed) {
      rt.stalled = false;
      rt.stallReason = null;
      rt.ignitionState = 'running';
      rt.currentRpm = 800;
      rt.vehicleSpeedMps = 0;
    }
    const s = get();
    const { nextRuntime, telemetry } = stepEngineSimulation(
      rt,
      wasDestroyed ? { ...s.controls, selectedGear: 0, throttle: 0, brakePedalPct: 0, clutchPedalPct: 0, ignitionKey: 'ig_on' } : s.controls,
      s.faults,
      0.016,
      s.timeScale,
      s.paused
    );
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;
    set((prev) => ({
      telemetry,
      ...(wasDestroyed
        ? {
            controls: {
              ...prev.controls,
              selectedGear: 0,
              throttle: 0,
              brakePedalPct: 0,
              clutchPedalPct: 0,
              ignitionKey: 'ig_on',
            },
          }
        : {}),
    }));
  },

  refuelTank: (liters = 60) => {
    const rt = liveSim.runtime;
    rt.fuelTankLiters = Math.max(0, Math.min(60, liters));
    if (rt.stalled && rt.stallReason?.includes('Yanacaq')) {
      rt.stalled = false;
      rt.stallReason = null;
      rt.ignitionState = 'running';
      rt.currentRpm = 800;
    }
    const s = get();
    const { nextRuntime, telemetry } = stepEngineSimulation(rt, s.controls, s.faults, 0.016, s.timeScale, s.paused);
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;
    set({ telemetry });
  },

  resetPerformanceTimers: () => {
    const rt = liveSim.runtime;
    rt.accelArmed = rt.vehicleSpeedMps * 3.6 < 0.8;
    rt.accelRunning = false;
    rt.accelTimerSec = 0;
    rt.accelDistM = 0;
    rt.zeroTo60Sec = null;
    rt.zeroTo100Sec = null;
    rt.zeroTo160Sec = null;
    rt.quarterMileSec = null;
    rt.quarterMileTrapKmh = null;
    rt.elastArmed = true;
    rt.elastRunning = false;
    rt.elastTimerSec = 0;
    rt.eightyTo120Sec = null;
    rt.brakeTestArmed = false;
    rt.brakeTestRunning = false;
    rt.brakeTestTimerSec = 0;
    rt.brakeTestDistM = 0;
    rt.hundredToZeroSec = null;
    rt.hundredToZeroMeters = null;
    rt.tripDistanceKm = 0;
    rt.tripVirtualDistKm = 2.0;
    rt.tripVirtualFuelL = 0.136;
    const s = get();
    const { nextRuntime, telemetry } = stepEngineSimulation(rt, s.controls, s.faults, 0.016, s.timeScale, s.paused);
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;
    set({ telemetry });
  },

  toggleCruiseSet: () => {
    const s = get();
    if (s.controls.cruiseActive) {
      if (s.soundEnabled) engineAudio.playClusterBeep('info');
      set({ controls: { ...s.controls, cruiseActive: false } });
      return;
    }
    const curKmh = liveSim.telemetry.vehicleSpeedKmh;
    if (
      curKmh >= 38 &&
      (s.controls.selectedGear ?? 0) >= 3 &&
      !liveSim.telemetry.traction.c1201VscTrcDisabled
    ) {
      if (s.soundEnabled) engineAudio.playClusterBeep('info');
      liveSim.runtime.cruiseIntegral = s.controls.throttle * 0.55;
      set({
        controls: {
          ...s.controls,
          cruiseActive: true,
          cruiseTargetKmh: Math.min(200, Math.max(40, Math.round(curKmh))),
        },
      });
    }
  },

  nudgeCruiseSpeed: (deltaKmh) =>
    set((s) => ({
      controls: {
        ...s.controls,
        cruiseTargetKmh: Math.min(200, Math.max(40, Math.round((s.controls.cruiseTargetKmh ?? 90) + deltaKmh))),
      },
    })),

  resetHealthy: () => {
    liveSim.runtime.fuelTankLiters = 48.0;
    get().repairAllDamage();
    get().applyPreset('healthy-baseline');
  },

  setPaused: (paused) => set({ paused }),
  setTimeScale: (timeScale) => set({ timeScale }),
  setSoundEnabled: (soundEnabled) => {
    engineAudio.setEnabled(soundEnabled);
    set({ soundEnabled });
  },
  setSoundVolume: (soundVolume) => set({ soundVolume: Math.max(0, Math.min(1, soundVolume)) }),
  setSoundPerspective: (soundPerspective) => {
    engineAudio.setPerspective(soundPerspective);
    set({ soundPerspective });
  },
  requestCameraPreset: (cameraPresetId) =>
    set((s) => ({
      cameraPresetId,
      gameCameraMode: 'preset',
      cameraRequestCounter: s.cameraRequestCounter + 1,
      cutawayAxis:
        cameraPresetId === 'cylinders'
          ? 'z'
          : cameraPresetId === 'overview' || cameraPresetId === 'full_vehicle'
          ? 'none'
          : s.cutawayAxis,
      cutawayOffset: cameraPresetId === 'cylinders' ? 0.1 : s.cutawayOffset,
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
      isolatedSubsystem: null,
      isolateSelectedPart: false,
    }),

  setTeardownProgress: (teardownProgress) =>
    set({ teardownProgress: Math.max(0, Math.min(1, teardownProgress)), autoTeardownDir: 0 }),
  setPartSpreadFactor: (partSpreadFactor) =>
    set({ partSpreadFactor: Math.max(0, Math.min(1, partSpreadFactor)) }),
  setAutoTeardownDir: (autoTeardownDir) => set({ autoTeardownDir }),
  setSelectedPartId: (selectedPartId) =>
    set((s) => ({
      selectedPartId,
      isolateSelectedPart: selectedPartId === null ? false : s.isolateSelectedPart,
    })),
  setIsolatedSubsystem: (isolatedSubsystem) =>
    set((s) => ({
      isolatedSubsystem,
      visibleSubsystems: isolatedSubsystem
        ? { ...s.visibleSubsystems, [isolatedSubsystem]: true }
        : s.visibleSubsystems,
    })),
  setIsolateSelectedPart: (isolateSelectedPart) => set({ isolateSelectedPart }),
  setShowGhostWheels: (showGhostWheels) => set({ showGhostWheels }),
  setShowWagonBody: (showWagonBody) => set({ showWagonBody }),
  setShowEngineCover: (showEngineCover) => set({ showEngineCover }),
  setShowChassisFrame: (showChassisFrame) => set({ showChassisFrame }),
  setShowLoadVectors: (showLoadVectors) => set({ showLoadVectors }),
  setShowRoadSurface: (showRoadSurface) => set({ showRoadSurface }),
  setActiveMicroCutaway: (activeMicroCutaway) => set({ activeMicroCutaway }),
  setMobileSheetTab: (mobileSheetTab) => set({ mobileSheetTab }),
  setCockpitMode: (cockpitMode) => set({ cockpitMode, mobileSheetTab: 'none' }),
  setSteeringLocked: (steeringLocked) => set({ steeringLocked }),
  setShowPhoneModal: (showPhoneModal) => set({ showPhoneModal }),

  setWorldMode: (worldMode) =>
    set((s) => {
      if (worldMode === 'open_world') {
        return {
          worldMode,
          timeScale: 1.0,
          gameCameraMode: 'chase',
          showWagonBody: true,
          showRoadSurface: true,
          visibleSubsystems: { ...ADVANCED_VISIBILITY },
          controls: {
            ...s.controls,
            driveMode: 'realistic',
            hoodOpen: false,
          },
        };
      }
      return {
        worldMode,
        gameCameraMode: 'preset',
        showLoadVectors: true,
        cameraPresetId: 'overview',
        cameraRequestCounter: s.cameraRequestCounter + 1,
        controls: {
          ...s.controls,
          hoodOpen: true,
        },
      };
    }),

  setTimeOfDay: (timeOfDay) =>
    set((s) => ({
      timeOfDay,
      controls: {
        ...s.controls,
        headlightsOn: timeOfDay === 'night' || timeOfDay === 'sunset',
      },
    })),

  setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),

  setGameCameraMode: (gameCameraMode) =>
    set((s) => ({
      gameCameraMode,
      cameraRequestCounter: s.cameraRequestCounter + 1,
    })),

  cycleGameCamera: () =>
    set((s) => {
      const order: GameCameraMode[] = ['chase', 'chase_far', 'hood', 'interior', 'suspension_fl', 'orbit'];
      const idx = order.indexOf(s.gameCameraMode);
      const next = order[(idx + 1) % order.length];
      return {
        gameCameraMode: next,
        cameraRequestCounter: s.cameraRequestCounter + 1,
      };
    }),

  setCarPaintId: (carPaintId) => set({ carPaintId }),

  setSteeringControlMode: (steeringControlMode) => set({ steeringControlMode }),

  teleportCar: (spotId) => {
    const spot = TELEPORT_SPOTS.find((p) => p.id === spotId) ?? TELEPORT_SPOTS[0];
    liveSim.runtime.openWorld = createInitialOpenWorldState(spot.xM, spot.zM, spot.yawRad);
    liveSim.runtime.vehicleSpeedMps = 0;
    liveSim.runtime.stallShudder = 0;
    const s = get();
    const nextControls = {
      ...s.controls,
      driveMode: 'realistic' as const,
      throttle: 0,
      brakePedalPct: 0,
      handbrake: false,
      steeringInput: 0,
    };
    const { nextRuntime, telemetry } = stepEngineSimulation(
      liveSim.runtime,
      nextControls,
      s.faults,
      0.016,
      1.0,
      false,
      'open_world'
    );
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;
    set((prev) => ({
      worldMode: 'open_world',
      timeScale: 1.0,
      telemetry,
      controls: nextControls,
      gameCameraMode: prev.gameCameraMode === 'preset' ? 'chase' : prev.gameCameraMode,
      cameraRequestCounter: prev.cameraRequestCounter + 1,
    }));
  },

  resetCarUpright: () => {
    const ow = liveSim.runtime.openWorld;
    liveSim.runtime.openWorld = createInitialOpenWorldState(ow.posXM, ow.posZM, ow.yawRad);
    liveSim.runtime.vehicleSpeedMps = 0;
    const s = get();
    const { nextRuntime, telemetry } = stepEngineSimulation(
      liveSim.runtime,
      { ...s.controls, throttle: 0, brakePedalPct: 0, handbrake: false },
      s.faults,
      0.016,
      s.timeScale,
      false,
      s.worldMode
    );
    liveSim.runtime = nextRuntime;
    liveSim.telemetry = telemetry;
    set({
      telemetry,
      controls: { ...s.controls, throttle: 0, brakePedalPct: 0, handbrake: false },
    });
  },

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
  setCsvSpeed: (csvSpeed) => set({ csvSpeed: Math.max(0.25, Math.min(4, csvSpeed)) }),
  selectCsvFreezeFrame: (ffdIdx) =>
    set({
      csvActiveFfdIndex: ffdIdx,
      csvPlaying: false,
      csvPlaybackActive: ffdIdx !== null,
    }),
}));
