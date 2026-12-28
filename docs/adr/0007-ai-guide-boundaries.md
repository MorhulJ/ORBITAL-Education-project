# ADR 0007 · Bound the Guide and external processing

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§5.6,7,13. A model can expose data, infer answers or propose actions that change the task.

## Considered alternatives

Unrestricted model tools, local-only facts, or a local fallback with a constrained provider adapter.

## Decision

Use reviewed local behavior first. Filter data and validate model responses behind IChatClient. Restrict suggestions to the [typed allow-list](../API.md#guide-proposals) and enforce current assessment policy before execution.

## Reasons, consequences and trade-offs

This limits open-ended interactions during assessment. It preserves an offline path and keeps model authority separate from grading. Provider eligibility, terms, quotas and retention require review before use.
