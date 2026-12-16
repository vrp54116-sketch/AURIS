import type { CueId } from '@/scene/shots';

export interface SoundState {
  enabled: boolean;
  volume: number;
}

class AurisSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private volume = 0.25;
  private lastPlayedAt = new Map<CueId, number>();
  private activeNodes = new Set<AudioScheduledSourceNode>();

  isEnabled(): boolean {
    return this.enabled;
  }

  getVolume(): number {
    return this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -12;
      this.limiter.knee.value = 18;
      this.limiter.ratio.value = 6;
      this.limiter.attack.value = 0.005;
      this.limiter.release.value = 0.14;

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      // Seeded soft white-noise buffer for brushed metal, filtered air, and paper cues
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 0x9e3779b9;
      for (let i = 0; i < len; i++) {
        seed = (1664525 * seed + 1013904223) >>> 0;
        data[i] = (seed / 4294967296) * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended' && this.enabled) {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.cancelAllActive();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      }
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
      return;
    }

    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      this.masterGain.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.04);
    }
  }

  setVolume(next: number): void {
    this.volume = Math.max(0, Math.min(0.6, next));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  handleVisibilityChange(hidden: boolean): void {
    if (hidden) {
      this.cancelAllActive();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  cancelAllActive(): void {
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // already ended
      }
    }
    this.activeNodes.clear();
  }

  private trackSource<T extends AudioScheduledSourceNode>(node: T): T {
    this.activeNodes.add(node);
    node.onended = () => {
      this.activeNodes.delete(node);
    };
    return node;
  }

  private playTone(
    freq: number,
    durationSec: number,
    options: {
      delay?: number;
      type?: OscillatorType;
      gain?: number;
      endFreq?: number;
      attack?: number;
      filterHz?: number;
    } = {},
  ): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || !this.enabled) return;

    const start = ctx.currentTime + (options.delay ?? 0);
    const osc = this.trackSource(ctx.createOscillator());
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (options.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(options.endFreq, start + durationSec);
    }

    const env = ctx.createGain();
    const peak = options.gain ?? 0.28;
    const atk = options.attack ?? 0.018;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    if (options.filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(options.filterHz, start);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(out);
    osc.start(start);
    osc.stop(start + durationSec + 0.03);
  }

  private playFilteredNoise(
    durationSec: number,
    centerHz: number,
    q: number,
    gainPeak: number,
    delay = 0,
    endHz?: number,
  ): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || !this.noiseBuffer || !this.enabled) return;

    const start = ctx.currentTime + delay;
    const src = this.trackSource(ctx.createBufferSource());
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerHz, start);
    if (endHz) {
      filter.frequency.exponentialRampToValueAtTime(endHz, start + durationSec);
    }
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gainPeak, start + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    src.connect(filter);
    filter.connect(env);
    env.connect(out);
    src.start(start);
    src.stop(start + durationSec + 0.03);
  }

  playCue(cue: CueId, cooldownMs = 360): boolean {
    if (!this.enabled) return false;
    const now = performance.now();
    const prev = this.lastPlayedAt.get(cue) ?? -Infinity;
    if (now - prev < cooldownMs) return false;

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return false;
    this.lastPlayedAt.set(cue, now);

    switch (cue) {
      case 'C01': // Optical awakening (two soft resonances, 0.5–0.9s)
        this.playTone(392, 0.72, { type: 'sine', gain: 0.22, filterHz: 1400 });
        this.playTone(587.33, 0.85, { delay: 0.14, type: 'triangle', gain: 0.14, filterHz: 1600 });
        break;
      case 'C02': // Alignment contact (damped tap, 0.10–0.25s)
        this.playTone(220, 0.16, { type: 'triangle', gain: 0.2, endFreq: 148, attack: 0.004, filterHz: 800 });
        break;
      case 'C03': // Unsent impulse (filtered short pulse)
        this.playTone(330, 0.22, { type: 'sine', gain: 0.18, endFreq: 296, filterHz: 1100 });
        this.playFilteredNoise(0.18, 920, 3.2, 0.08);
        break;
      case 'C04': // Lens contact (soft glass tap)
        this.playTone(740, 0.24, { type: 'sine', gain: 0.16, attack: 0.004, filterHz: 1800 });
        break;
      case 'C05': // Refraction (band-limited moving texture, 0.4–0.7s)
        this.playFilteredNoise(0.54, 620, 4.0, 0.14, 0, 1420);
        this.playTone(440, 0.48, { delay: 0.08, type: 'sine', gain: 0.14, endFreq: 523.25 });
        break;
      case 'C06': // Not-needed (quiet neutral tick)
        this.playTone(520, 0.11, { type: 'sine', gain: 0.11, attack: 0.003, filterHz: 1200 });
        break;
      case 'C07': // Permission on (two resolving notes)
        this.playTone(440, 0.28, { type: 'sine', gain: 0.16 });
        this.playTone(659.25, 0.36, { delay: 0.1, type: 'sine', gain: 0.18 });
        break;
      case 'C08': // Permission off (short descending filtered tone)
        this.playTone(493.88, 0.26, { type: 'sine', gain: 0.15, endFreq: 329.63, filterHz: 1100 });
        break;
      case 'C09': // Core plates (soft mechanical sliding texture)
        this.playFilteredNoise(0.45, 520, 2.4, 0.12, 0, 780);
        this.playTone(196, 0.32, { type: 'triangle', gain: 0.1, filterHz: 620 });
        break;
      case 'C10': // Event assembly (small clustered contacts)
        this.playTone(587.33, 0.1, { type: 'sine', gain: 0.1, attack: 0.004 });
        this.playTone(659.25, 0.11, { delay: 0.09, type: 'sine', gain: 0.1, attack: 0.004 });
        this.playTone(783.99, 0.14, { delay: 0.18, type: 'sine', gain: 0.12, attack: 0.004 });
        break;
      case 'C11': // Book unfold (paper-like filtered noise, 0.3–0.6s)
        this.playFilteredNoise(0.44, 1350, 1.4, 0.13, 0, 920);
        break;
      case 'C12': // Story choice (gentle single tone)
        this.playTone(523.25, 0.34, { type: 'sine', gain: 0.16, filterHz: 1500 });
        break;
      case 'C13': // Family motif (two quiet notes converge)
        this.playTone(392, 0.42, { type: 'sine', gain: 0.13 });
        this.playTone(587.33, 0.42, { delay: 0.11, type: 'sine', gain: 0.14 });
        break;
      case 'C14': // Gallery selection (soft physical tap)
        this.playTone(349.23, 0.15, { type: 'triangle', gain: 0.14, attack: 0.004, filterHz: 950 });
        break;
      case 'C15': // Download selection (short restrained click)
        this.playTone(620, 0.09, { type: 'sine', gain: 0.12, attack: 0.002, filterHz: 1400 });
        break;
      case 'C16': // Closing (brief decaying harmonic, 0.7–1.2s)
        this.playTone(329.63, 0.95, { type: 'sine', gain: 0.17, filterHz: 1200 });
        this.playTone(493.88, 1.05, { delay: 0.12, type: 'sine', gain: 0.13, filterHz: 1300 });
        break;
    }
    return true;
  }
}

export const soundEngine = new AurisSoundEngine();
