---
# opencode-blast-usage-8ad7
title: Foundation, package scaffold and Nix flake
status: completed
type: epic
priority: normal
tags:
    - openspec:foundation-nix-flake
created_at: 2026-12-31T12:20:40Z
updated_at: 2026-12-31T12:29:04Z
parent: opencode-blast-usage-631s
---

Implement the foundation-nix-flake OpenSpec change: local npm package scaffold, strict TypeScript, offline test tooling, Nix flake dev shell and checks on all supported systems without flake-utils.

OpenSpec change: openspec/changes/foundation-nix-flake/
Tasks: openspec/changes/foundation-nix-flake/tasks.md

Complete only after all OpenSpec tasks are checked, verification passes and the change is archived.

## Summary of Changes

Implemented the local ESM package scaffold, strict TypeScript config, minimal entry modules, offline Node test runner with foundation and e2e smoke tests, and the plain Nix flake with dev shell and npm check derivation on x86_64-linux, aarch64-linux and aarch64-darwin. Archived the foundation-nix-flake OpenSpec change and synced main specs.
