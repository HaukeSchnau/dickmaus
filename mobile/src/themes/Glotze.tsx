/** Look B, Gypsy-Glotze: an old wooden telly with teletext; voice buttons are the remote's colour keys. */
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { barometer, companyLine, hasPicture, moodLine, offlineLine } from "../../../src/core/Copy";
import { Icon, IconText } from "../ui/Icon";
import { fonts, glotze as c } from "../ui/look";
import { FullscreenTap, ReplayButton, SelfView, TalkButton, type ThemeProps, Video, VoiceButtons } from "../ui/parts";

const keys = [
  { bg: c.red, fg: "#fff" },
  { bg: c.green, fg: "#111" },
  { bg: c.yellow, fg: "#111" },
  { bg: c.blue, fg: "#fff" },
];
const testBars = ["#fff", c.yellow, c.cyan, c.green, c.pink, c.red, c.blue];
const two = (n: number) => String(n).padStart(2, "0");
const blocks = (value: number, width = 14) => {
  const full = Math.round(value * width);
  return "█".repeat(full) + "░".repeat(width - full);
};

/** Scan lines over the picture. */
const scanlines =
  '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><defs><pattern id="s" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="1" fill="rgba(0,0,0,0.18)"/></pattern></defs><rect width="100%" height="100%" fill="url(#s)"/></svg>';

const Knob = ({ on, label, onPress, disabled }: { on: boolean; label: string; onPress: () => void; disabled?: boolean }) => (
  <Pressable onPress={onPress} disabled={disabled} style={[styles.knobBox, disabled && { opacity: 0.5 }]}>
    <LinearGradient colors={[c.cream, "#8d7a62"]} start={{ x: 0.3, y: 0.2 }} end={{ x: 0.8, y: 1 }} style={[styles.knob, { transform: [{ rotate: on ? "120deg" : "0deg" }] }]}>
      <View style={styles.knobMark} />
    </LinearGradient>
    <Text style={[styles.knobLabel, on && styles.knobLabelOn]}>{label}</Text>
  </Pressable>
);

export const Glotze = ({ state, actions, now, openSettings, openFullscreen, openReplay }: ThemeProps) => {
  const insets = useSafeAreaInsets();
  const live = hasPicture(state);
  const level = barometer(state.status);
  const company = companyLine(state);
  const time = new Date(now);

  return (
    <LinearGradient colors={[c.bgTop, c.bgBottom]} style={styles.page}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.tt}>
          <Text style={[styles.ttText, { color: "#fff" }]}>P100</Text>
          <Text style={[styles.ttText, { color: c.yellow }]}>GYPSY-GLOTZE</Text>
          <Text style={[styles.ttText, { color: c.cyan }]}>
            {two(time.getHours())}:{two(time.getMinutes())}
          </Text>
        </View>
        <View style={styles.dbl}>
          <Text style={styles.dblText}>
            DICKMAUS <Text style={{ color: c.pink }}>TV</Text>
          </Text>
        </View>

        <LinearGradient colors={[c.woodLight, c.woodDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tv}>
          <View style={styles.screen}>
            {live ? (
              <Video stream={state.stream} />
            ) : (
              <View style={StyleSheet.absoluteFill}>
                <View style={styles.bars}>
                  {testBars.map((bg) => (
                    <View key={bg} style={{ flex: 1, backgroundColor: bg }} />
                  ))}
                </View>
                <Text style={styles.testText}>{offlineLine(state, "glotze")}</Text>
                {state.video === "failed" && (
                  <Pressable style={styles.retune} onPress={actions.rewatch}>
                    <Text style={styles.retuneText}>NEU EINSTELLEN</Text>
                  </Pressable>
                )}
              </View>
            )}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <SvgXml xml={scanlines} width="100%" height="100%" />
            </View>
            {live && <FullscreenTap onPress={openFullscreen} buttonStyle={{ left: 14, borderRadius: 6 }} />}
            <ReplayButton onPress={openReplay} style={{ left: 62, borderRadius: 6 }} />
            <Text style={styles.channel}>{live ? "KANAL 1" : "KANAL –"}</Text>
            <SelfView stream={state.selfView} />
          </View>
          <View style={styles.knobs}>
            <Knob on={state.listening} label="TON" onPress={() => actions.setListening(!state.listening)} />
            <Knob on={state.camera} label="KAMERA" disabled={!state.stationOnline} onPress={() => actions.setCamera(!state.camera)} />
            <Pressable style={styles.grill} onPress={() => openSettings("look")}>
              {[0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={styles.grillLine} />
              ))}
              <Text style={styles.knobLabel}>MENÜ</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <View style={styles.ticker}>
          <Text style={styles.tickerText}>
            <Text style={{ color: "#fff" }}>150</Text> ARSCHKRAM-WETTER
          </Text>
          <Text style={[styles.tickerText, { color: level > 0.6 ? c.red : level > 0.3 ? c.yellow : c.green }]}>
            {blocks(level)} <Text style={{ color: c.green }}>{Math.round(level * 100)}%</Text>
          </Text>
          <Text style={[styles.tickerText, { color: c.yellow }]}>{moodLine("glotze", state.status, now)}</Text>
          {state.status?.dark && state.status.camera && (
            <Text style={[styles.tickerText, { color: c.blue }]}>NACHTPROGRAMM: ES IST DUNKEL</Text>
          )}
          {company && <Text style={[styles.tickerText, { color: c.pink }]}>{company.toUpperCase()}</Text>}
        </View>

        <TalkButton state={state} actions={actions} style={(talking) => [styles.talk, talking && styles.talkOn]}>
          {(talking) => (
            <LinearGradient colors={talking ? [c.red, "#a81e1e"] : [c.orange, c.orangeDeep]} style={styles.talkInner}>
              {talking ? (
                <View style={styles.onAir}>
                  <View style={styles.onAirDot} />
                  <Text style={[styles.talkText, { color: "#fff" }]}>AUF SENDUNG</Text>
                </View>
              ) : (
                <IconText icon="mic" size={28} color="#2a1408" textStyle={styles.talkText}>
                  SPRECHEN
                </IconText>
              )}
              {!talking && <Text style={styles.talkSmall}>GEDRUECKT HALTEN</Text>}
            </LinearGradient>
          )}
        </TalkButton>
        {(state.talkError ?? state.cameraError) && (
          <Text style={styles.error}>{(state.talkError ?? state.cameraError)!.toUpperCase()}</Text>
        )}

        <VoiceButtons
          state={state}
          actions={actions}
          style={styles.fast}
          onAdd={() => openSettings("voices")}
          add={
            <View style={styles.add}>
              <Text style={styles.addText}>+ NEUE TASTE</Text>
            </View>
          }
          render={(voice, i, playing) => {
            const k = keys[i % 4]!;
            return (
              <View style={[styles.key, { backgroundColor: k.bg }, playing && styles.keyOn]}>
                <View style={styles.keyRow}>
                  {playing && <Icon name="sound" size={18} color={k.fg} />}
                  <Text style={[styles.keyText, { color: k.fg }]} numberOfLines={2}>
                    {voice.label}
                  </Text>
                </View>
              </View>
            );
          }}
        />
        <Text style={styles.foot}>Sendeschluss, wenn ihr heimkommt</Text>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 14, gap: 10 },
  tt: { backgroundColor: "#000", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 4 },
  ttText: { fontFamily: fonts.vt, fontSize: 21 },
  dbl: { backgroundColor: "#000", marginTop: -10, paddingBottom: 6, alignItems: "center" },
  dblText: { fontFamily: fonts.vt, fontSize: 50, lineHeight: 50, color: c.yellow, letterSpacing: 2, transform: [{ scaleY: 1.15 }] },
  tv: { flexDirection: "row", gap: 10, borderRadius: 22, padding: 12, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  screen: { flex: 1, aspectRatio: 4 / 3, borderRadius: 30, overflow: "hidden", borderWidth: 6, borderColor: "#2a2a2a", backgroundColor: "#111" },
  bars: { flex: 1, flexDirection: "row" },
  testText: { fontFamily: fonts.vt, fontSize: 20, color: "#fff", backgroundColor: "#000", textAlign: "center", paddingVertical: 6, paddingHorizontal: 6 },
  retune: { position: "absolute", top: "35%", alignSelf: "center", backgroundColor: "#000", borderWidth: 2, borderColor: c.yellow, paddingHorizontal: 10, paddingVertical: 2 },
  retuneText: { fontFamily: fonts.vt, fontSize: 22, color: c.yellow },
  channel: { position: "absolute", top: 8, right: 14, fontFamily: fonts.vt, fontSize: 22, color: c.green, textShadowColor: c.green, textShadowRadius: 6 },
  knobs: { width: 58, alignItems: "center", gap: 10, paddingTop: 2 },
  knobBox: { alignItems: "center", gap: 2 },
  knob: { width: 42, height: 42, borderRadius: 21, alignItems: "center" },
  knobMark: { width: 4, height: 12, borderRadius: 2, backgroundColor: c.bgBottom, marginTop: 4 },
  knobLabel: { fontFamily: fonts.vt, fontSize: 16, color: c.cream, letterSpacing: 1 },
  knobLabelOn: { color: c.green, textShadowColor: c.green, textShadowRadius: 6 },
  grill: { flex: 1, minHeight: 44, width: 42, justifyContent: "flex-end", alignItems: "center", gap: 3 },
  grillLine: { width: 40, height: 3, backgroundColor: "#2a1a10", borderRadius: 1 },
  ticker: { backgroundColor: "#000", paddingHorizontal: 10, paddingVertical: 8, gap: 1 },
  tickerText: { fontFamily: fonts.vt, fontSize: 22, color: c.cyan },
  onAir: { flexDirection: "row", alignItems: "center", gap: 10 },
  onAirDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: c.yellow },
  keyRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  talk: { borderRadius: 14, backgroundColor: "#8a3a0d", paddingBottom: 6 },
  talkOn: { paddingBottom: 1, marginTop: 5 },
  talkInner: { borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  talkText: { fontFamily: fonts.vt, fontSize: 32, color: "#2a1408", letterSpacing: 1 },
  talkSmall: { fontFamily: fonts.vt, fontSize: 17, color: "#2a1408", opacity: 0.75 },
  error: { fontFamily: fonts.vt, fontSize: 20, color: c.red, backgroundColor: "#000", paddingHorizontal: 8, paddingVertical: 4 },
  fast: { display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 8 },
  key: { minWidth: 150, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 10, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 0, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  keyOn: { borderWidth: 3, borderColor: "#fff", transform: [{ translateY: 3 }] },
  keyText: { fontFamily: fonts.vt, fontSize: 23, textAlign: "center" },
  add: { minWidth: 150, borderRadius: 9, borderWidth: 2, borderStyle: "dashed", borderColor: "#8a6a4a", paddingVertical: 8, alignItems: "center" },
  addText: { fontFamily: fonts.vt, fontSize: 22, color: c.tan },
  foot: { fontFamily: fonts.vt, fontSize: 19, color: c.tan, textAlign: "center", marginTop: 16 },
});
