/**
 * Rückblick: the recordings of the last days on a timeline coloured by how lively each moment
 * was. Drag or tap the timeline, skip ±10 s, jump to the next lively moment, or go back to live.
 * The timeline holds only footage: the hours the lid was closed are squeezed out, marked by a line.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import type { ThemeId } from "../core/Copy.ts";
import type { Recording } from "../core/Protocol.ts";
import {
  after,
  clockText,
  defaultRange,
  emptyReplay,
  fetchReplay,
  gapsOf,
  heat,
  levels,
  nextLively,
  pieceAt,
  placeOf,
  rangeOptions,
  recentMs,
  recordingUrl,
  replayNote,
  type ReplayData,
  shownRange,
  timeAt,
  timeline,
} from "../core/Replay.ts";
import { Icon } from "./Icon.tsx";
import "./styles/replay.css";

const sliceCount = 120;
/** While dragging, load another piece at most this often; the clock and marker follow at once. */
const scrubEveryMs = 200;

export const Replay = ({ theme, onClose }: { theme: ThemeId; onClose: () => void }) => {
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<ReplayData>(emptyReplay);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [range, setRange] = useState<number>(defaultRange);
  const [segment, setSegment] = useState<Recording | null>(null);
  const [pos, setPos] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const pendingSeek = useRef<number | null>(null);

  const started = useRef(false);
  const refresh = useCallback(() => {
    fetchReplay("")
      .then((d) => {
        setData(d);
        setNow(Date.now());
        setLoaded(true);
        // The first time: start a little before the newest recording ends.
        const last = d.recordings.at(-1);
        if (!started.current && last) {
          started.current = true;
          const at = Math.max(last.start, last.start + last.duration - 20_000);
          pendingSeek.current = (at - last.start) / 1000;
          setSegment(last);
          setPos(at);
        }
      })
      .catch(() => setLoaded(true));
  }, []);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  /** Show the moment `t`, or the nearest recorded one: load its piece if needed and seek in it. */
  const seek = useCallback(
    (t: number) => {
      const hit = pieceAt(data.recordings, t);
      if (!hit) return;
      const { piece, at } = hit;
      setPos(at);
      if (segment?.start === piece.start && video.current && pendingSeek.current === null) {
        video.current.currentTime = (at - piece.start) / 1000;
        return;
      }
      pendingSeek.current = (at - piece.start) / 1000;
      setSegment(piece);
    },
    [data.recordings, segment],
  );

  const onLoaded = () => {
    const v = video.current;
    if (!v) return;
    if (pendingSeek.current !== null) v.currentTime = pendingSeek.current;
    pendingSeek.current = null;
    if (playing && !dragging.current) v.play().catch(() => setPlaying(false));
  };
  const onTime = () => {
    const v = video.current;
    if (v && segment && !dragging.current && pendingSeek.current === null)
      setPos(segment.start + v.currentTime * 1000);
  };
  const onEnded = () => {
    if (!segment) return;
    const next = after(data.recordings, segment);
    if (next) {
      pendingSeek.current = 0;
      setSegment(next);
      setPos(next.start);
    } else setPlaying(false);
  };

  const togglePlay = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const tl = useMemo(() => timeline(data.recordings, range), [data.recordings, range]);
  const heats = useMemo(() => levels(data.activity, tl, sliceCount), [data.activity, tl]);
  const gaps = gapsOf(tl);
  const footage = useMemo(() => timeline(data.recordings, Infinity).total, [data.recordings]);
  const options = rangeOptions(footage);
  const selected = shownRange(range, footage);
  const first = tl.stretches[0]?.start ?? null;
  const last = tl.stretches.at(-1)?.end ?? null;
  const recent = last !== null && now - last < recentMs;
  const note = replayNote(last, recent, gaps.length > 0, now);

  const dragging = useRef(false);
  const lastLoad = useRef(0);
  /** Drag: the marker and clock follow the finger; the picture follows as fast as pieces load. */
  const scrub = (clientX: number, final: boolean) => {
    const rect = bar.current!.getBoundingClientRect();
    const t = timeAt(tl, (clientX - rect.left) / rect.width);
    const hit = t === null ? null : pieceAt(data.recordings, t);
    if (!hit) return;
    setPos(hit.at);
    const sameBuffered = segment?.start === hit.piece.start && pendingSeek.current === null;
    if (final || sameBuffered || Date.now() - lastLoad.current > scrubEveryMs) {
      lastLoad.current = Date.now();
      seek(hit.at);
    }
  };
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown") {
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      video.current?.pause();
    }
    if (!dragging.current) return;
    const final = event.type === "pointerup";
    scrub(event.clientX, final);
    if (final) {
      dragging.current = false;
      if (playing && pendingSeek.current === null) void video.current?.play().catch(() => {});
    }
  };
  const place = pos !== null ? placeOf(tl, pos) : null;
  const lively = pos !== null ? nextLively(data.activity, pos) : null;

  return (
    <div className={`rp rp-${theme}`}>
      <div className="rp-top">
        <button type="button" className="rp-btn" onClick={onClose} aria-label="Zurück">
          <Icon name="close" size={22} />
        </button>
        <span className="rp-title">
          <Icon name="history" size={20} /> Rückblick
        </span>
        <button type="button" className="rp-btn rp-live" onClick={onClose}>
          <i className="dm-dot" /> LIVE
        </button>
      </div>

      <div className="rp-picture">
        {segment ? (
          <video
            ref={video}
            key={segment.start}
            src={recordingUrl("", segment.start)}
            playsInline
            onLoadedMetadata={onLoaded}
            onTimeUpdate={onTime}
            onEnded={onEnded}
            onClick={togglePlay}
            className="rp-video"
          />
        ) : (
          <p className="rp-empty">
            {loaded
              ? "Noch keine Aufnahmen. Die Station nimmt auf, sobald der Laptop aufgeklappt ist."
              : "Lade Aufnahmen …"}
          </p>
        )}
        {pos !== null && <span className="rp-clock">{clockText(pos, now)}</span>}
      </div>

      <div className="rp-controls">
        <button type="button" className="rp-btn" onClick={() => pos !== null && seek(pos - 10_000)}>
          <Icon name="back" size={18} /> 10 s
        </button>
        <button
          type="button"
          className="rp-btn rp-play"
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Abspielen"}
        >
          <Icon name={playing ? "pause" : "play"} size={22} />
        </button>
        <button type="button" className="rp-btn" onClick={() => pos !== null && seek(pos + 10_000)}>
          10 s <Icon name="forward" size={18} />
        </button>
        <button
          type="button"
          className="rp-btn rp-lively"
          disabled={lively === null}
          onClick={() => lively !== null && seek(lively)}
        >
          <Icon name="bolt" size={18} /> nächster Arschkram
        </button>
      </div>

      <div className="rp-timeline">
        <div
          ref={bar}
          className="rp-bar"
          onPointerDown={onPointer}
          onPointerMove={onPointer}
          onPointerUp={onPointer}
          onPointerCancel={() => (dragging.current = false)}
        >
          {heats.map((level, i) => (
            <i key={i} style={{ background: heat(level, true) ?? undefined }} />
          ))}
          {gaps.map((g) => (
            <u key={g} className="rp-gap" style={{ left: `${g * 100}%` }} />
          ))}
          {pos !== null && (
            <b
              className="rp-marker"
              data-off={place === null || undefined}
              style={{ left: `${(place ?? 0) * 100}%` }}
            />
          )}
        </div>
        {first !== null && last !== null && (
          <div className="rp-axis">
            <span>{clockText(first, now, false)}</span>
            <span>{recent ? "jetzt" : clockText(last, now, false)}</span>
          </div>
        )}
        {note && <p className="rp-note">{note}</p>}
        <div className="rp-ranges">
          {options.map((r) => (
            <button
              key={r.label}
              type="button"
              data-on={r.ms === selected || undefined}
              onClick={() => setRange(r.ms)}
            >
              {r.label}
            </button>
          ))}
        </div>
        <p className="rp-legend">
          <i style={{ background: heat(0, true)! }} /> ruhig{" "}
          <i style={{ background: heat(0.2, true)! }} /> Schabernack{" "}
          <i style={{ background: heat(0.5, true)! }} /> Arschkram · Aufnahmen der letzten{" "}
          {data.keepHours} Std
        </p>
      </div>
    </div>
  );
};
