/** Pieces every look uses: video, hold-to-talk, the voice buttons. */
import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { type MediaStream, RTCView } from "react-native-webrtc";

import type { Voice } from "../../../src/core/Protocol";
import type { ViewerActions, ViewerState } from "../../../src/core/Viewer";

export interface ThemeProps {
  readonly state: ViewerState;
  readonly actions: ViewerActions;
  readonly now: number;
  readonly openSettings: (tab?: "voices" | "look") => void;
  /** The picture on the whole screen, in landscape. */
  readonly openFullscreen: () => void;
  /** Rückblick: the recordings of the last days. */
  readonly openReplay: () => void;
}

/** The global MediaStream the core holds is react-native-webrtc's. */
const urlOf = (stream: unknown) => (stream as MediaStream).toURL();

export const Video = ({
  stream,
  mirror,
  contain,
  style,
}: {
  stream: unknown;
  mirror?: boolean;
  /** Show the whole picture (fullscreen) instead of filling the frame. */
  contain?: boolean;
  style?: StyleProp<ViewStyle>;
}) =>
  stream ? (
    <RTCView
      streamURL={urlOf(stream)}
      objectFit={contain ? "contain" : "cover"}
      mirror={mirror}
      style={[StyleSheet.absoluteFill, style]}
      zOrder={0}
    />
  ) : null;

/** The Rückblick button beside the fullscreen one; there even without a live picture. */
export const ReplayButton = ({ onPress, style }: { onPress: () => void; style?: StyleProp<ViewStyle> }) => (
  <Pressable style={[styles.fsButton, { left: 58 }, style]} onPress={onPress} hitSlop={8} accessibilityLabel="Rückblick">
    <Text style={styles.fsButtonText}>⏪</Text>
  </Pressable>
);

/** Over the picture: tap it for fullscreen, or use the corner button. */
export const FullscreenTap = ({ onPress, buttonStyle }: { onPress: () => void; buttonStyle?: StyleProp<ViewStyle> }) => (
  <>
    <Pressable style={StyleSheet.absoluteFill} onPress={onPress} accessibilityLabel="Vollbild" />
    <Pressable style={[styles.fsButton, buttonStyle]} onPress={onPress} hitSlop={8} accessibilityLabel="Vollbild">
      <Text style={styles.fsButtonText}>⛶</Text>
    </Pressable>
  </>
);

/** Your own camera, small, in the corner of the picture. */
export const SelfView = ({ stream, style }: { stream: unknown; style?: StyleProp<ViewStyle> }) =>
  stream ? (
    <View style={[styles.self, style]}>
      <RTCView streamURL={urlOf(stream)} objectFit="cover" mirror style={StyleSheet.absoluteFill} zOrder={1} />
    </View>
  ) : null;

/** Press and hold to talk; let go to stop. */
export const TalkButton = ({
  state,
  actions,
  style,
  children,
}: {
  state: ViewerState;
  actions: ViewerActions;
  style: (talking: boolean) => StyleProp<ViewStyle>;
  children: (talking: boolean) => ReactNode;
}) => (
  <Pressable
    disabled={!state.stationOnline}
    // Talking starts after the finger rests a moment, so a scroll that begins on the button
    // doesn't open the microphone and ring the chime at home.
    unstable_pressDelay={120}
    onPressIn={() => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      actions.talkStart();
    }}
    onPressOut={actions.talkStop}
    style={[style(state.talking), !state.stationOnline && styles.disabled]}
    accessibilityRole="button"
    accessibilityLabel="Gedrückt halten und mit Gypsy reden"
  >
    {children(state.talking)}
  </Pressable>
);

export const VoiceButtons = ({
  state,
  actions,
  style,
  render,
  onAdd,
  add,
}: {
  state: ViewerState;
  actions: ViewerActions;
  style?: StyleProp<ViewStyle>;
  render: (voice: Voice, index: number, playing: boolean) => ReactNode;
  onAdd: () => void;
  add: ReactNode;
}) => (
  <View style={[styles.wrap, style]}>
    {state.voices.map((voice, i) => (
      <Pressable
        key={voice.id}
        disabled={!state.stationOnline}
        style={!state.stationOnline && styles.disabled}
        onPress={() => {
          void Haptics.selectionAsync();
          actions.playVoice(voice.id);
        }}
      >
        {render(voice, i, state.playing?.voiceId === voice.id)}
      </Pressable>
    ))}
    <Pressable onPress={onAdd}>{add}</Pressable>
  </View>
);

const styles = StyleSheet.create({
  self: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: "24%",
    aspectRatio: 3 / 4,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "#000",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  disabled: { opacity: 0.5 },
  fsButton: {
    position: "absolute",
    left: 10,
    bottom: 10,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  fsButtonText: { color: "#fff", fontSize: 20 },
});
