using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Orbital.Identity.Features;

internal static class IdentityEndpoints
{
    internal static void Map(IEndpointRouteBuilder endpoints)
    {
        var api = endpoints.MapGroup("/api").WithTags("Identity");
        api.MapGet("/me", Sessions.Me).WithName("me").RequireAuthorization("Identity.Session")
            .Produces<Sessions.View>().ProducesProblem(401);
        var auth = api.MapGroup("/auth");
        auth.MapGet("/antiforgery", Token).WithName("antiforgery").AllowAnonymous().Produces<Csrf>();
        auth.MapPost("/logout", Sessions.Logout).WithName("logout").RequireAuthorization("Identity.Session").Produces(204);
        auth.MapPost("/logout-all", Sessions.LogoutAll).WithName("logoutAll").RequireAuthorization("Identity.Session").Produces(204);
        auth.MapPost("/password", Credentials.Change).WithName("changePassword").RequireAuthorization("Identity.Session")
            .Produces<Sessions.View>();

        var entry = auth.MapGroup("").AllowAnonymous()
            .AddEndpointFilter(async (context, next) => context.HttpContext.User.Identity?.IsAuthenticated is true
                ? Failure(409, "session_active") : await next(context).ConfigureAwait(false));
        entry.MapPost("/register", Registration.Register).WithName("register").Produces(202);
        entry.MapPost("/verify", Registration.Confirm).WithName("verify").Produces(204);
        entry.MapPost("/login", Credentials.Login).WithName("login").Produces<Sessions.View>().ProducesProblem(401);
        entry.MapPost("/password-reset", Credentials.RequestReset).WithName("requestReset").Produces(202);
        entry.MapPost("/password-reset/complete", Credentials.CompleteReset).WithName("completeReset").Produces(204);
    }

    internal sealed record Csrf([property: System.Text.Json.Serialization.JsonPropertyName("requestToken")] string RequestToken);

    private static IResult Token(HttpContext http, IAntiforgery antiforgery) =>
        Results.Json(new Csrf(antiforgery.GetAndStoreTokens(http).RequestToken!), IdentityJson.Default.Csrf);

    internal static IResult Failure(int status, string code) =>
        Results.Problem(statusCode: status, extensions: new Dictionary<string, object?>(StringComparer.Ordinal)
            { ["code"] = code });

    internal static IResult Invalid() => Failure(400, "validation_failed");
}
