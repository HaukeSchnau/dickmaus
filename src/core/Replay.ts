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

/** The piece that holds `t`, else the next one after it (skipping a gap), else null. */
export const locate = (recordings: ReadonlyArray<Recording>, t: number): Recording | null => {
  for (const r of recordings) if (t < r.start + r.duration) return r;
  return null;
};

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

/** The highest activity in each of `count` equal slices of [from, to), and whether it was recorded. */
export const slices = (data: ReplayData, from: number, to: number, count: number) => {
  const width = (to - from) / count;
  const out = Array.from({ length: count }, () => ({ level: 0, recorded: false }));
  for (const a of data.activity) {
    const i = Math.floor((a.at - from) / width);
    if (i >= 0 && i < count) out[i]!.level = Math.max(out[i]!.level, a.level);
  }
  for (const r of data.recordings) {
    const first = Math.max(0, Math.floor((r.start - from) / width));
    const last = Math.min(count - 1, Math.floor((r.start + r.duration - from) / width));
    for (let i = first; i <= last; i++) out[i]!.recorded = true;
  }
  return out;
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

export const ranges = [
  { label: "15 Min", ms: 15 * 60_000 },
  { label: "1 Std", ms: 3_600_000 },
  { label: "6 Std", ms: 6 * 3_600_000 },
  { label: "24 Std", ms: 24 * 3_600_000 },
  { label: "3 Tage", ms: 72 * 3_600_000 },
] as const;
