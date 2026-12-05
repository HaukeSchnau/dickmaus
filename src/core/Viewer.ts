/**
 * Everything a phone does, without any UI: watch the station, talk through it, press voice
 * buttons. Themes only read `state` and call the actions. Uses the global RTCPeerConnection and
 * navigator.mediaDevices, which react-native-webrtc provides on phones too.
 */
import { Context, Effect, Layer, Stream, SubscriptionRef } from "effect";

import {
  defaultIceServers,
  type ServerMessage,
  type SignalData,
  type StationStatus,
  type Voice,
} from "./Protocol.ts";
import { type Link, Signal } from "./Signal.ts";

export type VideoState = "waiting" | "connecting" | "live" | "failed";

export interface ViewerState {
  readonly link: Link;
  readonly me: { readonly id: string; readonly name: string } | null;
  readonly stationOnline: boolean;
  readonly video: VideoState;
  readonly stream: MediaStream | null;
  readonly status: StationStatus | null;
  /** Whether the phone plays the sound from home. Browsers start muted until a tap. */
  readonly listening: boolean;
  readonly talking: boolean;
  readonly talkError: string | null;
  /** Whether your front camera shows on the MacBook screen. */
  readonly camera: boolean;
  readonly cameraError: string | null;
  /** Your own camera, for a small preview. */
  readonly selfView: MediaStream | null;
  /** Other people talking to Gypsy right now. */
  readonly talkers: ReadonlyArray<string>;
  /** Everyone watching, you included. */
  readonly watchers: ReadonlyArray<string>;
  readonly voices: ReadonlyArray<Voice>;
  readonly playing: { readonly voiceId: string; readonly by: string } | null;
}

export const initialViewerState: ViewerState = {
  link: "connecting",
  me: null,
  stationOnline: false,
  video: "waiting",
  stream: null,
  status: null,
  listening: false,
  talking: false,
  talkError: null,
  camera: false,
  cameraError: null,
  selfView: null,
  talkers: [],
  watchers: [],
  voices: [],
  playing: null,
};

export interface ViewerActions {
  readonly talkStart: () => void;
  readonly talkStop: () => void;
  readonly playVoice: (voiceId: string) => void;
  readonly setListening: (on: boolean) => void;
  /** Show your front camera on the MacBook screen, or stop. */
  readonly setCamera: (on: boolean) => void;
  /** Ask the station for a fresh picture, for a "Neu laden" button. */
  readonly rewatch: () => void;
}

export class Viewer extends Context.Service<
  Viewer,
  { readonly state: SubscriptionRef.SubscriptionRef<ViewerState>; readonly actions: ViewerActions }
>()("dickmaus/Viewer") {}

const micConstraints: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  video: false,
};

export const ViewerLive = Layer.effect(
  Viewer,
  Effect.gen(function* () {
    const signal = yield* Signal;
    const state = yield* SubscriptionRef.make<ViewerState>(initialViewerState);
    const update = (f: (s: ViewerState) => ViewerState) =>
      Effect.runSync(SubscriptionRef.update(state, f));
    const get = () => SubscriptionRef.getUnsafe(state);
    const send = (message: Parameters<typeof signal.send>[0]) =>
      Effect.runFork(signal.send(message));

    let iceServers = defaultIceServers;
    let pc: RTCPeerConnection | null = null;
    let stationId: string | null = null;
    let pendingCandidates: RTCIceCandidateInit[] = [];
    let mic: MediaStreamTrack | null = null;
    let cam: MediaStreamTrack | null = null;
    let micStopTimer: ReturnType<typeof setTimeout> | null = null;
    /** The sound and picture from home, while connected. */
    let remote: MediaStream | null = null;

    /**
     * Whether you hear home: only after "Ton an", and never while you talk. Set on the track itself,
     * because React Native plays incoming audio the moment it arrives; a muted <video> on the web
     * alone would not cover the native apps.
     */
    const hearing = () => get().listening && !get().talking;
    const applyHearing = () => {
      for (const track of remote?.getAudioTracks() ?? []) track.enabled = hearing();
    };
    let watchTimer: ReturnType<typeof setTimeout> | null = null;

    const senderFor = (kind: "audio" | "video") =>
      pc?.getTransceivers().find((t) => t.receiver.track?.kind === kind)?.sender ?? null;
    const talkSender = () => senderFor("audio");

    const closePeer = () => {
      pc?.close();
      pc = null;
      remote = null;
      pendingCandidates = [];
    };

    /** Ask for a stream, and ask again if no offer comes. */
    const watch = () => {
      if (watchTimer) clearTimeout(watchTimer);
      if (!get().stationOnline) return;
      update((s) => ({ ...s, video: s.video === "live" ? "live" : "connecting" }));
      send({ _tag: "watch" });
      watchTimer = setTimeout(() => {
        if (get().video !== "live") watch();
      }, 10_000);
    };

    const onOffer = async (from: string, sdp: RTCSessionDescriptionInit) => {
      closePeer();
      stationId = from;
      const peer = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[] });
      pc = peer;
      const stream = new MediaStream();
      remote = stream;
      peer.ontrack = (event) => {
        // Silent until you ask for sound, from the very first packet.
        if (event.track.kind === "audio") event.track.enabled = hearing();
        stream.addTrack(event.track);
        update((s) => ({ ...s, stream }));
      };
      peer.onicecandidate = (event) => {
        send({ _tag: "signal", to: from, data: { candidate: event.candidate?.toJSON() ?? null } });
      };
      peer.onconnectionstatechange = () => {
        if (pc !== peer) return;
        const c = peer.connectionState;
        if (c === "connected") {
          if (watchTimer) clearTimeout(watchTimer);
          update((s) => ({ ...s, video: "live" }));
        } else if (c === "failed") {
          update((s) => ({ ...s, video: "failed" }));
          setTimeout(watch, 2_000);
        }
      };
      await peer.setRemoteDescription(sdp);
      // Answer with a send slot for our voice, so talking later needs no renegotiation.
      // Same for video, so the camera can go on later.
      const audio = peer.getTransceivers().find((t) => t.receiver.track?.kind === "audio");
      const video = peer.getTransceivers().find((t) => t.receiver.track?.kind === "video");
      if (audio) audio.direction = "sendrecv";
      if (video) video.direction = "sendrecv";
      if (mic && get().talking) await audio?.sender.replaceTrack(mic);
      if (cam && get().camera) await video?.sender.replaceTrack(cam);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      send({
        _tag: "signal",
        to: from,
        data: { sdp: { type: answer.type, sdp: answer.sdp ?? "" } },
      });
      for (const candidate of pendingCandidates)
        await peer.addIceCandidate(candidate).catch(() => {});
      pendingCandidates = [];
    };

    const onSignal = (from: string, data: SignalData) => {
      if (data.sdp?.type === "offer") {
        onOffer(from, data.sdp as RTCSessionDescriptionInit).catch((error) => {
          console.error("offer failed", error);
          update((s) => ({ ...s, video: "failed" }));
        });
      } else if (data.candidate && from === stationId) {
        const candidate = data.candidate as RTCIceCandidateInit;
        if (pc?.remoteDescription) pc.addIceCandidate(candidate).catch(() => {});
        else pendingCandidates.push(candidate);
      }
    };

    const handle = (message: ServerMessage) => {
      switch (message._tag) {
        case "welcome":
          iceServers = message.iceServers.length > 0 ? message.iceServers : defaultIceServers;
          update((s) => ({ ...s, me: { id: message.id, name: message.name } }));
          // A new socket starts with the camera off on the server; say again that it's on.
          if (get().camera && cam) send({ _tag: "face", on: true });
          break;
        case "presence": {
          const station = message.peers.find((p) => p.role === "station");
          const wasOnline = get().stationOnline;
          update((s) => ({
            ...s,
            stationOnline: !!station,
            watchers: message.peers.filter((p) => p.role === "viewer").map((p) => p.name),
            talkers: message.peers.filter((p) => p.talking && p.id !== s.me?.id).map((p) => p.name),
            ...(station ? {} : { video: "waiting" as const, stream: null, status: null }),
          }));
          if (!station) closePeer();
          else if (!wasOnline || station.id !== stationId) watch();
          break;
        }
        case "signal":
          onSignal(message.from, message.data);
          break;
        case "status":
          update((s) => ({ ...s, status: message.status }));
          break;
        case "voices":
          update((s) => ({ ...s, voices: message.voices }));
          break;
        case "play":
          update((s) => ({ ...s, playing: { voiceId: message.voiceId, by: message.by } }));
          break;
        case "played":
          update((s) => (s.playing?.voiceId === message.voiceId ? { ...s, playing: null } : s));
          break;
        default:
          break;
      }
    };

    yield* Effect.forkScoped(
      Stream.runForEach(signal.messages, (m) => Effect.sync(() => handle(m))),
    );
    yield* Effect.forkScoped(
      Stream.runForEach(SubscriptionRef.changes(signal.link), (link) =>
        Effect.sync(() => {
          update((s) => ({ ...s, link }));
          if (link !== "open") {
            closePeer();
            update((s) => ({ ...s, stationOnline: false, video: "waiting", stream: null }));
          }
        }),
      ),
    );
    yield* Effect.addFinalizer(() => Effect.sync(closePeer));

    const actions: ViewerActions = {
      talkStart: () => {
        if (get().talking) return;
        update((s) => ({ ...s, talking: true, talkError: null }));
        applyHearing();
        if (micStopTimer) clearTimeout(micStopTimer);
        send({ _tag: "talk", on: true });
        const attach = (track: MediaStreamTrack) => {
          if (!get().talking) return;
          talkSender()
            ?.replaceTrack(track)
            .catch(() => {});
        };
        if (mic && mic.readyState === "live") attach(mic);
        else
          navigator.mediaDevices
            .getUserMedia(micConstraints)
            .then((stream) => {
              mic = stream.getAudioTracks()[0] ?? null;
              if (mic) attach(mic);
            })
            .catch(() => {
              update((s) => ({ ...s, talking: false, talkError: "Kein Mikrofon erlaubt" }));
              applyHearing();
              send({ _tag: "talk", on: false });
            });
      },
      talkStop: () => {
        if (!get().talking) return;
        update((s) => ({ ...s, talking: false }));
        applyHearing();
        send({ _tag: "talk", on: false });
        // Keep the microphone a moment: a second press right after starts instantly. Not longer,
        // so the phone's microphone indicator goes off soon after you let go.
        setTimeout(() => {
          if (!get().talking)
            talkSender()
              ?.replaceTrack(null)
              .catch(() => {});
        }, 250);
        micStopTimer = setTimeout(() => {
          mic?.stop();
          mic = null;
        }, 4_000);
      },
      playVoice: (voiceId) => send({ _tag: "play", voiceId }),
      setListening: (on) => {
        update((s) => ({ ...s, listening: on }));
        applyHearing();
      },
      setCamera: (on) => {
        if (on === get().camera) return;
        if (!on) {
          senderFor("video")
            ?.replaceTrack(null)
            .catch(() => {});
          cam?.stop();
          cam = null;
          update((s) => ({ ...s, camera: false, selfView: null }));
          send({ _tag: "face", on: false });
          return;
        }
        update((s) => ({ ...s, camera: true, cameraError: null }));
        navigator.mediaDevices
          .getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          })
          .then((stream) => {
            const track = stream.getVideoTracks()[0];
            if (!track || !get().camera) {
              stream.getTracks().forEach((t) => t.stop());
              return;
            }
            cam = track;
            senderFor("video")
              ?.replaceTrack(track)
              .catch(() => {});
            update((s) => ({ ...s, selfView: stream }));
            send({ _tag: "face", on: true });
          })
          .catch(() =>
            update((s) => ({ ...s, camera: false, cameraError: "Keine Kamera erlaubt" })),
          );
      },
      rewatch: () => {
        closePeer();
        update((s) => ({ ...s, video: "connecting", stream: null }));
        watch();
      },
    };

    return { state, actions };
  }),
);
