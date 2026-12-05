/**
 * Turns raw motion and loudness samples from the station into Gypsy's mood. Pure, so the same
 * rules work in the browser station today and a native station later.
 */
import type { Mood, StationStatus } from "./Protocol.ts";

export interface Sample {
  /** Fraction of the picture that changed since the last sample, 0 to 1. */
  readonly motion: number;
  /** Loudness, 0 to 1. */
  readonly sound: number;
  /** Mean brightness of the picture, 0 to 1. */
  readonly brightness: number;
  readonly at: number;
}

export interface Tracker {
  readonly push: (sample: Sample) => Omit<StationStatus, "camera">;
}

const minutes = (n: number) => n * 60_000;

/** Motion below this counts as "nothing happens". Camera noise sits around 0.002. */
const still = 0.012;

export const makeTracker = (start: number): Tracker => {
  let activity = 0;
  let mood: Mood = "resting";
  let moodSince = start;
  let lastMovement = start;
  let loudUntil = 0;

  const moodFor = (sample: Sample): Mood => {
    if (sample.sound > 0.55) loudUntil = sample.at + 8_000;
    if (sample.at < loudUntil) return "noisy";
    if (activity > 0.22) return "zoomies";
    if (activity > 0.08) return "active";
    if (activity > 0.025) return "pottering";
    return sample.at - lastMovement > minutes(4) ? "sleeping" : "resting";
  };

  return {
    push: (sample) => {
      // Rise fast, fall slowly: one burst of zoomies keeps the barometer up for a while.
      const level = Math.min(1, sample.motion * 2.2 + Math.max(0, sample.sound - 0.25) * 0.6);
      activity = level > activity ? activity * 0.4 + level * 0.6 : activity * 0.94 + level * 0.06;
      if (sample.motion > still * 2) lastMovement = sample.at;
      const next = moodFor(sample);
      if (next !== mood) {
        // Waking up from sleep is news; dozing off is only news after the 4 minutes above.
        mood = next;
        moodSince = next === "sleeping" ? lastMovement : sample.at;
      }
      return {
        activity: round(activity),
        motion: round(sample.motion),
        sound: round(sample.sound),
        mood,
        moodSince,
        dark: sample.brightness < 0.06,
        at: sample.at,
      };
    },
  };
};

const round = (n: number) => Math.round(n * 1000) / 1000;

/** "seit 42 Min", "seit 2 Std 5 Min", "gerade eben". */
export const sinceText = (since: number, now: number): string => {
  const mins = Math.floor((now - since) / 60_000);
  if (mins < 1) return "gerade eben";
  if (mins < 60) return `seit ${mins} Min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `seit ${h} Std` : `seit ${h} Std ${m} Min`;
};
