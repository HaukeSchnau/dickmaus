/** Look A, Snabbel-Sender: blush, lilac, plum and leopard, like the Advent calendar. */
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  barometer,
  barometerWord,
  companyLine,
  hasPicture,
  moodLine,
  offlineLine,
} from "../../../src/core/Copy";
import { moodIcon, voiceIcon } from "../../../src/web/art/icons";
import { Leopard, PettableGypsy } from "../ui/art";
import { Icon, IconText } from "../ui/Icon";
import { fonts, snabbel as c } from "../ui/look";
import { FullscreenTap, ReplayButton, SelfView, TalkButton, type ThemeProps, Video, VoiceButtons } from "../ui/parts";

export const Snabbel = ({ state, actions, now, openSettings, openFullscreen, openReplay }: ThemeProps) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const live = hasPicture(state);
  const level = barometer(state.status);
  const company = companyLine(state);
  const skirt = 96 + insets.bottom;

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, minHeight: "100%" }]}>
        <View style={styles.head}>
          <View>
            <Text style={styles.title}>Dickmaus TV</Text>
            <Text style={styles.sub}>live aus dem Wohnzimmer</Text>
          </View>
          <Pressable style={styles.gear} onPress={() => openSettings("look")} accessibilityLabel="Einstellungen">
            <Icon name="bow" size={26} color={c.flamingo} />
          </Pressable>
        </View>

        <View style={styles.polaroid}>
          <View style={styles.photo}>
            {live ? (
              <Video stream={state.stream} />
            ) : (
              <View style={styles.off}>
                <Icon name="tv" size={44} color={c.flamingoDeep} />
                <Text style={styles.offText}>{offlineLine(state, "snabbel")}</Text>
                {state.video === "failed" && (
                  <Pressable style={styles.retry} onPress={actions.rewatch}>
                    <Text style={styles.retryText}>Nochmal versuchen</Text>
                  </Pressable>
                )}
              </View>
            )}
            {live && <FullscreenTap onPress={openFullscreen} />}
            <ReplayButton onPress={openReplay} />
            {live && (
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
            {live && (
              <Pressable style={styles.sound} onPress={() => actions.setListening(!state.listening)}>
                <IconText icon={state.listening ? "sound" : "soundOff"} color={c.plum} textStyle={styles.soundText}>
                  {state.listening ? null : "Ton an"}
                </IconText>
              </Pressable>
            )}
            <SelfView stream={state.selfView} />
          </View>
          <IconText
            icon={state.status ? moodIcon[state.status.mood] : "paw"}
            size={22}
            color={c.flamingoDeep}
            style={styles.captionRow}
            textStyle={styles.caption}
          >
            {moodLine("snabbel", state.status, now)}
            {state.status?.dark && state.status.camera ? " · ganz schön dunkel" : ""}
          </IconText>
        </View>

        {company && <Text style={styles.company}>{company}</Text>}

        <View style={styles.baro}>
          <View style={styles.baroLabels}>
            <Text style={styles.baroSmall}>brav</Text>
            <Text style={styles.baroTitle}>Arschkram-Barometer</Text>
            <Text style={styles.baroSmall}>Alarm</Text>
          </View>
          <View style={styles.bar} onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
            <View style={[styles.barFill, { width: Math.max(10, level * barWidth) }]}>
              {barWidth > 0 && <Leopard width={barWidth} height={14} tile={30} />}
            </View>
          </View>
          <Text style={styles.baroWord}>{state.status ? barometerWord(level) : "noch keine Messung"}</Text>
        </View>

        <View style={styles.controls}>
          <TalkButton state={state} actions={actions} style={(talking) => [styles.talk, talking && styles.talkOn]}>
            {(talking) => (
              <LinearGradient
                colors={talking ? [c.flamingo, c.flamingoDeep] : [c.rose, c.flamingo]}
                style={styles.talkInner}
              >
                <IconText icon="mic" size={22} color="#fff" textStyle={styles.talkText}>
                  {talking ? "Sie hört dich …" : "Gedrückt halten & reden"}
                </IconText>
              </LinearGradient>
            )}
          </TalkButton>
          <Pressable
            style={[styles.cam, state.camera && styles.camOn, !state.stationOnline && { opacity: 0.5 }]}
            disabled={!state.stationOnline}
            onPress={() => actions.setCamera(!state.camera)}
            accessibilityLabel={state.camera ? "Kamera aus" : "Kamera an"}
          >
            <Icon name={state.camera ? "camera" : "cameraOff"} size={24} color={state.camera ? "#fff" : c.plum} />
            <Text style={[styles.camText, state.camera && { color: "#fff" }]}>{state.camera ? "an" : "aus"}</Text>
          </Pressable>
        </View>
        {(state.talkError ?? state.cameraError) && <Text style={styles.error}>{state.talkError ?? state.cameraError}</Text>}

        <VoiceButtons
          state={state}
          actions={actions}
          onAdd={() => openSettings("voices")}
          add={
            <View style={[styles.chip, styles.add]}>
              <IconText icon="plus" size={16} color={c.plumSoft} textStyle={styles.addText}>
                Neuer Knopf
              </IconText>
            </View>
          }
          render={(voice, _i, playing) => (
            <View style={[styles.chip, playing && styles.chipOn]}>
              <IconText
                icon={playing ? "sound" : voiceIcon(voice.emoji)}
                size={17}
                color={playing ? "#fff" : c.plum}
                textStyle={styles.chipText}
              >
                {voice.label} <Text style={styles.chipBy}>{voice.by}</Text>
              </IconText>
            </View>
          )}
        />
        <View style={{ height: skirt + 40 }} />
      </ScrollView>

      <View style={[styles.skirt, { height: skirt }]} pointerEvents="box-none">
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Leopard width={width} height={skirt} />
        </View>
        <PettableGypsy width={190} style={styles.gypsy} />
      </View>
    </View>
  );
};

const shadow = { shadowColor: c.plum, shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 4 };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  content: { paddingHorizontal: 14, gap: 12 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  title: { fontFamily: fonts.yesteryear, fontSize: 46, lineHeight: 54, color: c.flamingoDeep },
  sub: { fontFamily: fonts.caveat, fontSize: 20, color: c.plumSoft, marginTop: -4, marginLeft: 4 },
  gear: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.snow, alignItems: "center", justifyContent: "center", ...shadow },
  gearText: { fontSize: 22 },
  polaroid: { backgroundColor: "#fff", padding: 10, paddingBottom: 0, borderRadius: 4, transform: [{ rotate: "-1.2deg" }], ...shadow },
  photo: { aspectRatio: 4 / 3, backgroundColor: "#2a1824", borderRadius: 2, overflow: "hidden" },
  off: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.blush, alignItems: "center", justifyContent: "center", padding: 16, gap: 6 },
  offIcon: { fontSize: 40 },
  offText: { fontFamily: fonts.caveat, fontSize: 22, color: c.plum, textAlign: "center" },
  retry: { backgroundColor: c.flamingo, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  retryText: { fontFamily: fonts.jostBold, color: "#fff" },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#fff" },
  captionRow: { paddingVertical: 8 },
  liveBadge: { position: "absolute", top: 10, left: 10, backgroundColor: c.flamingo, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 5 },
  liveText: { fontFamily: fonts.jostBold, fontSize: 11, letterSpacing: 1, color: "#fff" },
  sound: { position: "absolute", top: 8, right: 8, backgroundColor: "rgba(255,248,251,0.92)", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 6 },
  soundText: { fontFamily: fonts.jostBold, fontSize: 14, color: c.plum },
  caption: { fontFamily: fonts.caveatBold, fontSize: 23, color: c.plum, textAlign: "center" },
  company: { fontFamily: fonts.caveat, fontSize: 19, color: c.flamingoDeep, textAlign: "center", marginTop: -4 },
  baro: { backgroundColor: c.snow, borderRadius: 16, padding: 12, gap: 6 },
  baroLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  baroSmall: { fontFamily: fonts.jost, fontSize: 12, color: c.plumSoft },
  baroTitle: { fontFamily: fonts.jostBold, fontSize: 13, color: c.plum },
  bar: { height: 14, borderRadius: 7, backgroundColor: c.lilacPale, overflow: "hidden" },
  barFill: { height: 14, borderRadius: 7, overflow: "hidden" },
  baroWord: { fontFamily: fonts.caveat, fontSize: 18, color: c.plumSoft, textAlign: "center" },
  controls: { flexDirection: "row", gap: 10 },
  talk: { flex: 1, borderRadius: 99, backgroundColor: c.flamingoDeep, paddingBottom: 4 },
  talkOn: { paddingBottom: 1, marginTop: 3 },
  talkInner: { borderRadius: 99, paddingVertical: 18, paddingHorizontal: 12, alignItems: "center" },
  talkText: { fontFamily: fonts.jostBold, fontSize: 17, color: "#fff" },
  cam: { width: 66, borderRadius: 22, backgroundColor: c.snow, alignItems: "center", justifyContent: "center", ...shadow },
  camOn: { backgroundColor: c.lilac },
  camIcon: { fontSize: 22 },
  camText: { fontFamily: fonts.jostBold, fontSize: 11, color: c.plumSoft },
  error: { fontFamily: fonts.jostBold, color: c.flamingoDeep, textAlign: "center" },
  chip: { backgroundColor: c.blush, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 10 },
  chipOn: { backgroundColor: c.flamingo },
  chipText: { fontFamily: fonts.jostMedium, fontSize: 15, color: c.plum },
  chipBy: { fontSize: 11, color: c.plumSoft },
  add: { backgroundColor: "transparent", borderWidth: 2, borderStyle: "dashed", borderColor: c.lilacSoft },
  addText: { fontFamily: fonts.jostMedium, fontSize: 15, color: c.plumSoft },
  skirt: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 4, borderTopColor: c.flamingo },
  gypsy: { position: "absolute", alignSelf: "center", bottom: 30, left: 0, right: 0, alignItems: "center" },
});
