/**
 * The placeholder until the real UI moves in: log in with the personal link, then see whether the
 * server lets you in, through the shared core's socket (../src/core). It already sets up what the
 * real app needs: the token in SecureStore, the deep link, playback with the silent switch on, the
 * fonts, and a screen that stays awake.
 */
import { Effect, Fiber, ManagedRuntime, Stream, SubscriptionRef } from "effect";
import { setAudioModeAsync } from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { offlineLine } from "../../src/core/Copy.ts";
import type { ServerMessage } from "../../src/core/Protocol.ts";
import { type Link, Signal, SignalLive } from "../../src/core/Signal.ts";
import { initialViewerState } from "../../src/core/Viewer.ts";
import { clearLogin, loadLogin, type Login, parseLogin, saveLogin, socketFor } from "./Login";

const colors = {
  blush: "#F1EBF8",
  plum: "#4A1C3E",
  pink: "#E8408A",
  soft: "#8A6A80",
};

export default function App() {
  const [login, setLogin] = useState<Login | undefined | "loading">("loading");
  const url = Linking.useURL();

  useEffect(() => {
    // Voice clips and the live sound play with the silent switch on, too.
    void setAudioModeAsync({ playsInSilentMode: true });
    void loadLogin().then(setLogin, () => setLogin(undefined));
  }, []);

  // dickmaus://hallo/<name>/<sig>, or the https link once the server serves its app-link files.
  useEffect(() => {
    const opened = url === null ? undefined : parseLogin(url);
    if (opened !== undefined) void saveLogin(opened).then(() => setLogin(opened));
  }, [url]);

  return (
    <SafeAreaProvider>
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <Text style={styles.title}>Dickmaus TV 🐾</Text>
        {login === "loading" ? null : login === undefined ? (
          <LoginForm onLogin={(next) => void saveLogin(next).then(() => setLogin(next))} />
        ) : (
          <Home login={login} onLogout={() => void clearLogin().then(() => setLogin(undefined))} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

function LoginForm({ onLogin }: { readonly onLogin: (login: Login) => void }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    const parsed = parseLogin(text);
    setWrong(parsed === undefined);
    if (parsed !== undefined) onLogin(parsed);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.form}
    >
      <Text style={styles.body}>Füge hier deinen persönlichen Link ein, dann geht's los.</Text>
      <TextInput
        value={text}
        onChangeText={(next) => {
          setText(next);
          setWrong(false);
        }}
        onSubmitEditing={submit}
        placeholder="https://dickmaus.schnau.dev/hallo/…"
        placeholderTextColor={colors.soft}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        style={styles.input}
      />
      {wrong ? <Text style={styles.hint}>Das sieht nicht nach einem Dickmaus-Link aus.</Text> : null}
      <Pressable onPress={submit} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Text style={styles.buttonText}>Anmelden</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

function Home({ login, onLogout }: { readonly login: Login; readonly onLogout: () => void }) {
  useKeepAwake();
  const [link, setLink] = useState<Link>("connecting");
  const [stationOnline, setStationOnline] = useState(false);

  // The core's reconnecting socket, as the real screens will use it through ViewerLive.
  useEffect(() => {
    const runtime = ManagedRuntime.make(SignalLive(socketFor(login)));
    const onMessage = (message: ServerMessage) =>
      Effect.sync(() => {
        if (message._tag === "presence")
          setStationOnline(message.peers.some((peer) => peer.role === "station"));
      });
    const fiber = runtime.runFork(
      Effect.gen(function* () {
        const signal = yield* Signal;
        yield* Effect.all(
          [
            Stream.runForEach(SubscriptionRef.changes(signal.link), (next) =>
              Effect.sync(() => setLink(next)),
            ),
            Stream.runForEach(signal.messages, onMessage),
          ],
          { concurrency: "unbounded" },
        );
      }),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(fiber));
      void runtime.dispose();
    };
  }, [login]);

  const line =
    link === "open" && stationOnline
      ? "Der Laptop ist an. Bald siehst du Gypsy hier."
      : offlineLine({ ...initialViewerState, link, stationOnline }, "snabbel");

  return (
    <View style={styles.form}>
      <Text style={styles.greeting}>Hallo {login.name}!</Text>
      <Text style={styles.body}>{line}</Text>
      <Pressable onPress={onLogout} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Text style={styles.linkText}>Abmelden</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.blush,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 28,
  },
  title: { fontFamily: "Yesteryear", fontSize: 44, color: colors.plum, textAlign: "center" },
  form: { width: "100%", maxWidth: 420, gap: 14, alignItems: "stretch" },
  greeting: {
    fontFamily: "Jost",
    fontSize: 24,
    fontWeight: "600",
    color: colors.plum,
    textAlign: "center",
  },
  body: { fontFamily: "Jost", fontSize: 17, lineHeight: 24, color: colors.plum, textAlign: "center" },
  hint: { fontSize: 15, color: colors.pink, textAlign: "center" },
  input: {
    backgroundColor: "#FFFFFF",
    borderColor: "#E3D5EE",
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.plum,
  },
  button: {
    backgroundColor: colors.pink,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  buttonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  link: { alignSelf: "center", padding: 10 },
  linkText: { color: colors.soft, fontSize: 16, textDecorationLine: "underline" },
  pressed: { opacity: 0.7 },
});
