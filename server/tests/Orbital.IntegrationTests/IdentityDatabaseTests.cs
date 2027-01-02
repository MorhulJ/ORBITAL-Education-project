using System.IO.Pipes;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Orbital.IntegrationTests;

public sealed class IdentityDatabaseTests
{
    private const string Runtime = "orbital_identity_app";
    private const string Owner = "orbital_identity_migrate";
    private const string Foreign = "orbital_lessons_app";
    private const string Email = "teacher@example.invalid";
    private const string SessionCookie = "__Host-Orbital.Session";
    private const string Login = "/api/auth/login";

    [PostgresTests.LocalPostgresFact]
    public async Task IdentityLifecycleAndOwnerMigration()
    {
        await using var cluster = new DisposablePostgres();
        await cluster.Start();
        var owner = await Connection(cluster, Owner);
        var runtime = await Connection(cluster, Runtime);
        var foreign = await Connection(cluster, Foreign);
        await using var root = new WebApplicationFactory<Program>();
        await using var migration = Host(root, owner);
        await using var application = Host(root, runtime);
        await Migrate(migration, owner);
        await VerifyGrants(runtime, foreign);
        await Workflows(application, runtime, owner);

        await cluster.Restore([Runtime, Owner, Foreign]);
        var restored = new NpgsqlConnectionStringBuilder(runtime) { Database = "orbital_restore" };
        await using var copy = new NpgsqlConnection(restored.ConnectionString);
        await copy.OpenAsync();
        Assert.Equal(1L, await Scalar(copy, """SELECT count(*) FROM identity."AspNetUsers" WHERE "EmailConfirmed" """));
    }

    private static WebApplicationFactory<Program> Host(WebApplicationFactory<Program> root, string connection) =>
        root.WithWebHostBuilder(b => b.UseEnvironment("Development")
            .ConfigureServices(s => s.AddSingleton<Action<IEndpointRouteBuilder>>(routes =>
            {
                routes.MapGet("/policy/admin", () => "test").RequireAuthorization("Identity.Admin");
                routes.MapGet("/policy/unknown", () => "test");
            }))
            .UseSetting("ConnectionStrings:Identity", connection).UseSetting("Identity:EnableSyntheticMail", "true"));

    private static async Task<string> Connection(DisposablePostgres cluster, string role)
    {
        var password = RandomNumberGenerator.GetHexString(48);
        await cluster.ConfigureLogin(role, password);
        return new NpgsqlConnectionStringBuilder
        {
            Host = "127.0.0.1", Port = cluster.Port, Database = "orbital_probe", Username = role,
            Password = password, Pooling = false, Timeout = 5, SslMode = SslMode.Disable
        }.ConnectionString;
    }

    private static async Task Migrate(WebApplicationFactory<Program> factory, string owner)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = IdentityPolicyTests.Context(scope.ServiceProvider);
        Assert.True(string.Equals(owner, db.Database.GetConnectionString(), StringComparison.Ordinal), "Unexpected migration connection");
        var sql = db.GetService<IMigrator>().GenerateScript();
        Assert.Contains("identity.", sql, StringComparison.Ordinal);
        Assert.Contains("__EFMigrationsHistory", sql, StringComparison.Ordinal);
        foreach (var name in new[] { "public", "lessons", "classrooms", "progress", "guide" })
            Assert.DoesNotContain(name + ".", sql, StringComparison.OrdinalIgnoreCase);
        await db.Database.MigrateAsync();
        Assert.Single(await db.Database.GetAppliedMigrationsAsync());
        Assert.Empty(await db.Database.GetPendingMigrationsAsync());
        await using var connection = new NpgsqlConnection(owner);
        await connection.OpenAsync();
        Assert.Equal(9L, await Scalar(connection,
            "SELECT count(*) FROM pg_tables WHERE schemaname='identity' AND tableowner=current_user"));
        Assert.Equal(3L, await Scalar(connection, """SELECT count(*) FROM identity."AspNetRoles" """));
    }

    private static async Task VerifyGrants(string runtime, string foreign)
    {
        await using var app = new NpgsqlConnection(runtime);
        await using var other = new NpgsqlConnection(foreign);
        await app.OpenAsync();
        await other.OpenAsync();
        await Denied(app, """SELECT * FROM identity."__EFMigrationsHistory" """);
        await Denied(app, """DELETE FROM identity."AspNetRoles" """);
        await Scalar(app, "SELECT set_config('orbital.dev_subject', gen_random_uuid()::text, false)");
        var script = await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "development-admin.sql"));
        var guard = await Assert.ThrowsAsync<PostgresException>(() => Scalar(app, script));
        Assert.Equal("Development Identity owner required", guard.MessageText);
        await Denied(app, "CREATE TABLE identity.forbidden(id int)");
        await Denied(other, """SELECT * FROM identity."AspNetUsers" """);
        await Denied(other, """DELETE FROM identity."Sessions" """);
    }

    private static async Task Denied(NpgsqlConnection db, string sql)
    {
        var ex = await Assert.ThrowsAsync<PostgresException>(() => Scalar(db, sql));
        Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, ex.SqlState);
    }

    private static async Task<object?> Scalar(NpgsqlConnection db, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, db);
        return await cmd.ExecuteScalarAsync();
    }

    private static async Task<string> ReadMail(string purpose)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        await using var pipe = new NamedPipeClientStream(".", $"orbital-mail-{Environment.ProcessId}",
            PipeDirection.In, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
        await pipe.ConnectAsync(timeout.Token);
        using var reader = new StreamReader(pipe);
        using var mail = JsonDocument.Parse((await reader.ReadLineAsync(timeout.Token))!);
        Assert.Equal(purpose, mail.RootElement.GetProperty("purpose").GetString());
        return mail.RootElement.GetProperty("token").GetString()!;
    }

    private static async Task<string> Send(HttpClient client, string path, object? body, HttpStatusCode expected)
    {
        var csrf = await client.GetFromJsonAsync<JsonElement>("/api/auth/antiforgery");
        using var message = new HttpRequestMessage(HttpMethod.Post, path);
        message.Headers.Add("X-CSRF-TOKEN", csrf.GetProperty("requestToken").GetString());
        if (body is not null)
            message.Content = JsonContent.Create(body);
        using var response = await client.SendAsync(message);
        Assert.Equal(expected, response.StatusCode);
        if (expected != HttpStatusCode.OK || !string.Equals(path, Login, StringComparison.Ordinal))
            return string.Empty;
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"),
            h => h.StartsWith(SessionCookie, StringComparison.Ordinal));
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        return cookie.Split(';')[0];
    }

    private static async Task Workflows(WebApplicationFactory<Program> factory, string runtime, string owner)
    {
        using var first = IdentityPolicyTests.Browser(factory);
        using var second = IdentityPolicyTests.Browser(factory);
        var password = RandomNumberGenerator.GetHexString(32);
        var credentials = new { email = Email, password };
        await Register(first, password);
        var oldCookie = await Send(first, Login, credentials, HttpStatusCode.OK);
        await CheckForbidden(first);
        var me = await first.GetFromJsonAsync<JsonElement>("/api/me");
        Assert.Equal("teacher", me.GetProperty("role").GetString());
        Assert.Equal(3, me.EnumerateObject().Count());
        using var forged = await first.PostAsync("/api/auth/logout", null);
        Assert.Equal(HttpStatusCode.Forbidden, forged.StatusCode);
        await Send(second, Login, credentials, HttpStatusCode.OK);
        await Send(first, "/api/auth/logout", null, HttpStatusCode.NoContent);
        using var replay = IdentityPolicyTests.Browser(factory);
        replay.DefaultRequestHeaders.Add("Cookie", oldCookie);
        await Unauthorized(replay);
        await Send(first, Login, credentials, HttpStatusCode.OK);
        await Send(first, "/api/auth/logout-all", null, HttpStatusCode.NoContent);
        await Unauthorized(second);

        await Send(first, Login, credentials, HttpStatusCode.OK);
        await Send(second, "/api/auth/password-reset", new { email = "missing@example.invalid" }, HttpStatusCode.Accepted);
        await Send(second, "/api/auth/password-reset", new { email = Email }, HttpStatusCode.Accepted);
        var newPassword = RandomNumberGenerator.GetHexString(32);
        var reset = new { token = await ReadMail("reset"), newPassword };
        const string complete = "/api/auth/password-reset/complete";
        await Send(second, complete, reset, HttpStatusCode.NoContent);
        await Send(second, complete, reset, HttpStatusCode.BadRequest);
        await Unauthorized(first);
        await Send(second, Login, credentials, HttpStatusCode.Unauthorized);
        await Send(second, Login, new { email = Email, password = newPassword }, HttpStatusCode.OK);

        await CheckExpiryAndHash(second, owner, runtime, newPassword);
        await CheckPasswordChangeAndProvisioning(factory, owner, newPassword);
    }

    private static async Task Register(HttpClient first, string password)
    {
        var credentials = new { email = Email, password };
        var registration = new { email = Email, displayName = "Synthetic", password };
        const string register = "/api/auth/register";
        await Send(first, register, new { email = Email, password, displayName = "Synthetic", role = "Admin" },
            HttpStatusCode.BadRequest);
        await Send(first, register, registration, HttpStatusCode.Accepted);
        var token = await ReadMail("verify");
        await Send(first, register, registration, HttpStatusCode.Accepted);
        await Send(first, Login, credentials, HttpStatusCode.Forbidden);
        await Send(first, "/api/auth/verify", new { token }, HttpStatusCode.NoContent);
        await Send(first, "/api/auth/verify", new { token }, HttpStatusCode.BadRequest);
        await Send(first, Login, new { email = Email, password = RandomNumberGenerator.GetHexString(32) },
            HttpStatusCode.Unauthorized);
        await Send(first, Login, new { email = "missing@example.invalid", password }, HttpStatusCode.Unauthorized);
    }

    private static async Task CheckExpiryAndHash(HttpClient second, string owner, string runtime, string newPassword)
    {
        await using var manager = new NpgsqlConnection(owner);
        await manager.OpenAsync();
        await Scalar(manager, """
            UPDATE identity."Sessions"
            SET "IssuedAt"=now() - interval '2 hours', "ExpiresAt"=now() - interval '1 hour'
            """);
        await Unauthorized(second);
        await using var app = new NpgsqlConnection(runtime);
        await app.OpenAsync();
        var hash = await Scalar(app, """SELECT "PasswordHash" FROM identity."AspNetUsers" """);
        Assert.True(hash is string value && value.Length > 64 && !string.Equals(value, newPassword, StringComparison.Ordinal));
    }

    private static async Task CheckPasswordChangeAndProvisioning(WebApplicationFactory<Program> factory, string owner,
        string password)
    {
        using var browser = IdentityPolicyTests.Browser(factory);
        using var other = IdentityPolicyTests.Browser(factory);
        await Send(browser, Login, new { email = Email, password }, HttpStatusCode.OK);
        await Send(other, Login, new { email = Email, password }, HttpStatusCode.OK);
        var newPassword = RandomNumberGenerator.GetHexString(32);
        await Send(browser, "/api/auth/password", new { currentPassword = password, newPassword }, HttpStatusCode.OK);
        await Unauthorized(other);
        var user = await browser.GetFromJsonAsync<JsonElement>("/api/me");

        // The operator action has no HTTP counterpart. Use the disposable migration login only.
        await using var manager = new NpgsqlConnection(owner);
        await manager.OpenAsync();
        await using var bind = new NpgsqlCommand("SELECT set_config('orbital.dev_subject', $1, false)", manager);
        bind.Parameters.AddWithValue(user.GetProperty("id").GetString()!);
        await bind.ExecuteNonQueryAsync();
        await Scalar(manager, await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory, "development-admin.sql")));
        await Unauthorized(browser);
        await Send(browser, Login, new { email = Email, password = newPassword }, HttpStatusCode.OK);
        var admin = await browser.GetFromJsonAsync<JsonElement>("/api/me");
        Assert.Equal("admin", admin.GetProperty("role").GetString());
        using var allowed = await browser.GetAsync("/policy/admin");
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
    }

    private static async Task CheckForbidden(HttpClient teacher)
    {
        foreach (var path in new[] { "/policy/unknown", "/policy/admin" })
        {
            using var response = await teacher.GetAsync(path);
            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        }
    }

    private static async Task Unauthorized(HttpClient browser)
    {
        using var response = await browser.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
