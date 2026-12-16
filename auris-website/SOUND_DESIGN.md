# SOUND_DESIGN.md — "The Sound of a Thought"

> **Status:** Cue synthesis & lifecycle implemented (`T17`, `src/audio/SoundEngine.ts`) and verified in unit/DOM tests (`T18`). **Physical audio output note:** automated headless Vitest + Chromium tests verify Web Audio node synthesis, cooldown hysteresis, compressor routing, and suspend/mute cancellation, while subjective loudness listening on physical speakers remains manual/unexecuted by the automated agent.

## Sonic Philosophy
- **Coherent material palette:** soft glass resonance, brushed metal texture, filtered air, and dry paper friction synthesized cleanly with the browser Web Audio API (`OscillatorNode`, bandpass/lowpass `BiquadFilterNode`, and seeded white-noise `AudioBufferSourceNode`). Zero external audio downloads, copyrighted cues, or stock trailer effects.
- **Defaults & Safety:**
  - Sound defaults to **OFF (`false`)** across all routes including `/present` (judge presentation mode starts in silence).
  - Unlocks only on explicit user gesture (`Sound: Off` button or `M` key in `/present`).
  - Conservative master gain (`0.25`, clamped `[0, 0.6]`) routed through `DynamicsCompressorNode` (`threshold: -12`, `knee: 18`, `ratio: 6`, `attack: 0.005`, `release: 0.14`) before `ctx.destination`.
- **Lifecycle & Hysteresis:**
  - Boundary transitions in `ExperiencePage.tsx` apply `420ms` cooldown (`soundEngine.playCue(cue, 420)`); per-cue `playCue` enforces default `360ms` cooldown suppression so fast scrubbing cannot machine-gun cues.
  - Muting (`setEnabled(false)`), tab hiding (`visibilitychange` -> `document.hidden`), and route unmounts immediately stop all active `AudioScheduledSourceNode` instances (`cancelAllActive()`) and suspend the `AudioContext`.

## Cue Register (C01–C16)
| Cue | Event | Synthesis Parameters (Observed in `src/audio/SoundEngine.ts`) | Automated Test Status |
|---|---|---|---|
| C01 | Optical awakening | `392 Hz` sine (`0.72s`, LP `1400 Hz`) + `587.33 Hz` triangle (`+0.14s`, `0.85s`) | Verified (`SoundEngine.test.ts`) |
| C02 | Alignment contact | `220 -> 148 Hz` triangle damped tap (`0.16s`, LP `800 Hz`) | Verified (`SoundEngine.test.ts`) |
| C03 | Unsent impulse | `330 -> 296 Hz` sine (`0.22s`) + bandpass noise (`920 Hz`, `Q=3.2`, `0.18s`) | Verified (`SoundEngine.test.ts`) |
| C04 | Lens contact | `740 Hz` sine glass tap (`0.24s`, attack `4ms`, LP `1800 Hz`) | Verified (`SoundEngine.test.ts`) |
| C05 | Refraction | Bandpass noise sweep `620 -> 1420 Hz` (`0.54s`, `Q=4.0`) + `440 -> 523.25 Hz` sine | Verified (`SoundEngine.test.ts`) |
| C06 | Not-needed | `520 Hz` neutral sine tick (`0.11s`, peak `0.11`, LP `1200 Hz`) | Verified (`SoundEngine.test.ts`) |
| C07 | Permission on | `440 Hz` (`0.28s`) + `659.25 Hz` (`+0.10s`, `0.36s`) sine dyad | Verified (`SoundEngine.test.ts`) |
| C08 | Permission off | `493.88 -> 329.63 Hz` descending sine (`0.26s`, LP `1100 Hz`) | Verified (`SoundEngine.test.ts`) |
| C09 | Core plates | Bandpass noise `520 -> 780 Hz` (`0.45s`) + `196 Hz` low triangle (`0.32s`) | Verified (`SoundEngine.test.ts`) |
| C10 | Event assembly | Soft staggered sines (`587.33`, `659.25`, `783.99 Hz`) | Verified (`SoundEngine.test.ts`) |
| C11 | Book unfold | Paper bandpass noise `1350 -> 920 Hz` (`0.44s`, `Q=1.4`) | Verified (`SoundEngine.test.ts`) |
| C12 | Story choice | Gentle `523.25 Hz` sine (`0.34s`, LP `1500 Hz`) | Verified (`SoundEngine.test.ts`) |
| C13 | Family motif | Converging `392 Hz` + `587.33 Hz` sines (`0.42s`) | Verified (`SoundEngine.test.ts`) |
| C14 | Gallery selection | `349.23 Hz` triangle physical tap (`0.15s`, LP `950 Hz`) | Verified (`SoundEngine.test.ts`) |
| C15 | Download selection | `620 Hz` restrained click (`0.09s`, LP `1400 Hz`) | Verified (`SoundEngine.test.ts`) |
| C16 | Closing | Decaying `329.63 Hz` (`0.95s`) + `493.88 Hz` (`1.05s`) harmonic | Verified (`SoundEngine.test.ts`) |
