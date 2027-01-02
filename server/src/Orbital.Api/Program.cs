using Orbital.Api;
using Orbital.Classrooms;
using Orbital.Guide;
using Orbital.Identity;
using Orbital.Lessons;
using Orbital.Progress;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
{
    var problem = context.ProblemDetails;
    var code = problem.Status switch
    {
        400 => "validation_failed", 401 => "session_required", 403 => "forbidden",
        404 => "not_found", 413 => "payload_too_large", 415 => "unsupported_media",
        429 => "rate_limited", 503 => "unavailable", _ => "unexpected"
    };
    problem.Extensions.TryAdd("code", code);
    problem.Type = "urn:orbital:problem:" + problem.Extensions["code"];
    problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
});
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = false);
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.AllowDuplicateProperties = false;
    options.SerializerOptions.UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow;
});
builder.Services.AddOpenApi(BrowserProtocol.Describe);
builder.Services.AddIdentityModule(builder.Configuration.GetConnectionString("Identity"));
builder.Services.AddClassroomsModule(builder.Configuration.GetConnectionString("Classrooms"));
builder.Services.AddLessonsModule(builder.Configuration.GetConnectionString("Lessons"));
builder.Services.AddProgressModule(builder.Configuration.GetConnectionString("Progress"));
builder.Services.AddGuideModule(builder.Configuration.GetConnectionString("Guide"));

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseRouting();
app.Use(async (context, next) =>
{
    var path = context.Request.Path;
    if (path.StartsWithSegments("/api/auth", StringComparison.OrdinalIgnoreCase) ||
        path.StartsWithSegments("/api/me", StringComparison.OrdinalIgnoreCase))
    {
        context.Response.Headers.CacheControl = "no-store";
        if (!context.Request.IsHttps)
        {
            await Results.Problem(statusCode: 403).ExecuteAsync(context).ConfigureAwait(false);
            return;
        }
        var limit = context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
        if (limit is { IsReadOnly: false })
            limit.MaxRequestBodySize = 16 * 1024;
    }
    await next(context).ConfigureAwait(false);
});
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<MutationProtection>();
// Only the composition root resolves route registrations. Handlers use parameter injection.
foreach (var map in app.Services.GetServices<Action<IEndpointRouteBuilder>>())
    map(app);
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

// Liveness only. No database or external provider is needed to start the host.
app.MapGet("/api/health", () => new HealthResponse("ok")).WithName("GetHealth").AllowAnonymous();
app.MapFallback("/{**path}", () => Results.NotFound()).AllowAnonymous().ExcludeFromDescription();
await app.RunAsync().ConfigureAwait(false);

// Entry point for WebApplicationFactory.
public partial class Program
{
    protected Program() { }
}
