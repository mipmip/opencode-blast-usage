---
# opencode-blast-usage-5kib
title: Server plugin and getUsage RPC
status: completed
type: epic
priority: normal
tags:
    - openspec:server-rpc-plugin
created_at: 2026-12-31T12:20:40Z
updated_at: 2026-12-31T12:30:22Z
parent: opencode-blast-usage-9iz3
blocked_by:
    - opencode-blast-usage-pzes
---

Implement the server-rpc-plugin OpenSpec change: server Plugin.define entry, getUsage RPC schema, per-call key resolution, error mapping, cleanup and credential isolation.

OpenSpec change: openspec/changes/server-rpc-plugin/
Tasks: openspec/changes/server-rpc-plugin/tasks.md

Complete only after all OpenSpec tasks are checked, verification passes and the change is archived.

## Summary of Changes

Implemented the server Plugin.define entry and getUsage RPC contract with per-call key resolution, baseUrl override, mapped RPC errors, cleanup and credential isolation. Added offline tests and README documentation. Archived the server-rpc-plugin change and synced main specs.
