import type { FaultState, TelemetryFrame } from './types';

/**
 * Procedural Web Audio API sound engine for the Toyota 2AD-FHV (2.2L D-CAT Inline-4 Diesel).
 * Synthesizes realistic, continuous RPM- & fault-reactive engine audio with zero external files:
 *  - Inline-4 firing rumble (fundamental + 2nd/3rd harmonics, f = RPM/30 Hz)
 *  - Common-rail piezo diesel clatter (stronger on cold start / injector knock)
 *  - VNT turbocharger turbine whistle (scales with MAP boost pressure)
 *  - Boost hose leak hiss (P0299)
 *  - Exhaust / tailpipe gas rush + P0400 intake throttle wheeze
 */
class DieselEngineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Combustion rumble oscillators
  private oscFund: OscillatorNode | null = null;
  private oscHarm2: OscillatorNode | null = null;
  private oscHarm3: OscillatorNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;

  // Diesel piezo clatter (AM-modulated filtered noise + sawtooth pulse)
  private clatterOsc: OscillatorNode | null = null;
  private clatterFilter: BiquadFilterNode | null = null;
  private clatterGain: GainNode | null = null;

  // VNT Turbo whistle
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;

  // Exhaust & Boost-Leak airflow noise
  private exhaustFilter: BiquadFilterNode | null = null;
  private exhaustGain: GainNode | null = null;
  private leakFilter: BiquadFilterNode | null = null;
  private leakGain: GainNode | null = null;

  // Firing-rate LFO modulating exhaust & clatter pulsation
  private pulseLfo: OscillatorNode | null = null;
  private pulseLfoGain: GainNode | null = null;

  private initialized = false;
  private enabled = false;

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public init(): boolean {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return true;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master gain with gentle soft-clipping compressor
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = masterGain;

    // 1. Inline-4 Diesel Combustion Rumble
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 180;
    rumbleFilter.Q.value = 2.4;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.42;
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(masterGain);

    const oscFund = ctx.createOscillator();
    oscFund.type = 'sawtooth';
    oscFund.frequency.value = 28;
    const gFund = ctx.createGain();
    gFund.gain.value = 0.65;
    oscFund.connect(gFund);
    gFund.connect(rumbleFilter);

    const oscHarm2 = ctx.createOscillator();
    oscHarm2.type = 'triangle';
    oscHarm2.frequency.value = 56;
    const gHarm2 = ctx.createGain();
    gHarm2.gain.value = 0.42;
    oscHarm2.connect(gHarm2);
    gHarm2.connect(rumbleFilter);

    const oscHarm3 = ctx.createOscillator();
    oscHarm3.type = 'sawtooth';
    oscHarm3.frequency.value = 84;
    const gHarm3 = ctx.createGain();
    gHarm3.gain.value = 0.22;
    oscHarm3.connect(gHarm3);
    gHarm3.connect(rumbleFilter);

    // 2. Classic Common-Rail Diesel Piezo Clatter / Knock
    const clatterOsc = ctx.createOscillator();
    clatterOsc.type = 'sawtooth';
    clatterOsc.frequency.value = 28;

    const clatterFilter = ctx.createBiquadFilter();
    clatterFilter.type = 'bandpass';
    clatterFilter.frequency.value = 1650;
    clatterFilter.Q.value = 2.8;

    const clatterGain = ctx.createGain();
    clatterGain.gain.value = 0.14;
    clatterOsc.connect(clatterFilter);
    clatterFilter.connect(clatterGain);
    clatterGain.connect(masterGain);

    // 3. VNT Turbocharger Spool Whistle
    const turboOsc = ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 2100;

    const turboGain = ctx.createGain();
    turboGain.gain.value = 0.0;
    turboOsc.connect(turboGain);
    turboGain.connect(masterGain);

    // 4. Exhaust Gas Flow & Boost Leak Hiss (looped white noise)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.createNoiseBuffer(ctx);
    noiseSource.loop = true;

    const exhaustFilter = ctx.createBiquadFilter();
    exhaustFilter.type = 'bandpass';
    exhaustFilter.frequency.value = 240;
    exhaustFilter.Q.value = 0.9;

    const exhaustGain = ctx.createGain();
    exhaustGain.gain.value = 0.22;
    noiseSource.connect(exhaustFilter);
    exhaustFilter.connect(exhaustGain);
    exhaustGain.connect(masterGain);

    const leakFilter = ctx.createBiquadFilter();
    leakFilter.type = 'bandpass';
    leakFilter.frequency.value = 3800;
    leakFilter.Q.value = 1.6;

    const leakGain = ctx.createGain();
    leakGain.gain.value = 0.0;
    noiseSource.connect(leakFilter);
    leakFilter.connect(leakGain);
    leakGain.connect(masterGain);

    // 5. Firing-Rate LFO modulating exhaust throbbing
    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.value = 28;
    const pulseLfoGain = ctx.createGain();
    pulseLfoGain.gain.value = 0.1;
    pulseLfo.connect(pulseLfoGain);
    pulseLfoGain.connect(exhaustGain.gain);

    // Start all sources
    oscFund.start();
    oscHarm2.start();
    oscHarm3.start();
    clatterOsc.start();
    turboOsc.start();
    noiseSource.start();
    pulseLfo.start();

    this.oscFund = oscFund;
    this.oscHarm2 = oscHarm2;
    this.oscHarm3 = oscHarm3;
    this.rumbleFilter = rumbleFilter;
    this.rumbleGain = rumbleGain;
    this.clatterOsc = clatterOsc;
    this.clatterFilter = clatterFilter;
    this.clatterGain = clatterGain;
    this.turboOsc = turboOsc;
    this.turboGain = turboGain;
    this.exhaustFilter = exhaustFilter;
    this.exhaustGain = exhaustGain;
    this.leakFilter = leakFilter;
    this.leakGain = leakGain;
    this.pulseLfo = pulseLfo;
    this.pulseLfoGain = pulseLfoGain;
    this.initialized = true;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return true;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }

  public update(
    telemetry: TelemetryFrame,
    faults: FaultState,
    volume: number,
    paused: boolean,
    coldStart: boolean,
    tsbHosesDisconnected: boolean = false,
    timeScale: number = 0.08
  ): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (!this.enabled || paused || (telemetry.rpm < 90 && !telemetry.crankingActive) || telemetry.stalled) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Realistic Diesel Starter Motor Cranking Sound (~245 RPM gear whine + 4-cyl compression chug!)
    if (telemetry.crankingActive) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.001, volume * 0.42), now, 0.04);
      const crankPulse = 0.5 + 0.5 * Math.sin(now * 26);
      if (this.oscFund && this.oscHarm2 && this.oscHarm3 && this.rumbleFilter && this.rumbleGain) {
        this.oscFund.frequency.setTargetAtTime(16 + crankPulse * 4, now, 0.02);
        this.oscHarm2.frequency.setTargetAtTime(195 + crankPulse * 25, now, 0.02);
        this.oscHarm3.frequency.setTargetAtTime(390 + crankPulse * 45, now, 0.02);
        this.rumbleFilter.frequency.setTargetAtTime(340, now, 0.03);
        this.rumbleGain.gain.setTargetAtTime(0.45 + crankPulse * 0.25, now, 0.02);
      }
      if (this.clatterGain) this.clatterGain.gain.setTargetAtTime(0.04, now, 0.03);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0.0001, now, 0.03);
      return;
    }

    const rpm = Math.max(400, telemetry.rpm);
    const rpmNorm = Math.min(1, Math.max(0, (rpm - 750) / 3200));
    const loadNorm = Math.min(1, Math.max(0, (telemetry.mapKpa - 95) / 130));

    // Inline-4 4-stroke firing frequency: 2 firings per crank revolution -> RPM / 30 Hz
    // Gently pull pitch down slightly only in ultra-slow-motion (<0.04x) so visual slow-mo stays musical
    const slowMoPitch = timeScale < 0.04 ? 0.72 + (timeScale / 0.04) * 0.28 : 1.0;
    const fireHz = (rpm / 30) * slowMoPitch;
    const maxInjFault = Math.max(...faults.injectorFaults);
    const maxCompLoss = Math.max(...faults.compressionLoss);
    const misfireRoughness = Math.max(maxInjFault, maxCompLoss);

    // Subtle uneven lope when injector/compression/SCV fault is active
    const lopeMod =
      (misfireRoughness * 0.09 + faults.scvSticking * 0.07) * Math.sin(now * fireHz * 1.57);

    // Master output level
    const masterLevel = Math.max(0.001, Math.min(0.85, volume * (0.42 + 0.35 * rpmNorm + 0.15 * loadNorm)));
    this.masterGain.gain.setTargetAtTime(masterLevel, now, 0.05);

    // 1. Update Combustion Rumble
    if (this.oscFund && this.oscHarm2 && this.oscHarm3 && this.rumbleFilter && this.rumbleGain) {
      const f = fireHz * (1 + lopeMod);
      this.oscFund.frequency.setTargetAtTime(f, now, 0.03);
      this.oscHarm2.frequency.setTargetAtTime(f * 2.0, now, 0.03);
      this.oscHarm3.frequency.setTargetAtTime(f * 3.01, now, 0.03);

      // Filter opens up with RPM & load; muffles slightly if DPNR is genuinely clogged
      const cutoff = (125 + rpmNorm * 290 + loadNorm * 140) * (1 - faults.dpnrClogRatio * 0.32);
      this.rumbleFilter.frequency.setTargetAtTime(cutoff, now, 0.04);
      this.rumbleGain.gain.setTargetAtTime(0.45 + loadNorm * 0.25, now, 0.04);
    }

    // 2. Diesel Clatter / Piezo Knock (stronger cold & on injector fault)
    if (this.clatterOsc && this.clatterFilter && this.clatterGain) {
      this.clatterOsc.frequency.setTargetAtTime(fireHz * (1 + lopeMod * 1.4), now, 0.025);
      const coldBoost = coldStart || telemetry.coolantTempC < 55 ? 0.14 : 0.0;
      const knockBoost = maxInjFault * 0.22;
      this.clatterFilter.frequency.setTargetAtTime(1450 + rpmNorm * 950 + knockBoost * 1200, now, 0.04);
      this.clatterGain.gain.setTargetAtTime(0.11 + coldBoost + knockBoost + rpmNorm * 0.08, now, 0.04);
    }

    // 3. VNT Turbocharger Whistle (kicks in above 112 kPa MAP)
    if (this.turboOsc && this.turboGain) {
      const boostAboveAtm = Math.max(0, telemetry.mapKpa - 108);
      const boostNorm = Math.min(1, boostAboveAtm / 110);
      const whistleHz = 1850 + rpmNorm * 2100 + boostNorm * 2400;
      this.turboOsc.frequency.setTargetAtTime(whistleHz, now, 0.06);
      this.turboGain.gain.setTargetAtTime(boostNorm * 0.055 * (1 - faults.dpnrClogRatio * 0.4), now, 0.06);
    }

    // 4. Exhaust Airflow, TSB Disconnected Hose Puffing & P0299 Boost Leak Hiss
    if (this.exhaustFilter && this.exhaustGain && this.pulseLfo && this.pulseLfoGain) {
      this.pulseLfo.frequency.setTargetAtTime(fireHz, now, 0.03);
      const hosePuffBoost = tsbHosesDisconnected
        ? 0.12 * (0.4 + 0.6 * telemetry.pipe1PulsationStrength)
        : 0;
      this.pulseLfoGain.gain.setTargetAtTime(0.08 + loadNorm * 0.08 + hosePuffBoost, now, 0.04);
      // P0400 89% throttle choke deepens intake/exhaust suction drone
      const throttleChokeShift = telemetry.actualThrottlePct > 60 ? -55 : 0;
      const hoseOpenBright = tsbHosesDisconnected ? 220 : 0;
      this.exhaustFilter.frequency.setTargetAtTime(
        Math.max(95, 190 + rpmNorm * 420 + throttleChokeShift + hoseOpenBright),
        now,
        0.05
      );
      this.exhaustGain.gain.setTargetAtTime(
        0.16 + rpmNorm * 0.2 + loadNorm * 0.12 + hosePuffBoost * 0.7,
        now,
        0.05
      );
    }

    if (this.leakFilter && this.leakGain) {
      const leakAmount = faults.boostLeakRatio * Math.max(0.15, loadNorm);
      this.leakFilter.frequency.setTargetAtTime(3200 + loadNorm * 1800, now, 0.05);
      this.leakGain.gain.setTargetAtTime(leakAmount * 0.26, now, 0.05);
    }
  }
}

export const engineAudio = new DieselEngineAudioSynth();
