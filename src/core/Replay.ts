/**
 * Looking back: which recorded piece holds a moment, where the lively minutes were, and how to
 * name a time. Platform-free; the web app and the phone apps draw their own timeline from it.
 */
import type { ActivityMinute, Recording } from "./Protocol.ts";

export interface ReplayData {
  readonly recordings: ReadonlyArray<Recording>;
  readonly activity: ReadonlyArray<ActivityMinute>;
  readonly keepHours: number;
}

export const emptyReplay: ReplayData = { recordings: [], activity: [], keepHours: 72 };

/** Lists what's recorded. `auth` adds the token for clients without the login cookie. */
export const fetchReplay = async (origin: string, init?: RequestInit): Promise<ReplayData> => {
  const response = await fetch(`${origin}/api/recordings`, { credentials: "same-origin", ...init });
  if (!response.ok) throw new Error(`Fehler ${response.status}`);
  return (await response.json()) as ReplayData;
};

export const recordingUrl = (origin: string, start: number, token?: string) =>
  `${origin}/api/recordings/${start}${token ? `?auth=${encodeURIComponent(token)}` : ""}`;

/** Pieces less than this apart play as one stretch; longer gaps are squeezed out of the timeline. */
const joinGapMs = 5_000;

/**
 * The piece to show for moment `t`, and the moment in it. In a gap (the lid was closed), the nearer
 * edge of the pieces around it; after the last piece, its last second.
 */
export const pieceAt = (
  recordings: ReadonlyArray<Recording>,
  t: number,
): { readonly piece: Recording; readonly at: number } | null => {
  let previous: Recording | null = null;
  for (const r of recordings) {
    if (t < r.start) {
      const previousEnd = previous ? previous.start + previous.duration : -Infinity;
      if (previous && r.start - previousEnd >= joinGapMs && t - previousEnd < r.start - t)
        return { piece: previous, at: Math.max(previous.start, previousEnd - 1_000) };
      return { piece: r, at: r.start };
    }
    if (t < r.start + r.duration) return { piece: r, at: t };
    previous = r;
  }
  return previous
    ? { piece: previous, at: Math.max(previous.start, previous.start + previous.duration - 1_000) }
    : null;
};

/** A stretch of footage without a gap in it. */
export interface Stretch {
  readonly start: number;
  readonly end: number;
}

/**
 * What the timeline shows: the newest `range` of footage with the gaps between stretches squeezed
 * out, so every point on it plays something, also hours after the lid was closed.
 */
export interface Timeline {
  /** Oldest first; the first one may be cut to fit the range. */
  readonly stretches: ReadonlyArray<Stretch>;
  /** Footage shown, in ms. */
  readonly total: number;
}

export const timeline = (recordings: ReadonlyArray<Recording>, range: number): Timeline => {
  const all: Array<{ start: number; end: number }> = [];
  for (const r of recordings) {
    const last = all.at(-1);
    if (last && r.start - last.end < joinGapMs) last.end = Math.max(last.end, r.start + r.duration);
    else all.push({ start: r.start, end: r.start + r.duration });
  }
  const shown: Stretch[] = [];
  let left = range;
  for (let i = all.length - 1; i >= 0 && left > 0; i--) {
    const s = all[i]!;
    const start = Math.max(s.start, s.end - left);
    shown.unshift({ start, end: s.end });
    left -= s.end - start;
  }
  return { stretches: shown, total: shown.reduce((sum, s) => sum + s.end - s.start, 0) };
};

/** The moment at `fraction` (0 to 1) along the timeline, or null when nothing is recorded. */
export const timeAt = (tl: Timeline, fraction: number): number | null => {
  let left = Math.min(1, Math.max(0, fraction)) * tl.total;
  for (const s of tl.stretches) {
    if (left <= s.end - s.start) return s.start + left;
    left -= s.end - s.start;
  }
  return tl.stretches.at(-1)?.end ?? null;
};

/** Where moment `t` sits along the timeline (0 to 1); in a gap, at the gap; null if it's older. */
export const placeOf = (tl: Timeline, t: number): number | null => {
  const first = tl.stretches[0];
  if (!first || t < first.start || tl.total === 0) return null;
  let before = 0;
  for (const s of tl.stretches) {
    if (t < s.start) return before / tl.total;
    if (t <= s.end) return (before + t - s.start) / tl.total;
    before += s.end - s.start;
  }
  return 1;
};

/** Where the squeezed-out gaps sit along the timeline (0 to 1). */
export const gapsOf = (tl: Timeline): number[] => {
  const out: number[] = [];
  let before = 0;
  for (const s of tl.stretches.slice(0, -1)) {
    before += s.end - s.start;
    out.push(before / tl.total);
  }
  return out;
};

/** The highest activity in each of `count` equal slices of the timeline. */
export const levels = (activity: ReadonlyArray<ActivityMinute>, tl: Timeline, count: number) => {
  const out = Array.from({ length: count }, () => 0);
  for (const a of activity) {
    const from = placeOf(tl, a.at) ?? (placeOf(tl, a.at + 60_000) === null ? null : 0);
    const to = placeOf(tl, a.at + 60_000);
    if (from === null || to === null) continue;
    const first = Math.min(count - 1, Math.floor(from * count));
    const last = Math.min(count - 1, Math.max(first, Math.ceil(to * count) - 1));
    for (let i = first; i <= last; i++) out[i] = Math.max(out[i]!, a.level);
  }
  return out;
};

/** Up to here the station counts as recording right now: a piece is uploaded once it's over. */
export const recentMs = 3 * 60_000;

/** The piece right after `r`, if it follows within a few seconds or later (a gap is skipped). */
export const after = (recordings: ReadonlyArray<Recording>, r: Recording): Recording | null =>
  recordings.find((x) => x.start > r.start) ?? null;

/** Lively from this level on: the barometer's "Schabernack". */
export const livelyLevel = 0.12;

/** Where the next lively stretch after `t` begins (10 s early, for context), or null. */
export const nextLively = (activity: ReadonlyArray<ActivityMinute>, t: number): number | null => {
  let prevLively = false;
  let prevAt = -Infinity;
  for (const a of activity) {
    const lively = a.level >= livelyLevel;
    const startsStretch = lively && (!prevLively || a.at - prevAt > 60_000);
    if (startsStretch && a.at > t + 30_000) return a.at - 10_000;
    prevLively = lively;
    prevAt = a.at;
  }
  return null;
};

const weekday = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const two = (n: number) => String(n).padStart(2, "0");

/** "Heute 14:32:10", "Gestern 09:12:05", "Do 18:03:44". */
export const clockText = (t: number, now: number, seconds = true): string => {
  const d = new Date(t);
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const diff = Math.floor((day.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  const label = diff === 0 ? "Heute" : diff === 1 ? "Gestern" : weekday[d.getDay()]!;
  return `${label} ${two(d.getHours())}:${two(d.getMinutes())}${seconds ? `:${two(d.getSeconds())}` : ""}`;
};

/** The colour of a slice: pale when calm, hot when lively; `null` where nothing was recorded. */
export const heat = (level: number, recorded: boolean): string | null => {
  if (!recorded) return null;
  if (level >= 0.35) return "#E8403A";
  if (level >= livelyLevel) return "#F7A13A";
  if (level >= 0.04) return "#F7D96A";
  return "#8FD19E";
};

/** The line under the timeline: since when nothing was recorded, and what the dashed lines mean. */
export const replayNote = (
  last: number | null,
  recent: boolean,
  gaps: boolean,
  now: number,
): string | null => {
  const parts = [
    last !== null && !recent ? `Letzte Aufnahme ${clockText(last, now, false)}` : null,
    gaps ? "gestrichelt: Lücke ohne Aufnahme" : null,
  ].filter((p): p is string => p !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** How much footage the timeline shows. */
export const ranges = [
  { label: "15 Min", ms: 15 * 60_000 },
  { label: "1 Std", ms: 3_600_000 },
  { label: "6 Std", ms: 6 * 3_600_000 },
  { label: "24 Std", ms: 24 * 3_600_000 },
] as const;

export const defaultRange = 3_600_000;

/** The ranges worth offering for `total` ms of footage: the shorter ones, then "Alles". */
export const rangeOptions = (total: number): ReadonlyArray<{ label: string; ms: number }> => [
  ...ranges.filter((r) => r.ms < total),
  { label: "Alles", ms: Infinity },
];

/** The range option that `range` amounts to with `total` ms of footage. */
export const shownRange = (range: number, total: number) => (range >= total ? Infinity : range);
