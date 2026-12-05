/**
 * Rückblick: the recordings of the last days on a timeline coloured by how lively each moment
 * was. Drag or tap the timeline, skip ±10 s, jump to the next lively moment, or go back to live.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import type { ThemeId } from "../core/Copy.ts";
import type { Recording } from "../core/Protocol.ts";
import {
  after,
  clockText,
  emptyReplay,
  fetchReplay,
  heat,
  locate,
  nextLively,
  ranges,
  recordingUrl,
  type ReplayData,
  slices,
} from "../core/Replay.ts";
import { Icon } from "./Icon.tsx";
import "./styles/replay.css";

const sliceCount = 120;

export const Replay = ({ theme, onClose }: { theme: ThemeId; onClose: () => void }) => {
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<ReplayData>(emptyReplay);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [range, setRange] = useState<number>(ranges[1].ms);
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

  /** Show the moment `t`: load its piece if needed and seek in it. */
  const seek = useCallback(
    (t: number) => {
      const s = locate(data.recordings, t);
      if (!s) return;
      const at = Math.max(t, s.start);
      setPos(at);
      if (segment?.start === s.start && video.current) {
        video.current.currentTime = (at - s.start) / 1000;
        return;
      }
      pendingSeek.current = (at - s.start) / 1000;
      setSegment(s);
    },
    [data.recordings, segment],
  );

  const onLoaded = () => {
    const v = video.current;
    if (!v) return;
    if (pendingSeek.current !== null) v.currentTime = pendingSeek.current;
    pendingSeek.current = null;
    if (playing) v.play().catch(() => setPlaying(false));
  };
  const onTime = () => {
    const v = video.current;
    if (v && segment) setPos(segment.start + v.currentTime * 1000);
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

  const from = now - range;
  const parts = useMemo(() => slices(data, from, now, sliceCount), [data, from, now]);
  const timeAt = (clientX: number) => {
    const rect = bar.current!.getBoundingClientRect();
    return from + ((clientX - rect.left) / rect.width) * range;
  };
  const dragging = useRef(false);
  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown") {
      dragging.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (!dragging.current) return;
    seek(timeAt(event.clientX));
    if (event.type === "pointerup") dragging.current = false;
  };
  const marker = pos !== null ? ((pos - from) / range) * 100 : null;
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
          {parts.map((p, i) => (
            <i
              key={i}
              style={{ background: heat(p.level, p.recorded) ?? undefined }}
              data-gap={!p.recorded || undefined}
            />
          ))}
          {marker !== null && marker >= 0 && marker <= 100 && (
            <b className="rp-marker" style={{ left: `${marker}%` }} />
          )}
        </div>
        <div className="rp-axis">
          <span>{clockText(from, now, false)}</span>
          <span>jetzt</span>
        </div>
        <div className="rp-ranges">
          {ranges.map((r) => (
            <button
              key={r.ms}
              type="button"
              data-on={r.ms === range || undefined}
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
