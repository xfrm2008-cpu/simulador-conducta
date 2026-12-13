import { describe, expect, it } from "vitest";
import { soundEvents, type SoundState } from "../src/ui/sound";
import type { StimulusDef } from "../src/engine";

const STIMULI: StimulusDef[] = [
  { id: "T", label: "Tono", kind: "tone", alpha: 0.3 },
  { id: "L", label: "Luz", kind: "light", alpha: 0.3 },
  { id: "N", label: "Ruido", kind: "noise", alpha: 0.3 },
  { id: "T2", label: "Tono 2", kind: "tone", alpha: 0.3 },
];

const base: SoundState = { activeCues: [], presses: 0, pellets: 0, shock: false };

describe("box sound events", () => {
  it("is silent on the first state, even mid-session", () => {
    const r = soundEvents(undefined, { activeCues: ["L"], presses: 40, pellets: 9, shock: false }, STIMULI);
    expect(r.events).toEqual([]);
  });

  it("clicks on a press, plinks on a pellet and marks a light turning on and off", () => {
    expect(soundEvents(base, { ...base, presses: 1 }, STIMULI).events).toEqual(["press"]);
    expect(soundEvents(base, { ...base, pellets: 1 }, STIMULI).events).toEqual(["pellet"]);
    expect(soundEvents(base, { ...base, activeCues: ["L"] }, STIMULI).events).toEqual(["lightOn"]);
    expect(soundEvents({ ...base, activeCues: ["L"] }, base, STIMULI).events).toEqual(["lightOff"]);
  });

  it("keeps tones, noise and the shock sounding while they are on", () => {
    const r = soundEvents(base, { ...base, activeCues: ["T", "N", "T2"], shock: true }, STIMULI);
    expect(r.sustained).toEqual(["tone:1000", "noise:0", "tone:2000", "shock:0"]);
    expect(r.events).toEqual([]);
    expect(soundEvents(base, base, STIMULI).sustained).toEqual([]);
  });

  it("taps on a pigeon peck and whirs when the hopper rises", () => {
    const p0: SoundState = { activeCues: [], pecks: 3, hopperUp: false };
    expect(soundEvents(p0, { ...p0, pecks: 4 }, []).events).toEqual(["peck"]);
    expect(soundEvents(p0, { ...p0, hopperUp: true }, []).events).toEqual(["hopper"]);
  });
});

describe("sounds that support following the procedure", () => {
  it("licks while drinking and rattles while running in the wheel", () => {
    expect(soundEvents(base, { ...base, activity: "drink" }, []).sustained).toEqual(["lick:0"]);
    expect(soundEvents(base, { ...base, activity: "wheel" }, []).sustained).toEqual(["wheel:0"]);
  });

  it("clicks with the clicker, chimes at a new phase and at the end", () => {
    expect(soundEvents({ ...base, clicks: 2 }, { ...base, clicks: 3 }, []).events).toEqual(["click"]);
    expect(soundEvents({ ...base, phase: "Entrenamiento" }, { ...base, phase: "Extinción" }, []).events).toEqual(["phase"]);
    expect(soundEvents({ ...base, phase: "Prueba", done: false }, { ...base, phase: "Prueba", done: true }, []).events).toEqual(["end"]);
  });

  it("treats pigeon keys and pictures that light up as lights", () => {
    expect(soundEvents({ activeCues: [], lit: 0 }, { activeCues: [], lit: 1 }, []).events).toEqual(["lightOn"]);
    expect(soundEvents({ activeCues: [], lit: 2 }, { activeCues: [], lit: 0 }, []).events).toEqual(["lightOff"]);
  });
});

describe("feeder click in the operant session", () => {
  it("counts a click at each reinforced response when the delay has a click", async () => {
    const { OperantSession, TEMPLATES } = await import("../src/engine");
    const t = TEMPLATES.find((x) => x.id === "clic-demora")!;
    const withClick = t.groups.find((g) => g.name.includes("clic"))!;
    const s = new OperantSession(withClick.protocol as never, 3);
    for (let i = 0; i < 20 * 60 * 20 && !s.snapshot().done; i++) s.step();
    const snap = s.snapshot();
    expect(snap.clicks ?? 0).toBeGreaterThan(0);
    expect(snap.clicks).toBeGreaterThanOrEqual(snap.reinforcers);
  });
});
