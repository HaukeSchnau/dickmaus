/**
 * The wire protocol between the server, the station (the MacBook at home) and the viewers (your
 * phones). Platform-free: the web app, the station page, a later Expo app and a later native Mac
 * station all speak this.
 */
import { Schema } from "effect";

export const Role = Schema.Literals(["viewer", "station"]);
export type Role = typeof Role.Type;

/** An SDP description or an ICE candidate, relayed untouched between two peers. */
export const SignalData = Schema.Struct({
  sdp: Schema.optional(Schema.Struct({ type: Schema.String, sdp: Schema.String })),
  candidate: Schema.optional(Schema.NullOr(Schema.Unknown)),
});
export type SignalData = typeof SignalData.Type;

/** What the station measures about Gypsy, a few times a minute. */
export const StationStatus = Schema.Struct({
  /** Smoothed activity, 0 (still) to 1 (zoomies). */
  activity: Schema.Number,
  /** Motion in the picture right now, 0 to 1. */
  motion: Schema.Number,
  /** Loudness right now, 0 to 1. */
  sound: Schema.Number,
  mood: Schema.Literals(["sleeping", "resting", "pottering", "active", "zoomies", "noisy"]),
  /** Epoch ms since when the mood holds. */
  moodSince: Schema.Number,
  /** Whether the picture is too dark to see much. */
  dark: Schema.Boolean,
  /** Whether the station has a camera right now (not with the laptop's lid closed). */
  camera: Schema.Boolean,
  at: Schema.Number,
});
export type StationStatus = typeof StationStatus.Type;
export type Mood = StationStatus["mood"];

export const Voice = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  emoji: Schema.String,
  by: Schema.String,
  mime: Schema.String,
  createdAt: Schema.Number,
});
export type Voice = typeof Voice.Type;

/** STUN/TURN servers, sent by the server so TURN can be added without an app update. */
export const IceServer = Schema.Struct({
  urls: Schema.Union([Schema.String, Schema.Array(Schema.String)]),
  username: Schema.optional(Schema.String),
  credential: Schema.optional(Schema.String),
});
export type IceServer = typeof IceServer.Type;

/** A recorded piece from the station; times in epoch ms. */
export interface Recording {
  readonly start: number;
  readonly duration: number;
}

/** How lively one minute was: the highest activity (0 to 1) and the mood then. */
export interface ActivityMinute {
  readonly at: number;
  readonly level: number;
  readonly mood: string;
}

export const Peer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  role: Role,
  talking: Schema.Boolean,
  /** Whether this viewer shows their camera on the MacBook screen. */
  face: Schema.Boolean,
});
export type Peer = typeof Peer.Type;

/** Messages a client sends to the server. */
export const ClientMessage = Schema.TaggedUnion({
  /** Relay to one peer. */
  signal: { to: Schema.String, data: SignalData },
  /** A viewer asks the station for a fresh stream (the station answers with an offer). */
  watch: {},
  /** A viewer starts or stops talking. */
  talk: { on: Schema.Boolean },
  /** A viewer turns their camera on the MacBook screen on or off. */
  face: { on: Schema.Boolean },
  /** A viewer asks the station to play a voice button. */
  play: { voiceId: Schema.String },
  /** The station reports what it sees and hears. */
  status: { status: StationStatus },
  /** The station finished playing a clip. */
  played: { voiceId: Schema.String },
  ping: {},
});
export type ClientMessage = typeof ClientMessage.Type;

/** Messages the server sends to a client. */
export const ServerMessage = Schema.TaggedUnion({
  welcome: {
    id: Schema.String,
    name: Schema.String,
    role: Role,
    iceServers: Schema.Array(IceServer),
  },
  presence: { peers: Schema.Array(Peer) },
  signal: { from: Schema.String, data: SignalData },
  /** To the station: this viewer wants a stream. */
  watch: { from: Schema.String, name: Schema.String },
  /** To the station: this peer left, drop its connection. */
  left: { id: Schema.String },
  talk: { from: Schema.String, name: Schema.String, on: Schema.Boolean },
  face: { from: Schema.String, name: Schema.String, on: Schema.Boolean },
  /** To the station: play this clip. To viewers: it's playing. */
  play: { voiceId: Schema.String, by: Schema.String },
  played: { voiceId: Schema.String },
  status: { status: StationStatus },
  voices: { voices: Schema.Array(Voice) },
  pong: {},
});
export type ServerMessage = typeof ServerMessage.Type;

const decodeClient = Schema.decodeUnknownSync(Schema.fromJsonString(ClientMessage));
const decodeServer = Schema.decodeUnknownSync(Schema.fromJsonString(ServerMessage));

export const parseClientMessage = (raw: string): ClientMessage | undefined => {
  try {
    return decodeClient(raw);
  } catch {
    return undefined;
  }
};

export const parseServerMessage = (raw: string): ServerMessage | undefined => {
  try {
    return decodeServer(raw);
  } catch {
    return undefined;
  }
};

type Untagged<T> = T extends { readonly _tag: infer K }
  ? { readonly _tag: K } & Omit<T, "_tag">
  : never;

export const encode = (message: Untagged<ClientMessage> | Untagged<ServerMessage>): string =>
  JSON.stringify(message);

/** STUN only; the server can hand out TURN in `welcome`. */
export const defaultIceServers: ReadonlyArray<IceServer> = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  { urls: "stun:stun.cloudflare.com:3478" },
];
