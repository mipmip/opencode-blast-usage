---
# opencode-blast-usage-dinb
title: End-to-end verification and alpha documentation
status: completed
type: epic
priority: normal
tags:
    - openspec:e2e-alpha-verification
created_at: 2026-12-31T12:20:40Z
updated_at: 2026-12-31T12:42:14Z
parent: opencode-blast-usage-wtg9
blocked_by:
    - opencode-blast-usage-kt1m
---

Implement the e2e-alpha-verification OpenSpec change: loopback mock Blast API, real OpenCode TUI PTY end-to-end suite, negative scenarios, Nix verification and final README.

OpenSpec change: openspec/changes/e2e-alpha-verification/
Tasks: openspec/changes/e2e-alpha-verification/tasks.md

Complete only after all OpenSpec tasks are checked, verification passes and the change is archived.

## Summary of Changes

Added the loopback mock Blast API with fixtures and failure modes, tmux based real OpenCode TUI end-to-end harness with sanitized temp config, valid-key, refresh, network-error, missing-key, 401 and seatless scenarios, offline fixture tests, final README and updated testing strategy. Verified unit, e2e, typecheck, Nix flake check and dev-shell e2e. Archived the e2e-alpha-verification change and synced main specs.
