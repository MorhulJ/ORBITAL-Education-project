using System.Security.Cryptography;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;
using Xunit.Abstractions;

namespace Orbital.IntegrationTests;

public sealed class PostgresTests(ITestOutputHelper output)
{
    [AttributeUsage(AttributeTargets.Method)]
    internal sealed class LocalPostgresFactAttribute : FactAttribute
    {
        public LocalPostgresFactAttribute()
        {
            if (Environment.GetEnvironmentVariable("ORBITAL_TEST_POSTGRES") != "1")
                Skip = "Opt in with ORBITAL_TEST_POSTGRES=1 and local Docker Compose.";
        }
    }

    private static readonly string[] Modules = ["Identity", "Classrooms", "Lessons", "Progress", "Guide"];
    private static string App(string module) => $"orbital_{module.ToLowerInvariant()}_app";
    private static string Owner(string module) => $"orbital_{module.ToLowerInvariant()}_migrate";
    private readonly Dictionary<string, string> passwords = [];
    private readonly string marker = Guid.NewGuid().ToString("N");

    private string Connection(int port, string database, string role) => new NpgsqlConnectionStringBuilder
    {
        Host = "127.0.0.1", Port = port, Database = database, Username = role, Password = passwords[role],
        Pooling = false, Timeout = 5, CommandTimeout = 10, SslMode = SslMode.Disable
    }.ConnectionString;

    [Fact]
    public void EachContextUsesItsOwnConfigurationAndScope()
    {
        static string Probe(string module) => $"Host=127.0.0.1;Database=probe_{module};Application Name=check_{module}";

        using var root = new WebApplicationFactory<Program>();
        using var host = root.WithWebHostBuilder(builder =>
        {
            foreach (var module in Modules)
                builder.UseSetting($"ConnectionStrings:{module}", Probe(module));
        });
        using var first = host.Services.CreateScope();
        using var second = host.Services.CreateScope();
        var options = first.ServiceProvider.GetServices<DbContextOptions>().ToArray();
        Assert.Equal(Modules.Length, options.Length);
        foreach (var module in Modules)
        {
            var type = options.Single(o => o.ContextType.Assembly.GetName().Name == $"Orbital.{module}").ContextType;
            var db = (DbContext)first.ServiceProvider.GetRequiredService(type);
            Assert.Same(db, first.ServiceProvider.GetRequiredService(type));
            var other = (DbContext)second.ServiceProvider.GetRequiredService(type);
            Assert.NotSame(db, other);
            Assert.True(db.Database.GetDbConnection().Database == $"probe_{module}", $"Wrong key for {module}");
            foreach (var context in new[] { db, other })
            {
                Assert.True(string.Equals(Probe(module), context.Database.GetConnectionString(), StringComparison.Ordinal),
                    $"Wrong connection settings for {module}");
            }
        }
    }

    [LocalPostgresFact]
    public async Task ModuleIsolationSurvivesLogicalRestore()
    {
        await using var cluster = new DisposablePostgres();
        await cluster.Start();
        foreach (var role in Modules.SelectMany(m => new[] { App(m), Owner(m) }))
        {
            passwords[role] = RandomNumberGenerator.GetHexString(48);
            await cluster.ConfigureLogin(role, passwords[role]);
            var invalid = new NpgsqlConnectionStringBuilder(Connection(cluster.Port, "orbital_probe", role))
            {
                Password = RandomNumberGenerator.GetHexString(48)
            };
            await using var wrongPassword = new NpgsqlConnection(invalid.ConnectionString);
            var rejected = await Assert.ThrowsAsync<PostgresException>(() => wrongPassword.OpenAsync());
            Assert.Equal(PostgresErrorCodes.InvalidPassword, rejected.SqlState);
        }
        foreach (var module in Modules)
        {
            var schema = module.ToLowerInvariant();
            // CA2000 misses per-iteration async disposal here, even with an explicit finally.
#pragma warning disable CA2000
            await using var owner = new NpgsqlConnection(Connection(cluster.Port, "orbital_probe", Owner(module)));
#pragma warning restore CA2000
            await owner.OpenAsync();
            // Synthetic fixtures only. Use identical names so a wrong schema cannot pass unnoticed.
            await Execute(owner, $"""
                CREATE TABLE {schema}.probe (id int PRIMARY KEY, marker text NOT NULL);
                INSERT INTO {schema}.probe VALUES (1, '{schema}-{marker}');
                GRANT SELECT, INSERT, UPDATE, DELETE ON {schema}.probe TO {App(module)};
                CREATE TABLE {schema}."__EFMigrationsHistory" (sentinel text);
                INSERT INTO {schema}."__EFMigrationsHistory" VALUES ('{schema}-{marker}');
                """);
        }
        await VerifyDatabase(cluster.Port, "orbital_probe");
        await cluster.Restore(passwords.Keys);
        await VerifyDatabase(cluster.Port, "orbital_restore");
    }

    private async Task VerifyDatabase(int port, string database)
    {
        await using var root = new WebApplicationFactory<Program>();
        await using var factory = root.WithWebHostBuilder(builder =>
        {
            foreach (var module in Modules)
                builder.UseSetting($"ConnectionStrings:{module}", Connection(port, database, App(module)));
        });
        await using var scope = factory.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var options = services.GetServices<DbContextOptions>().ToArray();
        Assert.Equal(Modules.Length, options.Length);
        foreach (var module in Modules)
        {
            var schema = module.ToLowerInvariant();
            var option = options.Single(o => o.ContextType.Assembly.GetName().Name == $"Orbital.{module}");
            var db = (DbContext)services.GetRequiredService(option.ContextType);
            var history = option.Extensions.OfType<RelationalOptionsExtension>().Single();
            Assert.Equal(schema, history.MigrationsHistoryTableSchema);
            Assert.Equal("__EFMigrationsHistory", history.MigrationsHistoryTableName);
            Assert.Equal(schema, db.Model.GetDefaultSchema());

            // Fail closed before opening anything, even with ambient application configuration.
            var runtime = Assert.IsType<NpgsqlConnection>(db.Database.GetDbConnection());
            Assert.True(runtime.ConnectionString == Connection(port, database, App(module)),
                $"Unexpected connection configuration for {module}");
            await db.Database.OpenConnectionAsync();
            // CA2000 misses per-iteration async disposal here, even with an explicit finally.
#pragma warning disable CA2000
            await using var owner = new NpgsqlConnection(Connection(port, database, Owner(module)));
#pragma warning restore CA2000
            await owner.OpenAsync();
            await CheckRole(runtime, database, schema, App(module));
            await CheckRole(owner, database, schema, Owner(module));

            Assert.Equal(Owner(module), await Scalar(owner,
                $"SELECT pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = '{schema}'"));
            Assert.Equal(2L, await Scalar(owner, $"""
                SELECT count(*) FROM pg_tables
                WHERE schemaname = '{schema}' AND tableowner = current_user
                    AND tablename IN ('probe', '__EFMigrationsHistory')
                """));
            Assert.Equal($"{schema}-{marker}", await Scalar(owner, """SELECT sentinel FROM "__EFMigrationsHistory" """));
            await Denied(runtime, """SELECT * FROM "__EFMigrationsHistory" """);
            await Denied(runtime, """DELETE FROM "__EFMigrationsHistory" """);
            await Denied(runtime, $"CREATE TABLE {schema}.forbidden (id int)");
            await Denied(runtime, $"SET ROLE {Owner(module)}");
            await Denied(runtime, "ALTER TABLE probe ADD COLUMN forbidden int");
            Assert.Equal($"{schema}-{marker}", await Scalar(runtime, "SELECT marker FROM probe WHERE id = 1"));
            await Execute(runtime, "INSERT INTO probe VALUES (2, 'check')");
            Assert.Equal(1, await Execute(runtime, "UPDATE probe SET marker = 'updated' WHERE id = 2"));
            Assert.Equal(1, await Execute(runtime, "DELETE FROM probe WHERE id = 2"));
            output.WriteLine($"{database}/{schema}: own CRUD, history isolation, DDL and foreign denials passed.");
        }
    }

    private static async Task CheckRole(NpgsqlConnection connection, string database, string schema, string role)
    {
        Assert.Equal($"{database}/{schema}/{role}", await Scalar(connection,
            "SELECT current_database() || '/' || current_schema() || '/' || current_user"));
        // The scalar is a boxed PostgreSQL boolean. This exact assertion rejects null and wrong types.
#pragma warning disable S2701
        Assert.Equal(false, await Scalar(connection, """
            SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
                OR has_database_privilege(current_database(), 'CREATE, TEMP')
                OR has_schema_privilege('public', 'CREATE, USAGE')
                OR EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
            FROM pg_roles r WHERE rolname = current_user
            """));
#pragma warning restore S2701
        foreach (var foreign in Modules.Select(m => m.ToLowerInvariant()).Where(m => m != schema))
        {
            var access = await Scalar(connection, $"SELECT has_schema_privilege('{foreign}', 'CREATE, USAGE')");
            Assert.True(access is false, $"{role} has unexpected access to schema {foreign} in {database}");
            await Denied(connection, $"SELECT * FROM {foreign}.probe");
            await Denied(connection, $"INSERT INTO {foreign}.probe VALUES (3, 'foreign')");
            await Denied(connection, $"CREATE TABLE {foreign}.forbidden (id int)");
            await Denied(connection, $"SELECT * FROM {foreign}.\"__EFMigrationsHistory\"");
        }
    }

    private static async Task Denied(NpgsqlConnection connection, string sql)
    {
        var error = await Record.ExceptionAsync(() => Execute(connection, sql));
        // xUnit v2 Record.ExceptionAsync returns null on success, despite the external annotation.
        // Keep the diagnostic safe precisely when the database wrongly permits access.
        // ReSharper disable ConditionalAccessQualifierIsNonNullableAccordingToAPIContract
        Assert.True(error is PostgresException { SqlState: PostgresErrorCodes.InsufficientPrivilege },
            $"Expected 42501 for {connection.UserName} in {connection.Database} running {sql}. " +
            $"Got {(error as PostgresException)?.SqlState ?? error?.GetType().Name ?? "success"}.");
        // ReSharper restore ConditionalAccessQualifierIsNonNullableAccordingToAPIContract
    }

    private static async Task<object?> Scalar(NpgsqlConnection connection, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, connection);
        return await cmd.ExecuteScalarAsync();
    }

    private static async Task<int> Execute(NpgsqlConnection connection, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, connection);
        return await cmd.ExecuteNonQueryAsync();
    }
}
