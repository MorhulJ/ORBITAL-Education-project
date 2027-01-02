namespace Orbital.Identity.Domain;

internal sealed class LoginSession
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public required string SecurityStamp { get; init; }
    public DateTimeOffset IssuedAt { get; init; }
    public DateTimeOffset ExpiresAt { get; init; }
}
