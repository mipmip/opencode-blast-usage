import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

test("package metadata exposes plugin entries", () => {
  assert.equal(pkg.name, "opencode-blast-usage");
  assert.equal(pkg.type, "module");
  assert.equal(pkg.exports["."], "./src/index.ts");
  assert.equal(pkg.exports["./tui"], "./src/tui.tsx");
  assert.match(pkg.dependencies["@opencode/plugin"], /^\^2\./);
});

test("source entries exist", () => {
  assert.equal(existsSync(join(root, "src/index.ts")), true);
  assert.equal(existsSync(join(root, "src/tui.tsx")), true);
});

test("flake maps all supported systems without flake-utils", () => {
  const flake = readFileSync(join(root, "flake.nix"), "utf8");
  for (const system of ["x86_64-linux", "aarch64-linux", "aarch64-darwin"]) {
    assert.match(flake, new RegExp(system));
  }
  assert.doesNotMatch(flake, /flake-utils/);
  assert.equal(existsSync(join(root, "flake.lock")), true);
});
