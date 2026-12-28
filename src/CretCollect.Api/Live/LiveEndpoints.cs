namespace Api.Live;

internal static class LiveEndpoints
{
    public static void MapLive(this IEndpointRouteBuilder routes) => routes.MapGet("/api/events", (Changes changes, CancellationToken cancellationToken) =>
        TypedResults.ServerSentEvents(changes.ListenAsync(cancellationToken)));
}
