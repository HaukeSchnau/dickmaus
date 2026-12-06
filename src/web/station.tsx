/**
 * The MacBook's screen. Most of the time a calm picture of Gypsy's blanket; when you talk it says
 * who; when you turn your camera on, your face fills the screen; in the dark it glows warm so the
 * camera still sees a little. While someone watches, an "Auf Sendung" light at the top says who,
 * so whoever is at home knows.
 */
import { Effect, Layer, ManagedRuntime } from "effect";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import { nameList, verb, watchingLine } from "../core/Copy.ts";
import { SignalLive } from "../core/Signal.ts";
import { Station, StationLive, StationMediaTag } from "../core/Station.ts";
import { me, socketUrl } from "./api.ts";
import { addHeadLinks } from "./head.ts";
import { gypsySvg, leopard } from "./art/gypsy.ts";
import { moodIcon } from "./art/icons.ts";
import { Icon } from "./Icon.tsx";
import { LiveVideo } from "./parts.tsx";
import { startRecorder } from "./recorder.ts";
import { openStationMedia } from "./stationMedia.ts";
import { useNow, useSubscriptionRef } from "./useRef.ts";

const two = (n: number) => String(n).padStart(2, "0");

/** Whether the page may reload itself now: connected, and nobody watching. */
let mayReload = false;

const Screen = ({ station, preview }: { station: Station["Service"]; preview: MediaStream }) => {
  const state = useSubscriptionRef(station.state);
  const now = useNow(10_000);
  const gypsy = useMemo(() => gypsySvg("st"), []);
  const [showPreview, setShowPreview] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setShowPreview(false), 120_000);
    return () => clearTimeout(id);
  }, []);
  const camera = state.status?.camera ?? false;
  const dark = camera && (state.status?.dark ?? false);
  const time = new Date(now);
  const playing = state.playing;
  const faces = state.faces;
  const watching = watchingLine(state.watchers);
  const talkers = state.talkers;
  useEffect(() => {
    mayReload = state.link === "open" && state.watchers.length === 0;
  }, [state.link, state.watchers.length]);

  return (
    <div
      className="st"
      data-dark={dark || undefined}
      data-faces={faces.length || undefined}
      style={{ "--leo": leopard } as React.CSSProperties}
      onClick={() => setShowPreview((s) => !s)}
    >
      {faces.length > 0 ? (
        <div className="st-faces">
          {faces.map((face) => (
            <figure
              key={face.id}
              className="st-face"
              data-talking={state.talkers.includes(face.name) || undefined}
            >
              <LiveVideo stream={face.stream} muted className="st-face-video" />
              <figcaption>{face.name}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="st-idle">
          <div className="st-clock">
            {two(time.getHours())}:{two(time.getMinutes())}
          </div>
          {talkers.length > 0 ? (
            <div className="st-talk">
              <Icon name="sound" size={64} className="st-wave" />
              <b>{nameList(talkers)}</b> {verb(talkers, "spricht", "sprechen")} mit dir, Snabbel!
            </div>
          ) : playing ? (
            <div className="st-talk">
              <Icon name="envelope" size={64} className="st-wave" />
              Nachricht von <b>{playing.by}</b>
            </div>
          ) : (
            <p className="st-line">
              {dark ? "Gute Nacht, Dickmaus." : "Bin gleich wieder da, Snabbel."}
            </p>
          )}
        </div>
      )}

      <div className="st-top">
        {watching && (
          <div className="st-onair" key={watching}>
            <span className="st-onair-lamp">Auf Sendung</span>
            <span className="st-onair-who">
              <Icon name="eye" size={40} /> {watching}
            </span>
          </div>
        )}
        {faces.length > 0 && talkers.length > 0 && (
          <div className="st-banner">
            <Icon name="sound" size={34} /> {nameList(talkers)}{" "}
            {verb(talkers, "spricht", "sprechen")} mit dir
          </div>
        )}
      </div>

      <footer className="st-skirt">
        <div className="st-gypsy" dangerouslySetInnerHTML={{ __html: gypsy }} />
      </footer>

      <aside className="st-meta">
        <span className={`st-dot ${state.link}`} />
        {state.link === "open" ? "verbunden" : "keine Verbindung"}
        {state.status && (
          <>
            {" · "}
            <Icon name={moodIcon[state.status.mood]} size={14} />{" "}
            {Math.round(state.status.activity * 100)}%
          </>
        )}
      </aside>
      {showPreview && camera && (
        <div className="st-preview">
          <LiveVideo stream={preview} muted />
          <span>So sieht die Kamera aus · tippen zum Ausblenden</span>
        </div>
      )}
    </div>
  );
};

const Root = () => {
  const [phase, setPhase] = useState<"login" | "start" | "starting" | "error" | "live">("starting");
  const [error, setError] = useState("");
  const [station, setStation] = useState<Station["Service"] | null>(null);
  const [preview, setPreview] = useState<MediaStream | null>(null);

  const start = async () => {
    setPhase("starting");
    try {
      const media = await openStationMedia();
      setPreview(media.stream());
      media.onChange(() => setPreview(media.stream()));
      startRecorder(media);
      const runtime = ManagedRuntime.make(
        StationLive.pipe(
          Layer.provide(Layer.succeed(StationMediaTag, media)),
          Layer.provide(SignalLive(socketUrl())),
        ),
      );
      setStation(
        await runtime.runPromise(
          Effect.gen(function* () {
            return yield* Station;
          }),
        ),
      );
      setPhase("live");
      navigator.wakeLock?.request("screen").catch(() => {});
      document.addEventListener("visibilitychange", () =>
        navigator.wakeLock?.request("screen").catch(() => {}),
      );
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
      setPhase("error");
    }
  };

  useEffect(() => {
    me().then(
      (who) => {
        if (who?.role !== "station") setPhase("login");
        else void start();
      },
      () => setPhase("login"),
    );
  }, []);

  if (phase === "live" && station && preview) return <Screen station={station} preview={preview} />;
  return (
    <div className="st st-setup">
      <h1>Dickmaus TV · Station</h1>
      {phase === "login" && (
        <p>Dieser Rechner ist noch nicht als Station angemeldet. Öffne den Stations-Link.</p>
      )}
      {phase === "starting" && <p>Kamera und Mikrofon starten …</p>}
      {phase === "error" && (
        <>
          <p>Kamera oder Mikrofon gehen nicht: {error}</p>
          <button type="button" onClick={start}>
            Nochmal
          </button>
        </>
      )}
    </div>
  );
};

// Reload once an hour while nobody watches, so a long-running page stays fresh.
setInterval(() => {
  if (mayReload) location.reload();
}, 3_600_000);

addHeadLinks(false);
createRoot(document.getElementById("root")!).render(<Root />);
