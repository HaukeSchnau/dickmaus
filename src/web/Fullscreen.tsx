/**
 * The picture on the whole screen, landscape where the phone allows it, with what you need on top:
 * close, sound, hold-to-talk, your camera and the voice buttons. Tap the picture to hide or show them.
 */
import { useEffect, useRef, useState } from "react";

import { hasPicture, moodLine, offlineLine, type ThemeId } from "../core/Copy.ts";
import { moodIcon, voiceIcon } from "./art/icons.ts";
import { Icon } from "./Icon.tsx";
import { LiveVideo, TalkButton, type ThemeProps } from "./parts.tsx";
import "./styles/fullscreen.css";

type OrientationLock = { lock?: (o: string) => Promise<void>; unlock?: () => void };

export const Fullscreen = ({
  state,
  actions,
  now,
  theme,
  onClose,
}: Omit<ThemeProps, "openSettings" | "openFullscreen" | "openReplay"> & {
  theme: ThemeId;
  onClose: () => void;
}) => {
  const root = useRef<HTMLDivElement>(null);
  const [controls, setControls] = useState(true);
  const live = hasPicture(state);

  // Real fullscreen and landscape where the browser lets us (Android Chrome); iOS Safari keeps
  // this as a full-window layer and rotates with the phone.
  useEffect(() => {
    const el = root.current;
    const orientation = screen.orientation as unknown as OrientationLock | undefined;
    el?.requestFullscreen?.({ navigationUI: "hide" })
      .then(() => orientation?.lock?.("landscape"))
      .catch(() => {});
    const onChange = () => {
      if (!document.fullscreenElement) onClose();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      orientation?.unlock?.();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [onClose]);

  // Controls fade after a while without touches, unless you're talking.
  useEffect(() => {
    if (!controls || state.talking) return;
    const id = setTimeout(() => setControls(false), 5_000);
    return () => clearTimeout(id);
  }, [controls, state.talking]);

  return (
    <div ref={root} className={`fs fs-${theme}`} data-controls={controls || undefined}>
      <div className="fs-picture" onClick={() => setControls((c) => !c)}>
        {live ? (
          <LiveVideo
            stream={state.stream}
            muted={!state.listening || state.talking}
            className="fs-video"
          />
        ) : (
          <p className="fs-off">{offlineLine(state, theme)}</p>
        )}
      </div>
      {state.selfView && (
        <div className="fs-self">
          <LiveVideo stream={state.selfView} muted />
        </div>
      )}
      <div className="fs-top">
        <button type="button" className="fs-btn" onClick={onClose} aria-label="Vollbild schließen">
          <Icon name="close" size={22} />
        </button>
        <span className="fs-mood">
          <Icon name={state.status ? moodIcon[state.status.mood] : "paw"} size={18} />{" "}
          {moodLine(theme, state.status, now)}
        </span>
        <button
          type="button"
          className="fs-btn"
          onClick={() => actions.setListening(!state.listening)}
        >
          {state.listening ? (
            <Icon name="sound" size={20} />
          ) : (
            <>
              <Icon name="soundOff" size={20} /> Ton an
            </>
          )}
        </button>
      </div>
      <div className="fs-bottom">
        <div className="fs-voices">
          {state.voices.map((voice) => (
            <button
              key={voice.id}
              type="button"
              className="fs-chip"
              data-playing={state.playing?.voiceId === voice.id || undefined}
              disabled={!state.stationOnline}
              onClick={() => actions.playVoice(voice.id)}
            >
              <Icon name={voiceIcon(voice.emoji)} size={17} /> {voice.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="fs-btn fs-cam"
          data-on={state.camera || undefined}
          disabled={!state.stationOnline}
          onClick={() => actions.setCamera(!state.camera)}
          aria-label={state.camera ? "Kamera aus" : "Kamera an"}
        >
          <Icon name={state.camera ? "camera" : "cameraOff"} size={22} />
        </button>
        <TalkButton state={state} actions={actions} className="fs-talk">
          {() => <Icon name="mic" size={32} />}
        </TalkButton>
      </div>
    </div>
  );
};
