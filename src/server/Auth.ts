/**
 * Personal login links. A token is `<name>.<signature>`, the signature an HMAC of the name with
 * the server's secret, so the server keeps no user list: whoever holds Anna's link is Anna. The
 * name `station` is the MacBook at home.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

import type { Role } from "../core/Protocol.ts";

export interface Identity {
  readonly name: string;
  readonly role: Role;
}

const namePattern = /^[\p{L}\p{N} _-]{1,24}$/u;
export const stationName = "station";

const decodeSafely = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

export const makeAuth = (secret: Uint8Array) => {
  const sign = (name: string) =>
    createHmac("sha256", secret).update(`dickmaus:${name}`).digest("base64url").slice(0, 24);

  const tokenFor = (name: string) => `${name}.${sign(name)}`;

  const verify = (token: string | null | undefined): Identity | null => {
    if (!token) return null;
    const dot = token.lastIndexOf(".");
    if (dot <= 0) return null;
    const name = token.slice(0, dot);
    const given = Buffer.from(token.slice(dot + 1));
    const expected = Buffer.from(sign(name));
    if (
      !namePattern.test(name) ||
      given.length !== expected.length ||
      !timingSafeEqual(given, expected)
    )
      return null;
    return { name, role: name === stationName ? "station" : "viewer" };
  };

  /** From the cookie, an `Authorization: Dickmaus <token>` header, or `?auth=` (for sockets). */
  const identify = (request: Request): Identity | null => {
    const header = request.headers.get("authorization");
    // Native apps percent-encode the token, since a header can't carry a name like "Jörg".
    if (header?.startsWith("Dickmaus ")) return verify(decodeSafely(header.slice(9).trim()));
    const query = new URL(request.url).searchParams.get("auth");
    if (query) return verify(query);
    const cookie = request.headers.get("cookie") ?? "";
    const match = /(?:^|;\s*)dm=([^;]+)/.exec(cookie);
    return match?.[1] ? verify(decodeURIComponent(match[1])) : null;
  };

  const cookieFor = (token: string) =>
    `dm=${encodeURIComponent(token)}; Path=/; Max-Age=${400 * 24 * 3600}; HttpOnly; Secure; SameSite=Lax`;

  const linkFor = (origin: string, name: string) =>
    `${origin}/hallo/${encodeURIComponent(name)}/${sign(name)}`;

  return {
    tokenFor,
    verify,
    identify,
    cookieFor,
    linkFor,
    isValidName: (n: string) => namePattern.test(n),
  };
};

export type Auth = ReturnType<typeof makeAuth>;
