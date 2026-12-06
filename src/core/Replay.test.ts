import { describe, expect, test } from "vite-plus/test";

import type { Recording } from "./Protocol.ts";
import {
  gapsOf,
  levels,
  pieceAt,
  placeOf,
  rangeOptions,
  shownRange,
  timeAt,
  timeline,
} from "./Replay.ts";

const min = 60_000;
const hour = 60 * min;

/** One-minute pieces from `from` for `count` minutes, a few ms apart like the station's. */
const pieces = (from: number, count: number): Recording[] =>
  Array.from({ length: count }, (_, i) => ({ start: from + i * min + 3, duration: min - 3 }));

// Evening: 21:00 to 23:00 recorded, the lid closed, then 08:00 to 08:30 recorded.
const evening = 21 * hour;
const morning = 32 * hour;
const recordings = [...pieces(evening, 120), ...pieces(morning, 30)];

describe("pieceAt", () => {
  test("a moment inside a piece", () => {
    const hit = pieceAt(recordings, evening + 90_500);
    expect(hit?.piece.start).toBe(evening + min + 3);
    expect(hit?.at).toBe(evening + 90_500);
  });

  test("the few ms between two pieces go to the next one", () => {
    expect(pieceAt(recordings, evening + min + 1)?.at).toBe(evening + min + 3);
  });

  test("in the night's gap, the nearer edge", () => {
    const end = evening + 2 * hour;
    expect(pieceAt(recordings, end + hour)?.at).toBe(end - 1_000);
    expect(pieceAt(recordings, morning - hour)?.at).toBe(morning + 3);
  });

  test("before everything, the first piece; after, the last second", () => {
    expect(pieceAt(recordings, 0)?.at).toBe(evening + 3);
    expect(pieceAt(recordings, 99 * hour)?.at).toBe(morning + 30 * min - 1_000);
    expect(pieceAt([], 0)).toBeNull();
  });
});

describe("timeline", () => {
  test("squeezes out the night: all footage, two stretches", () => {
    const tl = timeline(recordings, Infinity);
    expect(tl.stretches).toHaveLength(2);
    expect(tl.total).toBe(2 * hour - 3 + 30 * min - 3);
    expect(gapsOf(tl)).toHaveLength(1);
    expect(gapsOf(tl)[0]).toBeCloseTo((2 * hour) / (2.5 * hour), 3);
  });

  test("one hour of footage reaches back over the gap", () => {
    const tl = timeline(recordings, hour);
    expect(tl.total).toBe(hour);
    // The morning has 30 minutes less 3 ms, so the evening gives the rest.
    expect(tl.stretches[0]!.start).toBe(evening + 2 * hour - 30 * min - 3);
  });

  test("15 minutes stay in the morning", () => {
    const tl = timeline(recordings, 15 * min);
    expect(tl.stretches).toHaveLength(1);
    expect(gapsOf(tl)).toEqual([]);
  });

  test("every point of the bar is a recorded moment", () => {
    const tl = timeline(recordings, Infinity);
    for (let f = 0; f <= 1; f += 0.01) {
      const t = timeAt(tl, f)!;
      expect(pieceAt(recordings, t)?.at).toBeCloseTo(t, -1);
      expect(placeOf(tl, t)).toBeCloseTo(f, 5);
    }
    expect(timeAt(timeline([], hour), 0.5)).toBeNull();
  });

  test("a moment in the gap sits at the gap, an older one is off the bar", () => {
    const tl = timeline(recordings, hour);
    expect(placeOf(tl, morning - hour)).toBeCloseTo(0.5, 3);
    expect(placeOf(tl, evening)).toBeNull();
  });
});

test("levels colour each minute's whole width", () => {
  const tl = timeline([{ start: 0, duration: 10 * min }], Infinity);
  const out = levels([{ at: 5 * min, level: 0.5, mood: "zoomies" }], tl, 100);
  expect(out.filter((l) => l === 0.5)).toHaveLength(10);
  expect(out[55]).toBe(0.5);
  expect(out[30]).toBe(0);
});

test("ranges offer only what makes a difference, then Alles", () => {
  expect(rangeOptions(2.5 * hour).map((r) => r.label)).toEqual(["15 Min", "1 Std", "Alles"]);
  expect(rangeOptions(10 * min).map((r) => r.label)).toEqual(["Alles"]);
  expect(shownRange(hour, 30 * min)).toBe(Infinity);
  expect(shownRange(hour, 3 * hour)).toBe(hour);
});
