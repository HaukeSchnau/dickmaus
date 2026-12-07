{ pkgs, sdk }:
import "${sdk}/lib/toolchain.nix" {
  inherit pkgs;
  root = ../.;
}
// {
  inherit (pkgs) bun;
}
