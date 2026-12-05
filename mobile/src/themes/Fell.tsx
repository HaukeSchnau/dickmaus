/** Look C, Fell & Flecken: her white coat with tan patches, and her black nose as the talk button. */
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Line as SvgLine, Path } from "react-native-svg";

import {
  barometer,
  barometerWord,
  companyLine,
  hasPicture,
  moodLine,
  offlineLine,
} from "../../../src/core/Copy";
import { moodIcon, voiceIcon } from "../../../src/web/art/icons";
import { Gypsy } from "../ui/art";
import { Icon, IconText } from "../ui/Icon";
import { fell as c, fonts } from "../ui/look";
import { FullscreenTap, ReplayButton, SelfView, TalkButton, type ThemeProps, Video, VoiceButtons } from "../ui/parts";

/** The needle sweeps from -80° (calm) to +80° (chaos). */
const Gauge = ({ value }: { value: number }) => (
  <Svg viewBox="0 0 100 58" width={110} height={64}>
    <Path d="M8 52A42 42 0 0 1 92 52" fill="none" stroke={c.tanPale} strokeWidth={12} strokeLinecap="round" />
    <Path
      d="M8 52A42 42 0 0 1 92 52"
      fill="none"
      stroke={c.tan}
      strokeWidth={12}
      strokeLinecap="round"
      strokeDasharray={`${value * 132} 200`}
    />
    <G rotation={-80 + value * 160} origin="50, 52">
      <SvgLine x1={50} y1={52} x2={50} y2={18} stroke={c.ink} strokeWidth={4} strokeLinecap="round" />
    </G>
    <Circle cx={50} cy={52} r={6} fill={c.ink} />
  </Svg>
);

const Patch = ({ style }: { style: object }) => <View pointerEvents="none" style={[styles.patch, style]} />;

export const Fell = ({ state, actions, now, openSettings, openFullscreen, openReplay }: ThemeProps) => {
  const insets = useSafeAreaInsets();
  const live = hasPicture(state);
  const level = barometer(state.status);
  const company = companyLine(state);

  return (
    <View style={styles.page}>
      <Patch style={{ width: 170, height: 120, right: -90, top: -50 + insets.top }} />
      <Patch style={{ width: 120, height: 90, left: -80, top: "48%" }} />
      <Patch style={{ width: 190, height: 130, right: -110, bottom: -40 }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.head}>
          <Text style={styles.title}>Gypsy</Text>
          <Text style={styles.sub}>ist zu Hause.{"\n"}Ihr nicht.</Text>
          <Pressable style={styles.menu} onPress={() => openSettings("look")} accessibilityLabel="Einstellungen">
            <Icon name="bone" size={24} color={c.ink} />
          </Pressable>
        </View>

        <View style={styles.feed}>
          {live ? (
            <Video stream={state.stream} />
          ) : (
            <View style={styles.off}>
              <Gypsy width={150} prefix="fo" />
              <Text style={styles.offText}>{offlineLine(state, "fell")}</Text>
              {state.video === "failed" && (
                <Pressable style={styles.retry} onPress={actions.rewatch}>
                  <Text style={styles.retryText}>Nochmal</Text>
                </Pressable>
              )}
            </View>
          )}
          {live && <FullscreenTap onPress={openFullscreen} buttonStyle={{ top: 10, bottom: "auto", left: 12, borderRadius: 20 }} />}
            <ReplayButton onPress={openReplay} style={{ top: 10, bottom: "auto", left: 60, borderRadius: 20 }} />
          {live && (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>live</Text>
            </View>
          )}
          {live && (
            <Pressable style={styles.sound} onPress={() => actions.setListening(!state.listening)}>
              <IconText icon={state.listening ? "sound" : "soundOff"} color={c.ink} textStyle={styles.soundText}>
                {state.listening ? null : "Ton"}
              </IconText>
            </Pressable>
          )}
          <SelfView stream={state.selfView} />
        </View>

        <View style={styles.status}>
          <Icon name={state.status ? moodIcon[state.status.mood] : "paw"} size={30} color={c.tanDeep} />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusText}>{moodLine("fell", state.status, now)}</Text>
            {state.status?.dark && state.status.camera && <Text style={styles.statusSmall}>es ist dunkel bei ihr</Text>}
            {company && <Text style={styles.company}>{company}</Text>}
          </View>
        </View>

        <View style={styles.gauge}>
          <Gauge value={level} />
          <View style={{ flex: 1 }}>
            <Text style={styles.gaugeTitle}>Schabernack-o-Meter</Text>
            <Text style={styles.gaugeText}>{state.status ? barometerWord(level) : "wartet auf Gypsy"}</Text>
          </View>
        </View>

        <View style={styles.talkRow}>
          <TalkButton state={state} actions={actions} style={(talking) => [styles.nose, talking && styles.noseOn]}>
            {() => (
              <>
                <View style={styles.shine} />
                <View style={[styles.nostril, { left: 21, transform: [{ rotate: "-18deg" }] }]} />
                <View style={[styles.nostril, { right: 21, transform: [{ rotate: "18deg" }] }]} />
              </>
            )}
          </TalkButton>
          <View style={{ flex: 1 }}>
            {state.talking ? (
              <Text style={styles.talkTitle}>Sie hört dich!</Text>
            ) : (
              <>
                <Text style={styles.talkTitle}>Nase drücken zum Reden</Text>
                <Text style={styles.talkSmall}>loslassen zum Aufhören</Text>
              </>
            )}
          </View>
          <Pressable
            style={[styles.cam, state.camera && styles.camOn, !state.stationOnline && { opacity: 0.5 }]}
            disabled={!state.stationOnline}
            onPress={() => actions.setCamera(!state.camera)}
          >
            <Icon name={state.camera ? "camera" : "cameraOff"} size={20} color={state.camera ? c.page : c.ink} />
            <Text style={[styles.camText, state.camera && { color: c.page }]}>{state.camera ? "Gesicht an" : "Gesicht zeigen"}</Text>
          </Pressable>
        </View>
        {(state.talkError ?? state.cameraError) && <Text style={styles.error}>{state.talkError ?? state.cameraError}</Text>}

        <VoiceButtons
          state={state}
          actions={actions}
          onAdd={() => openSettings("voices")}
          add={
            <View style={[styles.chip, styles.add]}>
              <IconText icon="plus" size={16} color={c.ink} textStyle={styles.chipText}>
                Aufnehmen
              </IconText>
            </View>
          }
          render={(voice, _i, playing) => (
            <View style={[styles.chip, playing && { backgroundColor: c.tan }]}>
              <IconText icon={playing ? "sound" : voiceIcon(voice.emoji)} size={17} color={c.ink} textStyle={styles.chipText}>
                {voice.label}
              </IconText>
            </View>
          )}
        />
      </ScrollView>
    </View>
  );
};

const border = { borderWidth: 2.5, borderColor: c.ink };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page, overflow: "hidden" },
  patch: { position: "absolute", backgroundColor: c.tan, borderRadius: 999 },
  content: { paddingHorizontal: 14, gap: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontFamily: fonts.fredokaBold, fontSize: 46, color: c.ink },
  sub: { fontFamily: fonts.fredoka, fontSize: 14, lineHeight: 17, color: c.inkSoft },
  menu: { marginLeft: "auto", width: 48, height: 48, borderRadius: 24, ...border, backgroundColor: c.page, alignItems: "center", justifyContent: "center" },
  menuText: { fontSize: 22 },
  feed: { aspectRatio: 4 / 3, borderRadius: 34, borderBottomLeftRadius: 10, overflow: "hidden", borderWidth: 3.5, borderColor: c.ink, backgroundColor: c.tanPale },
  off: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", padding: 18, gap: 6 },
  offIcon: { fontSize: 44 },
  offText: { fontFamily: fonts.fredokaMedium, fontSize: 18, color: c.ink, textAlign: "center" },
  retry: { ...border, backgroundColor: "#fff", borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6 },
  retryText: { fontFamily: fonts.fredokaBold, color: c.ink },
  liveBadge: { position: "absolute", bottom: 10, left: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.page, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#e2463b" },
  liveText: { fontFamily: fonts.fredokaMedium, fontSize: 13, color: c.ink },
  sound: { position: "absolute", top: 10, right: 10, ...border, backgroundColor: c.page, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  soundText: { fontFamily: fonts.fredokaBold, fontSize: 15, color: c.ink },
  status: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", ...border, borderRadius: 18, padding: 12 },
  statusEmoji: { fontSize: 30 },
  statusText: { fontFamily: fonts.fredokaBold, fontSize: 16, color: c.ink },
  statusSmall: { fontFamily: fonts.fredoka, fontSize: 13, color: c.inkSoft },
  company: { fontFamily: fonts.fredokaMedium, fontSize: 14, color: c.tanDeep },
  gauge: { flexDirection: "row", alignItems: "center", gap: 12 },
  gaugeTitle: { fontFamily: fonts.fredokaBold, fontSize: 17, color: c.ink },
  gaugeText: { fontFamily: fonts.fredoka, fontSize: 15, color: c.inkSoft },
  talkRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  nose: {
    width: 104,
    height: 74,
    backgroundColor: c.ink,
    borderTopLeftRadius: 48,
    borderTopRightRadius: 48,
    borderBottomLeftRadius: 52,
    borderBottomRightRadius: 52,
    shadowColor: "#120c0e",
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  noseOn: { transform: [{ translateY: 5 }, { scale: 0.94 }], shadowOffset: { width: 0, height: 1 } },
  shine: { position: "absolute", left: 30, top: 10, width: 26, height: 12, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.18)" },
  nostril: { position: "absolute", top: 36, width: 22, height: 14, borderRadius: 11, backgroundColor: "#0d0809" },
  talkTitle: { fontFamily: fonts.fredokaBold, fontSize: 16, color: c.ink },
  talkSmall: { fontFamily: fonts.fredoka, fontSize: 13, color: c.inkSoft },
  cam: { ...border, backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 10, paddingVertical: 8, maxWidth: 104, alignItems: "center", gap: 3 },
  camOn: { backgroundColor: c.ink },
  camText: { fontFamily: fonts.fredokaBold, fontSize: 13, color: c.ink, textAlign: "center" },
  error: { fontFamily: fonts.fredokaBold, color: "#c0262d" },
  chip: { ...border, backgroundColor: c.tanPale, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 },
  add: { backgroundColor: "#fff", borderStyle: "dashed" },
  chipText: { fontFamily: fonts.fredokaMedium, fontSize: 15, color: c.ink },
});
