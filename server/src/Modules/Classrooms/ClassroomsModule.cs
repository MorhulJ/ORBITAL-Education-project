using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Orbital.Classrooms.Infrastructure.Persistence;

namespace Orbital.Classrooms;

public static class ClassroomsModule
{
    public static IServiceCollection AddClassroomsModule(this IServiceCollection services, string? connectionString)
    {
        return services.AddDbContext<ClassroomsDbContext>(options =>
            options.UseNpgsql(connectionString, postgres =>
                postgres.MigrationsHistoryTable("__EFMigrationsHistory", ClassroomsDbContext.Schema)));
    }
}
