{
  description = "OpenCode Blast usage plugin development environment";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];

      forAllSystems = f:
        nixpkgs.lib.genAttrs systems (system:
          f (import nixpkgs { inherit system; }));
    in
    {
      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = [
            pkgs.nodejs_24
            pkgs.opencode
            pkgs.git
            pkgs.tmux
          ];
        };
      });

      checks = forAllSystems (pkgs: {
        default = pkgs.buildNpmPackage {
          pname = "opencode-blast-usage-check";
          version = "0.1.0";
          src = ./.;
          nodejs = pkgs.nodejs_24;
          npmDepsHash = "sha256-MMN5tgb8f25z9yvqR5iviobZPi4HsDlMyfRHuWX2v/0=";
          dontNpmBuild = true;
          buildPhase = ''
            npm run typecheck
            npm test
          '';
          installPhase = ''
            touch $out
          '';
        };
      });

      formatter = forAllSystems (pkgs: pkgs.nixfmt);
    };
}
