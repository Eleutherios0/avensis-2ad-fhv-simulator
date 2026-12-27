import type { EngineControls, FaultState, GearSelection, IgnitionState, TelemetryFrame } from './types';

export type AcousticPerspective = 'auto' | 'cabin' | 'hood_open';

/**
 * High-Fidelity Procedural Web Audio API Sound Engine for the
 * Toyota Avensis T25 2.2 D-CAT (2AD-FHV Inline-4 Common-Rail Piezo Diesel, EA60 6MT).
 *
 * Zero external audio files — 100% real-time physics-driven DSP synthesis:
 *  1. 2AD-FHV Combustion Engine:
 *     - Custom PeriodicWave inline-4 harmonic spectrum (0.5x crank sub, 1x firing, 2x, 3x, 4x)
 *     - Asymmetric soft-clipping WaveShaper for organic aluminum-block & exhaust warmth
 *     - Dual-formant exhaust resonator (chest boom ~105 Hz + mid diesel growl ~310 Hz)
 *     - True DFCO (Deceleration Fuel Cut-Off): combustion bark vanishes on engine braking >1,250 RPM!
 *     - Realistic cold-start (<55°C) diesel ignition-delay knock softening into warm IDLO quiet idle
 *     - Authentic piezo G2P injector metallic tick + timing chain / balance shaft mechanical whirr
 *     - Irregular 4-cylinder firing cadence on SCV sticking / injector / compression faults
 *  2. Full Ignition & Starter Lifecycle:
 *     - IG-ON relay click + Toyota cabin chime + fuel prime hum
 *     - Denso 2.0 kW planetary-gear starter solenoid clack + 4-cyl compression chug ("vıı-kuh")
 *     - Firing catch flare ("vrrum") & realistic intake shutter shutdown/stall shudder ("puf-tık")
 *  3. IHI VNT Turbocharger:
 *     - Aerodynamic dual-tone turbine spool whistle + high-frequency compressor air rush
 *     - Real lift-off VNT compressor flutter ("çut-tut-tut") when closing throttle from high boost
 *  4. Drivetrain, Chassis & Environment:
 *     - EA60 6MT cable-shifter metallic gear clunk + straight-cut Reverse ("R") gear whine
 *     - Helical transmission overrun/load hum + LuK SAC clutch slip shudder
 *     - Road surface tire roll (Dry asphalt rumble, Wet rain water-spray hiss, Snow/ice crunch)
 *     - Aerodynamic cabin wind rush (>75 km/h)
 *     - Disc brake friction, hot rotor brake squeal (>175°C) & 14 Hz ABS hydraulic modulator thump
 *     - Tire wheelspin screech (dry/wet/snow pitch & tone)
 *     - Hydraulic Power Steering (PAS) vane-pump groan near lock
 *     - Radiator electric cooling fan whoosh (>91°C)
 *     - Boost leak hiss (P0299), TSB disconnected DPF hose puffing, P0400 intake choke drone
 *  5. Authentic Event SFX:
 *     - Dual-tone Toyota Avensis horn (400 Hz + 500 Hz, key 'H')
 *     - Toyota Cruise Control beep & cluster warning chime
 *     - Multi-layer mechanical damage SFX (Money Shift valve crash, EA60 synchro grind, clutch burn, overheat)
 */
class DieselEngineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private perspectiveFilter: BiquadFilterNode | null = null;
  private perspectiveShelf: BiquadFilterNode | null = null;

  // Shared noise buffers
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;
  private brownNoiseBuf: AudioBuffer | null = null;

  // 1. Engine Combustion Core (Inline-4 1-3-4-2)
  private oscSub: OscillatorNode | null = null;      // 0.5x firing (crankshaft 1st order)
  private oscFire: OscillatorNode | null = null;     // 1.0x firing (custom PeriodicWave)
  private oscHarm2: OscillatorNode | null = null;    // 2.0x firing (exhaust harmonic)
  private oscHarm3: OscillatorNode | null = null;    // 3.0x firing (upper diesel growl)
  private oscSubGain: GainNode | null = null;
  private oscFireGain: GainNode | null = null;
  private oscHarm2Gain: GainNode | null = null;
  private oscHarm3Gain: GainNode | null = null;
  private rumbleLP: BiquadFilterNode | null = null;
  private exhaustFormant1: BiquadFilterNode | null = null; // ~110 Hz chest boom
  private exhaustFormant2: BiquadFilterNode | null = null; // ~320 Hz diesel bark
  private combustionGain: GainNode | null = null;

  // 2. Diesel Combustion Knock / Piezo Injector Clatter (AM-modulated filtered noise + pulse)
  private clatterPulseOsc: OscillatorNode | null = null;
  private clatterPulseGain: GainNode | null = null;
  private clatterNoiseFilter: BiquadFilterNode | null = null;
  private clatterNoiseGain: GainNode | null = null;
  private clatterMasterGain: GainNode | null = null;
  private clatterAmpModLfo: OscillatorNode | null = null;
  private clatterAmpModDepth: GainNode | null = null;

  // 2B. Mechanical Timing Chain, Balance Shafts & Engine Braking Air-Pump Hum
  private mechOsc: OscillatorNode | null = null;
  private mechFilter: BiquadFilterNode | null = null;
  private mechGain: GainNode | null = null;

  // 3. Denso 2.0 kW Planetary-Gear Starter Motor
  private starterWhineOsc: OscillatorNode | null = null;
  private starterWhineOsc2: OscillatorNode | null = null;
  private starterFilter: BiquadFilterNode | null = null;
  private starterGain: GainNode | null = null;

  // 4. IHI VNT Turbocharger Spool (Whistle + Compressed Air Whoosh)
  private turboOsc1: OscillatorNode | null = null;
  private turboOsc2: OscillatorNode | null = null;
  private turboFilter: BiquadFilterNode | null = null;
  private turboGain: GainNode | null = null;
  private turboAirFilter: BiquadFilterNode | null = null;
  private turboAirGain: GainNode | null = null;

  // 5. Exhaust Gas Flow, Intake Suction, Boost Leak & Cooling Fan
  private exhaustNoiseFilter: BiquadFilterNode | null = null;
  private exhaustNoiseGain: GainNode | null = null;
  private exhaustPulseLfo: OscillatorNode | null = null;
  private exhaustPulseDepth: GainNode | null = null;
  private leakFilter: BiquadFilterNode | null = null;
  private leakGain: GainNode | null = null;
  private fanFilter: BiquadFilterNode | null = null;
  private fanGain: GainNode | null = null;

  // 6. Gearbox Whine (Reverse straight-cut + forward helical) & PAS Hydraulic Steering Pump
  private gearWhineOsc: OscillatorNode | null = null;
  private gearWhineFilter: BiquadFilterNode | null = null;
  private gearWhineGain: GainNode | null = null;
  private pasOsc: OscillatorNode | null = null;
  private pasFilter: BiquadFilterNode | null = null;
  private pasGain: GainNode | null = null;

  // 7. Tire Road Rolling, Rain Spray, Snow Crunch & Aerodynamic Wind
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;
  private wetSprayFilter: BiquadFilterNode | null = null;
  private wetSprayGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  // 8. Tire Wheelspin Screech, Brake Friction, Hot Brake Squeal & ABS Pulse
  private tireOsc1: OscillatorNode | null = null;
  private tireOsc2: OscillatorNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private brakeNoiseFilter: BiquadFilterNode | null = null;
  private brakeNoiseGain: GainNode | null = null;
  private brakeSquealOsc: OscillatorNode | null = null;
  private brakeSquealGain: GainNode | null = null;

  // 9. Toyota Dual-Tone Horn (400 Hz + 500 Hz)
  private hornGain: GainNode | null = null;
  private hornActive = false;

  // State tracking for realistic edge-triggered transitions
  private initialized = false;
  private enabled = false;
  private hasFirstUpdate = false;
  private perspective: AcousticPerspective = 'auto';
  private prevIgnitionState: IgnitionState = 'running';
  private prevGear: GearSelection = 0;
  private prevMapKpa = 100;
  private prevThrottle = 0;
  private lastFlutterTime = 0;
  private lastGearClunkTime = 0;
  private lastWarningBeepTime = 0;
  private lastOneShotTime = -10;
  private lastSuspThumpTime = -10;
  private lastBarrierTime = -10;
  private lastHazardTickTime = -10;
  private prevHandbrake = false;
  private smoothedRpm = 800;
  private crankPhase = 0;

  // Build organic warm asymmetric soft-clipping curve (analog saturation)
  private createWarmSaturationCurve(): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Gentle asymmetric tanh saturation: adds even harmonics (diesel chest warmth) without harsh buzz
      const shifted = x + 0.08 * x * x;
      curve[i] = Math.tanh(shifted * 1.9) * 0.92;
    }
    return curve;
  }

  // Custom PeriodicWave modeled after 4-cylinder diesel exhaust pressure pulse
  private createDieselCombustionWave(ctx: AudioContext): PeriodicWave {
    const real = new Float32Array([0, 0.25, 0.14, 0.08, 0.05, 0.03, 0.02, 0.015, 0.01, 0.008]);
    const imag = new Float32Array([0, 1.0, 0.62, 0.44, 0.31, 0.22, 0.15, 0.11, 0.075, 0.05]);
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  // Sharp metallic pulse wave for common-rail diesel pressure-rise clatter
  private createDieselClatterWave(ctx: AudioContext): PeriodicWave {
    const n = 20;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) {
      // Rich mid/upper harmonics with slight phase offset -> snappy diesel knock
      real[k] = (1 / Math.pow(k, 0.68)) * (k % 2 === 0 ? 0.85 : 1.0);
      imag[k] = (0.7 / Math.pow(k, 0.72)) * (k % 3 === 0 ? -0.6 : 0.8);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private createNoiseBuffers(ctx: AudioContext): void {
    const length = ctx.sampleRate * 3;
    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const pink = ctx.createBuffer(1, length, ctx.sampleRate);
    const brown = ctx.createBuffer(1, length, ctx.sampleRate);

    const wData = white.getChannelData(0);
    const pData = pink.getChannelData(0);
    const bData = brown.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let lastBrown = 0;

    for (let i = 0; i < length; i++) {
      const wn = Math.random() * 2 - 1;
      wData[i] = wn;

      // Paul Kellet pink noise approximation (-3 dB/oct, warm realistic air/exhaust/rain texture)
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.11;
      b6 = wn * 0.115926;

      // Brown noise (-6 dB/oct, deep tire road rumble & cabin bass)
      lastBrown = (lastBrown + 0.028 * wn) / 1.028;
      bData[i] = Math.max(-1, Math.min(1, lastBrown * 3.4));
    }

    this.whiteNoiseBuf = white;
    this.pinkNoiseBuf = pink;
    this.brownNoiseBuf = brown;
  }

  public init(): boolean {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return true;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.createNoiseBuffers(ctx);

    // Master Chain: Engine/Chassis Bus -> Acoustic Perspective Filter -> Dynamics Compressor -> Output
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 16;
    compressor.ratio.value = 5.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.11;

    const perspectiveFilter = ctx.createBiquadFilter();
    perspectiveFilter.type = 'lowpass';
    perspectiveFilter.frequency.value = 7500;
    perspectiveFilter.Q.value = 0.65;

    const perspectiveShelf = ctx.createBiquadFilter();
    perspectiveShelf.type = 'lowshelf';
    perspectiveShelf.frequency.value = 160;
    perspectiveShelf.gain.value = 2.0;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    masterGain.connect(perspectiveShelf);
    perspectiveShelf.connect(perspectiveFilter);
    perspectiveFilter.connect(compressor);
    compressor.connect(ctx.destination);

    this.masterGain = masterGain;
    this.perspectiveFilter = perspectiveFilter;
    this.perspectiveShelf = perspectiveShelf;

    // Continuous Noise Sources
    const whiteSrc = ctx.createBufferSource();
    whiteSrc.buffer = this.whiteNoiseBuf;
    whiteSrc.loop = true;

    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = this.pinkNoiseBuf;
    pinkSrc.loop = true;

    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = this.brownNoiseBuf;
    brownSrc.loop = true;

    // =========================================================================
    // 1. 2AD-FHV INLINE-4 DIESEL COMBUSTION CORE
    // =========================================================================
    const dieselWave = this.createDieselCombustionWave(ctx);

    const combustionPreMix = ctx.createGain();
    combustionPreMix.gain.value = 0.85;

    const warmShaper = ctx.createWaveShaper();
    warmShaper.curve = this.createWarmSaturationCurve();
    warmShaper.oversample = '2x';

    const rumbleLP = ctx.createBiquadFilter();
    rumbleLP.type = 'lowpass';
    rumbleLP.frequency.value = 240;
    rumbleLP.Q.value = 1.6;

    // Parallel formant resonators for genuine diesel chest thump + mid bark
    const exhaustFormant1 = ctx.createBiquadFilter();
    exhaustFormant1.type = 'peaking';
    exhaustFormant1.frequency.value = 108;
    exhaustFormant1.Q.value = 1.4;
    exhaustFormant1.gain.value = 5.5;

    const exhaustFormant2 = ctx.createBiquadFilter();
    exhaustFormant2.type = 'peaking';
    exhaustFormant2.frequency.value = 315;
    exhaustFormant2.Q.value = 1.8;
    exhaustFormant2.gain.value = 3.5;

    const combustionGain = ctx.createGain();
    combustionGain.gain.value = 0.45;

    combustionPreMix.connect(warmShaper);
    warmShaper.connect(rumbleLP);
    rumbleLP.connect(exhaustFormant1);
    exhaustFormant1.connect(exhaustFormant2);
    exhaustFormant2.connect(combustionGain);
    combustionGain.connect(masterGain);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.value = 13.3;
    const oscSubGain = ctx.createGain();
    oscSubGain.gain.value = 0.34;
    oscSub.connect(oscSubGain);
    oscSubGain.connect(combustionPreMix);

    const oscFire = ctx.createOscillator();
    oscFire.setPeriodicWave(dieselWave);
    oscFire.frequency.value = 26.7;
    const oscFireGain = ctx.createGain();
    oscFireGain.gain.value = 0.68;
    oscFire.connect(oscFireGain);
    oscFireGain.connect(combustionPreMix);

    const oscHarm2 = ctx.createOscillator();
    oscHarm2.type = 'triangle';
    oscHarm2.frequency.value = 53.4;
    const oscHarm2Gain = ctx.createGain();
    oscHarm2Gain.gain.value = 0.38;
    oscHarm2.connect(oscHarm2Gain);
    oscHarm2Gain.connect(combustionPreMix);

    const oscHarm3 = ctx.createOscillator();
    oscHarm3.setPeriodicWave(dieselWave);
    oscHarm3.frequency.value = 80.1;
    const oscHarm3Gain = ctx.createGain();
    oscHarm3Gain.gain.value = 0.18;
    oscHarm3.connect(oscHarm3Gain);
    oscHarm3Gain.connect(combustionPreMix);

    // =========================================================================
    // 2. COMMON-RAIL PIEZO DIESEL CLATTER ("Tık-tık-tık" Combustion Knock)
    // =========================================================================
    const clatterWave = this.createDieselClatterWave(ctx);

    const clatterMasterGain = ctx.createGain();
    clatterMasterGain.gain.value = 0.14;
    clatterMasterGain.connect(masterGain);

    // Metallic block pulse oscillator (bandpass around 1,350-2,400 Hz)
    const clatterPulseOsc = ctx.createOscillator();
    clatterPulseOsc.setPeriodicWave(clatterWave);
    clatterPulseOsc.frequency.value = 26.7;
    const clatterPulseBP = ctx.createBiquadFilter();
    clatterPulseBP.type = 'bandpass';
    clatterPulseBP.frequency.value = 1550;
    clatterPulseBP.Q.value = 2.4;
    const clatterPulseGain = ctx.createGain();
    clatterPulseGain.gain.value = 0.55;
    clatterPulseOsc.connect(clatterPulseBP);
    clatterPulseBP.connect(clatterPulseGain);
    clatterPulseGain.connect(clatterMasterGain);

    // Firing-rate amplitude-modulated pink noise (authentic crisp piezo injection & combustion spray!)
    const clatterNoiseFilter = ctx.createBiquadFilter();
    clatterNoiseFilter.type = 'bandpass';
    clatterNoiseFilter.frequency.value = 2250;
    clatterNoiseFilter.Q.value = 1.9;
    const clatterNoiseGain = ctx.createGain();
    clatterNoiseGain.gain.value = 0.32;
    pinkSrc.connect(clatterNoiseFilter);
    clatterNoiseFilter.connect(clatterNoiseGain);
    clatterNoiseGain.connect(clatterMasterGain);

    const clatterAmpModLfo = ctx.createOscillator();
    clatterAmpModLfo.type = 'sawtooth';
    clatterAmpModLfo.frequency.value = 26.7;
    const clatterAmpModDepth = ctx.createGain();
    clatterAmpModDepth.gain.value = 0.24;
    clatterAmpModLfo.connect(clatterAmpModDepth);
    clatterAmpModDepth.connect(clatterNoiseGain.gain);

    // =========================================================================
    // 2B. MECHANICAL TIMING CHAIN, BALANCE SHAFTS & ENGINE BRAKING HUM
    // =========================================================================
    const mechOsc = ctx.createOscillator();
    mechOsc.type = 'triangle';
    mechOsc.frequency.value = 160;
    const mechFilter = ctx.createBiquadFilter();
    mechFilter.type = 'bandpass';
    mechFilter.frequency.value = 420;
    mechFilter.Q.value = 1.5;
    const mechGain = ctx.createGain();
    mechGain.gain.value = 0.04;
    mechOsc.connect(mechFilter);
    pinkSrc.connect(mechFilter);
    mechFilter.connect(mechGain);
    mechGain.connect(masterGain);

    // =========================================================================
    // 3. DENSO 2.0 kW PLANETARY-GEAR STARTER MOTOR
    // =========================================================================
    const starterWhineOsc = ctx.createOscillator();
    starterWhineOsc.type = 'sawtooth';
    starterWhineOsc.frequency.value = 510;
    const starterWhineOsc2 = ctx.createOscillator();
    starterWhineOsc2.type = 'triangle';
    starterWhineOsc2.frequency.value = 1020;
    const starterFilter = ctx.createBiquadFilter();
    starterFilter.type = 'bandpass';
    starterFilter.frequency.value = 780;
    starterFilter.Q.value = 2.1;
    const starterGain = ctx.createGain();
    starterGain.gain.value = 0.0001;
    starterWhineOsc.connect(starterFilter);
    starterWhineOsc2.connect(starterFilter);
    starterFilter.connect(starterGain);
    starterGain.connect(masterGain);

    // =========================================================================
    // 4. IHI VNT TURBOCHARGER (Aerodynamic Whistle + Pressurized Air Rush)
    // =========================================================================
    const turboOsc1 = ctx.createOscillator();
    turboOsc1.type = 'sine';
    turboOsc1.frequency.value = 2200;
    const turboOsc2 = ctx.createOscillator();
    turboOsc2.type = 'triangle';
    turboOsc2.frequency.value = 4420;
    const turboOsc2Sub = ctx.createGain();
    turboOsc2Sub.gain.value = 0.22;
    const turboFilter = ctx.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 3200;
    turboFilter.Q.value = 3.5;
    const turboGain = ctx.createGain();
    turboGain.gain.value = 0.0001;
    turboOsc1.connect(turboFilter);
    turboOsc2.connect(turboOsc2Sub);
    turboOsc2Sub.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(masterGain);

    const turboAirFilter = ctx.createBiquadFilter();
    turboAirFilter.type = 'bandpass';
    turboAirFilter.frequency.value = 3600;
    turboAirFilter.Q.value = 1.4;
    const turboAirGain = ctx.createGain();
    turboAirGain.gain.value = 0.0001;
    whiteSrc.connect(turboAirFilter);
    turboAirFilter.connect(turboAirGain);
    turboAirGain.connect(masterGain);

    // =========================================================================
    // 5. EXHAUST GAS FLOW, BOOST LEAK HISS & RADIATOR COOLING FAN
    // =========================================================================
    const exhaustNoiseFilter = ctx.createBiquadFilter();
    exhaustNoiseFilter.type = 'bandpass';
    exhaustNoiseFilter.frequency.value = 185;
    exhaustNoiseFilter.Q.value = 0.95;
    const exhaustNoiseGain = ctx.createGain();
    exhaustNoiseGain.gain.value = 0.16;
    pinkSrc.connect(exhaustNoiseFilter);
    exhaustNoiseFilter.connect(exhaustNoiseGain);
    exhaustNoiseGain.connect(masterGain);

    const exhaustPulseLfo = ctx.createOscillator();
    exhaustPulseLfo.type = 'sine';
    exhaustPulseLfo.frequency.value = 26.7;
    const exhaustPulseDepth = ctx.createGain();
    exhaustPulseDepth.gain.value = 0.07;
    exhaustPulseLfo.connect(exhaustPulseDepth);
    exhaustPulseDepth.connect(exhaustNoiseGain.gain);

    const leakFilter = ctx.createBiquadFilter();
    leakFilter.type = 'bandpass';
    leakFilter.frequency.value = 3900;
    leakFilter.Q.value = 1.7;
    const leakGain = ctx.createGain();
    leakGain.gain.value = 0.0001;
    whiteSrc.connect(leakFilter);
    leakFilter.connect(leakGain);
    leakGain.connect(masterGain);

    const fanFilter = ctx.createBiquadFilter();
    fanFilter.type = 'bandpass';
    fanFilter.frequency.value = 340;
    fanFilter.Q.value = 1.2;
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.0001;
    brownSrc.connect(fanFilter);
    pinkSrc.connect(fanFilter);
    fanFilter.connect(fanGain);
    fanGain.connect(masterGain);

    // =========================================================================
    // 6. EA60 GEARBOX WHINE (Reverse Straight-Cut + Forward) & HYDRAULIC PAS PUMP
    // =========================================================================
    const gearWhineOsc = ctx.createOscillator();
    gearWhineOsc.type = 'triangle';
    gearWhineOsc.frequency.value = 380;
    const gearWhineFilter = ctx.createBiquadFilter();
    gearWhineFilter.type = 'bandpass';
    gearWhineFilter.frequency.value = 680;
    gearWhineFilter.Q.value = 3.2;
    const gearWhineGain = ctx.createGain();
    gearWhineGain.gain.value = 0.0001;
    gearWhineOsc.connect(gearWhineFilter);
    gearWhineFilter.connect(gearWhineGain);
    gearWhineGain.connect(masterGain);

    const pasOsc = ctx.createOscillator();
    pasOsc.type = 'sawtooth';
    pasOsc.frequency.value = 310;
    const pasFilter = ctx.createBiquadFilter();
    pasFilter.type = 'bandpass';
    pasFilter.frequency.value = 540;
    pasFilter.Q.value = 3.6;
    const pasGain = ctx.createGain();
    pasGain.gain.value = 0.0001;
    pasOsc.connect(pasFilter);
    pasFilter.connect(pasGain);
    pasGain.connect(masterGain);

    // =========================================================================
    // 7. TIRE ROAD ROLLING, WET WATER SPRAY, SNOW CRUNCH & AERODYNAMIC WIND
    // =========================================================================
    const roadFilter = ctx.createBiquadFilter();
    roadFilter.type = 'bandpass';
    roadFilter.frequency.value = 175;
    roadFilter.Q.value = 0.7;
    const roadGain = ctx.createGain();
    roadGain.gain.value = 0.0001;
    brownSrc.connect(roadFilter);
    roadFilter.connect(roadGain);
    roadGain.connect(masterGain);

    const wetSprayFilter = ctx.createBiquadFilter();
    wetSprayFilter.type = 'bandpass';
    wetSprayFilter.frequency.value = 2600;
    wetSprayFilter.Q.value = 0.85;
    const wetSprayGain = ctx.createGain();
    wetSprayGain.gain.value = 0.0001;
    pinkSrc.connect(wetSprayFilter);
    wetSprayFilter.connect(wetSprayGain);
    wetSprayGain.connect(masterGain);

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 0.75;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    pinkSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    // =========================================================================
    // 8. TIRE WHEELSPIN SCREECH, DISC BRAKE FRICTION & HOT BRAKE SQUEAL
    // =========================================================================
    const tireOsc1 = ctx.createOscillator();
    tireOsc1.type = 'sawtooth';
    tireOsc1.frequency.value = 890;
    const tireOsc2 = ctx.createOscillator();
    tireOsc2.type = 'triangle';
    tireOsc2.frequency.value = 1190;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1380;
    tireFilter.Q.value = 4.2;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0.0001;
    tireOsc1.connect(tireFilter);
    tireOsc2.connect(tireFilter);
    pinkSrc.connect(tireFilter);
    tireFilter.connect(tireGain);
    tireGain.connect(masterGain);

    const brakeNoiseFilter = ctx.createBiquadFilter();
    brakeNoiseFilter.type = 'bandpass';
    brakeNoiseFilter.frequency.value = 480;
    brakeNoiseFilter.Q.value = 1.4;
    const brakeNoiseGain = ctx.createGain();
    brakeNoiseGain.gain.value = 0.0001;
    pinkSrc.connect(brakeNoiseFilter);
    brakeNoiseFilter.connect(brakeNoiseGain);
    brakeNoiseGain.connect(masterGain);

    const brakeSquealOsc = ctx.createOscillator();
    brakeSquealOsc.type = 'sine';
    brakeSquealOsc.frequency.value = 3450;
    const brakeSquealGain = ctx.createGain();
    brakeSquealGain.gain.value = 0.0001;
    brakeSquealOsc.connect(brakeSquealGain);
    brakeSquealGain.connect(masterGain);

    // =========================================================================
    // 9. TOYOTA AVENSIS DUAL-TONE HORN (400 Hz + 500 Hz)
    // =========================================================================
    const hornOsc1 = ctx.createOscillator();
    hornOsc1.type = 'sawtooth';
    hornOsc1.frequency.value = 400;
    const hornOsc2 = ctx.createOscillator();
    hornOsc2.type = 'sawtooth';
    hornOsc2.frequency.value = 500;
    const hornFilter = ctx.createBiquadFilter();
    hornFilter.type = 'bandpass';
    hornFilter.frequency.value = 1150;
    hornFilter.Q.value = 1.1;
    const hornGain = ctx.createGain();
    hornGain.gain.value = 0.0001;
    hornOsc1.connect(hornFilter);
    hornOsc2.connect(hornFilter);
    hornFilter.connect(hornGain);
    hornGain.connect(masterGain);

    // Start all persistent generators
    whiteSrc.start();
    pinkSrc.start();
    brownSrc.start();
    oscSub.start();
    oscFire.start();
    oscHarm2.start();
    oscHarm3.start();
    clatterPulseOsc.start();
    clatterAmpModLfo.start();
    mechOsc.start();
    starterWhineOsc.start();
    starterWhineOsc2.start();
    turboOsc1.start();
    turboOsc2.start();
    exhaustPulseLfo.start();
    gearWhineOsc.start();
    pasOsc.start();
    tireOsc1.start();
    tireOsc2.start();
    brakeSquealOsc.start();
    hornOsc1.start();
    hornOsc2.start();

    // Store references
    this.oscSub = oscSub;
    this.oscFire = oscFire;
    this.oscHarm2 = oscHarm2;
    this.oscHarm3 = oscHarm3;
    this.oscSubGain = oscSubGain;
    this.oscFireGain = oscFireGain;
    this.oscHarm2Gain = oscHarm2Gain;
    this.oscHarm3Gain = oscHarm3Gain;
    this.rumbleLP = rumbleLP;
    this.exhaustFormant1 = exhaustFormant1;
    this.exhaustFormant2 = exhaustFormant2;
    this.combustionGain = combustionGain;

    this.clatterPulseOsc = clatterPulseOsc;
    this.clatterPulseGain = clatterPulseGain;
    this.clatterNoiseFilter = clatterNoiseFilter;
    this.clatterNoiseGain = clatterNoiseGain;
    this.clatterMasterGain = clatterMasterGain;
    this.clatterAmpModLfo = clatterAmpModLfo;
    this.clatterAmpModDepth = clatterAmpModDepth;

    this.mechOsc = mechOsc;
    this.mechFilter = mechFilter;
    this.mechGain = mechGain;

    this.starterWhineOsc = starterWhineOsc;
    this.starterWhineOsc2 = starterWhineOsc2;
    this.starterFilter = starterFilter;
    this.starterGain = starterGain;

    this.turboOsc1 = turboOsc1;
    this.turboOsc2 = turboOsc2;
    this.turboFilter = turboFilter;
    this.turboGain = turboGain;
    this.turboAirFilter = turboAirFilter;
    this.turboAirGain = turboAirGain;

    this.exhaustNoiseFilter = exhaustNoiseFilter;
    this.exhaustNoiseGain = exhaustNoiseGain;
    this.exhaustPulseLfo = exhaustPulseLfo;
    this.exhaustPulseDepth = exhaustPulseDepth;
    this.leakFilter = leakFilter;
    this.leakGain = leakGain;
    this.fanFilter = fanFilter;
    this.fanGain = fanGain;

    this.gearWhineOsc = gearWhineOsc;
    this.gearWhineFilter = gearWhineFilter;
    this.gearWhineGain = gearWhineGain;
    this.pasOsc = pasOsc;
    this.pasFilter = pasFilter;
    this.pasGain = pasGain;

    this.roadFilter = roadFilter;
    this.roadGain = roadGain;
    this.wetSprayFilter = wetSprayFilter;
    this.wetSprayGain = wetSprayGain;
    this.windFilter = windFilter;
    this.windGain = windGain;

    this.tireOsc1 = tireOsc1;
    this.tireOsc2 = tireOsc2;
    this.tireFilter = tireFilter;
    this.tireGain = tireGain;
    this.brakeNoiseFilter = brakeNoiseFilter;
    this.brakeNoiseGain = brakeNoiseGain;
    this.brakeSquealOsc = brakeSquealOsc;
    this.brakeSquealGain = brakeSquealGain;

    this.hornGain = hornGain;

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
      this.setHorn(false);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.045);
    }
  }

  public setPerspective(mode: AcousticPerspective): void {
    this.perspective = mode;
  }

  public getPerspective(): AcousticPerspective {
    return this.perspective;
  }

  public setHorn(active: boolean): void {
    this.hornActive = active;
    if (!this.initialized || !this.ctx || !this.hornGain) return;
    const now = this.ctx.currentTime;
    if (active && this.enabled) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.hornGain.gain.setTargetAtTime(0.24, now, 0.012);
    } else {
      this.hornGain.gain.setTargetAtTime(0.0001, now, 0.025);
    }
  }

  // ===========================================================================
  // REAL-TIME PHYSICS-SYNCED AUDIO UPDATE (Called every frame in EngineScene)
  // ===========================================================================
  public update(
    telemetry: TelemetryFrame,
    faults: FaultState,
    volume: number,
    paused: boolean,
    coldStart: boolean,
    tsbHosesDisconnected: boolean = false,
    timeScale: number = 1.0,
    controls?: EngineControls,
    showWagonBody: boolean = true
  ): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (!this.enabled || paused) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // -------------------------------------------------------------------------
    // Acoustic Perspective EQ (Cabin muffled warmth vs Hood Open mechanical clarity)
    // -------------------------------------------------------------------------
    const isHoodOpen =
      this.perspective === 'hood_open' || (this.perspective === 'auto' && !showWagonBody);
    if (this.perspectiveFilter && this.perspectiveShelf) {
      this.perspectiveFilter.frequency.setTargetAtTime(isHoodOpen ? 10500 : 3600, now, 0.08);
      this.perspectiveShelf.gain.setTargetAtTime(isHoodOpen ? 0.5 : 4.2, now, 0.08);
    }

    // -------------------------------------------------------------------------
    // Edge-Triggered Ignition, Shutdown, Gearshift & Turbo Flutter Events
    // -------------------------------------------------------------------------
    const curIgn = telemetry.ignitionState;
    const curThrottle = controls?.throttle ?? 0;
    if (!this.hasFirstUpdate) {
      this.hasFirstUpdate = true;
      this.prevIgnitionState = curIgn;
      this.prevGear = telemetry.selectedGear;
      this.prevMapKpa = telemetry.mapKpa;
      this.prevThrottle = curThrottle;
      this.smoothedRpm = telemetry.rpm > 0 ? telemetry.rpm : 800;
    } else {
      if (curIgn !== this.prevIgnitionState) {
        if (curIgn === 'glow_preheat' || (curIgn === 'ig_on' && this.prevIgnitionState === 'off')) {
          this.playIgnitionRelayClick(curIgn === 'glow_preheat');
        } else if (curIgn === 'cranking') {
          this.playStarterSolenoidClack();
        } else if (curIgn === 'running' && this.prevIgnitionState === 'cranking') {
          this.playEngineCatchFlare(telemetry.coolantTempC < 50);
        } else if (
          (curIgn === 'off' || curIgn === 'stalled') &&
          (this.prevIgnitionState === 'running' || this.prevIgnitionState === 'cranking')
        ) {
          this.playShutdownShudder(curIgn === 'stalled');
        }
        this.prevIgnitionState = curIgn;
      }

      // EA60 6-speed shifter mechanical clunk on clean gear change
      if (telemetry.selectedGear !== this.prevGear) {
        if (now - this.lastGearClunkTime > 0.09) {
          this.playGearShiftClunk(telemetry.selectedGear);
          this.lastGearClunkTime = now;
        }
        this.prevGear = telemetry.selectedGear;
      }

      // IHI VNT Turbo lift-off flutter ("çut-tut-tut") when rapidly lifting throttle from high boost
      const throttleDropped = this.prevThrottle - curThrottle > 0.22;
      if (
        throttleDropped &&
        this.prevMapKpa > 148 &&
        telemetry.rpm > 1750 &&
        curIgn === 'running' &&
        now - this.lastFlutterTime > 0.65
      ) {
        const intensity = Math.min(1, (this.prevMapKpa - 140) / 85);
        this.playTurboFlutter(intensity);
        this.lastFlutterTime = now;
      }
      this.prevMapKpa = telemetry.mapKpa;
      this.prevThrottle = curThrottle;

      // Handbrake mechanical ratchet click ("krrrrt!" on engage, clack on release)
      const curHb = Boolean(controls?.handbrake);
      if (curHb !== this.prevHandbrake) {
        this.playHandbrakeRatchet(curHb);
        this.prevHandbrake = curHb;
      }

      // Open-World Suspension Bump / Damper Bottom-Out Thud & Barrier Scrape Impact
      if (telemetry.openWorld?.active) {
        if (telemetry.openWorld.suspensionImpact > 0.14 && now - this.lastSuspThumpTime > 0.095) {
          this.playSuspensionThump(telemetry.openWorld.suspensionImpact);
          this.lastSuspThumpTime = now;
        }
        if (telemetry.openWorld.barrierImpact > 0.12 && now - this.lastBarrierTime > 0.28) {
          this.playBarrierImpact(telemetry.openWorld.barrierImpact);
          this.lastBarrierTime = now;
        }
      }

      // Authentic Toyota cabin hazard / turn-signal relay tick-tock (~1.35 Hz)
      if (controls?.hazardsOn && now - this.lastHazardTickTime > 0.37) {
        this.playHazardTick(Math.floor(now / 0.37) % 2 === 0);
        this.lastHazardTickTime = now;
      }
    }

    // Gentle Toyota cluster warning beep for overheat or low fuel (rate-limited every 8s)
    if (
      curIgn === 'running' &&
      (telemetry.coolantTempC > 102 || telemetry.trip.lowFuelWarning) &&
      now - this.lastWarningBeepTime > 8.5
    ) {
      this.playClusterBeep(telemetry.coolantTempC > 102 ? 'urgent' : 'info');
      this.lastWarningBeepTime = now;
    }

    // -------------------------------------------------------------------------
    // Master Output Level (kept live for horn/road/brakes/starter/one-shots even if engine off!)
    // -------------------------------------------------------------------------
    const speedKmh = telemetry.vehicleSpeedKmh;
    const hasAmbientActivity =
      this.hornActive ||
      now - this.lastOneShotTime < 0.75 ||
      speedKmh > 1.5 ||
      curIgn === 'glow_preheat' ||
      curIgn === 'cranking' ||
      curIgn === 'running';

    const masterVol = hasAmbientActivity ? Math.max(0.001, Math.min(0.92, volume * 0.85)) : 0.0001;
    this.masterGain.gain.setTargetAtTime(masterVol, now, 0.04);

    // -------------------------------------------------------------------------
    // STATE A: GLOW PREHEAT / IG-ON / OFF / STALLED (Engine stopped, chassis alive!)
    // -------------------------------------------------------------------------
    if (curIgn === 'off' || curIgn === 'ig_on' || curIgn === 'glow_preheat' || telemetry.stalled || (telemetry.rpm < 90 && !telemetry.crankingActive)) {
      // Quiet engine combustion & turbo
      this.combustionGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.clatterMasterGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.mechGain?.gain.setTargetAtTime(curIgn === 'glow_preheat' ? 0.018 : 0.0001, now, 0.06);
      this.mechOsc?.frequency.setTargetAtTime(118, now, 0.05); // subtle fuel-rail / glow relay hum
      this.starterGain?.gain.setTargetAtTime(0.0001, now, 0.03);
      this.turboGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.turboAirGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.exhaustNoiseGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      this.exhaustPulseDepth?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.leakGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.pasGain?.gain.setTargetAtTime(0.0001, now, 0.05);
      this.fanGain?.gain.setTargetAtTime(telemetry.coolantTempC > 94 && curIgn !== 'off' ? 0.04 : 0.0001, now, 0.15);

      // Still synthesize rolling road, wind, brakes & tire skid if car is coasting while stalled/off!
      this.updateChassisAndRoadAudio(telemetry, controls, now);
      return;
    }

    // -------------------------------------------------------------------------
    // STATE B: DENSO 2.0 kW PLANETARY-GEAR STARTER CRANKING (~240 RPM)
    // -------------------------------------------------------------------------
    if (telemetry.crankingActive || curIgn === 'cranking') {
      // 4-cylinder compression cadence (~8 Hz at 240 RPM -> 2 compressions/rev)
      const battFactor = Math.max(0.72, Math.min(1.06, telemetry.batteryVoltageV / 11.4));
      const crankFreqHz = 7.8 * battFactor;
      this.crankPhase += 0.016 * crankFreqHz * Math.PI * 2;
      const compPulse = 0.5 + 0.5 * Math.sin(this.crankPhase);
      // Heavy compression resistance slows starter slightly on each TDC stroke!
      const pitchDip = 1.0 - compPulse * 0.13;

      if (this.starterWhineOsc && this.starterWhineOsc2 && this.starterFilter && this.starterGain) {
        this.starterWhineOsc.frequency.setTargetAtTime(495 * battFactor * pitchDip, now, 0.018);
        this.starterWhineOsc2.frequency.setTargetAtTime(990 * battFactor * pitchDip, now, 0.018);
        this.starterFilter.frequency.setTargetAtTime(760 + compPulse * 240, now, 0.02);
        this.starterGain.gain.setTargetAtTime(0.19 + compPulse * 0.09, now, 0.018);
      }

      // Compression air-pumping chug through intake/exhaust ("vıı-kuh, vıı-kuh")
      if (this.oscSub && this.oscFire && this.oscHarm2 && this.oscHarm3 && this.rumbleLP && this.combustionGain) {
        this.oscSub.frequency.setTargetAtTime(14 * battFactor, now, 0.02);
        this.oscFire.frequency.setTargetAtTime(22 * battFactor * pitchDip, now, 0.02);
        this.oscHarm2.frequency.setTargetAtTime(44 * battFactor, now, 0.02);
        this.oscHarm3.frequency.setTargetAtTime(88 * battFactor, now, 0.02);
        this.rumbleLP.frequency.setTargetAtTime(210 + compPulse * 140, now, 0.02);
        this.combustionGain.gain.setTargetAtTime(0.26 + compPulse * 0.18, now, 0.02);
      }

      this.clatterMasterGain?.gain.setTargetAtTime(0.035 + compPulse * 0.03, now, 0.02);
      this.clatterPulseOsc?.frequency.setTargetAtTime(crankFreqHz, now, 0.02);
      this.exhaustNoiseGain?.gain.setTargetAtTime(0.06 + compPulse * 0.06, now, 0.02);
      this.exhaustNoiseFilter?.frequency.setTargetAtTime(150 + compPulse * 80, now, 0.02);
      this.turboGain?.gain.setTargetAtTime(0.0001, now, 0.03);
      this.turboAirGain?.gain.setTargetAtTime(0.0001, now, 0.03);
      this.mechGain?.gain.setTargetAtTime(0.025, now, 0.03);
      this.updateChassisAndRoadAudio(telemetry, controls, now);
      return;
    }

    // Starter disengaged cleanly when running
    this.starterGain?.gain.setTargetAtTime(0.0001, now, 0.025);

    // -------------------------------------------------------------------------
    // STATE C: 2AD-FHV 2.2L D-CAT RUNNING ENGINE PHYSICS
    // -------------------------------------------------------------------------
    const rawRpm = Math.max(420, telemetry.rpm);
    this.smoothedRpm += (rawRpm - this.smoothedRpm) * 0.35;
    const rpm = this.smoothedRpm;
    const rpmNorm = Math.min(1, Math.max(0, (rpm - 720) / 3600));
    const loadNorm = Math.min(1, Math.max(0, telemetry.calculatedLoadPct / 100));
    const boostNorm = Math.min(1, Math.max(0, (telemetry.mapKpa - 103) / 122));
    const isDfco = telemetry.trip.dfcoActive;

    // Gentle pitch bend only in ultra-slow-mo (<0.04x) so slow-motion animation feels organic
    const slowMoPitch = timeScale < 0.04 ? 0.74 + (timeScale / 0.04) * 0.26 : 1.0;
    const fireHz = (rpm / 30) * slowMoPitch; // 2 firings per crank rev

    // Irregular firing cadence on SCV sticking, piezo fault, compression loss or low health
    const maxInjFault = Math.max(...faults.injectorFaults);
    const maxCompLoss = Math.max(...faults.compressionLoss);
    const valvetrainWear = Math.max(0, (100 - telemetry.damage.valvetrainHealth) / 100);
    const roughness = Math.min(1, Math.max(maxInjFault, maxCompLoss, faults.scvSticking * 0.85, valvetrainWear * 0.8));

    // Multi-frequency organic diesel lope (non-repetitive roughness)
    const lopeMod =
      roughness *
      0.065 *
      (Math.sin(now * fireHz * 1.57) + 0.55 * Math.sin(now * fireHz * 0.785 + 1.3));

    const effectiveFireHz = Math.max(12, fireHz * (1 + lopeMod));

    // --- 1. COMBUSTION RUMBLE & EXHAUST HARMONICS ---
    if (
      this.oscSub &&
      this.oscFire &&
      this.oscHarm2 &&
      this.oscHarm3 &&
      this.oscSubGain &&
      this.oscFireGain &&
      this.oscHarm2Gain &&
      this.oscHarm3Gain &&
      this.rumbleLP &&
      this.exhaustFormant1 &&
      this.exhaustFormant2 &&
      this.combustionGain
    ) {
      this.oscSub.frequency.setTargetAtTime(effectiveFireHz * 0.5, now, 0.025);
      this.oscFire.frequency.setTargetAtTime(effectiveFireHz, now, 0.025);
      this.oscHarm2.frequency.setTargetAtTime(effectiveFireHz * 2.0, now, 0.025);
      this.oscHarm3.frequency.setTargetAtTime(effectiveFireHz * 3.008, now, 0.025);

      // DFCO cuts fuel combustion boom dramatically, leaving smooth engine-braking compression hum!
      const fuelCombustionFactor = isDfco ? 0.28 : 1.0;

      // Sub-harmonic is strongest at low idle & under torque load
      this.oscSubGain.gain.setTargetAtTime((0.36 - rpmNorm * 0.12 + loadNorm * 0.16) * fuelCombustionFactor, now, 0.04);
      this.oscFireGain.gain.setTargetAtTime((0.64 + loadNorm * 0.24) * fuelCombustionFactor, now, 0.035);
      this.oscHarm2Gain.gain.setTargetAtTime((0.34 + rpmNorm * 0.22 + loadNorm * 0.14) * (isDfco ? 0.5 : 1.0), now, 0.035);
      this.oscHarm3Gain.gain.setTargetAtTime((0.14 + rpmNorm * 0.24 + loadNorm * 0.12) * fuelCombustionFactor, now, 0.035);

      // Lowpass opens organically with throttle load & RPM; muffles slightly if DPNR clogged
      const lpCutoff =
        (isDfco ? 135 + rpmNorm * 190 : 145 + rpmNorm * 380 + loadNorm * 240) *
        (1 - faults.dpnrClogRatio * 0.28);
      this.rumbleLP.frequency.setTargetAtTime(lpCutoff, now, 0.04);
      this.rumbleLP.Q.setTargetAtTime(1.4 + loadNorm * 0.9, now, 0.05);

      // Formant resonances shift up subtly with RPM for authentic exhaust throatiness
      this.exhaustFormant1.frequency.setTargetAtTime(98 + rpmNorm * 58, now, 0.06);
      this.exhaustFormant2.frequency.setTargetAtTime(280 + rpmNorm * 240 + loadNorm * 90, now, 0.06);

      const combLevel = (0.36 + rpmNorm * 0.22 + loadNorm * 0.24) * (isDfco ? 0.42 : 1.0);
      this.combustionGain.gain.setTargetAtTime(combLevel, now, 0.04);
    }

    // --- 2. COMMON-RAIL PIEZO DIESEL CLATTER (Cold knock -> Warm IDLO silky idle -> Load bark) ---
    if (
      this.clatterPulseOsc &&
      this.clatterPulseGain &&
      this.clatterNoiseFilter &&
      this.clatterNoiseGain &&
      this.clatterMasterGain &&
      this.clatterAmpModLfo &&
      this.clatterAmpModDepth
    ) {
      this.clatterPulseOsc.frequency.setTargetAtTime(effectiveFireHz, now, 0.02);
      this.clatterAmpModLfo.frequency.setTargetAtTime(effectiveFireHz, now, 0.02);

      // Cold engine (<65°C) has noticeable ignition-delay diesel knock; warm IDLO idle is smooth & refined
      const coldFactor = Math.max(0, Math.min(1, (68 - telemetry.coolantTempC) / 48));
      const quietIdleReduction = telemetry.piezoQuietIdleIdloActive && !coldStart ? 0.65 : 1.0;
      const injectorKnockBoost =
        maxInjFault * 0.34 +
        faults.piezoUncodedOrDoubleWasher * 0.24 +
        valvetrainWear * 0.45;

      // DFCO = zero fuel injection -> ZERO diesel clatter!
      const clatterLevel = isDfco
        ? 0.008
        : (0.075 + coldFactor * 0.13 + loadNorm * 0.11 + rpmNorm * 0.05 + injectorKnockBoost) *
          quietIdleReduction *
          (isHoodOpen ? 1.28 : 0.86);

      this.clatterNoiseFilter.frequency.setTargetAtTime(
        1750 + rpmNorm * 1150 + coldFactor * 550 + injectorKnockBoost * 950,
        now,
        0.04
      );
      this.clatterPulseGain.gain.setTargetAtTime(0.45 + coldFactor * 0.3 + injectorKnockBoost * 0.4, now, 0.04);
      this.clatterNoiseGain.gain.setTargetAtTime(0.28 + loadNorm * 0.18 + coldFactor * 0.14, now, 0.04);
      this.clatterAmpModDepth.gain.setTargetAtTime(0.22 + coldFactor * 0.12 + loadNorm * 0.1, now, 0.04);
      this.clatterMasterGain.gain.setTargetAtTime(clatterLevel, now, 0.035);
    }

    // --- 2B. MECHANICAL TIMING CHAIN, BALANCE SHAFTS & ENGINE BRAKING AIR HUM ---
    if (this.mechOsc && this.mechFilter && this.mechGain) {
      this.mechOsc.frequency.setTargetAtTime(rpm * 0.22 * slowMoPitch, now, 0.04);
      this.mechFilter.frequency.setTargetAtTime(360 + rpmNorm * 950, now, 0.05);
      // Audible smooth whirring especially during DFCO overrun or hood-open inspection
      const mechLvl =
        (0.022 + rpmNorm * 0.048 + (isDfco ? 0.042 * rpmNorm : 0) + valvetrainWear * 0.06) *
        (isHoodOpen ? 1.35 : 0.72);
      this.mechGain.gain.setTargetAtTime(mechLvl, now, 0.05);
    }

    // --- 3. IHI VNT TURBOCHARGER SPOOL WHISTLE & COMPRESSED AIR RUSH ---
    if (
      this.turboOsc1 &&
      this.turboOsc2 &&
      this.turboFilter &&
      this.turboGain &&
      this.turboAirFilter &&
      this.turboAirGain
    ) {
      const turboHealthWear = Math.max(0, (100 - telemetry.damage.turboHealth) / 100);
      const whistleHz = 1650 + rpmNorm * 1950 + boostNorm * 2450;
      this.turboOsc1.frequency.setTargetAtTime(whistleHz, now, 0.055);
      this.turboOsc2.frequency.setTargetAtTime(whistleHz * 2.015, now, 0.055);
      this.turboFilter.frequency.setTargetAtTime(whistleHz * 1.15, now, 0.06);

      // Authentic subtle spool whistle (worn turbo whistles louder & shriller like a worn bearing!)
      const dpnrChoke = 1 - faults.dpnrClogRatio * 0.42;
      const turboLevel =
        Math.pow(boostNorm, 1.15) *
        (0.042 + turboHealthWear * 0.065) *
        dpnrChoke *
        (isHoodOpen ? 1.35 : 0.85);
      this.turboGain.gain.setTargetAtTime(Math.max(0.0001, turboLevel), now, 0.055);

      // Pressurized induction air rush through intercooler & intake
      this.turboAirFilter.frequency.setTargetAtTime(2200 + boostNorm * 2800 + rpmNorm * 900, now, 0.06);
      this.turboAirGain.gain.setTargetAtTime(
        Math.max(0.0001, boostNorm * (0.045 + loadNorm * 0.035) * dpnrChoke),
        now,
        0.06
      );
    }

    // --- 4. EXHAUST GAS RUSH, P0400 CHOKE, TSB HOSE PUFFING, P0299 BOOST LEAK & RADIATOR FAN ---
    if (
      this.exhaustNoiseFilter &&
      this.exhaustNoiseGain &&
      this.exhaustPulseLfo &&
      this.exhaustPulseDepth
    ) {
      this.exhaustPulseLfo.frequency.setTargetAtTime(effectiveFireHz, now, 0.03);
      const hosePuff = tsbHosesDisconnected ? 0.11 * (0.4 + 0.6 * telemetry.pipe1PulsationStrength) : 0;
      this.exhaustPulseDepth.gain.setTargetAtTime(
        (isDfco ? 0.03 : 0.06 + loadNorm * 0.08) + hosePuff,
        now,
        0.04
      );
      const throttleChokeShift = telemetry.actualThrottlePct > 60 ? -55 : 0;
      const regenHeatBright = telemetry.fifthInjectorDosing ? 140 : 0;
      const hoseBright = tsbHosesDisconnected ? 240 : 0;
      this.exhaustNoiseFilter.frequency.setTargetAtTime(
        Math.max(95, 165 + rpmNorm * 410 + loadNorm * 140 + throttleChokeShift + regenHeatBright + hoseBright),
        now,
        0.05
      );
      this.exhaustNoiseGain.gain.setTargetAtTime(
        (isDfco ? 0.07 + rpmNorm * 0.1 : 0.13 + rpmNorm * 0.18 + loadNorm * 0.14) + hosePuff * 0.65,
        now,
        0.05
      );
    }

    if (this.leakFilter && this.leakGain) {
      const leakAmt = Math.max(
        faults.boostLeakRatio * Math.max(0.12, boostNorm),
        faults.vacuumLeakRatio * 0.25
      );
      this.leakFilter.frequency.setTargetAtTime(3200 + boostNorm * 2100, now, 0.05);
      this.leakGain.gain.setTargetAtTime(Math.max(0.0001, leakAmt * 0.24), now, 0.05);
    }

    if (this.fanFilter && this.fanGain) {
      const fanOn = telemetry.coolantTempC > 91 || telemetry.exhaustTempB1S1C > 560;
      const fanStrength = fanOn
        ? Math.min(1, Math.max((telemetry.coolantTempC - 90) / 10, telemetry.exhaustTempB1S1C > 560 ? 0.7 : 0))
        : 0;
      this.fanFilter.frequency.setTargetAtTime(290 + fanStrength * 140, now, 0.15);
      this.fanGain.gain.setTargetAtTime(Math.max(0.0001, fanStrength * 0.075), now, 0.2);
    }

    // --- 5. HYDRAULIC POWER STEERING (PAS) PUMP GROAN ---
    if (this.pasOsc && this.pasFilter && this.pasGain) {
      const pasBar = telemetry.steering?.pasFluidPressureBar ?? 0;
      const pasNorm = Math.min(1, Math.max(0, (pasBar - 16) / 68));
      this.pasOsc.frequency.setTargetAtTime(240 + rpmNorm * 220 + pasNorm * 140, now, 0.04);
      this.pasFilter.frequency.setTargetAtTime(480 + pasNorm * 580, now, 0.05);
      this.pasGain.gain.setTargetAtTime(Math.max(0.0001, pasNorm * pasNorm * 0.052), now, 0.045);
    }

    // --- 6. CHASSIS, GEARBOX, ROAD SURFACE, WIND, TIRES & BRAKES ---
    this.updateChassisAndRoadAudio(telemetry, controls, now);
  }

  private updateChassisAndRoadAudio(
    telemetry: TelemetryFrame,
    controls: EngineControls | undefined,
    now: number
  ): void {
    const speedKmh = telemetry.vehicleSpeedKmh;
    const speedNorm = Math.min(1, speedKmh / 200);
    const owSurface = telemetry.openWorld?.active ? telemetry.openWorld.surface : null;
    // Combine global weather with Open-World proving ground zone surface (wet skidpad / ice patch / cobble / grass!)
    const surface =
      owSurface === 'ice_pad'
        ? 'snow'
        : owSurface === 'wet_pad'
        ? 'wet'
        : telemetry.traction.roadSurface;
    const terrainRoughness = telemetry.openWorld?.active ? telemetry.openWorld.roughness : 0.03;

    // 1. EA60 Gearbox Whine: Straight-Cut Reverse ("R") Whine + subtle high-speed helical hum
    if (this.gearWhineOsc && this.gearWhineFilter && this.gearWhineGain) {
      if (telemetry.selectedGear === -1 && speedKmh > 0.8) {
        const revNorm = Math.min(1, speedKmh / 42);
        const revHz = 290 + revNorm * 880;
        this.gearWhineOsc.frequency.setTargetAtTime(revHz, now, 0.03);
        this.gearWhineFilter.frequency.setTargetAtTime(revHz * 1.1, now, 0.03);
        this.gearWhineGain.gain.setTargetAtTime(0.015 + revNorm * 0.075, now, 0.035);
      } else if (telemetry.selectedGear > 0 && speedKmh > 12) {
        const gbWear = Math.max(0, (100 - telemetry.damage.gearboxHealth) / 100);
        const helHz = 420 + (telemetry.rpm / 4500) * 650;
        this.gearWhineOsc.frequency.setTargetAtTime(helHz, now, 0.05);
        this.gearWhineFilter.frequency.setTargetAtTime(helHz * 1.15, now, 0.05);
        const whineLvl = (0.007 + gbWear * 0.055) * Math.min(1, speedKmh / 65);
        this.gearWhineGain.gain.setTargetAtTime(whineLvl, now, 0.05);
      } else {
        this.gearWhineGain.gain.setTargetAtTime(0.0001, now, 0.05);
      }
    }

    // 2. Tire Road Rolling Rumble (Dry / Wet / Snow + Belgian Pavé Cobble & Kerb Rumble Strip Vibration!)
    if (this.roadFilter && this.roadGain) {
      const isRoughStrip = owSurface === 'cobble' || owSurface === 'kerb';
      const roughRipple = isRoughStrip
        ? 0.55 + 0.45 * Math.sin(now * (26 + speedKmh * 1.35))
        : 1.0;
      const roughBoost = 1 + terrainRoughness * 1.15;
      const rollLevel =
        speedKmh > 1.2
          ? Math.min(0.46, Math.pow(speedNorm, 0.82) * 0.24 * roughBoost * roughRipple)
          : 0.0001;
      const surfaceCutoff = isRoughStrip
        ? 110 + speedNorm * 195
        : surface === 'dry'
        ? 145 + speedNorm * 220
        : surface === 'wet'
        ? 190 + speedNorm * 260
        : 120 + speedNorm * 140;
      this.roadFilter.frequency.setTargetAtTime(surfaceCutoff, now, 0.05);
      this.roadGain.gain.setTargetAtTime(rollLevel, now, 0.05);
    }

    // 3. Wet Asphalt Water Spray / Snow Crunch / Grass Gravel Rustle
    if (this.wetSprayFilter && this.wetSprayGain) {
      if ((surface === 'wet' || surface === 'snow' || owSurface === 'grass') && speedKmh > 2.5) {
        const sprayNorm = Math.min(1, speedKmh / 105);
        const freq =
          surface === 'wet'
            ? 2100 + sprayNorm * 1900
            : surface === 'snow'
            ? 1150 + sprayNorm * 700
            : 1450 + sprayNorm * 900; // grass/gravel rustle
        const lvl =
          surface === 'wet' ? 0.145 : surface === 'snow' ? 0.09 : 0.068;
        this.wetSprayFilter.frequency.setTargetAtTime(freq, now, 0.06);
        this.wetSprayGain.gain.setTargetAtTime(sprayNorm * lvl, now, 0.06);
      } else {
        this.wetSprayGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
    }

    // 4. Aerodynamic Cabin Wind Rush (>65 km/h)
    if (this.windFilter && this.windGain) {
      const windNorm = Math.max(0, Math.min(1, (speedKmh - 58) / 145));
      this.windFilter.frequency.setTargetAtTime(360 + windNorm * 680, now, 0.08);
      this.windGain.gain.setTargetAtTime(Math.max(0.0001, windNorm * windNorm * 0.16), now, 0.08);
    }

    // 5. Tire Wheelspin / Cornering Understeer Scrub / ABS Braking Chirp
    if (this.tireOsc1 && this.tireOsc2 && this.tireFilter && this.tireGain) {
      const slipNorm = Math.min(1, Math.max(0, (telemetry.traction.wheelSlipPct - 10) / 60));
      const understeerScrub = telemetry.steering?.understeerScrub && speedKmh > 18 ? 0.55 : 0;
      const absPulse = telemetry.traction.absIntervening
        ? Math.sin(now * 88) > 0
          ? 0.42
          : 0.06
        : 0;
      const surfaceTone = surface === 'dry' ? 1.0 : surface === 'wet' ? 0.48 : 0.24;
      const screech = Math.max(slipNorm, understeerScrub, absPulse) * 0.13 * surfaceTone;

      const wobble = Math.sin(now * 31) * 32;
      this.tireOsc1.frequency.setTargetAtTime(790 + slipNorm * 390 + wobble, now, 0.035);
      this.tireOsc2.frequency.setTargetAtTime(1120 + slipNorm * 470 - wobble * 0.7, now, 0.035);
      this.tireFilter.frequency.setTargetAtTime(
        surface === 'dry' ? 1420 + slipNorm * 450 : surface === 'wet' ? 980 : 720,
        now,
        0.045
      );
      this.tireGain.gain.setTargetAtTime(Math.max(0.0001, screech), now, 0.03);
    }

    // 6. Disc Brake Friction, Hot Brake Pad Squeal (>175°C) & ABS Modulator Thump
    const brakePct = controls?.brakePedalPct ?? 0;
    if (this.brakeNoiseFilter && this.brakeNoiseGain) {
      if (brakePct > 0.05 && speedKmh > 1.2) {
        const absThump = telemetry.traction.absIntervening ? (Math.sin(now * 88) > 0 ? 1.85 : 0.45) : 1.0;
        const speedFactor = Math.min(1, speedKmh / 45);
        this.brakeNoiseFilter.frequency.setTargetAtTime(
          telemetry.traction.absIntervening ? 260 : 420 + speedFactor * 360,
          now,
          0.035
        );
        this.brakeNoiseGain.gain.setTargetAtTime(brakePct * speedFactor * 0.11 * absThump, now, 0.03);
      } else {
        this.brakeNoiseGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    }

    if (this.brakeSquealOsc && this.brakeSquealGain) {
      const hotFactor = Math.max(0, Math.min(1, (telemetry.brakeRotorTempC - 165) / 140));
      if (brakePct > 0.12 && speedKmh > 2 && speedKmh < 75 && hotFactor > 0.05) {
        this.brakeSquealOsc.frequency.setTargetAtTime(3250 + Math.sin(now * 19) * 85, now, 0.04);
        this.brakeSquealGain.gain.setTargetAtTime(hotFactor * brakePct * 0.036, now, 0.05);
      } else {
        this.brakeSquealGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    }
  }

  // ===========================================================================
  // AUTHENTIC ONE-SHOT AUTOMOTIVE EVENT SFX
  // ===========================================================================

  /** Crisp dashboard IG-ON / glow plug relay click + Toyota chime */
  public playIgnitionRelayClick(isGlowPreheat: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    // Relay click burst
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1650, now);
    clickOsc.frequency.exponentialRampToValueAtTime(280, now + 0.018);
    clickGain.gain.setValueAtTime(0.16, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.025);

    // Subtle Toyota T25 cluster readiness chime on glow preheat
    if (isGlowPreheat) {
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(2048, now + 0.05);
      chimeGain.gain.setValueAtTime(0.0001, now);
      chimeGain.gain.linearRampToValueAtTime(0.055, now + 0.06);
      chimeGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
      chime.connect(chimeGain);
      chimeGain.connect(this.masterGain);
      chime.start(now + 0.045);
      chime.stop(now + 0.3);
    }
  }

  /** Metallic Denso starter Bendix pinion engagement clack */
  private playStarterSolenoidClack(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.045);
    filt.type = 'bandpass';
    filt.frequency.value = 950;
    filt.Q.value = 1.5;
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Punchy diesel initial catch flare ("VRRUM-tak-tak") */
  private playEngineCatchFlare(isCold: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.pinkNoiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(34, now);
    osc.frequency.exponentialRampToValueAtTime(isCold ? 62 : 52, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.45);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(175, now + 0.45);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  /** Realistic diesel intake-shutter shutdown / stall compression shudder ("puf-tık") */
  private playShutdownShudder(isStall: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isStall ? 55 : 44, now);
    osc.frequency.exponentialRampToValueAtTime(14, now + (isStall ? 0.38 : 0.26));
    lp.type = 'lowpass';
    lp.frequency.value = isStall ? 240 : 180;
    gain.gain.setValueAtTime(isStall ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isStall ? 0.42 : 0.29));
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  /** Mechanical EA60 6-speed cable-shifter metallic gate clunk ("klak-tuk") */
  public playGearShiftClunk(gear: GearSelection): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.pinkNoiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    // Two-stage gate click (out of old gate -> into new gear)
    const times = gear === 0 ? [0] : [0, 0.048];
    times.forEach((offset, idx) => {
      const t = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = idx === 0 ? 740 : gear === -1 ? 520 : 620;
      bp.Q.value = 3.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain!);
      src.start(t);
      src.stop(t + 0.065);
    });
  }

  /** Authentic IHI VNT Turbo lift-off compressor flutter ("çut-tut-tut") */
  private playTurboFlutter(intensity: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.whiteNoiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const pulses = [0, 0.085, 0.175, 0.27];
    pulses.forEach((offset, idx) => {
      const t = now + offset;
      const amp = intensity * 0.16 * Math.pow(0.68, idx);
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2950 - idx * 340, t);
      bp.frequency.exponentialRampToValueAtTime(1450 - idx * 180, t + 0.075);
      bp.Q.value = 4.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain!);
      src.start(t);
      src.stop(t + 0.09);
    });
  }

  /** Crisp Toyota T25 Cruise / Cluster Beep */
  public playClusterBeep(mode: 'info' | 'urgent' = 'info'): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const beeps = mode === 'urgent' ? [0, 0.16] : [0];
    beeps.forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(mode === 'urgent' ? 2450 : 1860, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(mode === 'urgent' ? 0.09 : 0.055, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  /** Deep BeamNG-style MacPherson / Double-Wishbone suspension bump & damper bottom-out thump */
  public playSuspensionThump(intensity: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const amp = Math.max(0.06, Math.min(0.46, intensity * 0.42));
    // Low rubber tire + chassis body thud (85 Hz -> 34 Hz)
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92 + intensity * 35, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.11);
    lp.type = 'lowpass';
    lp.frequency.value = 180 + intensity * 160;
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);

    // Subtle hydraulic shock-absorber whoosh / bump-stop clunk on hard hits
    if (intensity > 0.55 && this.pinkNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340;
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(amp * 0.65, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.1);
    }
  }

  /** Concrete barrier / garage wall impact crunch */
  public playBarrierImpact(intensity: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const amp = Math.max(0.1, Math.min(0.48, intensity * 0.45));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.2);
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);

    if (this.whiteNoiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920;
      bp.Q.value = 1.1;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(amp * 0.72, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.2);
    }
  }

  /** Mechanical Avensis T25 Handbrake Ratchet ("krrt-krrt-krrt") */
  public playHandbrakeRatchet(engaged: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const clicks = engaged ? [0, 0.028, 0.056, 0.084, 0.112] : [0, 0.04];
    clicks.forEach((off, idx) => {
      const t = now + off;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(engaged ? 1450 + idx * 95 : 860 - idx * 240, t);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.018);
      gain.gain.setValueAtTime(engaged ? 0.1 : 0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.024);
    });
  }

  /** Authentic cabin turn-signal / hazard flasher relay ("tık-tok") */
  private playHazardTick(isTick: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isTick ? 1180 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(isTick ? 420 : 320, now + 0.014);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  /** Multi-layer mechanical damage & failure sound effects */
  public playDamageSound(kind: 'money_shift' | 'gear_grind' | 'clutch_burn' | 'warning'): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.lastOneShotTime = now;

    if (kind === 'money_shift') {
      // Heavy metallic valve-piston impact bang + high-RPM clatter burst
      const impact = ctx.createOscillator();
      const impactGain = ctx.createGain();
      impact.type = 'sawtooth';
      impact.frequency.setValueAtTime(520, now);
      impact.frequency.exponentialRampToValueAtTime(48, now + 0.34);
      impactGain.gain.setValueAtTime(0.48, now);
      impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      impact.connect(impactGain);
      impactGain.connect(this.masterGain);
      impact.start(now);
      impact.stop(now + 0.4);

      if (this.whiteNoiseBuf) {
        const crash = ctx.createBufferSource();
        crash.buffer = this.whiteNoiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900, now);
        bp.Q.value = 1.2;
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.38, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        crash.connect(bp);
        bp.connect(cg);
        cg.connect(this.masterGain);
        crash.start(now);
        crash.stop(now + 0.3);
      }
    } else if (kind === 'gear_grind') {
      // Harsh brass synchronizer gear-tooth crunch (ring-modulated sawtooth + metallic noise)
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, now);
      lfo.type = 'square';
      lfo.frequency.setValueAtTime(58, now);
      lfoGain.gain.setValueAtTime(115, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1650, now);
      filt.Q.setValueAtTime(2.2, now);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.3);
      lfo.stop(now + 0.3);

      if (this.pinkNoiseBuf) {
        const scrape = ctx.createBufferSource();
        scrape.buffer = this.pinkNoiseBuf;
        const sbp = ctx.createBiquadFilter();
        sbp.type = 'bandpass';
        sbp.frequency.value = 2800;
        sbp.Q.value = 2.6;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.24, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        scrape.connect(sbp);
        sbp.connect(sg);
        sg.connect(this.masterGain);
        scrape.start(now);
        scrape.stop(now + 0.26);
      }
    } else if (kind === 'clutch_burn') {
      // Sizzling friction shudder + thermal warning pulse
      if (this.whiteNoiseBuf) {
        const sizzle = ctx.createBufferSource();
        sizzle.buffer = this.whiteNoiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 3100;
        hp.Q.value = 1.8;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.18, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        sizzle.connect(hp);
        hp.connect(sg);
        sg.connect(this.masterGain);
        sizzle.start(now);
        sizzle.stop(now + 0.34);
      }
      this.playClusterBeep('urgent');
    } else {
      this.playClusterBeep('urgent');
    }
  }
}

export const engineAudio = new DieselEngineAudioSynth();
