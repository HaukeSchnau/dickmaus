/**
 * The meeting point: knows who is connected, relays WebRTC signals between the station and the
 * viewers, and passes on talk, play and status messages.
 */
import type { ServerWebSocket } from "bun";

import {
  type ClientMessage,
  type IceServer,
  encode,
  parseClientMessage,
  type Peer,
  type ServerMessage,
  type StationStatus,
} from "../core/Protocol.ts";
import type { Identity } from "./Auth.ts";
import type { Recordings } from "./Recordings.ts";
import type { Voices } from "./Voices.ts";

export interface SocketData extends Identity {
  id: string;
  talking: boolean;
  face: boolean;
}

type Socket = ServerWebSocket<SocketData>;
type Untagged<T> = T extends { readonly _tag: infer K }
  ? { readonly _tag: K } & Omit<T, "_tag">
  : never;
type Out = Untagged<ServerMessage>;

export const makeHub = (
  voices: Voices,
  iceServers: () => ReadonlyArray<IceServer>,
  recordings: Recordings,
) => {
  const sockets = new Map<string, Socket>();
  let lastStatus: StationStatus | null = null;

  const send = (ws: Socket | undefined, message: Out) => ws?.send(encode(message));
  const station = (): Socket | undefined => {
    let newest: Socket | undefined;
    for (const ws of sockets.values()) if (ws.data.role === "station") newest = ws;
    return newest;
  };
  const viewers = () => [...sockets.values()].filter((ws) => ws.data.role === "viewer");
  const broadcast = (message: Out, to: Iterable<Socket> = sockets.values()) => {
    const text = encode(message);
    for (const ws of to) ws.send(text);
  };
  const presence = () => {
    const peers: Peer[] = [...sockets.values()].map(({ data }) => ({
      id: data.id,
      name: data.name,
      role: data.role,
      talking: data.talking,
      face: data.face,
    }));
    broadcast({ _tag: "presence", peers });
  };

  const onMessage = (ws: Socket, message: ClientMessage) => {
    const me = ws.data;
    switch (message._tag) {
      case "signal": {
        const target = sockets.get(message.to);
        // Viewers may only signal the station; the station may signal anyone.
        if (target && (me.role === "station" || target.data.role === "station"))
          send(target, { _tag: "signal", from: me.id, data: message.data });
        break;
      }
      case "watch":
        if (me.role === "viewer") send(station(), { _tag: "watch", from: me.id, name: me.name });
        break;
      case "talk":
        if (me.role !== "viewer" || me.talking === message.on) break;
        me.talking = message.on;
        send(station(), { _tag: "talk", from: me.id, name: me.name, on: message.on });
        presence();
        break;
      case "face":
        if (me.role !== "viewer" || me.face === message.on) break;
        me.face = message.on;
        send(station(), { _tag: "face", from: me.id, name: me.name, on: message.on });
        presence();
        break;
      case "play": {
        if (me.role !== "viewer" || !voices.find(message.voiceId)) break;
        const play: Out = { _tag: "play", voiceId: message.voiceId, by: me.name };
        send(station(), play);
        broadcast(play, viewers());
        break;
      }
      case "status":
        if (me.role !== "station") break;
        lastStatus = message.status;
        if (message.status.camera)
          recordings.noteActivity(message.status.at, message.status.activity, message.status.mood);
        broadcast({ _tag: "status", status: message.status }, viewers());
        break;
      case "played":
        if (me.role === "station")
          broadcast({ _tag: "played", voiceId: message.voiceId }, viewers());
        break;
      case "ping":
        send(ws, { _tag: "pong" });
        break;
    }
  };

  return {
    open: (ws: Socket) => {
      sockets.set(ws.data.id, ws);
      send(ws, {
        _tag: "welcome",
        id: ws.data.id,
        name: ws.data.name,
        role: ws.data.role,
        iceServers: iceServers(),
      });
      send(ws, { _tag: "voices", voices: voices.list() });
      if (ws.data.role === "viewer" && lastStatus && station())
        send(ws, { _tag: "status", status: lastStatus });
      presence();
    },
    message: (ws: Socket, raw: string | Buffer) => {
      const message = parseClientMessage(String(raw));
      if (message) onMessage(ws, message);
    },
    close: (ws: Socket) => {
      sockets.delete(ws.data.id);
      if (ws.data.role === "viewer") {
        if (ws.data.talking)
          send(station(), { _tag: "talk", from: ws.data.id, name: ws.data.name, on: false });
        if (ws.data.face)
          send(station(), { _tag: "face", from: ws.data.id, name: ws.data.name, on: false });
        send(station(), { _tag: "left", id: ws.data.id });
      } else if (!station()) {
        lastStatus = null;
      }
      presence();
    },
    voicesChanged: () => broadcast({ _tag: "voices", voices: voices.list() }),
    counts: () => ({ station: !!station(), viewers: viewers().length }),
  };
};
