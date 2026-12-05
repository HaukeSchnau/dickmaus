/**
 * The WebSocket to the server, reconnecting forever. Uses only the global WebSocket, which
 * browsers and React Native both have.
 */
import { Context, Effect, Layer, PubSub, Stream, SubscriptionRef } from "effect";

import { type ClientMessage, encode, parseServerMessage, type ServerMessage } from "./Protocol.ts";

export type Link = "connecting" | "open" | "offline";

type Outgoing = ClientMessage extends infer T
  ? T extends { readonly _tag: infer K }
    ? { readonly _tag: K } & Omit<T, "_tag">
    : never
  : never;

export class Signal extends Context.Service<
  Signal,
  {
    readonly link: SubscriptionRef.SubscriptionRef<Link>;
    readonly messages: Stream.Stream<ServerMessage>;
    /** Sends now if connected; drops the message otherwise (callers resync on reconnect). */
    readonly send: (message: Outgoing) => Effect.Effect<void>;
  }
>()("dickmaus/Signal") {}

export const SignalLive = (url: string) =>
  Layer.effect(
    Signal,
    Effect.gen(function* () {
      const link = yield* SubscriptionRef.make<Link>("connecting");
      const hub = yield* PubSub.unbounded<ServerMessage>();
      let socket: WebSocket | null = null;

      const setLink = (value: Link) => Effect.runFork(SubscriptionRef.set(link, value));

      /** One connection, from open to close. */
      const connectOnce = Effect.callback<void>((resume) => {
        const ws = new WebSocket(url);
        socket = ws;
        setLink("connecting");
        ws.onopen = () => setLink("open");
        ws.onmessage = (event) => {
          const message = parseServerMessage(String(event.data));
          if (message) PubSub.publishUnsafe(hub, message);
        };
        ws.onclose = () => {
          if (socket === ws) socket = null;
          resume(Effect.void);
        };
        ws.onerror = () => ws.close();
        return Effect.sync(() => {
          ws.onclose = null;
          ws.close();
        });
      });

      yield* Effect.forkScoped(
        Effect.forever(
          connectOnce.pipe(
            Effect.andThen(SubscriptionRef.set(link, "offline")),
            Effect.andThen(Effect.sleep("1500 millis")),
          ),
        ),
      );

      // Mobile networks and proxies drop idle sockets; a ping every 20 s keeps it open.
      yield* Effect.forkScoped(
        Effect.forever(
          Effect.sleep("20 seconds").pipe(
            Effect.andThen(
              Effect.sync(() => {
                if (socket?.readyState === 1) socket.send(encode({ _tag: "ping" }));
              }),
            ),
          ),
        ),
      );

      // When the app comes back from the background, don't wait for a dead socket to time out.
      const kick = () => {
        if (socket && socket.readyState !== 1) socket.close();
      };
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", kick);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => document.removeEventListener("visibilitychange", kick)),
        );
      }

      return {
        link,
        messages: Stream.fromPubSub(hub),
        send: (message) =>
          Effect.sync(() => {
            if (socket?.readyState === 1) socket.send(encode(message as never));
          }),
      };
    }),
  );
