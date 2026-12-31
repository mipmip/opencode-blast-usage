---
# opencode-blast-usage-kt1m
title: TUI sidebar widget and refresh lifecycle
status: completed
type: epic
priority: normal
tags:
    - openspec:tui-sidebar-widget
created_at: 2026-12-31T12:20:40Z
updated_at: 2026-12-31T12:31:36Z
parent: opencode-blast-usage-jpu6
blocked_by:
    - opencode-blast-usage-5kib
---

Implement the tui-sidebar-widget OpenSpec change: stateless fixed-height sidebar widget, formatting, visibility rules, refresh loop, remounting, error toasts and component tests.

OpenSpec change: openspec/changes/tui-sidebar-widget/
Tasks: openspec/changes/tui-sidebar-widget/tasks.md

Complete only after all OpenSpec tasks are checked, verification passes and the change is archived.

## Summary of Changes

Implemented the stateless fixed-height sidebar widget, pure formatting and view-model helpers, mount and five-minute refresh via getUsage RPC, stale response rejection, slot remounting, hide rules, error toasts with last-data retention, cleanup and retry handling. Added offline widget and TUI component tests and README documentation. Archived the tui-sidebar-widget change and synced main specs.
