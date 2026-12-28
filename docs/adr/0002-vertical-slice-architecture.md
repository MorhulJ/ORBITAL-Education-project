# ADR 0002 · Organize by use case

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§5,11. A change such as joining a class spans validation, access and persistence.

## Considered alternatives

Global controllers/services/repositories, a mediator framework, or feature-local slices.

## Decision

Group each use case under Features/UseCase inside its owner. Keep small types together. Move recurring invariants into Domain and EF configuration into Infrastructure/Persistence.

## Reasons, consequences and trade-offs

A developer can review one behavior in one place. Some repetition is cheaper than a speculative shared layer. Defer feature folders and unit projects until real use cases exist.
