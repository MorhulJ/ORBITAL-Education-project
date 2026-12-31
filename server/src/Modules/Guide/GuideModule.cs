using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Orbital.Guide.Infrastructure.Persistence;

namespace Orbital.Guide;

public static class GuideModule
{
    public static IServiceCollection AddGuideModule(this IServiceCollection services, string? connectionString)
    {
        return services.AddDbContext<GuideDbContext>(options =>
            options.UseNpgsql(connectionString, postgres =>
                postgres.MigrationsHistoryTable("__EFMigrationsHistory", GuideDbContext.Schema)));
    }
}
