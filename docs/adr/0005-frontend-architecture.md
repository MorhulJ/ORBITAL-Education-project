# ADR 0005 · Preserve one simulation and scene

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§2.4,10. Global refresh and route changes can waste work or discard the current simulation.

## Considered alternatives

Rewrite the UI, mirror every vector in React, or subscribe to the existing runtime.

## Decision

Move the intact Vite application into client first. Then migrate by feature to a persistent scene, command boundary, cached useSyncExternalStore snapshots and typed bilingual dictionaries.

## Reasons, consequences and trade-offs

A mechanical move is easy to compare. Incremental migration temporarily keeps old writers and UI dependencies. Profile subscriptions and remove duplicates as each writer moves.
