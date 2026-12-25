/**
 * Sound effects for the boxes, synthesized with the Web Audio API (no audio
 * files, nothing to download). They make events easy to follow while watching
 * a session; they play while it runs, at any speed (at x10 and x100 repeated
 * sounds of the same kind are spaced so they do not turn into noise).
 *
 * Boxes report what changed with `soundEvents` (pure, tested) and the shared
 * `soundFx` player turns those into short sounds (lever click, pellet, light
 * on/off, pigeon peck, hopper) or sustained ones (tone, noise, shock) that last
 * while the stimulus is on in any box.
 */
import type { StimulusDef } from "../engine";

export type SoundEvent = "press" | "pellet" | "click" | "lightOn" | "lightOff" | "peck" | "hopper" | "platform" | "phase" | "end";

/** A sound that lasts while its stimulus is on, e.g. "tone:1000". */
export type SustainedSound = `${"tone" | "noise" | "shock" | "lick" | "wheel" | "swim"}:${number}`;

/** What a box shows that can make a sound; rat and pigeon boxes both map to it. */
export interface SoundState {
  activeCues: readonly string[];
  presses?: number;
  pellets?: number;
  shock?: boolean;
  pecks?: number;
  hopperUp?: boolean;
  /** Feeder clicks (delayed reinforcement bridged by a click). */
  clicks?: number;
  /** What the animal is doing: drinking and running in the wheel have their own sounds. */
  activity?: string;
  /** Current phase: a soft chime marks the change (e.g. training → extinction). */
  phase?: string;
  /** Pigeon keys or screen lit outside the stimulus list (generalization, matching, pictures). */
  lit?: number;
  /** Water maze: the rat is swimming; times it got onto the platform. */
  swimming?: boolean;
  platforms?: number;
  /** Session finished: a closing chime. */
  done?: boolean;
}

/** Frequencies for the first, second… tone of a box, so two tones sound different. */
const TONE_HZ = [1000, 2000, 600];

/**
 * Compares two consecutive states of one box. Returns the one-off events and
 * the sustained sounds that should be on now. No events on the first state, so
 * loading or resuming a session is silent.
 */
export function soundEvents(
  prev: SoundState | undefined,
  next: SoundState,
  stimuli: readonly StimulusDef[],
): { events: SoundEvent[]; sustained: SustainedSound[] } {
  const events: SoundEvent[] = [];
  const sustained: SustainedSound[] = [];
  const on = new Set(next.activeCues);
  let toneIdx = 0;
  for (const st of stimuli) {
    if (st.kind === "tone") {
      const hz = TONE_HZ[toneIdx++ % TONE_HZ.length] as number;
      if (on.has(st.id)) sustained.push(`tone:${hz}`);
    } else if (st.kind === "noise") {
      if (on.has(st.id)) sustained.push("noise:0");
    }
  }
  if (next.shock) sustained.push("shock:0");
  if (next.activity === "drink") sustained.push("lick:0");
  if (next.activity === "wheel") sustained.push("wheel:0");
  if (next.swimming) sustained.push("swim:0");
  if (!prev) return { events, sustained };

  const wasOn = new Set(prev.activeCues);
  for (const st of stimuli) {
    if (st.kind !== "light" && st.kind !== "other" && st.kind !== "key") continue;
    if (on.has(st.id) && !wasOn.has(st.id)) events.push("lightOn");
    else if (!on.has(st.id) && wasOn.has(st.id)) events.push("lightOff");
  }
  if ((next.lit ?? 0) > (prev.lit ?? 0)) events.push("lightOn");
  else if ((next.lit ?? 0) < (prev.lit ?? 0)) events.push("lightOff");
  if ((next.presses ?? 0) > (prev.presses ?? 0)) events.push("press");
  if ((next.pellets ?? 0) > (prev.pellets ?? 0)) events.push("pellet");
  if ((next.pecks ?? 0) > (prev.pecks ?? 0)) events.push("peck");
  if (next.hopperUp && !prev.hopperUp) events.push("hopper");
  if ((next.platforms ?? 0) > (prev.platforms ?? 0)) events.push("platform");
  if ((next.clicks ?? 0) > (prev.clicks ?? 0)) events.push("click");
  if (next.done && !prev.done) events.push("end");
  else if (next.phase !== undefined && prev.phase !== undefined && next.phase !== prev.phase) events.push("phase");
  return { events, sustained };
}

export const SOUND_STORAGE_KEY = "simulador-conducta/sonido";

/** Minimum gap between two sounds of the same kind (many boxes can fire at once). */
const SAME_SOUND_GAP_S = 0.06;
const MASTER_GAIN = 0.5;

class SoundFx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private gate = false;
  private enabled = true;
  private readonly lastPlayed = new Map<SoundEvent, number>();
  private readonly bySource = new Map<object, SustainedSound[]>();
  private readonly playingSustained = new Map<SustainedSound, { stop: () => void }>();

  constructor() {
    try {
      this.enabled = localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
    } catch {
      this.enabled = true;
    }
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, value ? "on" : "off");
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
    this.refresh();
  }

  /** Must be called from a click (browsers only allow audio after a user gesture). */
  unlock(): void {
    if (!this.enabled) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_GAIN;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  /** Sounds play only while this is true (session running). */
  setGate(open: boolean): void {
    this.gate = open;
    this.refresh();
  }

  /** Forget every box (a new experiment was loaded). */
  reset(): void {
    this.bySource.clear();
    this.refresh();
  }

  /** Report one box's changes; `source` identifies the box for sustained sounds. */
  report(source: object, events: readonly SoundEvent[], sustained: readonly SustainedSound[]): void {
    this.bySource.set(source, [...sustained]);
    if (this.active()) {
      const now = this.ctx!.currentTime;
      for (const e of events) {
        if (now - (this.lastPlayed.get(e) ?? -1) < SAME_SOUND_GAP_S) continue;
        this.lastPlayed.set(e, now);
        this.playEvent(e);
      }
    }
    this.refresh();
  }

  private active(): boolean {
    return this.gate && this.enabled && this.ctx !== null && this.ctx.state === "running";
  }

  private refresh(): void {
    const want = new Set<SustainedSound>();
    if (this.active()) for (const list of this.bySource.values()) for (const s of list) want.add(s);
    for (const [key, node] of this.playingSustained) {
      if (!want.has(key)) {
        node.stop();
        this.playingSustained.delete(key);
      }
    }
    for (const key of want) if (!this.playingSustained.has(key)) this.playingSustained.set(key, this.startSustained(key));
  }

  private envelope(peak: number, attack: number, hold: number, release: number): GainNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    g.connect(this.master!);
    return g;
  }

  private beep(type: OscillatorType, from: number, to: number, peak: number, dur: number, delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(): AudioBuffer {
    if (!this.noiseBuffer) {
      const ctx = this.ctx!;
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Fixed pseudo-random sequence: the sound is the same every time.
      let x = 12345;
      for (let i = 0; i < data.length; i++) {
        x = (x * 1103515245 + 12345) & 0x7fffffff;
        data[i] = (x / 0x3fffffff - 1) * 0.8;
      }
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  private burst(freq: number, q: number, peak: number, dur: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    src.connect(f).connect(this.envelope(peak, 0.002, 0, dur));
    src.start();
    src.stop(ctx.currentTime + dur + 0.05);
  }

  private playEvent(e: SoundEvent): void {
    switch (e) {
      case "press": // mechanical lever click
        this.burst(2500, 3, 0.5, 0.03);
        this.beep("square", 180, 120, 0.08, 0.04);
        break;
      case "pellet": // feeder click and the pellet dropping in the cup
        this.burst(1200, 2, 0.35, 0.05);
        this.beep("sine", 1900, 1500, 0.18, 0.09, 0.06);
        break;
      case "lightOn":
        this.beep("sine", 660, 990, 0.12, 0.08);
        break;
      case "lightOff":
        this.beep("sine", 990, 660, 0.1, 0.08);
        break;
      case "peck": // beak tapping the key
        this.burst(3200, 4, 0.4, 0.02);
        break;
      case "hopper": // grain hopper motor
        this.beep("triangle", 160, 220, 0.12, 0.25);
        break;
      case "click": // clicker: a sharp, bright click right at the response
        this.burst(4000, 6, 0.6, 0.015);
        this.beep("square", 2400, 2000, 0.06, 0.02);
        break;
      case "platform": // out of the water: a drip and a soft rising note
        this.burst(900, 1, 0.3, 0.12);
        this.beep("sine", 520, 780, 0.14, 0.18, 0.05);
        break;
      case "phase": // a new phase begins: two soft rising notes
        this.beep("sine", 523, 523, 0.1, 0.18);
        this.beep("sine", 784, 784, 0.1, 0.25, 0.15);
        break;
      case "end": // session over: three descending notes
        this.beep("sine", 784, 784, 0.1, 0.2);
        this.beep("sine", 659, 659, 0.1, 0.2, 0.18);
        this.beep("sine", 523, 523, 0.1, 0.35, 0.36);
        break;
    }
  }

  private startSustained(key: SustainedSound): { stop: () => void } {
    const ctx = this.ctx!;
    const [kind, value] = key.split(":") as ["tone" | "noise" | "shock" | "lick" | "wheel" | "swim", string];
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, ctx.currentTime);
    const level = { tone: 0.08, noise: 0.12, shock: 0.07, lick: 0.25, wheel: 0.18, swim: 0.16 }[kind];
    out.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.02);
    out.connect(this.master!);
    const nodes: AudioScheduledSourceNode[] = [];
    if (kind === "tone") {
      const osc = ctx.createOscillator();
      osc.frequency.value = Number(value);
      osc.connect(out);
      nodes.push(osc);
    } else if (kind === "noise") {
      const src = ctx.createBufferSource();
      src.buffer = this.noise();
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 4000;
      src.connect(f).connect(out);
      nodes.push(src);
    } else if (kind === "lick" || kind === "wheel" || kind === "swim") {
      // Licking the spout (fast taps), the wheel turning (slower rattle) or paddling (slow, low splashes):
      // filtered noise switched on and off by a low-frequency oscillator.
      const src = ctx.createBufferSource();
      src.buffer = this.noise();
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = { lick: 2200, wheel: 700, swim: 450 }[kind];
      f.Q.value = { lick: 5, wheel: 2, swim: 1 }[kind];
      const gate = ctx.createGain();
      gate.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.type = kind === "lick" ? "square" : "triangle";
      lfo.frequency.value = { lick: 7, wheel: 3, swim: 2 }[kind];
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      lfo.connect(depth).connect(gate.gain);
      src.connect(f).connect(gate).connect(out);
      nodes.push(src, lfo);
    } else {
      // Shock: an electric buzz (sawtooth with a fast flutter).
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 110;
      const flutter = ctx.createOscillator();
      flutter.frequency.value = 23;
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      const amp = ctx.createGain();
      amp.gain.value = 0.5;
      flutter.connect(depth).connect(amp.gain);
      osc.connect(amp).connect(out);
      nodes.push(osc, flutter);
    }
    for (const n of nodes) n.start();
    return {
      stop: () => {
        const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(out.gain.value, t);
        out.gain.linearRampToValueAtTime(0, t + 0.03);
        for (const n of nodes) n.stop(t + 0.05);
      },
    };
  }
}

export const soundFx = new SoundFx();
