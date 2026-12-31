# ADR 0008 · Sessions and resource authorization

**Status** — Accepted by the team in the Phase B instructions. Implementation status lives in [PROGRESS](../../PROGRESS.md).

## Context

TZ §§4,11,13. Code-based entry and shared devices require careful recovery and isolation.

## Considered alternatives

Global student accounts, browser-stored bearer tokens, or scoped student access with same-origin cookies.

## Decision

Use ASP.NET Core Identity and protected same-origin cookies with antiforgery validation. Scope child access to classroom membership, recheck resource ownership and revoke sessions after removal.

## Reasons, consequences and trade-offs

A class code alone cannot reclaim another pupil’s work. Teacher-assisted recovery adds operational steps. Final account-linking, retention and deletion policies stay open until approved.
