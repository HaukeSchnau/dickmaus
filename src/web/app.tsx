/** The phone app in the browser: log in by link, connect, and render the chosen theme. */
import { Effect, Layer, ManagedRuntime } from "effect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import type { ThemeId } from "../core/Copy.ts";
import { SignalLive } from "../core/Signal.ts";
import { Viewer, ViewerLive } from "../core/Viewer.ts";
import { me, socketUrl } from "./api.ts";
import { addHeadLinks } from "./head.ts";
import { gypsySvg } from "./art/gypsy.ts";
import { Fullscreen } from "./Fullscreen.tsx";
import { Icon } from "./Icon.tsx";
import { Replay } from "./Replay.tsx";
import { SettingsSheet, type ThemeProps } from "./parts.tsx";
import { Fell } from "./themes/Fell.tsx";
import { Glotze } from "./themes/Glotze.tsx";
import { Snabbel } from "./themes/Snabbel.tsx";
import { useNow, useSubscriptionRef } from "./useRef.ts";

const themeViews: Record<ThemeId, (props: ThemeProps) => React.JSX.Element> = {
  snabbel: Snabbel,
  glotze: Glotze,
  fell: Fell,
};

const storedTheme = (): ThemeId => {
  const t = localStorage.getItem("dm-theme");
  return t === "glotze" || t === "fell" || t === "snabbel" ? t : "snabbel";
};

const Watching = ({ viewer }: { viewer: Viewer["Service"] }) => {
  const state = useSubscriptionRef(viewer.state);
  const now = useNow(15_000);
  const [theme, setThemeState] = useState<ThemeId>(storedTheme);
  const [settings, setSettings] = useState<{ open: boolean; tab: "voices" | "look" }>({
    open: false,
    tab: "voices",
  });
  const [fullscreen, setFullscreen] = useState(false);
  const closeFullscreen = useCallback(() => setFullscreen(false), []);
  const [replay, setReplay] = useState(false);
  // The sound from home pauses while you watch a recording, and comes back after.
  const soundBeforeReplay = useRef(false);
  const openReplay = () => {
    soundBeforeReplay.current = state.listening;
    if (state.listening) viewer.actions.setListening(false);
    setReplay(true);
  };
  const closeReplay = () => {
    setReplay(false);
    if (soundBeforeReplay.current) viewer.actions.setListening(true);
  };
  const setTheme = (id: ThemeId) => {
    localStorage.setItem("dm-theme", id);
    setThemeState(id);
  };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const colors: Record<ThemeId, string> = {
      snabbel: "#F1EBF8",
      glotze: "#3a2418",
      fell: "#FFFAF5",
    };
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors[theme]);
  }, [theme]);
  // iOS Safari keeps fixed sheets behind the keyboard: tell the CSS how much the keyboard covers.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const apply = () => {
      const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty("--kb", `${covered}px`);
    };
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    apply();
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
    };
  }, []);
  // The phone keeps the screen on while you watch.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const take = () =>
      navigator.wakeLock
        ?.request("screen")
        .then((l) => (lock = l))
        .catch(() => {});
    void take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      lock?.release().catch(() => {});
    };
  }, []);

  const View = themeViews[theme];
  return (
    <div className={`dm-app theme-${theme}`}>
      <View
        state={state}
        actions={viewer.actions}
        now={now}
        openSettings={(tab = "voices") => setSettings({ open: true, tab })}
        openFullscreen={() => setFullscreen(true)}
        openReplay={openReplay}
      />
      {replay && <Replay theme={theme} onClose={closeReplay} />}
      {fullscreen && (
        <Fullscreen
          state={state}
          actions={viewer.actions}
          now={now}
          theme={theme}
          onClose={closeFullscreen}
        />
      )}
      <SettingsSheet
        key={`${settings.open}-${settings.tab}`}
        open={settings.open}
        tab={settings.tab}
        onClose={() => setSettings((s) => ({ ...s, open: false }))}
        state={state}
        theme={theme}
        setTheme={setTheme}
      />
    </div>
  );
};

const NeedsLink = () => (
  <div className="dm-app theme-snabbel dm-login">
    <div className="dm-login-card">
      <div dangerouslySetInnerHTML={{ __html: gypsySvg("login") }} className="dm-login-gypsy" />
      <h1>Dickmaus TV</h1>
      <p>
        Hier kommt nur rein, wer zu Gypsy gehört. Öffne deinen persönlichen Link, dann bist du
        angemeldet.
      </p>
    </div>
  </div>
);

const Root = () => {
  const [who, setWho] = useState<"loading" | "none" | "viewer" | "station">("loading");
  useEffect(() => {
    me()
      .then((m) => setWho(m ? m.role : "none"))
      .catch(() => setWho("none"));
  }, []);
  const runtime = useMemo(
    () =>
      who === "viewer"
        ? ManagedRuntime.make(ViewerLive.pipe(Layer.provide(SignalLive(socketUrl()))))
        : null,
    [who],
  );
  const [viewer, setViewer] = useState<Viewer["Service"] | null>(null);
  useEffect(() => {
    if (!runtime) return;
    runtime
      .runPromise(
        Effect.gen(function* () {
          return yield* Viewer;
        }),
      )
      .then(setViewer, (error: unknown) => console.error("viewer did not start", error));
    return () => void runtime.dispose();
  }, [runtime]);

  if (who === "station") {
    location.replace("/station");
    return null;
  }
  if (who === "none") return <NeedsLink />;
  if (!viewer)
    return (
      <div className="dm-app theme-snabbel dm-loading">
        <Icon name="paw" size={48} />
      </div>
    );
  return <Watching viewer={viewer} />;
};

addHeadLinks(true);
createRoot(document.getElementById("root")!).render(<Root />);
