using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Orbital.IntegrationTests;

public sealed class HostTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> factory;

    public HostTests(WebApplicationFactory<Program> factory) => this.factory = factory;

    [Fact]
    public async Task LivenessDoesNotNeedAProvisionedDatabase()
    {
        using var client = factory.CreateClient();
        var response = await client.GetFromJsonAsync<HealthResponse>("/api/health");
        Assert.Equal("ok", response?.Status);
    }

    [Fact]
    public async Task DevelopmentDocumentIncludesHealthButProductionHidesIt()
    {
        await using var development = factory.WithWebHostBuilder(b => b.UseEnvironment(Environments.Development));
        await using var production = factory.WithWebHostBuilder(b => b.UseEnvironment(Environments.Production));
        using var devClient = development.CreateClient();
        using var prodClient = production.CreateClient();
        const string path = "/openapi/v1.json";
        Assert.Contains("/api/health", await devClient.GetStringAsync(path));
        using var missing = await prodClient.GetAsync(path);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("application/problem+json", missing.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public void ModulesRegisterScopedPostgresContextsWithPrivateSchemaAndHistory()
    {
        using var scope = factory.Services.CreateScope();
        using var independent = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetServices<DbContextOptions>().ToArray();
        Assert.Equal(5, options.Length);
        var schemas = new List<string>();
        foreach (var option in options)
        {
            var type = option.ContextType;
            var db = (DbContext)scope.ServiceProvider.GetRequiredService(type);
            Assert.Same(db, scope.ServiceProvider.GetRequiredService(type));
            Assert.NotSame(db, independent.ServiceProvider.GetRequiredService(type));
            Assert.False(type.IsVisible);
            Assert.True(type.IsNotPublic);
            var owner = type.Assembly.GetName().Name!.Split('.').Last().ToLowerInvariant();
            Assert.Equal("Npgsql.EntityFrameworkCore.PostgreSQL", db.Database.ProviderName);
            Assert.Equal(owner, db.Model.GetDefaultSchema());
            Assert.Equal(owner, option.Extensions.OfType<RelationalOptionsExtension>().Single().MigrationsHistoryTableSchema);
            Assert.All(db.Model.GetEntityTypes(), entity => Assert.Equal(owner, entity.GetSchema()));
            schemas.Add(owner);
        }
        Assert.Equal(new[] { "classrooms", "guide", "identity", "lessons", "progress" }, schemas.Order());
    }
}
