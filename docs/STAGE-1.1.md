# Stage 1.1 · Local Identity

**Scope.** Local synthetic teacher authentication and resource policies under [ADR 0008](adr/0008-authentication-and-authorization.md). The current request authorizes this subset of S1-02/S1-03. It grants no approval for real data, production deployment, external providers or the other [draft operations](stage1/backend/README.md). Both developers should review the integration before building on it.

## Reproduce with no credentials

From `server/` with the pinned SDK, PowerShell 7 and a local Docker engine running Linux containers, run the following. The tests generate their own secrets and remove their Compose projects.

```powershell
dotnet tool restore
dotnet restore Orbital.sln
dotnet build Orbital.sln -c Release --no-restore --no-incremental -p:OrbitalReports=true
$env:ORBITAL_TEST_POSTGRES = '1'
dotnet test Orbital.sln -c Release --no-build --logger "trx;LogFileName=quality.trx"
./quality/check-postgres.ps1
```

Use the full [repository gates](../AGENTS.md) before handoff. [IdentityPolicyTests](../server/tests/Orbital.IntegrationTests/IdentityPolicyTests.cs) exercise policies, endpoint metadata, limits and mappings independently of PostgreSQL. [IdentityDatabaseTests](../server/tests/Orbital.IntegrationTests/IdentityDatabaseTests.cs) run the complete HTTP workflow with real EF and a disposable local cluster. Both database probes must pass. A normal run without the flag skips both.

## Optional interactive development

1. Use only a fresh, disposable [local cluster](../server/postgres/README.md) provisioned by [init.sql](../server/postgres/init.sql). Never point this setup at an existing database. Keep the generated bootstrap secret in process memory. Use separate random role passwords via local interactive psql `\password`. Keep credentials out of scripts, source, shell history, connection arguments and logs.
2. After the Release build above, review the SQL from the local EF tool. Write only to ignored output. The [migration](../server/src/Modules/Identity/Infrastructure/Persistence/Migrations/InitialIdentity.cs) retains its timestamp ID in the designer. Apply once to the fresh database with `psql -X -v ON_ERROR_STOP=1` as **orbital_identity_migrate** using the local port, database orbital_probe and reviewed file. The host never migrates on startup.

```powershell
dotnet ef migrations script --no-build --configuration Release --project src/Modules/Identity --startup-project src/Orbital.Api --context Orbital.Identity.Infrastructure.Persistence.IdentityDbContext --output .test-output/identity.sql
```

3. In the API process only, supply `ConnectionStrings__Identity` from a private local source using **orbital_identity_app**, a loopback host and the published disposable port. Set `ASPNETCORE_ENVIRONMENT=Development` and `Identity__EnableSyntheticMail=true`. Bind to loopback HTTPS with a trusted development certificate. Start from `server/` with `dotnet run --no-launch-profile --project src/Orbital.Api -c Release --no-build --urls https://localhost:5089`. Keep the API and local client on the same origin. Only synthetic addresses ending in `@example.invalid` are eligible for teacher registration.
4. Use the [browser protocol](API.md) below the endpoint inventory. Obtain an antiforgery pair, submit registration, then read the synthetic confirmation in the same local OS account. The [local delivery service](../server/src/Modules/Identity/Infrastructure/DevelopmentMail.cs) opens a named pipe only for waiting mail. It has no HTTP inbox or external delivery. The following PowerShell 7 example assumes one local Orbital.Api process. It assigns the message to memory without printing it.

```powershell
$hostProcess = Get-Process -Name Orbital.Api
$pipe = [IO.Pipes.NamedPipeClientStream]::new(
    '.', "orbital-mail-$($hostProcess.Id)", [IO.Pipes.PipeDirection]::In,
    [IO.Pipes.PipeOptions]::CurrentUserOnly)
try {
    $pipe.Connect(10000)
    $reader = [IO.StreamReader]::new($pipe)
    try { $mail = $reader.ReadLine() | ConvertFrom-Json }
    finally { $reader.Dispose() }
} finally { $pipe.Dispose() }
```

5. Check the expected synthetic recipient and purpose (`verify` or `reset`) before using `$mail.token` in the corresponding HTTPS JSON request. Discard it immediately. No screenshots, transcripts or terminal output. Each message waits up to two minutes at the pipe. The bounded in-memory queue drops the oldest on overflow and disappears on shutdown. Use a new synthetic registration if an unconfirmed account's message is lost. A new password-reset request can issue another reset. These are developer-only semantics. Do not use a shared OS account.
6. For a local admin fixture only, an operator may use the [development script](../server/postgres/development-admin.sql) **outside the API**. In a disposable owner psql session set `orbital.dev_subject` to the UUID of the already verified synthetic teacher obtained from its authorized `GET /api/me`, then run `\i postgres/development-admin.sql` from the server directory. The script checks the database, role, synthetic address, confirmation and Teacher role, rotates stamps and removes sessions atomically. Sign in again. No HTTP caller chooses its role. The database name guard is defense in depth, so never distribute or execute the script in production.
7. Stop the host and tear down only the specific disposable Compose project. Remove temporary variables and do not retain its database, cookies or credentials.

## Decisions and limits

- The Identity module exports only `AddIdentityModule`. The composition root enumerates framework route delegates once. No new project edges, broker, cross-module queries or public implementation types. Vertical slices use internal request types and source-generated serialization for the minimal response projections.
- Signed-in users carry the opaque subject, session ID and one role inside a protected cookie. Identity checks the database on each authenticated request, including session expiry, role, current security stamp and email confirmation. Logout deletes one session. Password changes, password resets and logout-all invalidate previous stamps. Expired rows are pruned during sign-in. No sliding renewal. A shared durable protected key ring, operational retention and multi-instance deployment require separate review.
- Guest has no role. The Teacher, Admin and Student roles are seeded without accounts. Students cannot sign in until the owning classroom workflow can validate membership. No first-name profile, issued student password, deletion workflow, classroom route, grade, provider, OAuth, UI or real mail service ships here.
- The fallback policy denies unclassified endpoints. Named session and role policies are explicit. `Identity.Self` takes the subject UUID as its resource. Each future owner must also verify access to its actual object. A role or client-supplied ID alone never establishes class ownership.
- The selected 8-hour absolute session, 30-minute verification/reset lifetime, 10-minute lockout after 8 failed passwords, process-local limit of 60 entry POSTs per IP per minute, 16 KiB request limit and SameSite=Lax are local implementation choices. Review shared school networks, trusted proxy handling, distributed quotas, timed expiry, mail durability and key custody before broader use. Do not infer elimination of every timing side channel from generic failures.
- Based on Microsoft's [Identity configuration](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/identity-configuration?view=aspnetcore-10.0), [cookie validation](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/cookie?view=aspnetcore-10.0), [antiforgery](https://learn.microsoft.com/en-us/aspnet/core/security/anti-request-forgery?view=aspnetcore-10.0) and [rate limiting](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0) guidance. The limits above are project choices.

## Local checkpoint · 2027-01-02

From base `9635fab`, added nine regression tests. The Release build passed with no active errors or warnings. Compiler SARIF contained 234 advisory notes (188 Meziantou, 38 Roslynator, 2 Sonar, 5 CA and 1 ASP). Existing scoped CA2000 ×2 and S2701 ×1 exclusions remain in the original PostgreSQL test. InspectCode passed with 37 suggestions. No gate severity was reduced. All 19 architecture and 14 integration cases ran, including both PostgreSQL restores and denied access. The Identity migration produced eight EF tables plus isolated history. The skipped-Identity negative TRX was rejected.

The [Stage 1.0 proposal](stage1/backend/README.md) is historical evidence. Its five standalone checks still pass. The generated document and [implemented API](API.md) cover only the local subset. Windows tests used WebApplicationFactory and a Linux PostgreSQL container. Hosted CI, actual browser integration, the interactive setup recipe, real email, school networks and production recovery were not exercised.
