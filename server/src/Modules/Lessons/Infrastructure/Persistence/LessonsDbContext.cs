using Microsoft.EntityFrameworkCore;

namespace Orbital.Lessons.Infrastructure.Persistence;

internal sealed class LessonsDbContext(DbContextOptions<LessonsDbContext> options) : DbContext(options)
{
    internal const string Schema = "lessons";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
    }
}
