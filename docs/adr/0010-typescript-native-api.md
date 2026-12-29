# ADR 0010 · TypeScript 7 and native architecture tooling

**Status** — Proposed, 2026-12-29. S0-12 authorized the compiler change. Human ADR acceptance pending.

## Context and alternatives

The former JavaScript Compiler API supplied parser and module resolution functions from the package root. [TypeScript 7.0's transition guidance](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) allowed legacy tools to run alongside the native compiler. A pinned second compiler would require two resolution policies. Regex-only analysis would miss real edges.

## Decision

Use stable typescript 7.1.2 for both strict application checking and the scientific compile. Use the [7.1 API](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) via `typescript/sync` and `typescript/ast`. No compatibility compiler, extra parser or FSD package. The CLI runs under Node 24. Vite still bundles, tsx runs tests.

The architecture suite parses tsconfig, traverses native ASTs and resolves from each importing directory with the same compiler options. It includes imports, type queries, type-only edges, re-exports, literal dynamic imports and require calls. Computed dynamic dependencies fail closed. It follows local edges, checks public paths and detects cycles. Relative CSS imports are checked for ownership. The tests do not analyze arbitrary CSS contents or runtime-generated code.

## Consequences and verification

The native client runs a child process and uses a local pipe on Windows. Scope API, file and resolver handles with `using`. Use a Node 24 environment that permits that IPC. Keep strict checking, the existing application libs and the separate ES2022-only science compilation with empty automatic types. Verify a DOM reference fails in an isolated fixture. Re-run [the complete client gate](../../AGENTS.md) and the resolver fixtures for upgrades, including tsx, Three.js types, React, Router and Vite. Keep an alias in both compiler and bundler configuration.
