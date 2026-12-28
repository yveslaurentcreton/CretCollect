using System.Reflection;
using Api.Collection;
using Api.Lookups;
using Microsoft.Extensions.Options;

namespace Api;

internal sealed record AboutResponse(string Name, string Version, string Currency, bool LooksUp);

internal static class AboutEndpoints
{
    private static readonly Assembly Application = typeof(AboutEndpoints).Assembly;

    public static void MapAbout(this IEndpointRouteBuilder routes) => routes.MapGet("/api/about", (IOptions<CollectionOptions> collection, IOptions<LookupOptions> lookups) =>
        TypedResults.Ok(new AboutResponse(
            Application.GetCustomAttribute<AssemblyProductAttribute>()!.Product,
            Application.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion,
            collection.Value.Currency,
            lookups.Value.IsOn)));
}
