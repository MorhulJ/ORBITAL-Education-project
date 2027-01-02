using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Orbital.Identity.Domain;
using Orbital.Identity.Infrastructure;
using Orbital.Identity.Infrastructure.Persistence;

namespace Orbital.Identity.Features;

internal static class Registration
{
    internal sealed record Request(string? Email, string? DisplayName, string? Password);
    internal sealed record Verification(string? Token);

    internal static bool ValidEmail(string? email) => email is { Length: > 0 and <= 254 } &&
        !email.Any(char.IsWhiteSpace) && !email.Any(char.IsControl) && new EmailAddressAttribute().IsValid(email);

    internal static bool ValidPassword(string? password) => password is { Length: >= 12 and <= 128 }
        && !string.IsNullOrWhiteSpace(password);

    internal static bool TryProof(string? token, out Guid userId, out string proof)
    {
        userId = Guid.Empty;
        proof = string.Empty;
        if (token is not { Length: > 33 and <= 2048 } || token[32] != '.' ||
            !Guid.TryParseExact(token.AsSpan(0, 32), "N", out userId))
            return false;
        proof = token[33..];
        return true;
    }

    internal static async Task<IResult> Register(Request request, UserManager<Account> users,
        IdentityDbContext db, DevelopmentMail mail, CancellationToken cancellationToken)
    {
        if (!mail.Enabled)
            return IdentityEndpoints.Failure(503, "unavailable");
        var name = request.DisplayName?.Trim();
        if (!ValidEmail(request.Email) || !request.Email!.EndsWith("@example.invalid", StringComparison.OrdinalIgnoreCase)
            || !ValidPassword(request.Password) || name is not { Length: > 0 and <= 40 } || name.Any(char.IsControl))
            return IdentityEndpoints.Invalid();

        var account = new Account
        {
            Id = Guid.NewGuid(), Email = request.Email, UserName = request.Email, DisplayName = name
        };
        var transaction = await db.Database.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        await using var lifetime = transaction.ConfigureAwait(false);
        try
        {
            var created = await users.CreateAsync(account, request.Password!).ConfigureAwait(false);
            if (!created.Succeeded)
            {
                return created.Errors.All(e => e.Code is "DuplicateEmail" or "DuplicateUserName")
                    ? Results.Accepted() : IdentityEndpoints.Invalid();
            }
            var assigned = await users.AddToRoleAsync(account, Roles.Teacher).ConfigureAwait(false);
            if (!assigned.Succeeded)
                return IdentityEndpoints.Failure(503, "unavailable");
            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException
               { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "EmailIndex" or "UserNameIndex" })
        {
            return Results.Accepted();
        }

        var proof = await users.GenerateEmailConfirmationTokenAsync(account).ConfigureAwait(false);
        mail.Deliver(request.Email, "verify", account.Id, proof);
        return Results.Accepted();
    }

    internal static async Task<IResult> Confirm(Verification request, UserManager<Account> users)
    {
        if (TryProof(request.Token, out var id, out var proof))
        {
            var user = await users.FindByIdAsync(id.ToString()).ConfigureAwait(false);
            if (user is { EmailConfirmed: false } &&
                (await users.ConfirmEmailAsync(user, proof).ConfigureAwait(false)).Succeeded)
                return Results.NoContent();
        }
        return IdentityEndpoints.Failure(400, "invalid_token");
    }
}
