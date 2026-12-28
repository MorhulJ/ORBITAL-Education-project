using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Orbital.Lessons.Infrastructure.Persistence;

namespace Orbital.Lessons;

public static class LessonsModule
{
    public static IServiceCollection AddLessonsModule(this IServiceCollection services, string? connectionString)
    {
        return services.AddDbContext<LessonsDbContext>(options =>
            options.UseNpgsql(connectionString, postgres =>
                postgres.MigrationsHistoryTable("__EFMigrationsHistory", LessonsDbContext.Schema)));
    }
}
