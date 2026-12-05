/**
 * Rückblick on the phone: the recordings of the last days on a timeline coloured by how lively
 * each moment was. Drag or tap the timeline, skip ±10 s, jump to the next lively moment, watch it
 * fullscreen, or go back to live. The timeline logic is the web app's (../src/core/Replay.ts).
 */
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ThemeId } from "../../../src/core/Copy";
import type { Recording } from "../../../src/core/Protocol";
import {
  after,
  clockText,
  emptyReplay,
  fetchReplay,
  heat,
  locate,
  nextLively,
  ranges,
  recordingUrl,
  type ReplayData,
  slices,
} from "../../../src/core/Replay";
import { headersFor, type Login, origin } from "../Login";
import { Icon, IconText } from "./Icon";
import { fonts } from "./look";

const accents: Record<ThemeId, string> = { snabbel: "#E8408A", glotze: "#ff9f4a", fell: "#D8975A" };
const families: Record<ThemeId, string> = { snabbel: fonts.jostMedium, glotze: fonts.vt, fell: fonts.fredokaMedium };
const sliceCount = 90;

export const Replay = ({ login, theme, onClose }: { login: Login; theme: ThemeId; onClose: () => void }) => {
  const insets = useSafeAreaInsets();
  const accent = accents[theme];
  const font = { fontFamily: families[theme] };
  const view = useRef<VideoView>(null);
  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.5;
  });
  const [data, setData] = useState<ReplayData>(emptyReplay);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [range, setRange] = useState<number>(ranges[1].ms);
  const [pos, setPos] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const segment = useRef<Recording | null>(null);
  const pendingSeek = useRef<number | null>(null);
  const recordings = useRef<ReadonlyArray<Recording>>([]);
  const started = useRef(false);

  const load = useCallback(
    (s: Recording, offsetSec: number) => {
      pendingSeek.current = offsetSec;
      segment.current = s;
      player.replace({ uri: recordingUrl(origin, s.start, login.token) });
    },
    [player, login.token],
  );

  /** Show the moment `t`: load its piece if needed and seek in it. */
  const seek = useCallback(
    (t: number) => {
      const s = locate(recordings.current, t);
      if (!s) return;
      const at = Math.max(t, s.start);
      setPos(at);
      if (segment.current?.start === s.start && player.status === "readyToPlay") player.currentTime = (at - s.start) / 1000;
      else load(s, (at - s.start) / 1000);
    },
    [load, player],
  );

  const refresh = useCallback(() => {
    fetchReplay(origin, { headers: headersFor(login) })
      .then((d) => {
        recordings.current = d.recordings;
        setData(d);
        setNow(Date.now());
        setLoaded(true);
        const last = d.recordings.at(-1);
        if (!started.current && last) {
          started.current = true;
          const at = Math.max(last.start, last.start + last.duration - 20_000);
          setPos(at);
          load(last, (at - last.start) / 1000);
        }
      })
      .catch(() => setLoaded(true));
  }, [login, load]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const subs = [
      player.addListener("statusChange", ({ status }) => {
        if (status !== "readyToPlay" || pendingSeek.current === null) return;
        player.currentTime = pendingSeek.current;
        pendingSeek.current = null;
        if (playing) player.play();
      }),
      player.addListener("timeUpdate", ({ currentTime }) => {
        if (segment.current) setPos(segment.current.start + currentTime * 1000);
      }),
      player.addListener("playToEnd", () => {
        const s = segment.current;
        const next = s ? after(recordings.current, s) : null;
        if (next) {
          setPos(next.start);
          load(next, 0);
        } else setPlaying(false);
      }),
      player.addListener("playingChange", ({ isPlaying }) => setPlaying(isPlaying)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player, load, playing]);

  const togglePlay = () => {
    if (player.playing) player.pause();
    else player.play();
  };

  const from = now - range;
  const parts = useMemo(() => slices(data, from, now, sliceCount), [data, from, now]);
  const barWidth = useRef(1);
  const timeAt = (x: number) => from + Math.min(1, Math.max(0, x / barWidth.current)) * range;
  const timeAtRef = useRef(timeAt);
  timeAtRef.current = timeAt;
  const seekRef = useRef(seek);
  seekRef.current = seek;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => seekRef.current(timeAtRef.current(e.nativeEvent.locationX)),
        onPanResponderMove: (e) => seekRef.current(timeAtRef.current(e.nativeEvent.locationX)),
      }),
    [],
  );
  const marker = pos !== null ? ((pos - from) / range) * 100 : null;
  const lively = pos !== null ? nextLively(data.activity, pos) : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10 }]}>
      <View style={styles.top}>
        <Pressable style={styles.btn} onPress={onClose} accessibilityLabel="Zurück">
          <Icon name="close" size={22} />
        </Pressable>
        <IconText icon="history" size={20} color="#fff" style={{ flex: 1 }} textStyle={[styles.title, font]}>
          Rückblick
        </IconText>
        <Pressable style={[styles.btn, styles.live]} onPress={onClose}>
          <View style={styles.liveRow}>
            <View style={styles.liveDot} />
            <Text style={[styles.btnText, font]}>LIVE</Text>
          </View>
        </Pressable>
      </View>

      <View style={styles.picture}>
        {segment.current || pos !== null ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={togglePlay}>
            <VideoView ref={view} player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} fullscreenOptions={{ enable: true, orientation: "landscape" }} />
          </Pressable>
        ) : (
          <Text style={[styles.empty, font]}>
            {loaded ? "Noch keine Aufnahmen. Die Station nimmt auf, sobald der Laptop aufgeklappt ist." : "Lade Aufnahmen …"}
          </Text>
        )}
        {pos !== null && (
          <View style={styles.clock}>
            <Text style={[styles.clockText, font]}>{clockText(pos, now)}</Text>
          </View>
        )}
        {pos !== null && (
          <Pressable style={styles.full} onPress={() => void view.current?.enterFullscreen()} accessibilityLabel="Vollbild">
            <Icon name="expand" size={20} />
          </Pressable>
        )}
      </View>

      <View style={styles.controls}>
        <Pressable style={styles.btn} onPress={() => pos !== null && seek(pos - 10_000)}>
          <IconText icon="back" size={18} color="#fff" textStyle={[styles.btnText, font]}>
            10 s
          </IconText>
        </Pressable>
        <Pressable style={[styles.btn, styles.play, { backgroundColor: accent }]} onPress={togglePlay}>
          <Icon name={playing ? "pause" : "play"} size={22} />
        </Pressable>
        <Pressable style={styles.btn} onPress={() => pos !== null && seek(pos + 10_000)}>
          <View style={styles.liveRow}>
            <Text style={[styles.btnText, font]}>10 s</Text>
            <Icon name="forward" size={18} />
          </View>
        </Pressable>
      </View>
      <Pressable
        style={[styles.btn, styles.lively, lively === null && styles.disabled]}
        disabled={lively === null}
        onPress={() => lively !== null && seek(lively)}
      >
        <IconText icon="bolt" size={18} color="#fff" textStyle={[styles.btnText, font]}>
          nächster Arschkram
        </IconText>
      </Pressable>

      <View style={styles.bar} onLayout={(e) => (barWidth.current = e.nativeEvent.layout.width)} {...pan.panHandlers}>
        {parts.map((p, i) => (
          <View key={i} pointerEvents="none" style={[styles.slice, { backgroundColor: heat(p.level, p.recorded) ?? "#2a2026" }]} />
        ))}
        {marker !== null && marker >= 0 && marker <= 100 && <View pointerEvents="none" style={[styles.marker, { left: `${marker}%` }]} />}
      </View>
      <View style={styles.axis}>
        <Text style={[styles.axisText, font]}>{clockText(from, now, false)}</Text>
        <Text style={[styles.axisText, font]}>jetzt</Text>
      </View>
      <View style={styles.ranges}>
        {ranges.map((r) => (
          <Pressable key={r.ms} onPress={() => setRange(r.ms)} style={[styles.range, r.ms === range && { backgroundColor: accent }]}>
            <Text style={[styles.rangeText, font]}>{r.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const glass = { backgroundColor: "rgba(255,255,255,0.14)" };

const styles = StyleSheet.create({
  root: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, backgroundColor: "#140c12", paddingHorizontal: 12, gap: 10 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { color: "#fff", fontSize: 18, textAlign: "center" },
  liveRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" },
  btn: { ...glass, minWidth: 46, height: 46, borderRadius: 23, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontSize: 16 },
  live: { backgroundColor: "#E8403A" },
  picture: { flex: 1, minHeight: 180, borderRadius: 16, overflow: "hidden", backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  empty: { color: "#fff", opacity: 0.8, fontSize: 16, textAlign: "center", padding: 24 },
  clock: { position: "absolute", left: 10, top: 10, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 6 },
  clockText: { color: "#fff", fontSize: 14 },
  full: { position: "absolute", right: 10, top: 10, width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  controls: { flexDirection: "row", gap: 10, justifyContent: "center" },
  play: { minWidth: 70 },
  lively: { alignSelf: "center", backgroundColor: "rgba(232,64,58,0.25)" },
  disabled: { opacity: 0.4 },
  bar: { height: 46, borderRadius: 10, overflow: "hidden", flexDirection: "row", backgroundColor: "#2a2026" },
  slice: { flex: 1 },
  marker: { position: "absolute", top: 0, bottom: 0, width: 3, marginLeft: -1.5, backgroundColor: "#fff", borderRadius: 2 },
  axis: { flexDirection: "row", justifyContent: "space-between" },
  axisText: { color: "#fff", opacity: 0.7, fontSize: 12 },
  ranges: { flexDirection: "row", gap: 6, justifyContent: "center", flexWrap: "wrap" },
  range: { ...glass, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  rangeText: { color: "#fff", fontSize: 13 },
});
