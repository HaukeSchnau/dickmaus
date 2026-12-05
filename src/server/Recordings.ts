/**
 * The recordings: one-minute pieces the station uploads, kept for a few days in the data directory
 * as `recordings/<start>-<duration>.mp4` (epoch ms), and the activity of every minute beside them,
 * so the timeline can show where something happened.
 */
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActivityMinute, Recording } from "../core/Protocol.ts";

export const keepHours = 72;
export const maxSegmentBytes = 40 * 1024 * 1024;
const minute = 60_000;

const name = (start: number, duration: number) => `${start}-${duration}.mp4`;
const parse = (file: string): Recording | null => {
  const m = /^(\d{13})-(\d{1,7})\.mp4$/.exec(file);
  return m ? { start: Number(m[1]), duration: Number(m[2]) } : null;
};

/** Remuxes to an ordinary MP4 with its index up front, so phones can seek in it right away. */
const remux = async (input: string, output: string): Promise<boolean> => {
  try {
    const proc = Bun.spawn(
      [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        input,
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        output,
      ],
      { stdout: "ignore", stderr: "pipe" },
    );
    return (await proc.exited) === 0;
  } catch {
    // No ffmpeg on this host: keep the upload as it came.
    return false;
  }
};

export const makeRecordings = async (dataDir: string) => {
  const dir = join(dataDir, "recordings");
  const activityFile = join(dataDir, "activity.jsonl");
  await mkdir(dir, { recursive: true });

  let segments: Recording[] = (await readdir(dir))
    .map(parse)
    .filter((r): r is Recording => r !== null)
    .sort((a, b) => a.start - b.start);

  // Activity per minute: the highest activity seen and the mood at that moment.
  const activity = new Map<number, ActivityMinute>();
  try {
    for (const line of readFileSync(activityFile, "utf8").split("\n")) {
      if (!line) continue;
      const a = JSON.parse(line) as ActivityMinute;
      activity.set(a.at, a);
    }
  } catch {
    // no history yet
  }
  let current: ActivityMinute | null = null;
  const flush = () => {
    if (!current) return;
    activity.set(current.at, current);
    appendFileSync(activityFile, `${JSON.stringify(current)}\n`);
    current = null;
  };

  const prune = async () => {
    const cutoff = Date.now() - keepHours * 3_600_000;
    const old = segments.filter((s) => s.start + s.duration < cutoff);
    segments = segments.filter((s) => s.start + s.duration >= cutoff);
    for (const s of old) await rm(join(dir, name(s.start, s.duration)), { force: true });
    for (const at of activity.keys()) if (at < cutoff) activity.delete(at);
  };

  return {
    /** Stores an uploaded piece; `start` and `duration` in ms. */
    add: async (start: number, duration: number, body: Blob): Promise<Recording> => {
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > 600_000
      )
        throw new Error("Ungültige Zeitangaben.");
      if (body.size > maxSegmentBytes) throw new Error("Zu groß.");
      const raw = join(dir, `.upload-${start}`);
      const tmp = join(dir, `.remux-${start}.mp4`);
      const final = join(dir, name(start, duration));
      await Bun.write(raw, body);
      if (await remux(raw, tmp)) {
        await rename(tmp, final);
        await rm(raw, { force: true });
      } else {
        await rm(tmp, { force: true });
        await rename(raw, final);
      }
      const recording = { start, duration };
      segments = [...segments.filter((s) => s.start !== start), recording].sort(
        (a, b) => a.start - b.start,
      );
      await prune();
      return recording;
    },
    list: (from: number, to: number): Recording[] =>
      segments.filter((s) => s.start + s.duration > from && s.start < to),
    file: async (start: number) => {
      const s = segments.find((x) => x.start === start);
      if (!s) return null;
      const path = join(dir, name(s.start, s.duration));
      return (await stat(path).catch(() => null)) ? Bun.file(path, { type: "video/mp4" }) : null;
    },
    /** Called with every status from the station. */
    noteActivity: (at: number, level: number, mood: string) => {
      const bucket = Math.floor(at / minute) * minute;
      if (current && current.at !== bucket) flush();
      if (!current) current = { at: bucket, level, mood };
      else if (level >= current.level) current = { at: bucket, level, mood };
    },
    activity: (from: number, to: number): ActivityMinute[] => {
      const out = [...activity.values()].filter((a) => a.at >= from && a.at < to);
      if (current && current.at >= from && current.at < to) out.push(current);
      return out.sort((a, b) => a.at - b.at);
    },
  };
};

export type Recordings = Awaited<ReturnType<typeof makeRecordings>>;

/** A file response that honours Range, which iOS needs to play and seek video. */
export const ranged = (request: Request, file: Blob, type: string): Response => {
  const size = file.size;
  const range = request.headers.get("range");
  const headers = {
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=31536000, immutable",
  };
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
  if (!m) return new Response(file, { headers: { ...headers, "content-length": String(size) } });
  let start = m[1] ? Number(m[1]) : NaN;
  let end = m[2] ? Number(m[2]) : size - 1;
  if (Number.isNaN(start)) {
    start = Math.max(0, size - end);
    end = size - 1;
  }
  if (start >= size || start > end)
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  end = Math.min(end, size - 1);
  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: {
      ...headers,
      "content-length": String(end - start + 1),
      "content-range": `bytes ${start}-${end}/${size}`,
    },
  });
};
