{ pkgs, inputs, ... }:
{
  imports = [
    (inputs.projectSdk + "/modules/devenv/project.nix")
    ./project.nix
  ];

  packages = builtins.attrValues (import ./nix/toolchain.nix { inherit pkgs; sdk = inputs.projectSdk; });

  project.enable = true;

  tasks = {
    "dickmaus:dependencies" = {
      before = [ "devenv:enterShell" ];
      # Bun keeps a pnpm install's node_modules/.pnpm layout and symlinks, so a checkout that pnpm installed starts over.
      exec = ''
        if [ -d node_modules/.pnpm ]; then rm -rf node_modules; fi
        bun install --frozen-lockfile
      '';
      # Bun writes no install marker, so a bin it links stands in: deleting node_modules invalidates setup.
      execIfModified = [
        "package.json"
        "bun.lock"
        "bunfig.toml"
        "node_modules/.bin/vp"
      ];
    };
    "dickmaus:check" = {
      after = [ "dickmaus:dependencies" ];
      exec = "bun run check && bun run test";
    };
  };

  processes.web = {
    # Health checks come from release.health.
    project.endpoints.web.port = 8791;
    after = [ "dickmaus:dependencies" ];
    # The defaults keep a plain `devenv up` working outside managed development.
    exec = ''
      export DICKMAUS_HOST="''${DICKMAUS_HOST:-0.0.0.0}"
      export DICKMAUS_PORT="''${DICKMAUS_PORT:-8791}"
      export DICKMAUS_DATA_DIR="''${DICKMAUS_DATA_DIR:-$DEVENV_STATE/data}"
      mkdir -p "$DICKMAUS_DATA_DIR"
      if [ -z "''${DICKMAUS_LOGIN_SECRET_FILE:-}" ]; then
        export DICKMAUS_LOGIN_SECRET_FILE="$DEVENV_STATE/login-secret"
        [ -s "$DICKMAUS_LOGIN_SECRET_FILE" ] || head -c 32 /dev/urandom | base64 > "$DICKMAUS_LOGIN_SECRET_FILE"
      fi
      exec bun --hot src/main.ts
    '';
  };
}
