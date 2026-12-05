/** Look C, Fell & Flecken: Gypsy's white coat with tan patches, and her black nose as the talk button. */
import {
  barometer,
  barometerWord,
  companyLine,
  moodLine,
  offlineLine,
  hasPicture,
} from "../../core/Copy.ts";
import { gypsySvg } from "../art/gypsy.ts";
import { moodIcon, voiceIcon } from "../art/icons.ts";
import { Icon } from "../Icon.tsx";
import { LiveVideo, TalkButton, type ThemeProps, VoiceButtons } from "../parts.tsx";
import "./fell.css";

/** The needle sweeps from -80° (calm) to +80° (chaos). */
const Gauge = ({ value }: { value: number }) => {
  const angle = -80 + value * 160;
  return (
    <svg viewBox="0 0 100 58" className="fe-gauge-svg" aria-hidden="true">
      <path
        d="M8 52A42 42 0 0 1 92 52"
        fill="none"
        stroke="#F3E1CF"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M8 52A42 42 0 0 1 92 52"
        fill="none"
        stroke="#D8975A"
        strokeWidth="12"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${value * 100} 100`}
      />
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: "50px 52px",
          transition: "transform .8s cubic-bezier(.3,1.6,.5,1)",
        }}
      >
        <line
          x1="50"
          y1="52"
          x2="50"
          y2="18"
          stroke="#2E2326"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <circle cx="50" cy="52" r="6" fill="#2E2326" />
    </svg>
  );
};

export const Fell = ({
  state,
  actions,
  now,
  openSettings,
  openFullscreen,
  openReplay,
}: ThemeProps) => {
  const live = hasPicture(state);
  const level = barometer(state.status);
  const company = companyLine(state);

  return (
    <div className="fe">
      <span className="fe-patch p1" />
      <span className="fe-patch p2" />
      <span className="fe-patch p3" />

      <header className="fe-head">
        <h1>Gypsy</h1>
        <p>
          ist zu Hause.
          <br />
          Ihr nicht.
        </p>
        <button
          type="button"
          className="fe-menu"
          onClick={() => openSettings("look")}
          aria-label="Einstellungen"
        >
          <Icon name="bone" size={24} />
        </button>
      </header>

      <div className="fe-feed">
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
          <div className="fe-off">
            <span
              className="fe-off-gypsy"
              dangerouslySetInnerHTML={{ __html: gypsySvg("fo", false) }}
            />
            <p>{offlineLine(state, "fell")}</p>
            {state.video === "failed" && (
              <button type="button" onClick={actions.rewatch}>
                Nochmal
              </button>
            )}
          </div>
        )}
        {live && <span className="fe-live">live</span>}
        {live && (
          <button
            type="button"
            className="dm-fs-btn"
            onClick={openFullscreen}
            aria-label="Vollbild"
          >
            <Icon name="expand" size={20} />
          </button>
        )}
        <button
          type="button"
          className="dm-fs-btn dm-rp-btn"
          onClick={openReplay}
          aria-label="Rückblick"
        >
          <Icon name="history" size={20} />
        </button>
        {live && (
          <button
            type="button"
            className="fe-sound"
            onClick={() => actions.setListening(!state.listening)}
          >
            {state.listening ? (
              <Icon name="sound" size={18} />
            ) : (
              <>
                <Icon name="soundOff" size={18} /> Ton
              </>
            )}
          </button>
        )}
        {state.selfView && (
          <div className="dm-self">
            <LiveVideo stream={state.selfView} muted />
          </div>
        )}
      </div>

      <div className="fe-status">
        <span className="fe-emoji">
          <Icon name={state.status ? moodIcon[state.status.mood] : "paw"} size={28} />
        </span>
        <span>
          <b>{moodLine("fell", state.status, now)}</b>
          {state.status?.dark && <small> · es ist dunkel bei ihr</small>}
          {company && <small className="fe-company">{company}</small>}
        </span>
      </div>

      <div className="fe-gauge">
        <Gauge value={level} />
        <div>
          <b>Schabernack-o-Meter</b>
          {state.status ? barometerWord(level) : "wartet auf Gypsy"}
        </div>
      </div>

      <div className="fe-talkrow">
        <TalkButton state={state} actions={actions} className="fe-nose">
          {() => <span className="fe-nostrils" aria-hidden="true" />}
        </TalkButton>
        <div className="fe-talktext">
          {state.talking ? (
            <b>Sie hört dich!</b>
          ) : (
            <>
              <b>Nase drücken zum Reden</b>
              <small>loslassen zum Aufhören</small>
            </>
          )}
        </div>
        <button
          type="button"
          className="fe-cam"
          data-on={state.camera || undefined}
          disabled={!state.stationOnline}
          onClick={() => actions.setCamera(!state.camera)}
        >
          <Icon name={state.camera ? "camera" : "cameraOff"} size={18} />
          {state.camera ? "Gesicht an" : "Gesicht zeigen"}
        </button>
      </div>
      {(state.talkError || state.cameraError) && (
        <p className="fe-error">{state.talkError ?? state.cameraError}</p>
      )}

      <VoiceButtons
        state={state}
        actions={actions}
        className="fe-chips"
        onAdd={() => openSettings("voices")}
        addLabel={
          <>
            <Icon name="plus" size={16} /> Aufnehmen
          </>
        }
        render={(voice, _i, playing) => (
          <>
            <Icon name={playing ? "sound" : voiceIcon(voice.emoji)} size={17} /> {voice.label}
          </>
        )}
      />
    </div>
  );
};
