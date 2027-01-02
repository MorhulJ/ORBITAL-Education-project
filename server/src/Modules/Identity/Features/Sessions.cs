using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Orbital.Identity.Domain;
using Orbital.Identity.Infrastructure.Persistence;

namespace Orbital.Identity.Features;

internal static class Sessions
{
    internal static readonly TimeSpan Lifetime = TimeSpan.FromHours(8);
    private const string Scheme = CookieAuthenticationDefaults.AuthenticationScheme;

    internal sealed record View(
        [property: JsonPropertyName("id")] Guid Id,
        [property: JsonPropertyName("displayName")] string DisplayName,
        [property: JsonPropertyName("role")] string Role);

    internal static async Task<IResult> Issue(HttpContext http, IdentityDbContext db, Account user, string role)
    {
        var now = DateTimeOffset.UtcNow;
        var session = new LoginSession
        {
            Id = Guid.NewGuid(), UserId = user.Id, SecurityStamp = user.SecurityStamp!,
            IssuedAt = now, ExpiresAt = now.Add(Lifetime)
        };
        var cancellation = http.RequestAborted;
        await db.Sessions.Where(s => s.ExpiresAt <= now).ExecuteDeleteAsync(cancellation).ConfigureAwait(false);
        db.Sessions.Add(session);
        await db.SaveChangesAsync(cancellation).ConfigureAwait(false);
        var identity = new ClaimsIdentity([
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Sid, session.Id.ToString()),
            new Claim(ClaimTypes.Role, role)
        ], Scheme);
        await http.SignInAsync(Scheme, new ClaimsPrincipal(identity), new AuthenticationProperties
        {
            IsPersistent = true, AllowRefresh = false, ExpiresUtc = session.ExpiresAt
        }).ConfigureAwait(false);
        return Results.Json(new View(user.Id, user.DisplayName, role.ToLowerInvariant()), IdentityJson.Default.View);
    }

    internal static IResult Me(HttpContext http) =>
        Results.Json((View)http.Items[typeof(View)]!, IdentityJson.Default.View);

    internal static async Task<IResult> Logout(HttpContext http, IdentityDbContext db)
    {
        var id = Guid.Parse(http.User.FindFirstValue(ClaimTypes.Sid)!);
        await db.Sessions.Where(s => s.Id == id).ExecuteDeleteAsync(http.RequestAborted).ConfigureAwait(false);
        await http.SignOutAsync(Scheme).ConfigureAwait(false);
        return Results.NoContent();
    }

    internal static async Task<IResult> LogoutAll(HttpContext http, UserManager<Account> users)
    {
        var user = await users.GetUserAsync(http.User).ConfigureAwait(false);
        if (user is null || !(await users.UpdateSecurityStampAsync(user).ConfigureAwait(false)).Succeeded)
            return IdentityEndpoints.Failure(401, "session_expired");
        await http.SignOutAsync(Scheme).ConfigureAwait(false);
        return Results.NoContent();
    }
}
