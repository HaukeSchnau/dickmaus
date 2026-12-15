{
  description = "Dickmaus TV: watch the dog while you are out, and talk to her";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    projects-sdk = {
      url = "github:HaukeSchnau/projects-sdk/v0.7.0";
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
      # reaches this build or its dependencies' hash.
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
          inherit (toolchain pkgs) bun;
          version = "0.1.0";
          fetchBunDeps = pkgs.callPackage "${projects-sdk}/lib/fetch-bun-deps.nix" { };
        in
        pkgs.stdenvNoCC.mkDerivation {
          pname = "dickmaus";
          inherit src version;

          # Update after every change to the dependencies (AGENTS.md, "Dependencies").
          bunDeps = fetchBunDeps {
            pname = "dickmaus";
            inherit src version;
            # Every platform's optional dependencies. Get the hash on Linux (AGENTS.md, "Dependencies").
            os = "*";
            cpu = "*";
            hash = "sha256-sdxIfVgBVe8PbWUDq2wx0Mc+3ABn/UuhRzVHSj73lPI=";
          };
          bunInstallFlags = [ "--production" ];

          nativeBuildInputs = [ (pkgs.callPackage "${projects-sdk}/lib/bun-config-hook.nix" { }) ];

          buildPhase = ''
            runHook preBuild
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
            (toolchain pkgs).bun
            pkgs.ffmpeg-headless
          ];
          # Bun would otherwise read a bunfig.toml and .env in the directory it runs in.
          text = ''
            cd ${server}/lib
            exec bun --config=/dev/null --no-env-file main.js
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
