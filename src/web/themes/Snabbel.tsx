/** Look A, Snabbel-Sender: the Advent calendar's sister in blush, lilac, plum and leopard. */
import { useMemo, useState } from "react";

import {
  barometer,
  barometerWord,
  companyLine,
  moodEmoji,
  moodLine,
  offlineLine,
  hasPicture,
} from "../../core/Copy.ts";
import { gypsySvg, leopard } from "../art/gypsy.ts";
import { LiveVideo, TalkButton, type ThemeProps, VoiceButtons } from "../parts.tsx";
import "./snabbel.css";

export const Snabbel = ({
  state,
  actions,
  now,
  openSettings,
  openFullscreen,
  openReplay,
}: ThemeProps) => {
  const [wag, setWag] = useState(0);
  const gypsy = useMemo(() => gypsySvg("sn"), []);
  const live = hasPicture(state);
  const level = barometer(state.status);
  const company = companyLine(state);

  return (
    <div className="sn" style={{ "--leo": leopard } as React.CSSProperties}>
      <header className="sn-head">
        <div>
          <h1>Dickmaus TV</h1>
          <p>live aus dem Wohnzimmer</p>
        </div>
        <button
          type="button"
          className="sn-gear"
          onClick={() => openSettings("look")}
          aria-label="Einstellungen"
        >
          🎀
        </button>
      </header>

      <div className="sn-polaroid">
        <div className="sn-photo">
          {live ? (
            <button
              type="button"
              className="dm-picture"
              onClick={openFullscreen}
              aria-label="Vollbild"
            >
              <LiveVideo stream={state.stream} muted={!state.listening || state.talking} />
            </button>
          ) : (
            <div className="sn-off">
              <span>📺</span>
              <p>{offlineLine(state, "snabbel")}</p>
              {state.video === "failed" && (
                <button type="button" onClick={actions.rewatch}>
                  Nochmal versuchen
                </button>
              )}
            </div>
          )}
          {live && <span className="sn-live">● LIVE</span>}
          {live && (
            <button
              type="button"
              className="dm-fs-btn"
              onClick={openFullscreen}
              aria-label="Vollbild"
            >
              ⛶
            </button>
          )}
          <button
            type="button"
            className="dm-fs-btn dm-rp-btn"
            onClick={openReplay}
            aria-label="Rückblick"
          >
            ⏪
          </button>
          {live && (
            <button
              type="button"
              className="sn-sound"
              onClick={() => actions.setListening(!state.listening)}
            >
              {state.listening ? "🔊" : "🔇 Ton an"}
            </button>
          )}
          {state.selfView && (
            <div className="dm-self">
              <LiveVideo stream={state.selfView} muted />
            </div>
          )}
        </div>
        <p className="sn-caption">
          {state.status ? moodEmoji[state.status.mood] : "🐾"}{" "}
          {moodLine("snabbel", state.status, now)}
          {state.status?.dark && " · 🌙 ganz schön dunkel"}
        </p>
      </div>

      {company && <p className="sn-company">{company}</p>}

      <div className="sn-baro">
        <div className="sn-baro-labels">
          <span>brav</span>
          <b>Arschkram-Barometer</b>
          <span>Alarm</span>
        </div>
        <div className="sn-bar">
          <i style={{ width: `${Math.max(4, level * 100)}%` }} />
        </div>
        <p>{state.status ? barometerWord(level) : "noch keine Messung"}</p>
      </div>

      <div className="sn-controls">
        <TalkButton state={state} actions={actions} className="sn-talk">
          {(talking) => (talking ? "🎙 Sie hört dich …" : "🎙 Gedrückt halten & reden")}
        </TalkButton>
        <button
          type="button"
          className="sn-cam"
          data-on={state.camera || undefined}
          disabled={!state.stationOnline}
          onClick={() => actions.setCamera(!state.camera)}
          aria-label={state.camera ? "Kamera aus" : "Kamera an"}
        >
          {state.camera ? "📷" : "📷"}
          <small>{state.camera ? "an" : "aus"}</small>
        </button>
      </div>
      {(state.talkError || state.cameraError) && (
        <p className="sn-error">{state.talkError ?? state.cameraError}</p>
      )}

      <VoiceButtons
        state={state}
        actions={actions}
        className="sn-chips"
        onAdd={() => openSettings("voices")}
        addLabel="＋ Neuer Knopf"
        render={(voice, _i, playing) => (
          <>
            {playing ? "▶" : voice.emoji} {voice.label}
            <i>{voice.by}</i>
          </>
        )}
      />

      <footer className="sn-skirt">
        <button
          type="button"
          className="sn-gypsy"
          data-wag={wag % 2 === 1 || undefined}
          key={wag}
          onClick={() => {
            navigator.vibrate?.([8, 40, 8]);
            setWag((w) => w + 1);
          }}
          aria-label="Gypsy streicheln"
          dangerouslySetInnerHTML={{ __html: gypsy }}
        />
        {wag > 0 && (
          <span className="sn-hearts" key={`h${wag}`}>
            💕
          </span>
        )}
      </footer>
    </div>
  );
};
