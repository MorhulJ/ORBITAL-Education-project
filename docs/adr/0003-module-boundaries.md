# ADR 0003 · Compile-time module boundaries

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §11.3 prohibits access to foreign data and internal logic.

## Considered alternatives

Folders in a single assembly, five implementation projects alone, or a separate contract project per consumed boundary.

## Decision

Give each module a project. Keep implementation types internal. Expose only registration and explicit contracts. Add owner-specific contract assemblies when consumed. Enforce the [matrix](../ARCHITECTURE.md#host-and-modules) and reject cycles.

## Reasons, consequences and trade-offs

The compiler protects internal types. Tests also catch unused forbidden references. Contract changes take coordination. Use named host orchestration for multi-owner flows without reciprocal references.
