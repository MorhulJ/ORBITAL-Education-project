# ADR 0006 · Scientific state is independent of display

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§2,5,6. Illustrated scale and forecast geometry cannot serve as scientific evidence.

## Considered alternatives

Derive measurements from meshes, convert the whole solver to SI, or preserve native units behind explicit queries.

## Decision

Keep the CPU physics engine independent of React, DOM and rendering. Preserve v1 units and fixed ticks. Consume measured state and solver events for labs. Separate derived display data, previews and graded evidence.

## Reasons, consequences and trade-offs

Original reference tests and saved systems remain useful. Explicit conversion and tolerance tests are necessary. A physically correct orbit does not validate the rendered pole direction.
