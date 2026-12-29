# ADR 0009 · Page-first Feature-Sliced Design 2.x

**Status** — Proposed, 2026-12-29. The owner explicitly authorized implementing S0-12. Formal human acceptance of this record is pending. Extends [0005](0005-frontend-architecture.md) and [0006](0006-physics-engine-separation.md).

## Context and alternatives

Screen code depended on a runtime in app, making a page-to-app dependency necessary. Keeping technical folders would perpetuate that dependency. Splitting each control into a feature would add public APIs for single-use code. A separate store per page would break clock and scene continuity.

## Decision

Follow the [FSD layer import rule](https://feature-sliced.design/docs/reference) and [public API guidance](https://feature-sliced.design/docs/reference/public-api). Start in the owning page. Extract independently useful UI into widgets. Add a feature only for an actual reusable interaction. No processes layer.

| Owner | Permitted dependencies in addition to its own internals |
| --- | --- |
| app | Compose the provider, router, pages, widgets, entity and shared code. Mount the viewport once above routes. |
| pages/explore and pages/sandbox | Lower-layer public APIs. Never the other page or app. |
| widgets/catalog and widgets/viewport | Entity and shared public APIs. No sibling widget imports. |
| entities/simulation | State depends only on its model and scientific libraries. React subscriptions have a separate entry point. |
| shared | Shared segments only. Each scientific library can import only its own code. |

Use relative paths inside a slice, avoiding its own barrel. For other layers use `@/` from src, mapped by Vite and TypeScript. Slices expose explicit named exports in index.ts. The secondary `@/entities/simulation/react` entry keeps React out of the model. Shared entry points are `shared/ui`, `shared/i18n`, `shared/i18n/context`, `shared/config/assetUrl` and the two libraries under `shared/lib`. White-box tests outside src may address internal units directly.

The viewport's rendering and camera library may use Three.js, the simulation model entry, the science libraries, the asset URL helper and other rendering internals. Exclude React, navigation, raw UI state and educational logic. Keep frame ticks, collision events and snapshots in their existing owners. A World reference published on readiness points to the same instance used by callbacks.

## Consequences and verification

The viewport exports camera types and placement helpers for the editor. This is a deliberate seam to preserve existing camera behavior. The new paths require import updates in parallel branches. Enforce with the native graph and negative fixtures in [architecture](../../client/architecture/) and verify browser continuity per [S0-12](../S0-12.md).
