# Reusable review and development prompts

Use these templates after [AGENTS](../AGENTS.md). Replace bracketed fields. They do not grant new permissions. Record the actual request separately in the restricted evidence archive.

## Implement a plan task

> Take [ID] from PLAN. Read dependencies, the referenced TZ sections and accepted ADRs. Inspect the actual branch, source and tests. State the acceptance checks and affected paths. Implement only that task, using TDD for behavior. Verify both sides of each changed boundary. List evidence, omissions and the proposed review group. Update progress and AI attribution without staging or publishing.

## Reproduce a bug with TDD

> For [ID], reproduce [steps] at [revision]. Write the smallest test for the specified outcome. Show it fails for the relevant reason before changing code. Fix minimally, refactor, rerun nearby regressions and production builds. Include before/after observations and outstanding edge cases. Preserve the original tests.

## Independent review

> Review [head] against [target and SHA] without modifying the working tree. Read TZ, PLAN, relevant ADRs and specialist notes. Confirm merge base with `git merge-base <target> <head>`, inspect `git diff --stat <target>...<head>` and `git diff <target>...<head>`. For pending local work also check `git status -uall`, `git diff`, `git diff --cached` and read new files explicitly. A move can look like deletion before staging. If the local base is stale, identify the actual remote SHA before giving a verdict.
>
> Independently run relevant AGENTS commands in a disposable copy, including proposed untracked additions under review. Check dependency direction, privacy, authorization, edge cases, tests, docs, attribution and rollout. Report findings in descending severity with file and line, impact, reproduction, expected/actual result and correction. State untested requirements, commands, verdict and residual risks even with no findings. Do not fix, stage, commit, post a review or modify another person's status in review-only mode.

## Browser acceptance

> For [ID/revision], use an isolated browser profile and the built client under /ORBITAL-Education-project/. At 1440×900 and 390×844, check startup and textured Explore. Pause, select Earth, set 21 June 2026 with By date and verify the calendar. Switch to Sandbox, create a uniquely named third body, save a named system, reload, reopen Sandbox and restore. Assert all three names. On a paused default orbit drag the camera, resize from desktop to portrait and compare visible bodies before and after Reset camera. Return to Explore. Record console errors, warnings, failed assets and screenshots, keeping private data out of evidence. Separate known defects from regressions. Simulated touch does not substitute for physical devices.

## Architecture audit

> For [ID], map runtime, type-only and project references to ARCHITECTURE. Check contract owners, internal visibility, EF schema/history isolation, physics independence and forbidden cycles. Run client architecture checks and server tests. In a disposable copy verify at least one forbidden edge fails for the expected reason. Report gaps in enforcement separately from actual violations. Do not change approved edges without a human decision.
