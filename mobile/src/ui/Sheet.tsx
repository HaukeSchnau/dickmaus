/** Settings: record voice buttons, pick a look, log out. A native page sheet. */
import {
  AudioModule,
  createAudioPlayer,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import * as Haptics from "expo-haptics";
import { useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { type ThemeId, themes } from "../../../src/core/Copy";
import { voiceIcon, voiceIcons } from "../../../src/web/art/icons";
import type { ViewerState } from "../../../src/core/Viewer";
import { headersFor, type Login, origin } from "../Login";
import { Icon, IconText } from "./Icon";
import { useKeyboardHeight } from "./keyboard";
import { fonts, snabbel } from "./look";

const maxSeconds = 8;

const upload = async (login: Login, uri: string, label: string, emoji: string) => {
  const form = new FormData();
  // React Native's FormData takes a file as { uri, name, type }.
  form.append("file", { uri, name: "clip.m4a", type: "audio/mp4" } as unknown as Blob);
  form.append("label", label);
  form.append("emoji", emoji);
  const response = await fetch(`${origin}/api/voices`, { method: "POST", headers: headersFor(login), body: form });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Fehler ${response.status}`);
  }
};

const remove = (login: Login, id: string) =>
  fetch(`${origin}/api/voices/${encodeURIComponent(id)}`, { method: "DELETE", headers: headersFor(login) });

const Recorder = ({ login, onAudioSession }: { login: Login; onAudioSession: () => void }) => {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [phase, setPhase] = useState<"idle" | "recording" | "done" | "saving">("idle");
  const [uri, setUri] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState<string>("paw");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = async () => {
    if (timer.current) clearTimeout(timer.current);
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    onAudioSession();
    setUri(recorder.uri);
    setPhase("done");
  };
  const start = async () => {
    setError(null);
    const permission = await AudioModule.requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setError("Ohne Mikrofon geht's leider nicht.");
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPhase("recording");
    timer.current = setTimeout(() => void stop(), maxSeconds * 1000);
  };
  const listen = () => {
    if (!uri) return;
    const player = createAudioPlayer(uri);
    player.play();
    setTimeout(() => player.remove(), (maxSeconds + 1) * 1000);
  };
  const save = async () => {
    if (!uri) return;
    setPhase("saving");
    try {
      await upload(login, uri, label.trim() || "Ohne Titel", emoji);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setUri(null);
      setLabel("");
      setPhase("idle");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Speichern ging schief.");
      setPhase("done");
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Was sagst du?</Text>
      <TextInput
        value={label}
        onChangeText={setLabel}
        maxLength={40}
        placeholder="z. B. Runter vom Sofa!"
        placeholderTextColor="#B596AA"
        style={styles.input}
      />
      <View style={styles.emojis}>
        {voiceIcons.map((e) => (
          <Pressable key={e} onPress={() => setEmoji(e)} style={[styles.emoji, e === emoji && styles.emojiOn]}>
            <Icon name={e} size={22} color={e === emoji ? snabbel.flamingo : snabbel.plum} />
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {phase === "recording" ? (
          <Pressable style={[styles.rec, styles.recOn]} onPress={() => void stop()}>
            <IconText icon="stopSquare" size={16} color="#fff" textStyle={styles.recText}>
              Stopp
            </IconText>
          </Pressable>
        ) : (
          <Pressable style={styles.rec} onPress={() => void start()} disabled={phase === "saving"}>
            <IconText icon="record" size={16} color="#fff" textStyle={styles.recText}>
              {uri ? "Nochmal" : "Aufnehmen"}
            </IconText>
          </Pressable>
        )}
        {uri && phase !== "recording" && (
          <Pressable style={styles.listen} onPress={listen}>
            <IconText icon="play" size={16} color={snabbel.plum} textStyle={styles.listenText}>
              Anhören
            </IconText>
          </Pressable>
        )}
      </View>
      {uri && (
        <Pressable style={styles.save} onPress={() => void save()} disabled={phase === "saving"}>
          <Text style={styles.recText}>{phase === "saving" ? "Speichere …" : "Als Knopf speichern"}</Text>
        </Pressable>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.hint}>Höchstens {maxSeconds} Sekunden. Kurz und mit Gypsys Namen klappt am besten.</Text>
    </View>
  );
};

export const Sheet = ({
  open,
  tab,
  onClose,
  state,
  login,
  theme,
  setTheme,
  onLogout,
  onAudioSession,
}: {
  open: boolean;
  tab: "voices" | "look";
  onClose: () => void;
  state: ViewerState;
  login: Login;
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
  onLogout: () => void;
  onAudioSession: () => void;
}) => {
  const [current, setCurrent] = useState(tab);
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onShow={() => setCurrent(tab)}>
      <View style={styles.sheet}>
        <View style={styles.tabs}>
          {(["voices", "look"] as const).map((t) => (
            <Pressable key={t} onPress={() => setCurrent(t)} style={[styles.tab, current === t && styles.tabOn]}>
              <Text style={styles.tabText}>{t === "voices" ? "Sprachknöpfe" : "Aussehen"}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onClose} style={styles.close} accessibilityLabel="Schließen">
            <Text style={styles.closeText}>Fertig</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: 48 + keyboard }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {current === "voices" ? (
            <>
              <Recorder login={login} onAudioSession={onAudioSession} />
              {state.voices.map((v) => (
                <View key={v.id} style={styles.voice}>
                  <IconText icon={voiceIcon(v.emoji)} size={18} color={snabbel.plum} style={styles.voiceRow} textStyle={styles.voiceText}>
                    {v.label} <Text style={styles.by}>von {v.by}</Text>
                  </IconText>
                  <Pressable
                    hitSlop={10}
                    onPress={() =>
                      Alert.alert(`„${v.label}“ löschen?`, undefined, [
                        { text: "Behalten", style: "cancel" },
                        { text: "Löschen", style: "destructive", onPress: () => void remove(login, v.id) },
                      ])
                    }
                  >
                    <Icon name="trash" size={20} color={snabbel.plumSoft} />
                  </Pressable>
                </View>
              ))}
            </>
          ) : (
            <>
              {themes.map((t) => (
                <Pressable key={t.id} onPress={() => setTheme(t.id)} style={[styles.look, looks[t.id], t.id === theme && styles.lookOn]}>
                  <Text style={lookTitles[t.id]}>{t.name}</Text>
                  <Text style={lookBlurbs[t.id]}>{t.blurb}</Text>
                </Pressable>
              ))}
              <Pressable
                style={styles.logout}
                onPress={() =>
                  Alert.alert("Abmelden?", "Danach brauchst du deinen Link wieder.", [
                    { text: "Abbrechen", style: "cancel" },
                    { text: "Abmelden", style: "destructive", onPress: onLogout },
                  ])
                }
              >
                <Text style={styles.logoutText}>Abmelden ({login.name})</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const looks = StyleSheet.create({
  snabbel: { backgroundColor: snabbel.blush },
  glotze: { backgroundColor: "#000" },
  fell: { backgroundColor: "#FFFAF5", borderColor: "#2E2326", borderWidth: 2 },
});
const lookTitles = StyleSheet.create({
  snabbel: { fontFamily: fonts.yesteryear, fontSize: 28, color: snabbel.flamingoDeep },
  glotze: { fontFamily: fonts.vt, fontSize: 28, color: "#F7D23A" },
  fell: { fontFamily: fonts.fredokaBold, fontSize: 22, color: "#2E2326" },
});
const lookBlurbs = StyleSheet.create({
  snabbel: { fontFamily: fonts.jost, fontSize: 14, color: snabbel.plum },
  glotze: { fontFamily: fonts.vt, fontSize: 19, color: "#3FD1E0" },
  fell: { fontFamily: fonts.fredoka, fontSize: 14, color: "#6b5550" },
});

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: snabbel.snow },
  tabs: { flexDirection: "row", alignItems: "center", gap: 6, padding: 14, paddingBottom: 6 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, opacity: 0.6 },
  tabOn: { backgroundColor: snabbel.blush, opacity: 1 },
  tabText: { fontFamily: fonts.jostBold, fontSize: 15, color: snabbel.plum },
  close: { marginLeft: "auto", padding: 8 },
  closeText: { fontFamily: fonts.jostBold, fontSize: 16, color: snabbel.flamingo },
  body: { padding: 16, gap: 10, paddingBottom: 48 },
  card: { gap: 10 },
  label: { fontFamily: fonts.jostBold, fontSize: 14, color: snabbel.plum },
  input: {
    fontFamily: fonts.jost,
    fontSize: 17,
    color: snabbel.plum,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: snabbel.blush,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  emojis: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  emoji: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  emojiOn: { borderColor: snabbel.flamingo },
  emojiText: { fontSize: 22 },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  rec: { backgroundColor: snabbel.flamingo, borderRadius: 99, paddingHorizontal: 18, paddingVertical: 12 },
  recOn: { backgroundColor: "#c0262d" },
  recText: { fontFamily: fonts.jostBold, fontSize: 16, color: "#fff", textAlign: "center" },
  listen: { borderRadius: 99, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: snabbel.blush },
  listenText: { fontFamily: fonts.jostBold, fontSize: 16, color: snabbel.plum },
  save: { backgroundColor: snabbel.plum, borderRadius: 99, paddingVertical: 13 },
  error: { fontFamily: fonts.jostBold, color: "#c0262d" },
  hint: { fontFamily: fonts.jost, fontSize: 13, color: snabbel.plumSoft },
  voice: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  voiceRow: { justifyContent: "flex-start", flexShrink: 1 },
  voiceText: { fontFamily: fonts.jost, fontSize: 16, color: snabbel.plum, flexShrink: 1 },
  by: { fontSize: 13, color: snabbel.plumSoft },
  trash: { fontSize: 18 },
  look: { borderRadius: 16, padding: 16, gap: 2, borderWidth: 3, borderColor: "transparent" },
  lookOn: { borderColor: snabbel.flamingo },
  logout: { marginTop: 24, alignSelf: "center", padding: 10 },
  logoutText: { fontFamily: fonts.jost, fontSize: 14, color: snabbel.plumSoft },
});
