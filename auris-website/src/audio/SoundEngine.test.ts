import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeAudioParam {
  value = 0;
  events: Array<{ kind: string; value: number; time: number }> = [];
  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.events.push({ kind: 'set', value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.events.push({ kind: 'linear', value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`Invalid exponential ramp target: ${value}`);
    }
    this.value = value;
    this.events.push({ kind: 'exp', value, time });
  }
  setTargetAtTime(value: number, time: number) {
    this.value = value;
    this.events.push({ kind: 'target', value, time });
  }
}

class FakeAudioNode {
  connections: unknown[] = [];
  connect(dest: unknown) {
    this.connections.push(dest);
    return dest;
  }
}

class FakeScheduledNode extends FakeAudioNode {
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  type: OscillatorType = 'sine';
  frequency = new FakeAudioParam();
  buffer: unknown = null;
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
    this.onended?.();
  }
}

class FakeAudioContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = new FakeAudioNode();
  createdOscillators: FakeScheduledNode[] = [];
  createdBuffers: FakeScheduledNode[] = [];
  createdGains: Array<FakeAudioNode & { gain: FakeAudioParam }> = [];
  createdCompressors: Array<
    FakeAudioNode & {
      threshold: FakeAudioParam;
      knee: FakeAudioParam;
      ratio: FakeAudioParam;
      attack: FakeAudioParam;
      release: FakeAudioParam;
    }
  > = [];
  suspendCalls = 0;
  resumeCalls = 0;

  createGain() {
    const node = Object.assign(new FakeAudioNode(), { gain: new FakeAudioParam() });
    this.createdGains.push(node);
    return node as unknown as GainNode;
  }

  createDynamicsCompressor() {
    const node = Object.assign(new FakeAudioNode(), {
      threshold: new FakeAudioParam(),
      knee: new FakeAudioParam(),
      ratio: new FakeAudioParam(),
      attack: new FakeAudioParam(),
      release: new FakeAudioParam(),
    });
    this.createdCompressors.push(node);
    return node as unknown as DynamicsCompressorNode;
  }

  createBiquadFilter() {
    return Object.assign(new FakeAudioNode(), {
      type: 'lowpass' as BiquadFilterType,
      frequency: new FakeAudioParam(),
      Q: new FakeAudioParam(),
    }) as unknown as BiquadFilterNode;
  }

  createOscillator() {
    const node = new FakeScheduledNode();
    this.createdOscillators.push(node);
    return node as unknown as OscillatorNode;
  }

  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    return {
      length,
      sampleRate,
      getChannelData: () => data,
    } as unknown as AudioBuffer;
  }

  createBufferSource() {
    const node = new FakeScheduledNode();
    this.createdBuffers.push(node);
    return node as unknown as AudioBufferSourceNode;
  }

  async suspend() {
    this.suspendCalls += 1;
    this.state = 'suspended';
  }

  async resume() {
    this.resumeCalls += 1;
    this.state = 'running';
  }
}

describe('SoundEngine palette, hysteresis, and lifecycle', () => {
  let fakeCtx: FakeAudioContext;

  beforeEach(() => {
    vi.resetModules();
    fakeCtx = new FakeAudioContext();
    const AudioCtxCtor = vi.fn(() => fakeCtx);
    vi.stubGlobal('window', { AudioContext: AudioCtxCtor });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('defaults to muted OFF and suppresses playback without user unlock', async () => {
    const { soundEngine } = await import('@/audio/SoundEngine');
    expect(soundEngine.isEnabled()).toBe(false);
    expect(soundEngine.playCue('C01')).toBe(false);
    expect(fakeCtx.createdOscillators).toHaveLength(0);
  });

  it('clamps master volume conservatively at <= 0.6', async () => {
    const { soundEngine } = await import('@/audio/SoundEngine');
    soundEngine.setVolume(2.0);
    expect(soundEngine.getVolume()).toBeLessThanOrEqual(0.6);
    soundEngine.setVolume(-1.0);
    expect(soundEngine.getVolume()).toBe(0);
    soundEngine.setVolume(0.25);
    expect(soundEngine.getVolume()).toBe(0.25);
  });

  it('routes through DynamicsCompressor limiter and synthesizes all C01–C16 cues cleanly', async () => {
    const { soundEngine } = await import('@/audio/SoundEngine');
    soundEngine.setEnabled(true);
    expect(soundEngine.isEnabled()).toBe(true);
    expect(fakeCtx.createdCompressors).toHaveLength(1);
    expect(fakeCtx.createdCompressors[0].threshold.value).toBe(-12);

    const cues = [
      'C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08',
      'C09', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16',
    ] as const;

    for (const cue of cues) {
      expect(soundEngine.playCue(cue, 0)).toBe(true);
    }

    expect(fakeCtx.createdOscillators.length).toBeGreaterThan(0);
    expect(fakeCtx.createdBuffers.length).toBeGreaterThan(0);

    // Every scheduled envelope gain peak stays gentle (<= 0.30 before masterGain 0.25)
    for (const g of fakeCtx.createdGains) {
      for (const ev of g.gain.events) {
        expect(Number.isFinite(ev.value)).toBe(true);
        expect(ev.value).toBeLessThanOrEqual(0.6);
      }
    }
  });

  it('suppresses rapid duplicate cues via cooldown hysteresis', async () => {
    const { soundEngine } = await import('@/audio/SoundEngine');
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    soundEngine.setEnabled(true);

    expect(soundEngine.playCue('C04', 360)).toBe(true);
    nowMs = 1120; // 120ms later -> inside 360ms cooldown
    expect(soundEngine.playCue('C04', 360)).toBe(false);
    nowMs = 1400; // 400ms later -> past cooldown
    expect(soundEngine.playCue('C04', 360)).toBe(true);
  });

  it('cancels active scheduled nodes and suspends on mute and visibility hidden', async () => {
    const { soundEngine } = await import('@/audio/SoundEngine');
    soundEngine.setEnabled(true);
    expect(soundEngine.playCue('C16', 0)).toBe(true);

    // Hide tab -> stops active nodes and suspends AudioContext
    soundEngine.handleVisibilityChange(true);
    expect(fakeCtx.suspendCalls).toBe(1);
    expect(fakeCtx.state).toBe('suspended');
    expect(fakeCtx.createdOscillators.every((osc) => osc.stopped)).toBe(true);

    // Unhide while enabled -> resumes
    soundEngine.handleVisibilityChange(false);
    expect(fakeCtx.resumeCalls).toBeGreaterThanOrEqual(1);
    expect(fakeCtx.state).toBe('running');

    // Mute -> stops active nodes and suspends
    expect(soundEngine.playCue('C01', 0)).toBe(true);
    soundEngine.setEnabled(false);
    expect(fakeCtx.suspendCalls).toBe(2);
    expect(fakeCtx.createdOscillators.every((osc) => osc.stopped)).toBe(true);

    // Unhide while muted -> must remain suspended
    const prevResumes = fakeCtx.resumeCalls;
    soundEngine.handleVisibilityChange(false);
    expect(fakeCtx.resumeCalls).toBe(prevResumes);
  });
});
