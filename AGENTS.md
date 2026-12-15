# Dickmaus TV

Watch the dog while you are out, and talk to her. A Bun server (`src/main.ts`) serves the web app,
the station page and a WebSocket at `/ws`.

## Layout

- `src/core/`: everything that isn't a screen, platform-free on Effect: the wire protocol
  (`Protocol.ts`), the reconnecting socket (`Signal.ts`), a phone's logic (`Viewer.ts`: watch, talk,
  camera to the station, voice buttons), the station's logic (`Station.ts`) and the mood tracker
  (`Activity.ts`). It uses only globals that browsers and `react-native-webrtc` both provide
  (WebSocket, RTCPeerConnection, MediaStream, `navigator.mediaDevices`), so the Expo app in `mobile/`
  imports it unchanged. Shared texts live in `Copy.ts`.
- `src/server/`: login links (`Auth.ts`), the hub relaying WebRTC signals and messages (`Hub.ts`),
  the recorded voice buttons in the data directory (`Voices.ts`).
- `src/web/`: the React screens. `app.tsx` is the phone app with three switchable looks in
  `themes/` (Snabbel-Sender, Gypsy-Glotze, Fell & Flecken), which only render a `ViewerState` and
  call `ViewerActions`. `station.tsx` runs on the computer at home: camera, microphone, speakers,
  and the screen the dog sees.

## Login

There are no accounts. A login link is `/hallo/<name>/<signature>`, an HMAC of the name with the
login secret; opening it sets a cookie. The name `station` is the computer at home, every other name
a person. Print links with `bun src/main.ts links <origin> <name>...` and the secret file in
`DICKMAUS_LOGIN_SECRET_FILE`. Native apps send the token `<name>.<signature>` as
`Authorization: Dickmaus <token>` or `?auth=<token>` on the socket.

## WebRTC

The station offers one connection to each phone that asks (`watch`), with its camera and microphone
and a receiving slot each for the phone's voice and camera, so talking and the camera need no
renegotiation. STUN/TURN servers come from the server in `welcome` (`ice.json` in the data
directory, STUN only without it), so TURN can be added without an app update.

- `devenv tasks run dickmaus:check` runs the gate: `vp check` (format, lint, types) and `vp test run`.
- `devenv up` (or `project dev up` in managed development) runs the server with `bun --hot`.
- `bun run build` bundles into `dist/` as the release does; `bun run start` serves that.

## What the release expects

- The entry is `src/main.ts`. It imports its pages as HTML (`import index from "./client/index.html"`)
  and hands them to `Bun.serve({ routes })`; Bun bundles each page with its scripts and styles.
- The release builds `NODE_ENV=production bun build src/main.ts --target=bun --outdir=dist --minify`
  (`flake.nix`). Without `NODE_ENV=production` the page would get React's development build.
- The built `main.js` finds its client files relative to the working directory, not to itself
  (Bun 1.4), so the service starts in the package's `lib/`, where `dist/` is installed.
- `GET /healthz` answers 200 `ok`; the host's health check and deploy probe ask it.
- The environment, from `project.nix`:

  | Variable                         | Holds                                                     |
  | -------------------------------- | --------------------------------------------------------- |
  | `DICKMAUS_HOST`, `DICKMAUS_PORT` | Where to listen (endpoint `web`)                          |
  | `DICKMAUS_DATA_DIR`              | A persistent directory (requirement `data`)               |
  | `DICKMAUS_LOGIN_SECRET_FILE`     | A file with the login secret (requirement `login-secret`) |

  Development generates the secret; a release gets it from the host.

- The ingress passes WebSocket upgrades through, takes request bodies up to 6 MiB, keeps open
  WebSockets for 300 s across its own reloads, and adds only HSTS and `X-Robots-Tag`. The service
  sets its own Content-Security-Policy and Permissions-Policy.

Hostnames, secrets and where the data lives belong to the infrastructure that runs the release, not
to this repository, which is public. Keep personal names, photos and secrets out of it.

## Releases

Push `main`. Calder (`.calder/ci.ts`) builds the flake's checks, the release, `vp check` /
`vp test run` and the phone app's type check, then promotes the release to every host that runs it.
Then the phone app's JavaScript goes over the air, and its store builds run when its native code
changed (`mobile/README.md`, Releases). `calder gen` rewrites `.calder/flake.ts` after flake outputs
are added or renamed.

## Dependencies

After a change to `package.json` or `bun.lock`, the hash of `fetchBunDeps` in `flake.nix`
changes too. Run `bun install`, then on Linux

```sh
nix build .#server 2>&1 | grep 'got:'
```

and put the hash it prints into `bunDeps.hash`. It holds every platform's packages, but macOS
fetches another set and prints another hash. CI fails with the same `got:` line otherwise.
`mobile/` is outside the server's source, so its dependencies never change this hash.

## The phone app

`mobile/` is the Expo app for iPhone and Android, shipped through TestFlight and Play's internal
testing. It has its own dependencies and lockfile and imports `src/core/` directly.
`mobile/README.md` covers developing it, how it shares the core, and its releases: over-the-air
updates through EAS Update for JavaScript, and TestFlight and Play internal builds from Calder when
the native code changes. A change to `src/core` or `mobile/src` reaches phones as an update; one that
needs a new native module, permission or config plugin waits for the store builds of its push.
