using Microsoft.EntityFrameworkCore;

namespace Orbital.Classrooms.Infrastructure.Persistence;

internal sealed class ClassroomsDbContext(DbContextOptions<ClassroomsDbContext> options) : DbContext(options)
{
    internal const string Schema = "classrooms";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
    }
}
