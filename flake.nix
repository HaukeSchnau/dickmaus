{
  description = "Dickmaus TV: watch the dog while you are out, and talk to her";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    projects-sdk = {
      url = "github:HaukeSchnau/projects-sdk/v0.5.0";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    { nixpkgs, projects-sdk, ... }:
    let
      toolchain =
        pkgs:
        import ./nix/toolchain.nix {
          inherit pkgs;
          sdk = projects-sdk;
        };

      # The server's source. mobile/ is its own app with its own dependencies, so it never
      # reaches this build or its pnpm hash.
      src = projects-sdk.lib.projectSource {
        root = ./.;
        exclude = [
          "AGENTS.md"
          "README.md"
          "mobile"
          "nix"
        ];
      };

      # bun build bundles the server and the pages it imports (src/client/*.html with their
      # scripts and styles) into dist/: main.js and the hashed client files it serves.
      mkServer =
        pkgs:
        let
          inherit (toolchain pkgs) nodejs pnpm;
          version = "0.1.0";
        in
        pkgs.stdenvNoCC.mkDerivation {
          pname = "dickmaus";
          inherit src version;

          # Update after every change to the dependencies (AGENTS.md, "Dependencies").
          pnpmDeps = pkgs.fetchPnpmDeps {
            pname = "dickmaus-pnpm-dependencies";
            inherit pnpm src version;
            fetcherVersion = 4;
            hash = "sha256-HNLkXYYbANNuBYOLD1XSX9AM3hK49vZTgkaizqHVDWk=";
          };

          nativeBuildInputs = [
            nodejs
            pkgs.bun
            pkgs.pnpmConfigHook
            pnpm
          ];

          env.pnpm_config_trust_lockfile = "true";

          buildPhase = ''
            runHook preBuild
            export HOME="$TMPDIR/home"
            mkdir -p "$HOME"
            # Without it the page gets React's development build.
            export NODE_ENV=production
            bun build src/main.ts --target=bun --outdir=dist --minify
            runHook postBuild
          '';

          # main.js finds the client files relative to the working directory (Bun 1.4), so they
          # stay together and the service starts in lib/.
          installPhase = ''
            runHook preInstall
            mkdir -p "$out/lib"
            cp -R dist/. "$out/lib/"
            runHook postInstall
          '';
        };

      mkServe =
        pkgs:
        let
          server = mkServer pkgs;
        in
        pkgs.writeShellApplication {
          name = "dickmaus-serve";
          # ffmpeg remuxes the station's recordings so phones can seek in them.
          runtimeInputs = [
            pkgs.bun
            pkgs.ffmpeg-headless
          ];
          text = ''
            cd ${server}/lib
            exec bun main.js
          '';
        };

      project = projects-sdk.lib.projectFlake {
        inherit nixpkgs;
        modules = [ ./project.nix ];
        release =
          { pkgs, ... }:
          {
            payloads = [ (mkServer pkgs) ];
            actions.web = mkServe pkgs;
          };
      };
    in
    project
    // {
      packages = nixpkgs.lib.mapAttrs (
        system: releases:
        releases
        // {
          default = releases.projectRelease;
          server = mkServer nixpkgs.legacyPackages.${system};
        }
      ) project.packages;
      # The release's systems, and the Mac's, where the phone app's TestFlight builds run.
      devShells =
        nixpkgs.lib.genAttrs ((builtins.attrNames project.packages) ++ [ "aarch64-darwin" ])
          (system: {
            ci = nixpkgs.legacyPackages.${system}.mkShellNoCC {
              packages = builtins.attrValues (toolchain nixpkgs.legacyPackages.${system});
            };
          });
    };
}
