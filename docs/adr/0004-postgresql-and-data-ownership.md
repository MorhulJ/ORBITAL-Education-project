# ADR 0004 · Data belongs to one module

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§11.3,11.6,13. Results span several owners and deletion must be reliable.

## Considered alternatives

Shared DbContext and joins, a database per module, or one database with separate schemas.

## Decision

Use one internal context and separate model and migration schemas per owner in PostgreSQL. Resolve external IDs through contracts. Use local transactions, scoped credentials and retryable cleanup.

## Reasons, consequences and trade-offs

A single database reduces operational costs. Application rules and database grants both matter. Cross-owner consistency requires explicit reconciliation. Live grants, migrations and retention policies require later verification.
