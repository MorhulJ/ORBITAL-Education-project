using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Orbital.Identity.Features;
using Orbital.Identity.Infrastructure.Persistence;

namespace Orbital.Identity.Infrastructure;

internal sealed class SessionEvents(IdentityDbContext db) : CookieAuthenticationEvents
{
    public override async Task ValidatePrincipal(CookieValidatePrincipalContext context)
    {
        var http = context.HttpContext;
        var principal = context.Principal;
        if (principal is not null && Guid.TryParse(principal.FindFirstValue(ClaimTypes.Sid), out var sid) &&
            Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var subject))
        {
            var role = principal.FindFirstValue(ClaimTypes.Role);
            var now = DateTimeOffset.UtcNow;
            var current = await (
                from s in db.Sessions
                join u in db.Users on s.UserId equals u.Id
                join link in db.UserRoles on u.Id equals link.UserId
                join r in db.Roles on link.RoleId equals r.Id
                where s.Id == sid && u.Id == subject && s.ExpiresAt > now &&
                    s.SecurityStamp == u.SecurityStamp && u.EmailConfirmed && r.Name == role
                select new { u.Id, u.DisplayName }).SingleOrDefaultAsync(http.RequestAborted).ConfigureAwait(false);
            if (current is not null && role is Domain.Roles.Admin or Domain.Roles.Teacher)
            {
                http.Items[typeof(Sessions.View)] = new Sessions.View(current.Id, current.DisplayName, role.ToLowerInvariant());
                return;
            }
        }
        context.RejectPrincipal();
        await http.SignOutAsync(context.Scheme.Name).ConfigureAwait(false);
    }

    public override Task RedirectToLogin(RedirectContext<CookieAuthenticationOptions> context)
    {
        context.Response.Headers.WWWAuthenticate = "Session realm=\"orbital\"";
        var expired = context.Request.Cookies.ContainsKey(context.Options.Cookie.Name!);
        return IdentityEndpoints.Failure(401, expired ? "session_expired" : "session_required")
            .ExecuteAsync(context.HttpContext);
    }

    public override Task RedirectToAccessDenied(RedirectContext<CookieAuthenticationOptions> context) =>
        IdentityEndpoints.Failure(403, "forbidden").ExecuteAsync(context.HttpContext);
}
