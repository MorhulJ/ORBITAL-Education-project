using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Orbital.Identity.Domain;
using Orbital.Identity.Infrastructure;
using Orbital.Identity.Infrastructure.Persistence;

namespace Orbital.Identity.Features;

internal static class Credentials
{
    internal sealed record SignIn(string? Email, string? Password);
    internal sealed record Recovery(string? Email);
    internal sealed record Reset(string? Token, string? NewPassword);
    internal sealed record Update(string? CurrentPassword, string? NewPassword);

    internal static async Task<IResult> Login(SignIn request, HttpContext http,
        UserManager<Account> users, IdentityDbContext db, IPasswordHasher<Account> hasher)
    {
        if (!Registration.ValidEmail(request.Email) || request.Password is not { Length: > 0 and <= 128 })
            return IdentityEndpoints.Invalid();

        var denied = IdentityEndpoints.Failure(401, "invalid_credentials");
        var user = await users.FindByEmailAsync(request.Email!).ConfigureAwait(false);
        if (user is null || await users.IsLockedOutAsync(user).ConfigureAwait(false))
        {
            // Do equivalent password work for unknown and locked users.
            _ = hasher.HashPassword(new Account { DisplayName = string.Empty }, request.Password);
            return denied;
        }

        if (!await users.CheckPasswordAsync(user, request.Password).ConfigureAwait(false))
        {
            await users.AccessFailedAsync(user).ConfigureAwait(false);
            return denied;
        }
        if (!user.EmailConfirmed)
            return IdentityEndpoints.Failure(403, "verification_required");

        var roles = await users.GetRolesAsync(user).ConfigureAwait(false);
        if (roles is not [Roles.Admin or Roles.Teacher])
            return denied;
        if (!(await users.ResetAccessFailedCountAsync(user).ConfigureAwait(false)).Succeeded)
            return denied;
        return await Sessions.Issue(http, db, user, roles[0]).ConfigureAwait(false);
    }

    internal static async Task<IResult> RequestReset(Recovery request, UserManager<Account> users, DevelopmentMail mail)
    {
        if (!mail.Enabled)
            return IdentityEndpoints.Failure(503, "unavailable");
        if (!Registration.ValidEmail(request.Email))
            return IdentityEndpoints.Invalid();
        var user = await users.FindByEmailAsync(request.Email!).ConfigureAwait(false);
        if (user is { EmailConfirmed: true, Email: not null } &&
            user.Email.EndsWith("@example.invalid", StringComparison.OrdinalIgnoreCase))
        {
            var proof = await users.GeneratePasswordResetTokenAsync(user).ConfigureAwait(false);
            mail.Deliver(user.Email, "reset", user.Id, proof);
        }
        return Results.Accepted();
    }

    internal static async Task<IResult> CompleteReset(Reset request, UserManager<Account> users)
    {
        if (!Registration.ValidPassword(request.NewPassword))
            return IdentityEndpoints.Invalid();
        if (Registration.TryProof(request.Token, out var id, out var proof))
        {
            var user = await users.FindByIdAsync(id.ToString()).ConfigureAwait(false);
            if (user is { EmailConfirmed: true } &&
                (await users.ResetPasswordAsync(user, proof, request.NewPassword!).ConfigureAwait(false)).Succeeded)
                return Results.NoContent();
        }
        return IdentityEndpoints.Failure(400, "invalid_token");
    }

    internal static async Task<IResult> Change(Update request, HttpContext http,
        UserManager<Account> users, IdentityDbContext db)
    {
        if (!Registration.ValidPassword(request.NewPassword) ||
            request.CurrentPassword is not { Length: > 0 and <= 128 })
            return IdentityEndpoints.Invalid();
        var user = await users.GetUserAsync(http.User).ConfigureAwait(false);
        if (user is null || !(await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword!)
                .ConfigureAwait(false)).Succeeded)
            return IdentityEndpoints.Failure(401, "invalid_credentials");

        var role = (await users.GetRolesAsync(user).ConfigureAwait(false)).Single();
        return await Sessions.Issue(http, db, user, role).ConfigureAwait(false);
    }
}
