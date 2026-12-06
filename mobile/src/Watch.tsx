/**
 * The app once you're logged in: connects through the shared core and renders the chosen look.
 * Everything the looks show comes from `ViewerState`; everything they do goes through
 * `ViewerActions`, the same as in the web app.
 */
import { Effect, Layer, ManagedRuntime } from "effect";
import { useKeepAwake } from "expo-keep-awake";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";
import InCallManager from "react-native-incall-manager";

import { setCallAudio } from "../modules/dickmaus-audio";

import type { ThemeId } from "../../src/core/Copy";
import { SignalLive } from "../../src/core/Signal";
import { Viewer, ViewerLive } from "../../src/core/Viewer";
import { useNow, useSubscriptionRef } from "./ui/hooks";
import { type Login, socketFor } from "./Login";
import { Fell } from "./themes/Fell";
import { Glotze } from "./themes/Glotze";
import { Snabbel } from "./themes/Snabbel";
import { snabbel } from "./ui/look";
import type { ThemeProps } from "./ui/parts";
import { Fullscreen } from "./ui/Fullscreen";
import { IconLook } from "./ui/Icon";
import { Replay } from "./ui/Replay";
import { Sheet } from "./ui/Sheet";

const looks: Record<ThemeId, (props: ThemeProps) => React.JSX.Element> = { snabbel: Snabbel, glotze: Glotze, fell: Fell };
const themeKey = "dickmaus.theme";

/** Sound from home on the loudspeaker, not the earpiece, and no screen-off near your ear. */
const speakerOn = () => {
  InCallManager.start({ media: "video" });
  InCallManager.setForceSpeakerphoneOn(true);
  InCallManager.setKeepScreenOn(true);
};

const Watching = ({ viewer, login, onLogout }: { viewer: Viewer["Service"]; login: Login; onLogout: () => void }) => {
  const state = useSubscriptionRef(viewer.state);
  const now = useNow(15_000);
  const [theme, setThemeState] = useState<ThemeId>("snabbel");
  const [sheet, setSheet] = useState<{ open: boolean; tab: "voices" | "look" }>({ open: false, tab: "voices" });
  const [fullscreen, setFullscreen] = useState(false);
  const [replay, setReplay] = useState(false);

  useEffect(() => {
    void SecureStore.getItemAsync(themeKey).then((t) => {
      if (t === "snabbel" || t === "glotze" || t === "fell") setThemeState(t);
    });
  }, []);
  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id);
    void SecureStore.setItemAsync(themeKey, id);
  }, []);

  // Whether you hear home is decided in the core (Viewer.ts), on the audio track itself. On the
  // iPhone the call audio also has to run, and it runs the microphone with it: so only while you
  // listen or talk, never just because the app is open.
  const callAudio = state.listening || state.talking;
  useEffect(() => {
    setCallAudio(callAudio);
    if (!callAudio) return;
    // Setting up the call audio can reset the route; back to the loudspeaker.
    const id = setTimeout(() => InCallManager.setForceSpeakerphoneOn(true), 600);
    return () => clearTimeout(id);
  }, [callAudio]);
  useEffect(() => () => setCallAudio(false), []);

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

  // Back from the background: a stale picture gets a fresh connection.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        speakerOn();
        if (viewer.state && state.video !== "live") viewer.actions.rewatch();
      }
    });
    return () => sub.remove();
  }, [viewer, state.video]);

  const Look = looks[theme];
  return (
    <IconLook.Provider value={theme}>
    <View style={styles.fill}>
      <StatusBar style={theme === "glotze" ? "light" : "dark"} />
      <Look
        state={state}
        actions={viewer.actions}
        now={now}
        openSettings={(tab = "voices") => setSheet({ open: true, tab })}
        openFullscreen={() => setFullscreen(true)}
        openReplay={openReplay}
      />
      {replay && <Replay login={login} theme={theme} onClose={closeReplay} />}
      {fullscreen && (
        <Fullscreen state={state} actions={viewer.actions} now={now} theme={theme} onClose={() => setFullscreen(false)} />
      )}
      <Sheet
        open={sheet.open}
        tab={sheet.tab}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
        state={state}
        login={login}
        theme={theme}
        setTheme={setTheme}
        onLogout={onLogout}
        onAudioSession={speakerOn}
      />
    </View>
    </IconLook.Provider>
  );
};

export const Watch = ({ login, onLogout }: { login: Login; onLogout: () => void }) => {
  useKeepAwake();
  const runtime = useMemo(
    () => ManagedRuntime.make(ViewerLive.pipe(Layer.provide(SignalLive(socketFor(login))))),
    [login],
  );
  const [viewer, setViewer] = useState<Viewer["Service"] | null>(null);
  useEffect(() => {
    speakerOn();
    runtime
      .runPromise(
        Effect.gen(function* () {
          return yield* Viewer;
        }),
      )
      .then(setViewer, (error: unknown) => console.error("viewer did not start", error));
    return () => {
      InCallManager.stop();
      void runtime.dispose();
    };
  }, [runtime]);

  if (!viewer)
    return (
      <View style={[styles.fill, styles.center]}>
        <ActivityIndicator color={snabbel.flamingo} size="large" />
      </View>
    );
  return <Watching viewer={viewer} login={login} onLogout={onLogout} />;
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", backgroundColor: snabbel.page },
});
