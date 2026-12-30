using Api.Collection;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Places;

internal sealed record AddPlaceBody(string? Name);

internal sealed record ReplacePlaceBody(string? Name, string? By);

// Every answer is the list as it is afterwards.
internal static class PlaceEndpoints
{
    private const string Route = "/api/places";

    public static void MapPlaces(this IEndpointRouteBuilder routes)
    {
        routes.MapGet(Route, ListAsync);
        routes.MapPost(Route, AddAsync);
        routes.MapPost(Route + "/replace", ReplaceAsync);
    }

    private static async Task<Ok<IReadOnlyList<string>>> ListAsync(IPlaceRepository places, CancellationToken cancellationToken) =>
        TypedResults.Ok(await places.ListNamesAsync(cancellationToken));

    private static async Task<Results<Ok<IReadOnlyList<string>>, ValidationProblem>> AddAsync(AddPlaceBody body, AddPlace addPlace, CancellationToken cancellationToken) =>
        ReadName(body.Name) is { } name ? TypedResults.Ok(await addPlace.ExecuteAsync(name, cancellationToken)) : Invalid("name");

    private static async Task<Results<Ok<IReadOnlyList<string>>, ValidationProblem>> ReplaceAsync(ReplacePlaceBody body, ReplacePlace replacePlace, CancellationToken cancellationToken)
    {
        if (ReadName(body.Name) is not { } name)
        {
            return Invalid("name");
        }

        var by = ReadName(body.By);
        return by is null && !string.IsNullOrWhiteSpace(body.By) ? Invalid("by") : TypedResults.Ok(await replacePlace.ExecuteAsync(name, by, cancellationToken));
    }

    // Null when it does not fit the field of an item.
    private static string? ReadName(string? text) => text?.Trim() is { Length: > 0 and <= FieldReader.MaximumText } name ? name : null;

    private static ValidationProblem Invalid(string field) =>
        TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [$"Give a name of at most {FieldReader.MaximumText} characters."] });
}
