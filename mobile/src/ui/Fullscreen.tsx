/**
 * The picture on the whole screen in landscape, with close, sound, voice buttons, camera and
 * hold-to-talk on top. Tap the picture to hide or show them; they fade by themselves after a while.
 */
import * as ScreenOrientation from "expo-screen-orientation";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { hasPicture, moodLine, offlineLine, type ThemeId } from "../../../src/core/Copy";
import { moodIcon, voiceIcon } from "../../../src/web/art/icons";
import { Icon, IconText } from "./Icon";
import type { ViewerActions, ViewerState } from "../../../src/core/Viewer";
import { fonts } from "./look";
import { SelfView, TalkButton, Video } from "./parts";

const accents: Record<ThemeId, string> = { snabbel: "#E8408A", glotze: "#ff9f4a", fell: "#D8975A" };
const families: Record<ThemeId, string> = { snabbel: fonts.jostMedium, glotze: fonts.vt, fell: fonts.fredokaMedium };

export const Fullscreen = ({
  state,
  actions,
  now,
  theme,
  onClose,
}: {
  state: ViewerState;
  actions: ViewerActions;
  now: number;
  theme: ThemeId;
  onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [controls, setControls] = useState(true);
  const accent = accents[theme];
  const font = { fontFamily: families[theme] };

  // Landscape while open, back to portrait after.
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    return () => {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    };
  }, []);

  useEffect(() => {
    if (!controls || state.talking) return;
    const id = setTimeout(() => setControls(false), 5_000);
    return () => clearTimeout(id);
  }, [controls, state.talking]);

  const sides = { paddingLeft: Math.max(14, insets.left), paddingRight: Math.max(14, insets.right) };

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setControls((c) => !c)}>
        {hasPicture(state) ? (
          <Video stream={state.stream} contain />
        ) : (
          <View style={styles.off}>
            <Text style={[styles.offText, font]}>{offlineLine(state, theme)}</Text>
          </View>
        )}
      </Pressable>
      <SelfView stream={state.selfView} style={[styles.self, { right: Math.max(12, insets.right) }]} />
      {controls && (
        <>
          <View style={[styles.top, sides, { paddingTop: Math.max(12, insets.top) }]}>
            <Pressable style={styles.btn} onPress={onClose} accessibilityLabel="Vollbild schließen">
              <Icon name="close" size={22} />
            </Pressable>
            <View style={styles.moodRow}>
              <Icon name={state.status ? moodIcon[state.status.mood] : "paw"} size={18} />
              <Text style={[styles.mood, font]} numberOfLines={1}>
                {moodLine(theme, state.status, now)}
              </Text>
            </View>
            <Pressable style={styles.btn} onPress={() => actions.setListening(!state.listening)}>
              <IconText icon={state.listening ? "sound" : "soundOff"} size={20} color="#fff" textStyle={[styles.btnText, font]}>
                {state.listening ? null : "Ton an"}
              </IconText>
            </Pressable>
          </View>
          <View style={[styles.bottom, sides, { paddingBottom: Math.max(12, insets.bottom) }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.voices} contentContainerStyle={styles.voicesInner}>
              {state.voices.map((voice) => (
                <Pressable
                  key={voice.id}
                  disabled={!state.stationOnline}
                  onPress={() => actions.playVoice(voice.id)}
                  style={[styles.chip, state.playing?.voiceId === voice.id && { backgroundColor: accent }]}
                >
                  <IconText icon={voiceIcon(voice.emoji)} size={17} color="#fff" textStyle={[styles.chipText, font]}>
                    {voice.label}
                  </IconText>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              style={[styles.btn, state.camera && { backgroundColor: accent }, !state.stationOnline && styles.disabled]}
              disabled={!state.stationOnline}
              onPress={() => actions.setCamera(!state.camera)}
              accessibilityLabel={state.camera ? "Kamera aus" : "Kamera an"}
            >
              <Icon name={state.camera ? "camera" : "cameraOff"} size={22} />
            </Pressable>
            <TalkButton
              state={state}
              actions={actions}
              style={(talking) => [styles.talk, { backgroundColor: accent }, talking && styles.talkOn]}
            >
              {() => <Icon name="mic" size={32} />}
            </TalkButton>
          </View>
        </>
      )}
    </View>
  );
};

const glass = { backgroundColor: "rgba(255,255,255,0.18)" };

const styles = StyleSheet.create({
  root: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#000", zIndex: 50 },
  off: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  offText: { color: "#fff", fontSize: 20, textAlign: "center" },
  self: { top: 70, bottom: "auto", width: 110 },
  top: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(0,0,0,0.35)", paddingBottom: 10 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(0,0,0,0.35)", paddingTop: 10 },
  moodRow: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  mood: { color: "#fff", fontSize: 16, textAlign: "center", flexShrink: 1 },
  btn: { ...glass, minWidth: 46, height: 46, borderRadius: 23, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontSize: 17 },
  voices: { flex: 1 },
  voicesInner: { gap: 8, alignItems: "center" },
  chip: { ...glass, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 10 },
  chipText: { color: "#fff", fontSize: 15 },
  talk: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  talkOn: { transform: [{ scale: 0.92 }] },
  disabled: { opacity: 0.5 },
});
