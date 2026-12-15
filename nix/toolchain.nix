{ pkgs, sdk }:
import "${sdk}/lib/toolchain.nix" {
  inherit pkgs;
  root = ../.;
  realNode = true;
}
