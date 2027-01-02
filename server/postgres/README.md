# S0-10 · PostgreSQL readiness

[ADR 0004](../../docs/adr/0004-postgresql-and-data-ownership.md) gives each module one schema in a shared database. This exercise uses disposable local data only. It does not authorize production hosting, real student records or business migrations.

## Run the complete check

Use the .NET 10 SDK, a **local** Docker engine running Linux containers and Docker Compose with [environment-backed secrets](https://docs.docker.com/reference/compose-file/secrets/). From the repository root run

```sh
cd server
dotnet test Orbital.sln -c Release -e ORBITAL_TEST_POSTGRES=1
```

The test provisions its own environment. No installed PostgreSQL client, host database, .env file or user-provided credentials are needed. The first run downloads the [pinned image](compose.yaml). The expected result is 19 architecture tests and 14 integration tests with zero skips. For per-module output add `--logger "console;verbosity=detailed"`.

Without the opt-in flag both live tests are explicitly skipped. The remaining tests cover configuration, context lifetimes, EF metadata and API behavior without Docker. The server CI job opts in. A missing local Docker engine or a failed startup fails an opted-in run. Check `docker version` and `docker compose version` before retrying. Use a local Unix socket or Windows named pipe.

[DisposablePostgres](../tests/Orbital.IntegrationTests/DisposablePostgres.cs) creates a unique Compose project with a random port on 127.0.0.1. The cluster and dump use tmpfs. Teardown runs on success and ordinary test failure. If the test process is forcibly killed, identify the exact `orbital-test-<guid>` project using `docker compose ls -a`. From this directory use `docker compose -p <exact-project> -f compose.yaml down --volumes` only for that abandoned test. Never reuse this configuration or [bootstrap](init.sql) on an existing cluster. The bootstrap also restricts the local maintenance databases.

## Module ownership and credentials

| Module | API configuration key | Schema | Runtime login | Schema and migration owner |
| --- | --- | --- | --- | --- |
| Identity | ConnectionStrings__Identity | identity | orbital_identity_app | orbital_identity_migrate |
| Classrooms | ConnectionStrings__Classrooms | classrooms | orbital_classrooms_app | orbital_classrooms_migrate |
| Lessons | ConnectionStrings__Lessons | lessons | orbital_lessons_app | orbital_lessons_migrate |
| Progress | ConnectionStrings__Progress | progress | orbital_progress_app | orbital_progress_migrate |
| Guide | ConnectionStrings__Guide | guide | orbital_guide_app | orbital_guide_migrate |

- The [API](../src/Orbital.Api/Program.cs) reads one runtime connection per owner. Its health endpoint remains database-independent. Each internal scoped DbContext already sets the owner schema and its own `__EFMigrationsHistory`. Only Identity has an initial EF migration. No DDL runs at API startup.
- The test generates a random bootstrap password as a Compose secret and ten distinct temporary login passwords. It supplies login passwords to psql's `\password` over standard input. The host test overrides the five connection keys in memory and verifies each exact connection before opening it. Never paste credentials into command arguments, repository configuration, logs, CI output or the client.
- Only local test TCP uses unencrypted loopback with SCRAM password verification. Container-local administration uses the private Unix socket. Docker access is privileged. Future hosting needs restricted network access, verified transport security and a reviewed secret store with rotation. The API must never receive bootstrap or migration credentials.
- The migration login owns its schema and the objects it creates. The runtime login gets CONNECT, schema USAGE and explicit per-object permissions. The original isolation exercise grants CRUD only on the synthetic probe. A separate fresh cluster exercises Identity grants for accounts, roles, memberships and sessions. Future migrations must grant only required operations, including sequence rights where needed. The history table remains owner-only. Public schema access, database CREATE and TEMP are denied to the module logins. The search path names the owner's schema with implicit pg_catalog lookup. [PostgreSQL schema privileges](https://www.postgresql.org/docs/16/ddl-schemas.html) enforce access independently of that path.
- This tests SQL privileges per login. All five runtime configurations coexist in one API process. Keep module boundaries, code review and eventual classroom-level authorization as separate controls.

## Restore rehearsal

[PostgresTests](../tests/Orbital.IntegrationTests/PostgresTests.cs) connects with each login. Owners create same-named test tables and synthetic history sentinels with distinct random markers. These are test fixtures only. The test asserts correct database, schema, login, owners, data, CRUD, denial of runtime DDL, privilege escalation and history access. Each of ten logins attempts four operations against each of four foreign schemas. The 160 denied operations per database must return SQLSTATE `42501`. Missing relations and connection errors fail the test.

The opt-in command executes the following procedure with the container's own tools.

1. Confirm both successful login and rejection of a wrong password for each role. Verify the source database and keep its markers in test memory.
2. Run `pg_dump -Fc -f /tmp/probe.dump orbital_probe`. Keep ownership and grants in the archive.
3. Run `createdb -T template0 orbital_restore` and revoke PUBLIC access to that new database. Leave the source intact.
4. Run `pg_restore --exit-on-error --single-transaction -d orbital_restore /tmp/probe.dump`. Grant CONNECT to the ten test roles on the target. Reopen the real host contexts against the target and repeat data, ownership and permission checks.
5. Tear down the entire test project. No durable backup is created.

This is a same-cluster logical restore into an empty database. [pg_dump](https://www.postgresql.org/docs/16/app-pgdump.html) excludes cluster-wide roles. A clean-host recovery must recreate reviewed roles, memberships and login policy securely before [restoring](https://www.postgresql.org/docs/16/app-pgrestore.html). Restore only trusted archives. Verify deletion requests and backup expiry before reopening access. A new-host recovery, migrations for the other owners, audio/file restoration, scheduled backups and recovery targets remain unverified.

## S0-13 regression coverage

The [host tests](../tests/Orbital.IntegrationTests/HostTests.cs) distinguish scoped contexts from singletons across independent scopes. The [configuration probe](../tests/Orbital.IntegrationTests/PostgresTests.cs) supplies five distinct synthetic settings without connecting. Both opted-in tests exercise live privileges. See the [backend verification record](../../docs/S0-12.md#7-s0-13-backend-follow-up) and [first migration checks](../../docs/ARCHITECTURE.md#host-and-modules). The [Identity test](../tests/Orbital.IntegrationTests/IdentityDatabaseTests.cs) migrates an empty owner schema, runs real account workflows, checks denied operations and reads a restored account. See [local setup](../../docs/STAGE-1.1.md). The other four contexts still need mapping and migration checks at first use.

## Human decisions before real data

Record the approver, decision, date and evidence for each item. These decisions remain open under [PLAN S0-10](../../PLAN.md) and [TZ §§11, 13–15](../../docs/TZ.md).

| Decision | Existing constraint | Approval needed |
| --- | --- | --- |
| Accountability | Five technical owners, no cross-module table reads | Name the school or responsible organization, data owner, database operator, migration approver, incident contact and backup custodians. Approve privileged access, rotation and audit responsibilities. |
| Data lifecycle | Code-based students provide only a first name. Class deletion removes associated student accounts and data. Adults can delete their accounts. Guide question history has a 12-month maximum with earlier erasure. | Set retention by record type, including class rosters, progress, submissions, logs, drafts, media and backups. Agree deletion deadlines, cross-owner retries, backup expiry and how to reapply deletions after restore. |
| Hosting | Compose on a VPS with HTTPS and a laptop fallback is planned. | Approve provider, jurisdiction, budget, support, network isolation, storage encryption, keys, patching and permitted data on the fallback laptop. |
| Recovery | Daily database and file backups with a tested restore are required. | Approve off-host destination, encryption and access, retention, acceptable data loss and downtime, rehearsal frequency and a named person to validate a full recovery. |
