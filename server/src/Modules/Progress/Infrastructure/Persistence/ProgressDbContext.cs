using Microsoft.EntityFrameworkCore;

namespace Orbital.Progress.Infrastructure.Persistence;

internal sealed class ProgressDbContext(DbContextOptions<ProgressDbContext> options) : DbContext(options)
{
    internal const string Schema = "progress";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
    }
}
