using Microsoft.EntityFrameworkCore;

namespace Orbital.Guide.Infrastructure.Persistence;

internal sealed class GuideDbContext(DbContextOptions<GuideDbContext> options) : DbContext(options)
{
    internal const string Schema = "guide";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
    }
}
