/**
 * The station at home: sends the camera and microphone to every viewer, plays their voices and
 * the voice buttons, and reports Gypsy's mood. The platform part (camera, frame sampling, audio
 * output) comes from StationMedia, so a native station can reuse this logic.
 */
import { Context, Effect, Layer, Stream, SubscriptionRef } from "effect";

import { makeTracker } from "./Activity.ts";
import {
  defaultIceServers,
  type ServerMessage,
  type SignalData,
  type StationStatus,
} from "./Protocol.ts";
import { type Link, Signal } from "./Signal.ts";

export interface StationMedia {
  /**
   * Camera and microphone. Empty while they're unavailable, as on a laptop with its lid closed;
   * the station then still plays voices.
   */
  readonly stream: () => MediaStream;
  readonly hasCamera: () => boolean;
  /** Called when the camera comes or goes. */
  readonly onChange: (listener: () => void) => void;
  /** Motion since the last call, brightness and loudness, each 0 to 1. */
  readonly sample: () => { motion: number; brightness: number; sound: number };
  /** Plays a viewer's voice; returns a function that stops it. */
  readonly playVoiceStream: (stream: MediaStream) => () => void;
  /** The little "hello" chime before someone talks. */
  readonly chime: () => Promise<void>;
  /** Plays a recorded voice button to the end. */
  readonly playClip: (voiceId: string) => Promise<void>;
}

export class StationMediaTag extends Context.Service<StationMediaTag, StationMedia>()(
  "dickmaus/StationMedia",
) {}

export interface Face {
  readonly id: string;
  readonly name: string;
  readonly stream: MediaStream;
}

export interface StationState {
  readonly link: Link;
  /** People who show their camera on the screen right now. */
  readonly faces: ReadonlyArray<Face>;
  readonly watchers: ReadonlyArray<string>;
  readonly talkers: ReadonlyArray<string>;
  readonly status: StationStatus | null;
  readonly playing: { readonly voiceId: string; readonly by: string } | null;
}

export class Station extends Context.Service<
  Station,
  { readonly state: SubscriptionRef.SubscriptionRef<StationState> }
>()("dickmaus/Station") {}

interface PeerEntry {
  readonly pc: RTCPeerConnection;
  stopVoice: (() => void) | null;
  video: MediaStream | null;
  pending: RTCIceCandidateInit[];
}

export const StationLive = Layer.effect(
  Station,
  Effect.gen(function* () {
    const signal = yield* Signal;
    const media = yield* StationMediaTag;
    const state = yield* SubscriptionRef.make<StationState>({
      link: "connecting",
      faces: [],
      watchers: [],
      talkers: [],
      status: null,
      playing: null,
    });
    const update = (f: (s: StationState) => StationState) =>
      Effect.runSync(SubscriptionRef.update(state, f));
    const send = (message: Parameters<typeof signal.send>[0]) =>
      Effect.runFork(signal.send(message));
    const peers = new Map<string, PeerEntry>();
    let iceServers = defaultIceServers;

    const faceNames = new Map<string, string>();
    const refreshFaces = () => {
      const faces: Face[] = [];
      for (const [id, name] of faceNames) {
        const stream = peers.get(id)?.video;
        if (stream) faces.push({ id, name, stream });
      }
      update((s) => ({ ...s, faces }));
    };

    const drop = (id: string, forget = true) => {
      const entry = peers.get(id);
      if (forget) faceNames.delete(id);
      if (!entry) return;
      entry.stopVoice?.();
      entry.pc.close();
      peers.delete(id);
      refreshFaces();
    };

    const offerTo = async (id: string) => {
      drop(id, false);
      const pc = new RTCPeerConnection({ iceServers: iceServers as RTCIceServer[] });
      const entry: PeerEntry = { pc, stopVoice: null, video: null, pending: [] };
      peers.set(id, entry);
      // Always one audio and one video slot each way, with or without a camera here, so a phone can
      // talk and show its face even while the lid is closed.
      const local = media.stream();
      for (const kind of ["audio", "video"] as const) {
        const track = kind === "audio" ? local.getAudioTracks()[0] : local.getVideoTracks()[0];
        pc.addTransceiver(track ?? kind, { direction: "sendrecv", streams: [local] });
      }
      pc.ontrack = (event) => {
        if (event.track.kind === "video") {
          entry.video = new MediaStream([event.track]);
          refreshFaces();
          return;
        }
        entry.stopVoice?.();
        entry.stopVoice = media.playVoiceStream(new MediaStream([event.track]));
      };
      pc.onicecandidate = (event) => {
        send({ _tag: "signal", to: id, data: { candidate: event.candidate?.toJSON() ?? null } });
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" && peers.get(id)?.pc === pc) drop(id);
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ _tag: "signal", to: id, data: { sdp: { type: offer.type, sdp: offer.sdp ?? "" } } });
    };

    const onSignal = (from: string, data: SignalData) => {
      const entry = peers.get(from);
      if (!entry) return;
      if (data.sdp?.type === "answer") {
        entry.pc
          .setRemoteDescription(data.sdp as RTCSessionDescriptionInit)
          .then(async () => {
            for (const c of entry.pending) await entry.pc.addIceCandidate(c).catch(() => {});
            entry.pending = [];
          })
          .catch((error) => console.error("answer failed", error));
      } else if (data.candidate) {
        const candidate = data.candidate as RTCIceCandidateInit;
        if (entry.pc.remoteDescription) entry.pc.addIceCandidate(candidate).catch(() => {});
        else entry.pending.push(candidate);
      }
    };

    let clipQueue = Promise.resolve();

    const handle = (message: ServerMessage) => {
      switch (message._tag) {
        case "welcome":
          if (message.iceServers.length > 0) iceServers = message.iceServers;
          break;
        case "presence": {
          const viewers = message.peers.filter((p) => p.role === "viewer");
          for (const id of peers.keys()) if (!viewers.some((v) => v.id === id)) drop(id);
          update((s) => ({
            ...s,
            watchers: viewers.map((v) => v.name),
            talkers: viewers.filter((v) => v.talking).map((v) => v.name),
          }));
          break;
        }
        case "watch":
          offerTo(message.from).catch((error) => console.error("offer failed", error));
          break;
        case "left":
          drop(message.id);
          break;
        case "signal":
          onSignal(message.from, message.data);
          break;
        case "talk":
          if (message.on) media.chime().catch(() => {});
          break;
        case "face":
          if (message.on) faceNames.set(message.from, message.name);
          else faceNames.delete(message.from);
          refreshFaces();
          break;
        case "play": {
          const { voiceId, by } = message;
          clipQueue = clipQueue.then(async () => {
            update((s) => ({ ...s, playing: { voiceId, by } }));
            await media.playClip(voiceId).catch((error) => console.error("clip failed", error));
            update((s) => ({ ...s, playing: null }));
            send({ _tag: "played", voiceId });
          });
          break;
        }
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
          if (link !== "open") for (const id of peers.keys()) drop(id);
        }),
      ),
    );
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => [...peers.keys()].forEach((id) => drop(id))),
    );

    // When the lid opens or closes, every phone gets a fresh connection with the new tracks.
    media.onChange(() => {
      for (const id of peers.keys())
        offerTo(id).catch((error) => console.error("re-offer failed", error));
    });

    // Twice a second: how much moved, how loud, how dark. Report every 2 s, or at once when the
    // mood changes.
    const tracker = makeTracker(Date.now());
    let lastSent = 0;
    let lastMood = "";
    yield* Effect.forkScoped(
      Effect.forever(
        Effect.sleep("500 millis").pipe(
          Effect.andThen(
            Effect.sync(() => {
              const sample = media.sample();
              const status = {
                ...tracker.push({ ...sample, at: Date.now() }),
                camera: media.hasCamera(),
              };
              update((s) => ({ ...s, status }));
              if (status.at - lastSent > 2_000 || status.mood !== lastMood) {
                lastSent = status.at;
                lastMood = status.mood;
                send({ _tag: "status", status });
              }
            }),
          ),
        ),
      ),
    );

    return { state };
  }),
);
