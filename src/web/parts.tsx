/** Pieces every theme uses: the video, hold-to-talk, and the settings sheet. */
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { type ThemeId, themes } from "../core/Copy.ts";
import type { Voice } from "../core/Protocol.ts";
import type { ViewerActions, ViewerState } from "../core/Viewer.ts";
import { deleteVoice, uploadVoice } from "./api.ts";
import { voiceIcon, voiceIcons } from "./art/icons.ts";
import { Icon } from "./Icon.tsx";

export interface ThemeProps {
  readonly state: ViewerState;
  readonly actions: ViewerActions;
  readonly now: number;
  readonly openSettings: (tab?: "voices" | "look") => void;
  /** The picture on the whole screen. */
  readonly openFullscreen: () => void;
  /** Rückblick: the recordings of the last days. */
  readonly openReplay: () => void;
}

export const LiveVideo = ({
  stream,
  muted,
  className,
}: {
  stream: MediaStream | null;
  muted: boolean;
  className?: string;
}) => {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (video.srcObject !== stream) video.srcObject = stream;
    if (stream) video.play().catch(() => {});
  }, [stream]);
  useEffect(() => {
    if (ref.current) ref.current.muted = muted;
  }, [muted]);
  return <video ref={ref} className={className} autoPlay playsInline muted={muted} />;
};

/** How long a finger rests on the button before it counts as talking, not a brush past it. */
export const holdDelayMs = 120;

/**
 * Press and hold: starts once the finger has rested a moment without moving, stops on release,
 * cancel or leaving the window. A quick brush or a scroll that starts on the button does nothing.
 */
export const useHold = (start: () => void, stop: () => void) => {
  const state = useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    active: boolean;
    x: number;
    y: number;
  }>({
    timer: null,
    active: false,
    x: 0,
    y: 0,
  });
  const end = () => {
    const h = state.current;
    if (h.timer) clearTimeout(h.timer);
    h.timer = null;
    if (!h.active) return;
    h.active = false;
    stop();
  };
  useEffect(() => {
    window.addEventListener("pointerup", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("blur", end);
    };
  });
  return {
    onPointerDown: (event: PointerEvent) => {
      event.preventDefault();
      const h = state.current;
      h.x = event.clientX;
      h.y = event.clientY;
      if (h.timer) clearTimeout(h.timer);
      h.timer = setTimeout(() => {
        h.timer = null;
        h.active = true;
        navigator.vibrate?.(15);
        start();
      }, holdDelayMs);
    },
    onPointerMove: (event: PointerEvent) => {
      const h = state.current;
      if (h.timer && Math.hypot(event.clientX - h.x, event.clientY - h.y) > 12) end();
    },
    onPointerCancel: end,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    style: { touchAction: "none", userSelect: "none", WebkitUserSelect: "none" } as const,
  };
};

export const TalkButton = ({
  state,
  actions,
  className,
  children,
}: {
  state: ViewerState;
  actions: ViewerActions;
  className?: string;
  children: (talking: boolean) => ReactNode;
}) => {
  const hold = useHold(actions.talkStart, actions.talkStop);
  return (
    <button
      type="button"
      className={className}
      data-talking={state.talking || undefined}
      disabled={!state.stationOnline}
      {...hold}
    >
      {children(state.talking)}
    </button>
  );
};

/** The voice buttons, with the one playing marked. */
export const VoiceButtons = ({
  state,
  actions,
  className,
  render,
  onAdd,
  addLabel,
}: {
  state: ViewerState;
  actions: ViewerActions;
  className?: string;
  render: (voice: Voice, index: number, playing: boolean) => ReactNode;
  onAdd: () => void;
  addLabel: ReactNode;
}) => (
  <div className={className}>
    {state.voices.map((voice, i) => (
      <button
        key={voice.id}
        type="button"
        data-playing={state.playing?.voiceId === voice.id || undefined}
        disabled={!state.stationOnline}
        onClick={() => {
          navigator.vibrate?.(10);
          actions.playVoice(voice.id);
        }}
      >
        {render(voice, i, state.playing?.voiceId === voice.id)}
      </button>
    ))}
    <button type="button" className="add" onClick={onAdd}>
      {addLabel}
    </button>
  </div>
);

/* ---------------------------------------------------------------- settings sheet */

const pickMime = () =>
  ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(
    (m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m),
  );

const Recorder = ({ onSaved }: { onSaved: () => void }) => {
  const [phase, setPhase] = useState<"idle" | "recording" | "done" | "saving">("idle");
  const [clip, setClip] = useState<Blob | null>(null);
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState<string>("paw");
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const url = useMemo(() => (clip ? URL.createObjectURL(clip) : null), [clip]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const mimeType = pickMime();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setClip(
          new Blob(chunks, { type: (rec.mimeType || mimeType || "audio/mp4").split(";")[0] }),
        );
        setPhase("done");
      };
      recorder.current = rec;
      rec.start();
      setPhase("recording");
      timer.current = setTimeout(stop, 8_000);
    } catch {
      setError("Ohne Mikrofon geht's leider nicht.");
    }
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  const save = async () => {
    if (!clip) return;
    setPhase("saving");
    try {
      await uploadVoice(clip, label || "Ohne Titel", emoji);
      setClip(null);
      setLabel("");
      setPhase("idle");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Speichern ging schief.");
      setPhase("done");
    }
  };

  return (
    <div className="dm-recorder">
      <label className="dm-field">
        <span>Was sagst du?</span>
        <input
          value={label}
          maxLength={40}
          placeholder="z. B. Runter vom Sofa!"
          onChange={(e) => setLabel(e.target.value)}
          onFocus={(e) => {
            const field = e.currentTarget;
            setTimeout(() => field.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
          }}
        />
      </label>
      <div className="dm-emojis">
        {voiceIcons.map((e) => (
          <button
            key={e}
            type="button"
            data-on={e === emoji || undefined}
            onClick={() => setEmoji(e)}
            aria-label={e}
          >
            <Icon name={e} size={22} />
          </button>
        ))}
      </div>
      <div className="dm-rec-row">
        {phase === "recording" ? (
          <button type="button" className="dm-rec on" onClick={stop}>
            <Icon name="stopSquare" size={16} /> Stopp
          </button>
        ) : (
          <button type="button" className="dm-rec" onClick={start} disabled={phase === "saving"}>
            <Icon name="record" size={16} /> {clip ? "Nochmal aufnehmen" : "Aufnehmen"}
          </button>
        )}
        {url && phase !== "recording" && <audio src={url} controls />}
      </div>
      {clip && (
        <button type="button" className="dm-save" onClick={save} disabled={phase === "saving"}>
          {phase === "saving" ? "Speichere …" : "Als Knopf speichern"}
        </button>
      )}
      {error && <p className="dm-error">{error}</p>}
      <p className="dm-hint">Höchstens 8 Sekunden. Kurz und mit Gypsys Namen klappt am besten.</p>
    </div>
  );
};

export const SettingsSheet = ({
  open,
  tab,
  onClose,
  state,
  theme,
  setTheme,
}: {
  open: boolean;
  tab: "voices" | "look";
  onClose: () => void;
  state: ViewerState;
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
}) => {
  // The app mounts the sheet fresh each time it opens, so the tab it asks for is the first one shown.
  const [current, setCurrent] = useState(tab);
  if (!open) return null;
  return (
    <div className="dm-sheet-backdrop" onClick={onClose}>
      <div
        className="dm-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="dm-tabs">
          <button
            type="button"
            data-on={current === "voices" || undefined}
            onClick={() => setCurrent("voices")}
          >
            Sprachknöpfe
          </button>
          <button
            type="button"
            data-on={current === "look" || undefined}
            onClick={() => setCurrent("look")}
          >
            Aussehen
          </button>
          <button type="button" className="dm-close" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={20} />
          </button>
        </div>
        {current === "look" ? (
          <div className="dm-looks">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                data-on={t.id === theme || undefined}
                className={`dm-look dm-look-${t.id}`}
                onClick={() => setTheme(t.id)}
              >
                <b>{t.name}</b>
                <span>{t.blurb}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="dm-voices">
            <Recorder onSaved={() => {}} />
            {state.voices.length > 0 && (
              <ul className="dm-voice-list">
                {state.voices.map((v) => (
                  <li key={v.id}>
                    <span>
                      <Icon name={voiceIcon(v.emoji)} size={18} /> {v.label}{" "}
                      <small>von {v.by}</small>
                    </span>
                    <button
                      type="button"
                      aria-label="Löschen"
                      onClick={() => {
                        if (confirm(`„${v.label}“ löschen?`)) deleteVoice(v.id).catch(() => {});
                      }}
                    >
                      <Icon name="trash" size={19} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
