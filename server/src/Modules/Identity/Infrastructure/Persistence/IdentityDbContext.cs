using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Orbital.Identity.Domain;

namespace Orbital.Identity.Infrastructure.Persistence;

internal sealed class IdentityDbContext(DbContextOptions<IdentityDbContext> options)
    : IdentityDbContext<Account, IdentityRole<Guid>, Guid>(options)
{
    internal const string Schema = "identity";
    internal DbSet<LoginSession> Sessions => Set<LoginSession>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.HasDefaultSchema(Schema);
        var users = builder.Entity<Account>();
        users.Property(u => u.DisplayName).HasMaxLength(40);
        users.HasIndex(u => u.NormalizedEmail).IsUnique();
        users.ToTable("AspNetUsers", t => t.HasCheckConstraint("CK_NonblankName",
            """length(btrim("DisplayName")) > 0"""));

        var roles = builder.Entity<IdentityRole<Guid>>();
        roles.HasData(
            Role("ac97dbe6-316d-4529-9da2-79c5369c1041", Domain.Roles.Teacher),
            Role("e366cc87-1e40-421b-a330-49af98901771", Domain.Roles.Student),
            Role("728cb49a-ea1a-49ab-b4c3-0c1d36192eaf", Domain.Roles.Admin));
        builder.Entity<IdentityUserRole<Guid>>().HasIndex(r => r.UserId).IsUnique();

        var sessions = builder.Entity<LoginSession>();
        sessions.ToTable("Sessions", t => t.HasCheckConstraint("CK_SessionExpiry",
            "\"ExpiresAt\" > \"IssuedAt\""));
        sessions.HasOne<Account>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        sessions.HasIndex(s => s.ExpiresAt);
    }

    private static IdentityRole<Guid> Role(string id, string name) => new()
    {
        Id = Guid.Parse(id), Name = name, NormalizedName = name.ToUpperInvariant(), ConcurrencyStamp = id
    };
}
