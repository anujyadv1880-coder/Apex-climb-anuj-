import type { CarSoundMode, VehicleId } from './types';

type MusicMode = 'menu' | 'drive' | 'dead' | 'win';

export interface VehicleSoundProfile {
  primaryType: OscillatorType;
  subType: OscillatorType;
  idleFreq: number;
  maxFreq: number;
  subRatio: number;
  filterBase: number;
  filterSweep: number;
  filterQ: number;
  lfoRateBase: number;
  lfoRateMax: number;
  lfoDepth: number;
  gainScale: number;
}

export const VEHICLE_SOUND_PROFILES: Record<VehicleId, VehicleSoundProfile> = {
  // Rugged 4x4 off-roader: deep warm 4-cylinder growl
  jeep: {
    primaryType: 'sawtooth',
    subType: 'triangle',
    idleFreq: 40,
    maxFreq: 146,
    subRatio: 0.5,
    filterBase: 210,
    filterSweep: 720,
    filterQ: 2.6,
    lfoRateBase: 8,
    lfoRateMax: 24,
    lfoDepth: 0.14,
    gainScale: 1.08,
  },
  // Classic 2-stroke city scooter: bright zippy high buzz
  scooter: {
    primaryType: 'square',
    subType: 'triangle',
    idleFreq: 74,
    maxFreq: 235,
    subRatio: 2.0,
    filterBase: 360,
    filterSweep: 1050,
    filterQ: 2.1,
    lfoRateBase: 14,
    lfoRateMax: 36,
    lfoDepth: 0.1,
    gainScale: 0.94,
  },
  // Motocross dirtbike: snappy punching 1-cylinder bark
  dirtbike: {
    primaryType: 'sawtooth',
    subType: 'square',
    idleFreq: 56,
    maxFreq: 205,
    subRatio: 1.5,
    filterBase: 290,
    filterSweep: 980,
    filterQ: 3.1,
    lfoRateBase: 11,
    lfoRateMax: 32,
    lfoDepth: 0.18,
    gainScale: 1.02,
  },
  // Vintage camper bus: warm air-cooled flat-4 chug
  minibus: {
    primaryType: 'triangle',
    subType: 'sawtooth',
    idleFreq: 37,
    maxFreq: 132,
    subRatio: 0.5,
    filterBase: 195,
    filterSweep: 560,
    filterQ: 2.0,
    lfoRateBase: 9,
    lfoRateMax: 22,
    lfoDepth: 0.22,
    gainScale: 1.1,
  },
  // Bigfoot V8 Monster: thunderous heavy muscle roar
  monster: {
    primaryType: 'sawtooth',
    subType: 'sawtooth',
    idleFreq: 30,
    maxFreq: 118,
    subRatio: 0.5,
    filterBase: 165,
    filterSweep: 690,
    filterQ: 3.0,
    lfoRateBase: 7,
    lfoRateMax: 20,
    lfoDepth: 0.2,
    gainScale: 1.16,
  },
  // Heavy diesel farm tractor: slow lumpy diesel chug
  tractor: {
    primaryType: 'sawtooth',
    subType: 'square',
    idleFreq: 25,
    maxFreq: 96,
    subRatio: 0.5,
    filterBase: 150,
    filterSweep: 480,
    filterQ: 3.2,
    lfoRateBase: 5.5,
    lfoRateMax: 16,
    lfoDepth: 0.3,
    gainScale: 1.15,
  },
  // Veloce GT Supercar: crisp screaming naturally aspirated V10
  sportcar: {
    primaryType: 'sawtooth',
    subType: 'sawtooth',
    idleFreq: 58,
    maxFreq: 245,
    subRatio: 1.5,
    filterBase: 320,
    filterSweep: 1320,
    filterQ: 2.5,
    lfoRateBase: 12,
    lfoRateMax: 34,
    lfoDepth: 0.08,
    gainScale: 1.05,
  },
  // Ninja Moto 1000: razor-sharp high-RPM inline-4 shriek
  superbike: {
    primaryType: 'sawtooth',
    subType: 'square',
    idleFreq: 68,
    maxFreq: 282,
    subRatio: 2.0,
    filterBase: 380,
    filterSweep: 1480,
    filterQ: 2.8,
    lfoRateBase: 14,
    lfoRateMax: 42,
    lfoDepth: 0.08,
    gainScale: 0.98,
  },
  // Iron Cruiser Chopper: iconic lumpy V-twin rumble
  chopper: {
    primaryType: 'sawtooth',
    subType: 'triangle',
    idleFreq: 33,
    maxFreq: 126,
    subRatio: 0.5,
    filterBase: 185,
    filterSweep: 620,
    filterQ: 3.4,
    lfoRateBase: 6.5,
    lfoRateMax: 21,
    lfoDepth: 0.28,
    gainScale: 1.14,
  },
  // Apex WRC Rally Coupe: punchy boxer growl
  rally: {
    primaryType: 'sawtooth',
    subType: 'triangle',
    idleFreq: 49,
    maxFreq: 202,
    subRatio: 1.5,
    filterBase: 280,
    filterSweep: 1120,
    filterQ: 3.2,
    lfoRateBase: 11,
    lfoRateMax: 30,
    lfoDepth: 0.14,
    gainScale: 1.08,
  },
  // Alpine 4x4 Overland Rig: smooth torquey V6 diesel hum
  rover: {
    primaryType: 'sawtooth',
    subType: 'triangle',
    idleFreq: 35,
    maxFreq: 134,
    subRatio: 0.5,
    filterBase: 190,
    filterSweep: 660,
    filterQ: 2.4,
    lfoRateBase: 8,
    lfoRateMax: 22,
    lfoDepth: 0.16,
    gainScale: 1.1,
  },
  // Crusher Mega Truck: roaring stadium V8 monster
  megamonster: {
    primaryType: 'sawtooth',
    subType: 'square',
    idleFreq: 28,
    maxFreq: 122,
    subRatio: 0.5,
    filterBase: 170,
    filterSweep: 760,
    filterQ: 3.3,
    lfoRateBase: 7,
    lfoRateMax: 22,
    lfoDepth: 0.22,
    gainScale: 1.18,
  },
};

export interface EngineUpdateParams {
  vehicleId: VehicleId;
  rpm: number;
  speedRatio: number;
  active: boolean;
  throttle: boolean;
  braking: boolean;
  onGround: boolean;
}

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;

  // Continuous multi-layered vehicle engine synth
  private currentVehicleId: VehicleId | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineLfoGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Tire rolling & brake continuous noise layers
  private roadNoiseSrc: AudioBufferSourceNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;
  private brakeNoiseSrc: AudioBufferSourceNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeSquealOsc: OscillatorNode | null = null;
  private brakeSquealGain: GainNode | null = null;
  private brakeGain: GainNode | null = null;

  // Background music
  private musicMaster: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicMode: MusicMode | null = null;
  private muted = false;
  private musicVolume = 1.0;
  private vehicleVolume = 0.18;
  private carSoundMode: CarSoundMode = 'balanced';
  private lastLowFuelBeep = 0;

  private getOutputNode(ctx: AudioContext): AudioNode {
    if (!this.masterComp) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      comp.connect(ctx.destination);
      this.masterComp = comp;
    }
    return this.masterComp;
  }

  private getTargetMusicGain(mode: MusicMode | null): number {
    if (this.muted || !mode) return 0;
    const vol = Math.max(0, Math.min(1, this.musicVolume));
    if (mode === 'drive') return 0.96 * vol;
    if (mode === 'win') return 0.9 * vol;
    if (mode === 'dead') return 0.84 * vol;
    return 0.8 * vol;
  }

  public setMusicVolume(v: number) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.musicMaster) {
      this.musicMaster.gain.setTargetAtTime(
        this.getTargetMusicGain(this.musicMode),
        this.ctx.currentTime,
        0.06
      );
    }
  }

  public setVehicleVolume(v: number) {
    this.vehicleVolume = Math.max(0, Math.min(1, v));
    if (this.vehicleVolume <= 0.005) {
      this.silenceEngine();
    }
  }

  public setCarSoundMode(mode: CarSoundMode) {
    this.carSoundMode = mode;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (!m && this.musicMode && this.musicTimer === null) {
      this.startMusic(this.musicMode);
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (m) {
        this.silenceEngine();
      }
      if (this.musicMaster) {
        this.musicMaster.gain.setTargetAtTime(
          this.getTargetMusicGain(this.musicMode),
          now,
          0.08
        );
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (this.muted && !allowWhenMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      ch[i] = white * 0.55 + last * 1.4;
    }
    return buf;
  }

  public playStartCue() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(idx === notes.length - 1 ? 0.12 : 0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (idx === notes.length - 1 ? 0.36 : 0.18));
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public startMusic(mode: MusicMode) {
    if (typeof window === 'undefined') return;
    const modeChanged = this.musicMode !== mode;
    this.musicMode = mode;
    if (modeChanged) {
      this.musicStep = 0;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);

    if (!this.musicMaster) {
      this.musicMaster = ctx.createGain();
      this.musicMaster.gain.value = this.getTargetMusicGain(mode);
      this.musicMaster.connect(out);
    } else {
      this.musicMaster.gain.setTargetAtTime(
        this.getTargetMusicGain(mode),
        ctx.currentTime,
        0.1
      );
    }

    if (this.musicTimer !== null) return;

    // 64-step lively 2-section arcade hill-climbing groove (Am -> F -> C -> G -> Dm -> F -> G -> E7)
    const driveBass = [
      110.0, 0, 220.0, 110.0, 110.0, 0, 146.83, 130.81,
      87.31, 0, 174.61, 87.31, 98.0, 0, 196.0, 164.81,
      130.81, 0, 261.63, 130.81, 146.83, 0, 196.0, 174.61,
      98.0, 0, 196.0, 123.47, 130.81, 0, 146.83, 164.81,
      146.83, 0, 293.66, 146.83, 130.81, 0, 220.0, 196.0,
      87.31, 0, 174.61, 110.0, 130.81, 0, 174.61, 196.0,
      98.0, 0, 196.0, 146.83, 164.81, 0, 196.0, 246.94,
      164.81, 0, 123.47, 98.0, 110.0, 0, 130.81, 164.81,
    ];
    const driveChordStab = [
      0, 329.63, 0, 440.0, 0, 329.63, 0, 392.0,
      0, 349.23, 0, 440.0, 0, 392.0, 0, 493.88,
      0, 392.0, 0, 523.25, 0, 392.0, 0, 440.0,
      0, 392.0, 0, 493.88, 0, 440.0, 0, 392.0,
    ];
    const driveMelody = [
      // Section A: punchy upbeat adventure hook
      440.0, 0, 523.25, 0, 659.25, 0, 587.33, 523.25,
      440.0, 0, 392.0, 440.0, 523.25, 0, 0, 392.0,
      523.25, 0, 659.25, 0, 783.99, 0, 659.25, 587.33,
      523.25, 0, 493.88, 392.0, 440.0, 0, 329.63, 0,
      // Section B: soaring chorus lift
      587.33, 0, 698.46, 0, 880.0, 0, 783.99, 698.46,
      659.25, 0, 523.25, 587.33, 659.25, 0, 0, 523.25,
      587.33, 659.25, 783.99, 0, 987.77, 0, 880.0, 783.99,
      659.25, 0, 783.99, 880.0, 1046.5, 0, 880.0, 0,
    ];

    const deadBass = [
      110, 0, 0, 0, 87.31, 0, 0, 0,
      73.42, 0, 0, 0, 82.41, 0, 0, 0,
      110, 0, 0, 0, 87.31, 0, 0, 0,
      73.42, 0, 0, 0, 55.0, 0, 0, 0,
    ];
    const deadMelody = [
      523.25, 0, 493.88, 0, 440.0, 0, 0, 0,
      392.0, 0, 349.23, 0, 329.63, 0, 0, 0,
      293.66, 0, 329.63, 0, 349.23, 0, 329.63, 0,
      261.63, 0, 246.94, 0, 220.0, 0, 0, 0,
    ];

    const winBass = [
      130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0,
      130.81, 0, 196.0, 0, 246.94, 0, 196.0, 0,
      174.61, 0, 220.0, 0, 196.0, 0, 246.94, 0,
      261.63, 0, 196.0, 164.81, 130.81, 0, 0, 0,
    ];
    const winMelody = [
      523.25, 0, 659.25, 0, 783.99, 0, 1046.5, 0,
      880.0, 0, 783.99, 659.25, 783.99, 0, 0, 0,
      698.46, 0, 880.0, 0, 783.99, 0, 987.77, 0,
      1046.5, 0, 783.99, 0, 1046.5, 0, 0, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.musicMaster || !this.musicMode) return;
      if (this.ctx.state === 'suspended') return;

      const t = this.ctx.currentTime + 0.02;
      const step64 = this.musicStep % 64;
      const step = step64 % 32;
      this.musicStep += 1;
      const activeMode = this.musicMode;

      if (activeMode === 'dead') {
        const bassNote = deadBass[step];
        if (bassNote > 0) {
          const bass = this.ctx.createOscillator();
          const bFilter = this.ctx.createBiquadFilter();
          const bGain = this.ctx.createGain();
          bass.type = 'sawtooth';
          bass.frequency.setValueAtTime(bassNote, t);
          bFilter.type = 'lowpass';
          bFilter.frequency.value = 280;
          bGain.gain.setValueAtTime(0.26, t);
          bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          bass.connect(bFilter);
          bFilter.connect(bGain);
          bGain.connect(this.musicMaster);
          bass.start(t);
          bass.stop(t + 0.44);
        }

        const leadNote = deadMelody[step];
        if (leadNote > 0) {
          const lead = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lead.type = 'sine';
          lead.frequency.setValueAtTime(leadNote, t);
          lead.frequency.exponentialRampToValueAtTime(leadNote * 0.992, t + 0.34);
          lGain.gain.setValueAtTime(0.22, t);
          lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
          lead.connect(lGain);
          lGain.connect(this.musicMaster);
          lead.start(t);
          lead.stop(t + 0.4);
        }
        return;
      }

      if (activeMode === 'win') {
        if (step % 4 === 0) {
          const kick = this.ctx.createOscillator();
          const kGain = this.ctx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(132, t);
          kick.frequency.exponentialRampToValueAtTime(42, t + 0.12);
          kGain.gain.setValueAtTime(0.38, t);
          kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
          kick.connect(kGain);
          kGain.connect(this.musicMaster);
          kick.start(t);
          kick.stop(t + 0.14);
        }
        if (step % 4 === 2) {
          const hat = this.ctx.createOscillator();
          const hFilter = this.ctx.createBiquadFilter();
          const hGain = this.ctx.createGain();
          hat.type = 'square';
          hat.frequency.setValueAtTime(5200, t);
          hFilter.type = 'highpass';
          hFilter.frequency.value = 3400;
          hGain.gain.setValueAtTime(0.08, t);
          hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          hat.connect(hFilter);
          hFilter.connect(hGain);
          hGain.connect(this.musicMaster);
          hat.start(t);
          hat.stop(t + 0.055);
        }

        const bassNote = winBass[step];
        if (bassNote > 0) {
          const bass = this.ctx.createOscillator();
          const bFilter = this.ctx.createBiquadFilter();
          const bGain = this.ctx.createGain();
          bass.type = 'triangle';
          bass.frequency.setValueAtTime(bassNote, t);
          bFilter.type = 'lowpass';
          bFilter.frequency.value = 500;
          bGain.gain.setValueAtTime(0.26, t);
          bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
          bass.connect(bFilter);
          bFilter.connect(bGain);
          bGain.connect(this.musicMaster);
          bass.start(t);
          bass.stop(t + 0.21);
        }

        const leadNote = winMelody[step];
        if (leadNote > 0) {
          const lead = this.ctx.createOscillator();
          const harm = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lead.type = 'triangle';
          harm.type = 'sine';
          lead.frequency.setValueAtTime(leadNote, t);
          harm.frequency.setValueAtTime(leadNote * 0.75, t);
          lGain.gain.setValueAtTime(0.22, t);
          lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          lead.connect(lGain);
          harm.connect(lGain);
          lGain.connect(this.musicMaster);
          lead.start(t);
          harm.start(t);
          lead.stop(t + 0.27);
          harm.stop(t + 0.27);
        }
        return;
      }

      const isDrive = activeMode === 'drive';

      // Punchy 4-on-the-floor kick + snappy backbeat snare/clap on beats 2 & 4
      if (isDrive && step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(124, t);
        kick.frequency.exponentialRampToValueAtTime(39, t + 0.11);
        kGain.gain.setValueAtTime(0.38, t);
        kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        kick.connect(kGain);
        kGain.connect(this.musicMaster);
        kick.start(t);
        kick.stop(t + 0.13);
      }

      if (isDrive && step % 8 === 4) {
        const snare = this.ctx.createOscillator();
        const sFilter = this.ctx.createBiquadFilter();
        const sGain = this.ctx.createGain();
        snare.type = 'triangle';
        snare.frequency.setValueAtTime(220, t);
        snare.frequency.exponentialRampToValueAtTime(95, t + 0.08);
        sFilter.type = 'highpass';
        sFilter.frequency.value = 180;
        sGain.gain.setValueAtTime(0.21, t);
        sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        snare.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(this.musicMaster);
        snare.start(t);
        snare.stop(t + 0.095);
      }

      if (step % 2 === 1 && (isDrive || step % 4 === 3)) {
        const hat = this.ctx.createOscillator();
        const hFilter = this.ctx.createBiquadFilter();
        const hGain = this.ctx.createGain();
        hat.type = 'square';
        hat.frequency.setValueAtTime(step % 4 === 3 ? 5200 : 6800, t);
        hFilter.type = 'highpass';
        hFilter.frequency.value = 3400;
        hGain.gain.setValueAtTime(isDrive ? 0.056 : 0.028, t);
        hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
        hat.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(this.musicMaster);
        hat.start(t);
        hat.stop(t + 0.042);
      }

      // Funky octave synth bassline
      const bassNote = driveBass[step64];
      if (bassNote > 0 && (isDrive || step % 2 === 0)) {
        const bass = this.ctx.createOscillator();
        const bFilter = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bassNote, t);
        bFilter.type = 'lowpass';
        bFilter.frequency.value = isDrive ? 500 : 340;
        bGain.gain.setValueAtTime(isDrive ? 0.29 : 0.21, t);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.musicMaster);
        bass.start(t);
        bass.stop(t + 0.17);
      }

      // Warm off-beat synth chord shimmer
      const chordNote = driveChordStab[step];
      if (chordNote > 0 && isDrive) {
        const ch = this.ctx.createOscillator();
        const ch2 = this.ctx.createOscillator();
        const chFilter = this.ctx.createBiquadFilter();
        const chGain = this.ctx.createGain();
        ch.type = 'triangle';
        ch2.type = 'sine';
        ch.frequency.setValueAtTime(chordNote, t);
        ch2.frequency.setValueAtTime(chordNote * 1.25, t);
        chFilter.type = 'lowpass';
        chFilter.frequency.value = 1200;
        chGain.gain.setValueAtTime(0.095, t);
        chGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        ch.connect(chFilter);
        ch2.connect(chFilter);
        chFilter.connect(chGain);
        chGain.connect(this.musicMaster);
        ch.start(t);
        ch2.start(t);
        ch.stop(t + 0.15);
        ch2.stop(t + 0.15);
      }

      // Dual-section upbeat melody hook
      const leadNote = driveMelody[step64];
      if (leadNote > 0 && (isDrive || step % 4 === 0)) {
        const lead = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lead.type = step64 >= 32 && isDrive ? 'sawtooth' : isDrive ? 'triangle' : 'sine';
        lead.frequency.setValueAtTime(leadNote, t);
        if (lead.type === 'sawtooth') {
          const lFilter = this.ctx.createBiquadFilter();
          lFilter.type = 'lowpass';
          lFilter.frequency.value = 1900;
          lGain.gain.setValueAtTime(0.145, t);
          lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
          lead.connect(lFilter);
          lFilter.connect(lGain);
        } else {
          lGain.gain.setValueAtTime(isDrive ? 0.23 : 0.16, t);
          lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
          lead.connect(lGain);
        }
        lGain.connect(this.musicMaster);
        lead.start(t);
        lead.stop(t + 0.22);
      }
    }, 108);
  }

  public stopMusic() {
    this.musicMode = null;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicMaster) {
      this.musicMaster.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
  }

  public startEngineLoop(vehicleId: VehicleId = 'jeep') {
    const ctx = this.ensureContext();
    if (!ctx || this.engineOsc) return;
    const out = this.getOutputNode(ctx);
    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    this.currentVehicleId = vehicleId;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = prof.primaryType;
    osc2.type = prof.subType;
    osc1.frequency.value = prof.idleFreq;
    osc2.frequency.value = prof.idleFreq * prof.subRatio;

    lfo.type = 'sine';
    lfo.frequency.value = prof.lfoRateBase;
    lfoGain.gain.value = 0;

    filter.type = 'lowpass';
    filter.frequency.value = prof.filterBase;
    filter.Q.value = prof.filterQ;

    gain.gain.value = 0;

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc1.start();
    osc2.start();
    lfo.start();

    // Tire rolling & wind rush continuous noise loop
    const noiseBuf = this.createNoiseBuffer(ctx, 1.5);
    const roadSrc = ctx.createBufferSource();
    roadSrc.buffer = noiseBuf;
    roadSrc.loop = true;
    const roadFilter = ctx.createBiquadFilter();
    roadFilter.type = 'bandpass';
    roadFilter.frequency.value = 260;
    roadFilter.Q.value = 0.85;
    const roadGain = ctx.createGain();
    roadGain.gain.value = 0;
    roadSrc.connect(roadFilter);
    roadFilter.connect(roadGain);
    roadGain.connect(out);
    roadSrc.start();

    // Active brake skid + disc squeal continuous layer
    const brakeSrc = ctx.createBufferSource();
    brakeSrc.buffer = noiseBuf;
    brakeSrc.loop = true;
    const brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1250;
    brakeFilter.Q.value = 2.4;
    const brakeGain = ctx.createGain();
    brakeGain.gain.value = 0;
    brakeSrc.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(out);
    brakeSrc.start();

    const brakeSquealOsc = ctx.createOscillator();
    const brakeSquealGain = ctx.createGain();
    brakeSquealOsc.type = 'triangle';
    brakeSquealOsc.frequency.value = 2150;
    brakeSquealGain.gain.value = 0;
    brakeSquealOsc.connect(brakeSquealGain);
    brakeSquealGain.connect(out);
    brakeSquealOsc.start();

    this.engineOsc = osc1;
    this.engineSubOsc = osc2;
    this.engineLfo = lfo;
    this.engineLfoGain = lfoGain;
    this.engineFilter = filter;
    this.engineGain = gain;
    this.roadNoiseSrc = roadSrc;
    this.roadFilter = roadFilter;
    this.roadGain = roadGain;
    this.brakeNoiseSrc = brakeSrc;
    this.brakeFilter = brakeFilter;
    this.brakeGain = brakeGain;
    this.brakeSquealOsc = brakeSquealOsc;
    this.brakeSquealGain = brakeSquealGain;
  }

  public updateEngine(params: EngineUpdateParams) {
    const { vehicleId, rpm, speedRatio, active, throttle, braking, onGround } = params;
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineLfo ||
      !this.engineLfoGain ||
      !this.engineFilter ||
      !this.engineGain
    ) {
      if (active && !this.muted) this.startEngineLoop(vehicleId);
      return;
    }

    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    if (this.currentVehicleId !== vehicleId) {
      this.currentVehicleId = vehicleId;
      this.engineOsc.type = prof.primaryType;
      this.engineSubOsc.type = prof.subType;
      this.engineFilter.Q.setTargetAtTime(prof.filterQ, this.ctx.currentTime, 0.05);
    }

    const now = this.ctx.currentTime;
    if (this.muted || !active || rpm <= 0.005) {
      this.silenceEngine();
      return;
    }

    const spd = Math.max(0, Math.min(1.35, speedRatio));
    // Subtle multi-gear cadence so speeding up sounds like real shifting acceleration
    const gearBand = spd < 0.34 ? 1.0 : spd < 0.68 ? 0.92 : 0.87;
    const speedBlend = Math.max(rpm, Math.min(1, spd * 0.92));
    const airFlare = !onGround && throttle ? 1.16 : 1.0;
    const modePitch =
      this.carSoundMode === 'sport' ? 1.14 : this.carSoundMode === 'heavy' ? 0.82 : 1.0;
    const modeFilter =
      this.carSoundMode === 'sport' ? 320 : this.carSoundMode === 'heavy' ? -90 : 0;

    // Distinct frequency curve per vehicle across idle -> slow -> fast -> top speed
    const targetFreq =
      (prof.idleFreq + (prof.maxFreq - prof.idleFreq) * Math.pow(speedBlend, 0.92)) *
      gearBand *
      airFlare *
      modePitch;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.045);
    this.engineSubOsc.frequency.setTargetAtTime(targetFreq * prof.subRatio, now, 0.045);

    // Cylinder chug LFO rate & modulation depth
    const lfoRate = prof.lfoRateBase + (prof.lfoRateMax - prof.lfoRateBase) * speedBlend;
    this.engineLfo.frequency.setTargetAtTime(lfoRate, now, 0.05);

    // Dynamic filter sweep as speed climbs and accelerator opens throttle
    const filterFreq =
      prof.filterBase +
      modeFilter +
      prof.filterSweep * speedBlend +
      (throttle ? 260 : braking ? -40 : 0) +
      Math.max(0, spd - 0.85) * 380;
    this.engineFilter.frequency.setTargetAtTime(Math.max(120, filterFreq), now, 0.045);

    // Subtle background vehicle engine volume balanced well below music
    const vScale = Math.max(0, Math.min(1, this.vehicleVolume));
    let baseVol = 0.022;
    if (throttle) {
      baseVol = 0.038 + Math.min(1, spd) * 0.024;
    } else if (spd > 0.06) {
      baseVol = 0.024 + Math.min(1, spd) * 0.015;
    }
    const finalEngineGain = Math.min(0.062, baseVol * prof.gainScale) * vScale;
    this.engineGain.gain.setTargetAtTime(finalEngineGain, now, 0.05);
    this.engineLfoGain.gain.setTargetAtTime(finalEngineGain * prof.lfoDepth, now, 0.05);

    // Subtle tire gravel rolling + wind rush scaled smoothly by speed
    if (this.roadFilter && this.roadGain) {
      const groundRoll = onGround ? Math.min(1, spd) : spd * 0.35;
      this.roadFilter.frequency.setTargetAtTime(
        onGround ? 190 + spd * 640 : 480 + spd * 800,
        now,
        0.06
      );
      this.roadGain.gain.setTargetAtTime(
        spd > 0.03 ? Math.min(0.014, groundRoll * 0.012) * vScale : 0,
        now,
        0.06
      );
    }

    // Crisp brake skid & disc squeal while actively braking at speed
    if (this.brakeGain && this.brakeFilter && this.brakeSquealGain && this.brakeSquealOsc) {
      const activeBrake = braking && onGround && spd > 0.08 && vScale > 0.01;
      if (activeBrake) {
        const intensity = Math.min(1, spd * 1.15);
        this.brakeFilter.frequency.setTargetAtTime(980 + intensity * 850, now, 0.04);
        this.brakeGain.gain.setTargetAtTime((0.014 + intensity * 0.024) * vScale, now, 0.035);
        this.brakeSquealOsc.frequency.setTargetAtTime(1950 + intensity * 520, now, 0.05);
        this.brakeSquealGain.gain.setTargetAtTime(
          intensity > 0.32 ? intensity * 0.009 * vScale : 0,
          now,
          0.04
        );
      } else {
        this.brakeGain.gain.setTargetAtTime(0, now, 0.04);
        this.brakeSquealGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }
  }

  public silenceEngine() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.04);
    if (this.engineLfoGain) this.engineLfoGain.gain.setTargetAtTime(0, now, 0.04);
    if (this.roadGain) this.roadGain.gain.setTargetAtTime(0, now, 0.04);
    if (this.brakeGain) this.brakeGain.gain.setTargetAtTime(0, now, 0.03);
    if (this.brakeSquealGain) this.brakeSquealGain.gain.setTargetAtTime(0, now, 0.03);
  }

  // Accelerator pedal press intake bark + rev punch tailored to each vehicle
  public playThrottleStart(vehicleId: VehicleId, speedRatio: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = prof.primaryType;
    const startHz = prof.idleFreq * (1.1 + Math.min(1, speedRatio) * 0.85);
    const peakHz = startHz * 1.48;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(peakHz, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(prof.filterBase + 300, now);
    filter.frequency.exponentialRampToValueAtTime(prof.filterBase + prof.filterSweep * 0.85, now + 0.15);

    gain.gain.setValueAtTime(0.024 * prof.gainScale * this.vehicleVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Sport/rally/chopper exhaust overrun crackle when lifting off high-speed gas
  public playExhaustPop(vehicleId: VehicleId, speedRatio: number) {
    const ctx = this.ensureContext();
    if (!ctx || speedRatio < 0.42 || this.vehicleVolume <= 0.01) return;
    const out = this.getOutputNode(ctx);
    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    const now = ctx.currentTime;

    const pops = speedRatio > 0.72 || this.carSoundMode === 'sport' ? [0, 0.065] : [0];
    pops.forEach((delay) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(prof.idleFreq * 2.2, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.06);
      gain.gain.setValueAtTime(0.024 * this.vehicleVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.075);
    });
  }

  // Test engine rev burst inside Garage or Test Mode (idle -> peak RPM -> overrun crackle)
  public playTestRev(vehicleId: VehicleId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    const now = ctx.currentTime;
    const vScale = Math.max(0.22, this.vehicleVolume);
    const modePitch =
      this.carSoundMode === 'sport' ? 1.14 : this.carSoundMode === 'heavy' ? 0.82 : 1.0;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = prof.primaryType;
    osc2.type = prof.subType;
    const fIdle = prof.idleFreq * modePitch;
    const fPeak = prof.maxFreq * 0.92 * modePitch;
    osc1.frequency.setValueAtTime(fIdle, now);
    osc1.frequency.exponentialRampToValueAtTime(fPeak, now + 0.38);
    osc1.frequency.exponentialRampToValueAtTime(fIdle * 1.12, now + 0.78);

    osc2.frequency.setValueAtTime(fIdle * prof.subRatio, now);
    osc2.frequency.exponentialRampToValueAtTime(fPeak * prof.subRatio, now + 0.38);
    osc2.frequency.exponentialRampToValueAtTime(fIdle * 1.12 * prof.subRatio, now + 0.78);

    filter.type = 'lowpass';
    filter.Q.value = prof.filterQ;
    filter.frequency.setValueAtTime(prof.filterBase, now);
    filter.frequency.exponentialRampToValueAtTime(prof.filterBase + prof.filterSweep, now + 0.38);
    filter.frequency.exponentialRampToValueAtTime(prof.filterBase, now + 0.78);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * prof.gainScale * vScale, now + 0.14);
    gain.gain.setValueAtTime(0.1 * prof.gainScale * vScale, now + 0.38);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.84);
    osc2.stop(now + 0.84);
  }

  // Distinct authentic horn per vehicle class (bike beep, classic twin-tone car horn, heavy truck air horn)
  public playHorn(vehicleId: VehicleId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const vScale = Math.max(0.28, this.vehicleVolume);

    const isBike = vehicleId === 'scooter' || vehicleId === 'dirtbike' || vehicleId === 'superbike' || vehicleId === 'chopper';
    const isHeavy = vehicleId === 'monster' || vehicleId === 'megamonster' || vehicleId === 'tractor' || vehicleId === 'minibus';
    const freqs = isBike ? [660, 880] : isHeavy ? [196, 246.94] : [392, 493.88];
    const dur = isBike ? 0.16 : isHeavy ? 0.32 : 0.24;

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = isBike ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.value = isHeavy ? 820 : 1450;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((isHeavy ? 0.13 : 0.1) * vScale, now + 0.02);
      gain.gain.setValueAtTime((isHeavy ? 0.11 : 0.085) * vScale, now + dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  // Crisp brake pad clamp & tire bite burst when hitting brakes at speed
  public playBrakeEngage(speedRatio: number) {
    const ctx = this.ensureContext();
    if (!ctx || speedRatio < 0.1 || this.vehicleVolume <= 0.01) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const buf = this.createNoiseBuffer(ctx, 0.16);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.min(1, speedRatio) * 750;
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.11, (0.045 + speedRatio * 0.06) * this.vehicleVolume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  // Ramp/crest launch spring extension & air whoosh
  public playJump(upwardSpeed: number, vehicleId: VehicleId = 'jeep') {
    const ctx = this.ensureContext();
    if (!ctx || this.vehicleVolume <= 0.01) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const prof = VEHICLE_SOUND_PROFILES[vehicleId];
    const intensity = Math.min(1, Math.max(0.25, (upwardSpeed - 65) / 280));
    const vScale = this.vehicleVolume;

    // Suspension coil pop sweep
    const springOsc = ctx.createOscillator();
    const springGain = ctx.createGain();
    springOsc.type = 'triangle';
    springOsc.frequency.setValueAtTime(140, now);
    springOsc.frequency.exponentialRampToValueAtTime(290 + intensity * 120, now + 0.13);
    springGain.gain.setValueAtTime(
      (0.045 + intensity * 0.045) * Math.min(1.1, prof.gainScale) * vScale,
      now
    );
    springGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    springOsc.connect(springGain);
    springGain.connect(out);
    springOsc.start(now);
    springOsc.stop(now + 0.17);

    // Air launch whoosh
    const buf = this.createNoiseBuffer(ctx, 0.22);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.2);
    filter.Q.value = 1.1;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime((0.03 + intensity * 0.05) * vScale, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now);
  }

  // Distinct normal landing thud vs heavy high-altitude fall slam + spring rebound
  public playLanding(speed: number, airTime = 0, vehicleId: VehicleId = 'jeep') {
    const ctx = this.ensureContext();
    if (!ctx || this.vehicleVolume <= 0.01) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const isHighDrop = airTime >= 0.72 || speed >= 360;
    const intensity = Math.min(1, Math.max(0.15, (speed - 140) / 480));
    const heavyScale = (isHighDrop ? 1.3 : 0.95) * this.vehicleVolume;

    // 1. Chassis/tire ground impact thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = isHighDrop ? 'triangle' : 'sine';
    thud.frequency.setValueAtTime(isHighDrop ? 92 : 118, now);
    thud.frequency.exponentialRampToValueAtTime(isHighDrop ? 24 : 38, now + (isHighDrop ? 0.22 : 0.14));
    tGain.gain.setValueAtTime(Math.min(0.24, (0.09 + intensity * 0.12) * heavyScale), now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + (isHighDrop ? 0.23 : 0.15));
    thud.connect(tGain);
    tGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.24);

    // 2. Dirt/gravel tire crunch burst
    const crunchDur = isHighDrop ? 0.22 : 0.12;
    const buf = this.createNoiseBuffer(ctx, crunchDur);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isHighDrop ? 950 : 680;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(Math.min(0.18, (0.05 + intensity * 0.09) * heavyScale), now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + crunchDur);
    src.connect(filter);
    filter.connect(cGain);
    cGain.connect(out);
    src.start(now);

    // 3. Heavy suspension bottom-out clank when falling from high up
    if (isHighDrop) {
      const prof = VEHICLE_SOUND_PROFILES[vehicleId];
      const clank = ctx.createOscillator();
      const kGain = ctx.createGain();
      clank.type = 'square';
      clank.frequency.setValueAtTime(180 + prof.idleFreq, now + 0.015);
      clank.frequency.exponentialRampToValueAtTime(75, now + 0.14);
      kGain.gain.setValueAtTime(0.048 * this.vehicleVolume, now + 0.015);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      clank.connect(kGain);
      kGain.connect(out);
      clank.start(now + 0.015);
      clank.stop(now + 0.16);
    }
  }

  public playCoin(value: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const pitchBoost = value >= 500 ? 1.35 : value >= 100 ? 1.2 : value >= 25 ? 1.08 : 1.0;
    const jitter = 0.96 + Math.random() * 0.08;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980 * pitchBoost * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(1480 * pitchBoost * jitter, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playFuel() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    [320, 440, 590, 740].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playCrateSmash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  public playStunt(isSecret = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = isSecret ? [523, 659, 784, 1046] : [587, 740, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playCrash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.32);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.35);

    const crunch = this.createNoiseBuffer(ctx, 0.24);
    const src = ctx.createBufferSource();
    src.buffer = crunch;
    const cFilter = ctx.createBiquadFilter();
    cFilter.type = 'lowpass';
    cFilter.frequency.value = 1100;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.22, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(cFilter);
    cFilter.connect(cGain);
    cGain.connect(out);
    src.start(now);
  }

  public playLowFuelTick(timeMs: number) {
    if (timeMs - this.lastLowFuelBeep < 950) return;
    this.lastLowFuelBeep = timeMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(680, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const gameAudio = new GameAudioEngine();
