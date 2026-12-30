using Api.Collection;
using Api.Places;
using Api.Queue;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Api.Data;

internal static class DataServices
{
    public static IServiceCollection AddData(this IServiceCollection services)
    {
        services.AddOptions<DataOptions>().BindConfiguration(DataOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.AddDbContext<CollectionDbContext>((provider, options) =>
            options.UseSqlite($"Data Source={provider.GetRequiredService<IOptions<DataOptions>>().Value.DatabaseFile}"));
        services.AddScoped<IUnitOfWork>(provider => provider.GetRequiredService<CollectionDbContext>());
        services.AddScoped<IItemRepository, ItemRepository>();
        services.AddScoped<IQueueRepository, QueueRepository>();
        services.AddScoped<IPlaceRepository, PlaceRepository>();
        services.AddHostedService<Housekeeping>();
        return services;
    }

    public static async Task MigrateDatabaseAsync(this WebApplication app)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(app.Services.GetRequiredService<IOptions<DataOptions>>().Value.DatabaseFile)!);
        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<CollectionDbContext>().Database.MigrateAsync();
    }
}
