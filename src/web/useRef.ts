import { Effect, Fiber, Stream, SubscriptionRef } from "effect";
import { useEffect, useState } from "react";

/** The current value of a SubscriptionRef, re-rendering on every change. */
export const useSubscriptionRef = <A>(ref: SubscriptionRef.SubscriptionRef<A>): A => {
  const [value, setValue] = useState(() => SubscriptionRef.getUnsafe(ref));
  useEffect(() => {
    const fiber = Effect.runFork(
      Stream.runForEach(SubscriptionRef.changes(ref), (a) => Effect.sync(() => setValue(a))),
    );
    return () => {
      Effect.runFork(Fiber.interrupt(fiber));
    };
  }, [ref]);
  return value;
};

/** A ticking clock for "seit 12 Min" texts. */
export const useNow = (everyMs = 30_000): number => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
};
