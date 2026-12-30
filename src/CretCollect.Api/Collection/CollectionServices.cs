namespace Api.Collection;

internal static class CollectionServices
{
    public static IServiceCollection AddCollection(this IServiceCollection services)
    {
        services.AddOptions<CollectionOptions>().BindConfiguration(CollectionOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.AddScoped<ItemInputs>();
        services.AddScoped<AddItem>();
        services.AddScoped<ChangeItems>();
        services.AddScoped<DeleteItem>();
        return services;
    }
}
