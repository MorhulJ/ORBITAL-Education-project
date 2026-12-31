# ADR 0001 · One application with five modules

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§11,15. Two developers need a server that can also run on a demonstration laptop.

## Considered alternatives

One undivided API, independent microservices, or modules in one process.

## Decision

Compose the five modules in one .NET 10 ASP.NET Core Minimal API. Keep one PostgreSQL installation. Use Compose for future hosting and isolate speech processing.

## Reasons, consequences and trade-offs

One release and in-process calls minimize operations. A shared process has a common failure domain. Bound external workloads and reconsider separate scaling only with measured need.
