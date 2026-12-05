# Dickmaus TV

Watch the dog while you are out, and talk to her. A Bun server (`src/main.ts`) serves the web app,
whose pages are React (`src/client/`), and a WebSocket at `/ws`.

- `devenv tasks run dickmaus:check` runs the gate: `vp check` (format, lint, types) and `vp test run`.
- `devenv up` (or `project dev up` in managed development) runs the server with `bun --hot`.
- `pnpm run build` bundles into `dist/` as the release does; `pnpm run start` serves that.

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

Push `main`. Calder (`.calder/ci.ts`) builds the flake's checks, the release and `vp check` /
`vp test run`, then promotes the release to every host that runs it. `calder gen` rewrites
`.calder/flake.ts` after flake outputs are added or renamed.

## Dependencies

After a change to `package.json` or `pnpm-lock.yaml`, the hash of `fetchPnpmDeps` in `flake.nix`
changes too. Run `pnpm install`, then on Linux

```sh
nix build .#server 2>&1 | grep 'got:'
```

and put the hash it prints into `pnpmDeps.hash`. CI fails with the same `got:` line otherwise.
`mobile/` is outside the server's source, so its dependencies never change this hash.
