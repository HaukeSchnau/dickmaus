/** Look B, Gypsy-Glotze: an old wooden telly with teletext; the voice buttons are the remote's colour keys. */
import { barometer, companyLine, moodLine, offlineLine, hasPicture } from "../../core/Copy.ts";
import { Icon } from "../Icon.tsx";
import { LiveVideo, TalkButton, type ThemeProps, VoiceButtons } from "../parts.tsx";
import "./glotze.css";

const keyColours = ["r", "g", "y", "b"] as const;
const two = (n: number) => String(n).padStart(2, "0");

const Clock = ({ now }: { now: number }) => {
  const d = new Date(now);
  return <span className="gl-time">{`${two(d.getHours())}:${two(d.getMinutes())}`}</span>;
};

/** "███████░░░░░" */
const blocks = (value: number, width = 14) => {
  const full = Math.round(value * width);
  return "█".repeat(full) + "░".repeat(width - full);
};

export const Glotze = ({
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
    <div className="gl">
      <div className="gl-tt">
        <span className="gl-pg">P100</span>
        <span className="gl-name">GYPSY-GLOTZE</span>
        <Clock now={now} />
      </div>
      <div className="gl-dbl">
        DICKMAUS <span>TV</span>
      </div>

      <div className="gl-tv">
        <div className="gl-screen">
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
            <div className="gl-testcard">
              <div className="gl-bars">
                {["#fff", "#F7D23A", "#3FD1E0", "#3FD16B", "#E8408A", "#E8403A", "#3A6BE8"].map(
                  (c) => (
                    <i key={c} style={{ background: c }} />
                  ),
                )}
              </div>
              <p>{offlineLine(state, "glotze")}</p>
              {state.video === "failed" && (
                <button type="button" onClick={actions.rewatch}>
                  NEU EINSTELLEN
                </button>
              )}
            </div>
          )}
          <span className="gl-ch">{live ? "KANAL 1" : "KANAL –"}</span>
          {live && (
            <button
              type="button"
              className="dm-fs-btn gl-fs"
              onClick={openFullscreen}
              aria-label="Vollbild"
            >
              <Icon name="expand" size={20} />
            </button>
          )}
          <button
            type="button"
            className="dm-fs-btn gl-fs dm-rp-btn"
            onClick={openReplay}
            aria-label="Rückblick"
          >
            <Icon name="history" size={20} />
          </button>
          {state.selfView && (
            <div className="dm-self">
              <LiveVideo stream={state.selfView} muted />
            </div>
          )}
        </div>
        <div className="gl-knobs">
          <button
            type="button"
            className="gl-knob"
            data-on={state.listening || undefined}
            onClick={() => actions.setListening(!state.listening)}
            aria-label={state.listening ? "Ton aus" : "Ton an"}
          >
            <i />
            <small>TON</small>
          </button>
          <button
            type="button"
            className="gl-knob"
            data-on={state.camera || undefined}
            disabled={!state.stationOnline}
            onClick={() => actions.setCamera(!state.camera)}
            aria-label={state.camera ? "Kamera aus" : "Kamera an"}
          >
            <i />
            <small>KAMERA</small>
          </button>
          <button
            type="button"
            className="gl-grill"
            onClick={() => openSettings("look")}
            aria-label="Einstellungen"
          >
            <small>MENÜ</small>
          </button>
        </div>
      </div>

      <div className="gl-ticker">
        <div>
          <b>150</b> ARSCHKRAM-WETTER
        </div>
        <div className="gl-blocks">
          <span className={level > 0.6 ? "hot" : level > 0.3 ? "warm" : ""}>{blocks(level)}</span>{" "}
          {Math.round(level * 100)}%
        </div>
        <div className="gl-mood">{moodLine("glotze", state.status, now)}</div>
        {state.status?.dark && <div className="gl-dark">NACHTPROGRAMM: ES IST DUNKEL</div>}
        {company && <div className="gl-company">{company.toUpperCase()}</div>}
      </div>

      <TalkButton state={state} actions={actions} className="gl-talk">
        {(talking) =>
          talking ? (
            <>
              <i className="dm-dot gl-dot" /> AUF SENDUNG
            </>
          ) : (
            <>
              <Icon name="mic" size={26} className="gl-talk-icon" /> SPRECHEN
              <small>GEDRUECKT HALTEN</small>
            </>
          )
        }
      </TalkButton>
      {(state.talkError || state.cameraError) && (
        <p className="gl-error">{(state.talkError ?? state.cameraError)!.toUpperCase()}</p>
      )}

      <VoiceButtons
        state={state}
        actions={actions}
        className="gl-fast"
        onAdd={() => openSettings("voices")}
        addLabel="+ NEUE TASTE"
        render={(voice, i, playing) => (
          <span className={`gl-key ${keyColours[i % 4]}`}>
            {playing && <Icon name="sound" size={18} className="gl-key-icon" />}
            {voice.label}
          </span>
        )}
      />

      <div className="gl-foot">Sendeschluss, wenn ihr heimkommt</div>
    </div>
  );
};
