using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.Options;

namespace Api.Lookups;

// IsOn: whether an address is set. The rest is null when CretProduct does not answer.
internal sealed record LookupServiceResponse(bool IsOn, LookupServiceStatus? Status);

internal static class LookupServices
{
    private static readonly TimeSpan Patience = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan StatusPatience = TimeSpan.FromSeconds(4);

    public static IServiceCollection AddLookups(this IServiceCollection services)
    {
        services.AddOptions<LookupOptions>().BindConfiguration(LookupOptions.Section).ValidateDataAnnotations().ValidateOnStart();

        // Without the usual retries: the queue tries again itself, and shows that it does.
        services.AddHttpClient<ILookupClient, CretProductClient>((provider, http) =>
        {
            var options = provider.GetRequiredService<IOptions<LookupOptions>>().Value;
            http.BaseAddress = options.IsOn ? new Uri(options.Address.TrimEnd('/') + "/") : null;
            http.Timeout = Patience;
        });
        return services;
    }

    public static void MapLookupService(this IEndpointRouteBuilder routes) => routes.MapGet("/api/lookup-service", ReadAsync);

    private static async Task<Ok<LookupServiceResponse>> ReadAsync(ILookupClient lookups, IOptions<LookupOptions> options, CancellationToken cancellationToken)
    {
        if (!options.Value.IsOn)
        {
            return TypedResults.Ok(new LookupServiceResponse(IsOn: false, null));
        }

        using var patience = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        patience.CancelAfter(StatusPatience);
        try
        {
            return TypedResults.Ok(new LookupServiceResponse(IsOn: true, await lookups.ReadStatusAsync(patience.Token)));
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return TypedResults.Ok(new LookupServiceResponse(IsOn: true, null));
        }
    }
}
