using Microsoft.AspNetCore.Identity;

namespace Orbital.Identity.Domain;

internal sealed class Account : IdentityUser<Guid>
{
    public required string DisplayName { get; set; }
}
