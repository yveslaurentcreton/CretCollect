namespace Api.Places;

internal static class PlaceServices
{
    public static IServiceCollection AddPlaces(this IServiceCollection services)
    {
        services.AddScoped<AddPlace>();
        services.AddScoped<ReplacePlace>();
        return services;
    }
}
