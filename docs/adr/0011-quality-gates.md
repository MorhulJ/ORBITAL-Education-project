# ADR 0011 · Local and CI quality gates

**Status** — Proposed, 2026-12-29. Implementation of the named tools was explicitly authorized under S0-12. Human review of policy and exceptions remains open.

## Context and alternatives

A successful build alone cannot establish test execution or inspection severity. Local IDE preferences cannot be reproduced on a runner. Hosted scanning and a second JS linter add maintenance and service dependencies.

## Decision

Use [type-aware Oxlint](https://oxc.rs/docs/guide/usage/linter/type-aware) with oxlint-tsgolint, strict tsc, and read-only Prettier verification. Prettier owns layout. Oxlint owns correctness, suspicious operations, unused code, JSX and Hooks, promises and unsafe value flow. Use selected rules rather than blanket stylistic presets. Fail on warnings. Check source, tools, tests and architecture code. Keep vendored and generated content out of write commands.

Keep .NET 10, nullable and warnings as errors. [NuGet global package references](https://learn.microsoft.com/nuget/consume-packages/central-package-management#global-package-references) deliver build-only analyzers to every server project. Use compiler SARIF descriptors and a disposable new-project fixture to verify registration and enforcement. Keep SDK checks for compiler, disposal and token forwarding, Sonar for defects, security and cognitive complexity, Meziantou for async and API misuse, and Roslynator for redundant or misleading constructs. When a single fix addresses multiple correctness rules, keep the strongest result and count the defect once in triage. Use xUnit scheduling guidance over library continuation style in tests. Do not downgrade security findings for style consistency.

Run [InspectCode](https://www.jetbrains.com/help/resharper/InspectCode.html) from the server tool manifest after the Release build. The runner checks exit status, then evaluates SARIF results across all runs. Reject failed, malformed or missing reports and warning or error findings. Advisory notes stay visible. The PostgreSQL gate checks a passing named test in TRX. Run actionlint on both workflows. Deploy only through the existing authorized main workflow.

## Consequences and verification

The server verification environment also needs Node 24, PowerShell 7 and Docker Compose. The application runtime has no dependency on these checks. Use an exact rule and smallest practical scope for any exception. Document its cause, review owner and removal condition. Keep production severity defaults unless separately justified. [S0-12](../S0-12.md) records rule ownership, exact versions, exceptions, diagnostics, negative probes, branch protection and outstanding verification. Recheck the policy when upgrading compilers or analyzers.
