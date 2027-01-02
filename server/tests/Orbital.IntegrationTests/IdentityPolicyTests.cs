using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Orbital.IntegrationTests;

public sealed class IdentityPolicyTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    internal static HttpClient Browser(WebApplicationFactory<Program> host) =>
        host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false
        });

    internal static DbContext Context(IServiceProvider services)
    {
        var type = services.GetServices<DbContextOptions>().Single(o =>
            string.Equals(o.ContextType.Assembly.GetName().Name, "Orbital.Identity", StringComparison.Ordinal)).ContextType;
        return (DbContext)services.GetRequiredService(type);
    }

    [Fact]
    public async Task DevelopmentOpenApiDescribesBrowserProtections()
    {
        await using var development = factory.WithWebHostBuilder(b => b.UseEnvironment("Development"));
        using var client = Browser(development);
        var document = await client.GetFromJsonAsync<JsonElement>("/openapi/v1.json");
        var scheme = document.GetProperty("components").GetProperty("securitySchemes").GetProperty("session");
        Assert.Equal("__Host-Orbital.Session", scheme.GetProperty("name").GetString());
        Assert.Equal("cookie", scheme.GetProperty("in").GetString());
        var paths = document.GetProperty("paths");
        foreach (var action in new[] { "register", "verify", "login", "logout", "logout-all", "password",
                     "password-reset", "password-reset/complete" })
        {
            var post = paths.GetProperty("/api/auth/" + action).GetProperty("post");
            Assert.Contains(post.GetProperty("parameters").EnumerateArray(), p =>
                p.GetProperty("name").ValueEquals("X-CSRF-TOKEN") && p.GetProperty("required").GetBoolean());
            Assert.True(post.GetProperty("responses").TryGetProperty("403", out _));
        }
        var read = paths.GetProperty("/api/me").GetProperty("get");
        Assert.True(read.GetProperty("security")[0].TryGetProperty("session", out _));
    }

    [Fact]
    public async Task SensitiveRoutesRequireHttpsAndDisableCaching()
    {
        using var insecure = factory.CreateClient();
        using var rejected = await insecure.GetAsync("/api/auth/antiforgery");
        Assert.Equal(HttpStatusCode.Forbidden, rejected.StatusCode);
        using var client = Browser(factory);
        using var response = await client.GetAsync("/api/me");
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var error = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("session_required", error.GetProperty("code").GetString());
        Assert.Equal("urn:orbital:problem:session_required", error.GetProperty("type").GetString());
    }

    [Fact]
    public async Task ProductionCannotEnableSyntheticRegistration()
    {
        await using var production = factory.WithWebHostBuilder(b => b.UseEnvironment("Production")
            .UseSetting("Identity:EnableSyntheticMail", "true"));
        using var client = Browser(production);
        var token = await client.GetFromJsonAsync<JsonElement>("/api/auth/antiforgery");
        client.DefaultRequestHeaders.Add("X-CSRF-TOKEN", token.GetProperty("requestToken").GetString());
        using var registration = await client.PostAsJsonAsync("/api/auth/register", new { });
        Assert.Equal(HttpStatusCode.ServiceUnavailable, registration.StatusCode);
    }

    [Fact]
    public async Task ExcessiveEntryRequestsAreThrottled()
    {
        await using var separate = factory.WithWebHostBuilder(b => b.UseEnvironment("Development"));
        using var client = Browser(separate);
        for (var i = 0; i < 60; i++)
        {
            using var rejected = await client.PostAsync("/api/auth/login", null);
            Assert.Equal(HttpStatusCode.Forbidden, rejected.StatusCode);
        }
        using var response = await client.PostAsync("/api/auth/login", null);
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.NotNull(response.Headers.RetryAfter);
        var error = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("rate_limited", error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task GuestsHaveNoSessionAndLoginRequiresAntiforgery()
    {
        using var client = Browser(factory);
        using var me = await client.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
        using var login = await client.PostAsJsonAsync("/api/auth/login", new { });
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        var error = await login.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("antiforgery_invalid", error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task DefaultAccessIsDeniedAndSelfIsResourceBound()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var policies = scope.ServiceProvider.GetRequiredService<IAuthorizationPolicyProvider>();
        var service = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();
        var fallback = Assert.IsType<AuthorizationPolicy>(await policies.GetFallbackPolicyAsync());
        var subject = Guid.NewGuid();
        var actor = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, subject.ToString()), new Claim(ClaimTypes.Role, "Teacher")], "test"));
        Assert.False((await service.AuthorizeAsync(actor, null, fallback)).Succeeded);
        Assert.True((await service.AuthorizeAsync(actor, subject, "Identity.Self")).Succeeded);
        Assert.False((await service.AuthorizeAsync(actor, Guid.NewGuid(), "Identity.Self")).Succeeded);
        Assert.False((await service.AuthorizeAsync(actor, null, "Identity.Admin")).Succeeded);
    }

    [Fact]
    public void IdentityHasRealOwnerMappingsAndMigration()
    {
        using var scope = factory.Services.CreateScope();
        var db = Context(scope.ServiceProvider);
        var tables = db.Model.GetRelationalModel().Tables.ToArray();
        Assert.Equal(new[] { "AspNetRoleClaims", "AspNetRoles", "AspNetUserClaims", "AspNetUserLogins",
            "AspNetUserRoles", "AspNetUserTokens", "AspNetUsers", "Sessions" },
            tables.Select(t => t.Name).Order(StringComparer.Ordinal), StringComparer.Ordinal);
        Assert.All(tables, t => Assert.Equal("identity", t.Schema));
        Assert.NotEmpty(db.Database.GetMigrations());
        Assert.False(db.Database.HasPendingModelChanges());
    }

    [Fact]
    public void MigrationOperationsStayWithinIdentity()
    {
        using var scope = factory.Services.CreateScope();
        var db = Context(scope.ServiceProvider);
        var assembly = db.GetService<IMigrationsAssembly>();
        foreach (var definition in assembly.Migrations.Values)
        {
            var migration = assembly.CreateMigration(definition, db.Database.ProviderName!);
            foreach (var operation in migration.UpOperations.Concat(migration.DownOperations))
            {
                var schema = operation switch
                {
                    EnsureSchemaOperation ensure => ensure.Name,
                    CreateTableOperation create => create.Schema,
                    CreateIndexOperation index => index.Schema,
                    InsertDataOperation seed => seed.Schema,
                    DropTableOperation drop => drop.Schema,
                    SqlOperation sql when SafeGrants(sql.Sql) => "identity",
                    _ => throw new InvalidOperationException($"Review new operation {operation.GetType().Name}")
                };
                Assert.Equal("identity", schema);
                if (operation is CreateTableOperation table)
                    Assert.All(table.ForeignKeys, key => Assert.Equal("identity", key.PrincipalSchema));
            }
        }
    }

    // Raw grants are reviewed literally. Additional statements require explicit review.
    private static bool SafeGrants(string sql) =>
        sql.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .SequenceEqual(new[]
            {
                """GRANT SELECT, INSERT, UPDATE ON identity."AspNetUsers" TO orbital_identity_app""",
                """GRANT SELECT ON identity."AspNetRoles" TO orbital_identity_app""",
                """GRANT SELECT, INSERT ON identity."AspNetUserRoles" TO orbital_identity_app""",
                """GRANT SELECT, INSERT, DELETE ON identity."Sessions" TO orbital_identity_app"""
            }, StringComparer.Ordinal);
}
