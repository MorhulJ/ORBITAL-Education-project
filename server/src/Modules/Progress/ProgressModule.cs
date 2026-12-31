using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Orbital.Progress.Infrastructure.Persistence;

namespace Orbital.Progress;

public static class ProgressModule
{
    public static IServiceCollection AddProgressModule(this IServiceCollection services, string? connectionString)
    {
        return services.AddDbContext<ProgressDbContext>(options =>
            options.UseNpgsql(connectionString, postgres =>
                postgres.MigrationsHistoryTable("__EFMigrationsHistory", ProgressDbContext.Schema)));
    }
}
