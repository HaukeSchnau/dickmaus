/**
 * Rückblick on the phone: the recordings of the last days on a timeline coloured by how lively
 * each moment was. Drag or tap the timeline, skip ±10 s, jump to the next lively moment, watch it
 * fullscreen, or go back to live. The timeline holds only footage: hours with the lid closed are
 * squeezed out and marked by a dashed line. The timeline logic is the web app's (src/core/Replay.ts).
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
  defaultRange,
  emptyReplay,
  fetchReplay,
  gapsOf,
  heat,
  levels,
  nextLively,
  pieceAt,
  placeOf,
  rangeOptions,
  recentMs,
  recordingUrl,
  type ReplayData,
  replayNote,
  shownRange,
  timeAt,
  timeline,
} from "../../../src/core/Replay";
import { headersFor, type Login, origin } from "../Login";
import { Icon, IconText } from "./Icon";
import { fonts } from "./look";

const accents: Record<ThemeId, string> = { snabbel: "#E8408A", glotze: "#ff9f4a", fell: "#D8975A" };
const families: Record<ThemeId, string> = { snabbel: fonts.jostMedium, glotze: fonts.vt, fell: fonts.fredokaMedium };
const sliceCount = 90;
/** While dragging, load another piece at most this often; the clock and marker follow at once. */
const scrubEveryMs = 250;

export const Replay = ({ login, theme, onClose }: { login: Login; theme: ThemeId; onClose: () => void }) => {
  const insets = useSafeAreaInsets();
  const accent = accents[theme];
  const font = { fontFamily: families[theme] };
  const view = useRef<VideoView>(null);
  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.25;
  });
  const [data, setData] = useState<ReplayData>(emptyReplay);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [range, setRange] = useState<number>(defaultRange);
  const [pos, setPos] = useState<number | null>(null);
  /** Whether you want it playing; loading a piece or dragging pauses it only for a moment. */
  const [playing, setPlaying] = useState(true);
  const wantPlaying = useRef(true);
  const scrubbing = useRef(false);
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

  /** Show the moment `t`, or the nearest recorded one: load its piece if needed and seek in it. */
  const seek = useCallback(
    (t: number) => {
      const hit = pieceAt(recordings.current, t);
      if (!hit) return;
      const { piece, at } = hit;
      const offset = (at - piece.start) / 1000;
      setPos(at);
      if (segment.current?.start !== piece.start) load(piece, offset);
      else if (pendingSeek.current !== null) pendingSeek.current = offset;
      else player.currentTime = offset;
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
        if (wantPlaying.current && !scrubbing.current) player.play();
      }),
      player.addListener("timeUpdate", ({ currentTime }) => {
        if (segment.current && !scrubbing.current && pendingSeek.current === null)
          setPos(segment.current.start + currentTime * 1000);
      }),
      player.addListener("playToEnd", () => {
        const s = segment.current;
        const next = s ? after(recordings.current, s) : null;
        if (next) {
          setPos(next.start);
          load(next, 0);
        } else {
          wantPlaying.current = false;
          setPlaying(false);
        }
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player, load]);

  const togglePlay = () => {
    wantPlaying.current = !wantPlaying.current;
    setPlaying(wantPlaying.current);
    if (wantPlaying.current) player.play();
    else player.pause();
  };

  const tl = useMemo(() => timeline(data.recordings, range), [data.recordings, range]);
  const heats = useMemo(() => levels(data.activity, tl, sliceCount), [data.activity, tl]);
  const gaps = gapsOf(tl);
  const footage = useMemo(() => timeline(data.recordings, Infinity).total, [data.recordings]);
  const options = rangeOptions(footage);
  const selected = shownRange(range, footage);
  const first = tl.stretches[0]?.start ?? null;
  const last = tl.stretches.at(-1)?.end ?? null;
  const recent = last !== null && now - last < recentMs;
  const note = replayNote(last, recent, gaps.length > 0, now);

  // Dragging measures the finger from the bar's left edge in screen coordinates. A move event's
  // locationX is relative to whatever view is under the finger, which made the marker jump.
  const barLeft = useRef(0);
  const barWidth = useRef(1);
  const lastLoad = useRef(0);
  const scrubRef = useRef((_pageX: number, _final: boolean) => {});
  scrubRef.current = (pageX, final) => {
    const t = timeAt(tl, (pageX - barLeft.current) / barWidth.current);
    const hit = t === null ? null : pieceAt(recordings.current, t);
    if (!hit) return;
    setPos(hit.at);
    const sameReady = segment.current?.start === hit.piece.start && pendingSeek.current === null;
    if (final || sameReady || Date.now() - lastLoad.current > scrubEveryMs) {
      lastLoad.current = Date.now();
      seek(hit.at);
    }
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          // At the first touch the bar itself is the target (its parts ignore touches).
          barLeft.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
          scrubbing.current = true;
          player.pause();
          scrubRef.current(e.nativeEvent.pageX, false);
        },
        onPanResponderMove: (e) => scrubRef.current(e.nativeEvent.pageX, false),
        onPanResponderRelease: (e) => {
          scrubRef.current(e.nativeEvent.pageX, true);
          scrubbing.current = false;
          if (wantPlaying.current && pendingSeek.current === null) player.play();
        },
        onPanResponderTerminate: () => {
          scrubbing.current = false;
          if (wantPlaying.current && pendingSeek.current === null) player.play();
        },
      }),
    [player],
  );
  const place = pos !== null ? placeOf(tl, pos) : null;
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
        {pos !== null ? (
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
        <Pressable style={styles.btn} onPress={() => pos !== null && seek(pos - 10_000)} accessibilityLabel="10 Sekunden zurück">
          <IconText icon="back" size={18} color="#fff" textStyle={[styles.btnText, font]}>
            10 s
          </IconText>
        </Pressable>
        <Pressable style={[styles.btn, styles.play, { backgroundColor: accent }]} onPress={togglePlay}>
          <Icon name={playing ? "pause" : "play"} size={22} />
        </Pressable>
        <Pressable style={styles.btn} onPress={() => pos !== null && seek(pos + 10_000)} accessibilityLabel="10 Sekunden vor">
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

      <View
        style={styles.bar}
        hitSlop={{ top: 14, bottom: 14 }}
        onLayout={(e) => (barWidth.current = Math.max(1, e.nativeEvent.layout.width))}
        accessibilityLabel="Zeitstrahl"
        {...pan.panHandlers}
      >
        {heats.map((level, i) => (
          <View key={i} pointerEvents="none" style={[styles.slice, { backgroundColor: heat(level, true) ?? "#2a2026" }]} />
        ))}
        {gaps.map((g) => (
          <View key={g} pointerEvents="none" style={[styles.gap, { left: `${g * 100}%` }]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={styles.gapDash} />
            ))}
          </View>
        ))}
        {pos !== null && (
          <View pointerEvents="none" style={[styles.marker, { left: `${(place ?? 0) * 100}%` }, place === null && styles.markerOff]} />
        )}
      </View>
      {first !== null && last !== null && (
        <View style={styles.axis}>
          <Text style={[styles.axisText, font]}>{clockText(first, now, false)}</Text>
          <Text style={[styles.axisText, font]}>{recent ? "jetzt" : clockText(last, now, false)}</Text>
        </View>
      )}
      {note && <Text style={[styles.note, font]}>{note}</Text>}
      <View style={styles.ranges}>
        {options.map((r) => (
          <Pressable key={r.label} onPress={() => setRange(r.ms)} style={[styles.range, r.ms === selected && { backgroundColor: accent }]}>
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
  markerOff: { opacity: 0.45 },
  gap: { position: "absolute", top: 0, bottom: 0, width: 4, marginLeft: -2, justifyContent: "space-between", paddingVertical: 2 },
  gapDash: { height: 5, backgroundColor: "#140c12", borderRadius: 1 },
  note: { color: "#fff", opacity: 0.75, fontSize: 12, textAlign: "center" },
  axis: { flexDirection: "row", justifyContent: "space-between" },
  axisText: { color: "#fff", opacity: 0.7, fontSize: 12 },
  ranges: { flexDirection: "row", gap: 6, justifyContent: "center", flexWrap: "wrap" },
  range: { ...glass, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  rangeText: { color: "#fff", fontSize: 13 },
});
