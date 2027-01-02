using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Orbital.Identity.Domain;
using Orbital.Identity.Features;
using Orbital.Identity.Infrastructure;
using Orbital.Identity.Infrastructure.Persistence;

namespace Orbital.Identity;

public static class IdentityModule
{
    public static IServiceCollection AddIdentityModule(this IServiceCollection services, string? connectionString)
    {
        services.AddDbContext<IdentityDbContext>(options =>
            options.UseNpgsql(connectionString, postgres =>
                postgres.MigrationsHistoryTable("__EFMigrationsHistory", IdentityDbContext.Schema)));
        services.AddIdentityCore<Account>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.SignIn.RequireConfirmedEmail = true;
            options.Password.RequiredLength = 12;
            options.Password.RequireUppercase = false;
            options.Password.RequireLowercase = false;
            options.Password.RequireDigit = false;
            options.Password.RequireNonAlphanumeric = false;
            options.Lockout.MaxFailedAccessAttempts = 8;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(10);
        }).AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<IdentityDbContext>().AddDefaultTokenProviders();
        services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromMinutes(30));
        services.Configure<PasswordHasherOptions>(o => o.IterationCount = 210_000);
        services.AddSingleton<DevelopmentMail>();
        services.AddHostedService(sp => sp.GetRequiredService<DevelopmentMail>());
        services.AddScoped<SessionEvents>();
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(o =>
        {
            Secure(o.Cookie, "__Host-Orbital.Session");
            o.SlidingExpiration = false;
            o.ExpireTimeSpan = Sessions.Lifetime;
            o.EventsType = typeof(SessionEvents);
        });
        services.AddAntiforgery(o =>
        {
            Secure(o.Cookie, "__Host-Orbital.Antiforgery");
            o.HeaderName = "X-CSRF-TOKEN";
            o.SuppressReadingTokenFromFormBody = true;
        });
        services.AddAuthorization(Authorization);
        services.AddRateLimiter(Throttling);
        services.AddSingleton<Action<IEndpointRouteBuilder>>(IdentityEndpoints.Map);
        return services;
    }

    private static void Secure(CookieBuilder cookie, string name)
    {
        cookie.Name = name;
        cookie.Path = "/";
        cookie.HttpOnly = true;
        cookie.SecurePolicy = CookieSecurePolicy.Always;
        cookie.SameSite = SameSiteMode.Lax;
    }

    private static void Authorization(AuthorizationOptions options)
    {
        options.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAssertion(_ => false).Build();
        options.AddPolicy("Identity.Session", policy => policy.RequireAuthenticatedUser());
        foreach (var role in new[] { Roles.Teacher, Roles.Admin, Roles.Student })
            options.AddPolicy("Identity." + role, policy => policy.RequireAuthenticatedUser().RequireRole(role));
        options.AddPolicy("Identity.Self", policy => policy.RequireAuthenticatedUser().RequireAssertion(ctx =>
            ctx.Resource is Guid id && Guid.TryParse(ctx.User.FindFirstValue(ClaimTypes.NameIdentifier), out var subject)
            && subject == id));
    }

    private static void Throttling(RateLimiterOptions options)
    {
        // Limit malformed requests too, even when routing selects a media-type fallback.
        options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        {
            var path = ctx.Request.Path;
            if (!path.StartsWithSegments("/api/auth", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/api/auth/logout", StringComparison.OrdinalIgnoreCase) ||
                path.Equals("/api/auth/logout-all", StringComparison.OrdinalIgnoreCase) ||
                !HttpMethods.IsPost(ctx.Request.Method))
                return RateLimitPartition.GetNoLimiter("unlimited");
            return RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1), PermitLimit = 60, QueueLimit = 0
                });
        });
        options.OnRejected = async (rejection, _) =>
        {
            var http = rejection.HttpContext;
            http.Response.Headers.RetryAfter = "60";
            await Results.Problem(statusCode: 429, extensions: new Dictionary<string, object?>(StringComparer.Ordinal)
                { ["retryAfterSeconds"] = 60 }).ExecuteAsync(http).ConfigureAwait(false);
        };
    }
}
