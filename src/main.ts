/**
 * Dickmaus TV's server: the web app, the station page, login links, voice buttons and the
 * WebSocket hub. `bun src/main.ts links <origin> <name>...` prints personal login links.
 */
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";

import { defaultIceServers, type IceServer } from "./core/Protocol.ts";
import { makeAuth, stationName } from "./server/Auth.ts";
import { makeHub, type SocketData } from "./server/Hub.ts";
import { isPhone, landingPage } from "./server/Landing.ts";
import { keepHours, makeRecordings, maxSegmentBytes, ranged } from "./server/Recordings.ts";
import { makeVoices } from "./server/Voices.ts";
import { gypsyIcon } from "./web/art/icon.ts";
import iconPng from "./web/art/icon.png" with { type: "file" };
import index from "./web/index.html";
import station from "./web/station.html";

const env = process.env;
const dataDir = env.DICKMAUS_DATA_DIR ?? `${process.cwd()}/.data`;
mkdirSync(dataDir, { recursive: true });

const secret = env.DICKMAUS_LOGIN_SECRET_FILE
  ? new Uint8Array(readFileSync(env.DICKMAUS_LOGIN_SECRET_FILE))
  : (console.warn("DICKMAUS_LOGIN_SECRET_FILE is not set; using an insecure development secret."),
    new TextEncoder().encode("dickmaus-dev"));
const auth = makeAuth(secret);

if (process.argv[2] === "links") {
  const [origin = "http://localhost:8790", ...names] = process.argv.slice(3);
  for (const name of names) console.log(`${name.padEnd(10)} ${auth.linkFor(origin, name)}`);
  process.exit(0);
}

const voices = await makeVoices(dataDir);
/**
 * STUN/TURN servers for every client: `ice.json` in the data directory if it's there, else STUN,
 * plus a TURN server with short-lived credentials (coturn's `use-auth-secret`) when
 * DICKMAUS_TURN_URLS and DICKMAUS_TURN_SECRET_FILE are set.
 */
const iceFile = `${dataDir}/ice.json`;
const turnUrls = (env.DICKMAUS_TURN_URLS ?? "")
  .split(",")
  .map((u) => u.trim())
  .filter(Boolean);
const turnSecret = env.DICKMAUS_TURN_SECRET_FILE
  ? readFileSync(env.DICKMAUS_TURN_SECRET_FILE, "utf8").trim()
  : "";
const iceServers = (): ReadonlyArray<IceServer> => {
  let base: ReadonlyArray<IceServer> = defaultIceServers;
  try {
    base = JSON.parse(readFileSync(iceFile, "utf8")) as IceServer[];
  } catch {
    // no ice.json: STUN only
  }
  if (turnUrls.length === 0 || !turnSecret) return base;
  // Valid for a day; clients get fresh ones with every connection.
  // Each connection its own name: coturn counts its allocation quota per username.
  const username = `${Math.floor(Date.now() / 1000) + 24 * 3600}:dm-${crypto.randomUUID().slice(0, 8)}`;
  const credential = createHmac("sha1", turnSecret).update(username).digest("base64");
  return [...base, { urls: turnUrls, username, credential }];
};
const recordings = await makeRecordings(dataDir);
const hub = makeHub(voices, iceServers, recordings);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const wellKnown = async (name: string) => {
  const file = Bun.file(`${dataDir}/well-known/${name}`);
  return (await file.exists())
    ? new Response(file, {
        headers: { "content-type": "application/json", "cache-control": "max-age=3600" },
      })
    : new Response("Nicht gefunden", { status: 404 });
};
const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value : "");
const unauthorized = () =>
  json({ error: "Bitte melde dich mit deinem persönlichen Link an." }, 401);

const manifest = {
  name: "Dickmaus TV",
  short_name: "Dickmaus TV",
  start_url: "/",
  display: "standalone",
  background_color: "#F1EBF8",
  theme_color: "#E8408A",
  icons: [
    { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
  ],
};

const server = Bun.serve({
  hostname: env.DICKMAUS_HOST ?? "0.0.0.0",
  port: Number(env.DICKMAUS_PORT ?? 8790),
  development: env.DICKMAUS_DEV === "1",
  maxRequestBodySize: maxSegmentBytes + 64 * 1024,
  routes: {
    "/": index,
    "/station": station,
    "/healthz": new Response("ok"),
    "/icon.svg": new Response(gypsyIcon, {
      headers: { "content-type": "image/svg+xml", "cache-control": "max-age=86400" },
    }),
    "/icon.png": new Response(Bun.file(iconPng), {
      headers: { "content-type": "image/png", "cache-control": "max-age=86400" },
    }),
    "/manifest.webmanifest": Response.json(manifest),

    // App links for the phone apps (iOS universal links, Android app links). The files hold the
    // app's team and signing key, so they live in the data directory, not in this repository.
    "/.well-known/apple-app-site-association": () => wellKnown("apple-app-site-association"),
    "/.well-known/assetlinks.json": () => wellKnown("assetlinks.json"),

    "/hallo/:name/:sig": (request) => {
      const name = decodeURIComponent(request.params.name);
      const token = `${name}.${request.params.sig}`;
      const who = auth.verify(token);
      if (!who)
        return new Response("Dieser Link stimmt nicht. Frag nach einem neuen.", { status: 403 });
      const headers = {
        "set-cookie": auth.cookieFor(token),
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
      };
      // On a phone the app should have opened by itself; if we're here, offer it with one tap.
      const userAgent = request.headers.get("user-agent") ?? "";
      if (who.role === "viewer" && isPhone(userAgent))
        return new Response(
          landingPage({
            name,
            sig: request.params.sig,
            origin: new URL(request.url).origin.replace(/^http:/, "https:"),
            android: /Android/i.test(userAgent),
          }),
          {
            headers: {
              ...headers,
              "content-type": "text/html; charset=utf-8",
              "x-robots-tag": "noindex, nofollow",
            },
          },
        );
      return new Response(null, {
        status: 303,
        headers: { ...headers, location: who.role === "station" ? "/station" : "/" },
      });
    },

    "/api/me": (request) => {
      const who = auth.identify(request);
      return who ? json(who) : unauthorized();
    },

    "/api/voices": {
      GET: (request) => (auth.identify(request) ? json(voices.list()) : unauthorized()),
      POST: async (request) => {
        const who = auth.identify(request);
        if (!who || who.role !== "viewer") return unauthorized();
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof Blob)) return json({ error: "Keine Aufnahme dabei." }, 400);
        try {
          const voice = await voices.add({
            label: text(form.get("label")),
            emoji: text(form.get("emoji")),
            by: who.name,
            file,
          });
          hub.voicesChanged();
          return json(voice, 201);
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : "Speichern ging schief." },
            400,
          );
        }
      },
    },

    "/api/voices/:id": {
      DELETE: async (request) => {
        const who = auth.identify(request);
        if (!who || who.role !== "viewer") return unauthorized();
        const removed = await voices.remove(request.params.id);
        if (removed) hub.voicesChanged();
        return json({ removed });
      },
    },

    "/api/voices/:id/audio": (request) => {
      if (!auth.identify(request)) return unauthorized();
      const voice = voices.find(request.params.id);
      return voice
        ? new Response(voices.file(voice), {
            headers: {
              "content-type": voice.mime,
              "cache-control": "private, max-age=31536000, immutable",
            },
          })
        : new Response("Gibt's nicht", { status: 404 });
    },

    // Recordings: the station uploads one-minute pieces; phones list them with the activity of
    // every minute and play them (with Range, for seeking).
    "/api/recordings": {
      GET: (request) => {
        if (!auth.identify(request)) return unauthorized();
        const url = new URL(request.url);
        const to = Number(url.searchParams.get("to") ?? Date.now());
        const from = Number(url.searchParams.get("from") ?? to - keepHours * 3_600_000);
        return json({
          recordings: recordings.list(from, to),
          activity: recordings.activity(from, to),
          keepHours,
        });
      },
      POST: async (request) => {
        const who = auth.identify(request);
        if (!who || who.role !== "station") return unauthorized();
        try {
          const recording = await recordings.add(
            Number(request.headers.get("x-start")),
            Number(request.headers.get("x-duration")),
            await request.blob(),
          );
          return json(recording, 201);
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : "Speichern ging schief." },
            400,
          );
        }
      },
    },

    "/api/recordings/:start": async (request) => {
      if (!auth.identify(request)) return unauthorized();
      const file = await recordings.file(Number(request.params.start));
      return file
        ? ranged(request, file, "video/mp4")
        : new Response("Gibt's nicht", { status: 404 });
    },

    "/ws": (request, server) => {
      const who = auth.identify(request);
      if (!who) return unauthorized();
      const data: SocketData = { ...who, id: crypto.randomUUID(), talking: false, face: false };
      return server.upgrade(request, { data })
        ? undefined
        : new Response("WebSocket erwartet", { status: 426 });
    },
  },
  fetch: () => new Response("Nicht gefunden", { status: 404 }),
  websocket: {
    data: {} as SocketData,
    idleTimeout: 60,
    open: hub.open,
    message: hub.message,
    close: hub.close,
  },
});

console.log(
  `Dickmaus TV listens on ${server.url} (data in ${dataDir}); station login name is "${stationName}".`,
);
