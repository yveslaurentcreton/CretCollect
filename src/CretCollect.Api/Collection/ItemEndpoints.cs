using Api.Live;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Collection;

internal sealed record ChangeSeveralBody(IReadOnlyList<OneOfSeveral>? Items);

internal static class ItemEndpoints
{
    private const string Route = "/api/items";

    public static void MapItems(this IEndpointRouteBuilder routes)
    {
        routes.MapGet(Route, ListAsync);
        routes.MapPost(Route, AddAsync);
        routes.MapPatch(Route, ChangeSeveralAsync);
        routes.MapPatch(Route + "/{id:guid}", ChangeAsync);
        routes.MapDelete(Route + "/{id:guid}", DeleteAsync);
        routes.MapGet(Route + "/{id:guid}/sources", ReadSourcesAsync);
    }

    // The whole collection at once: a device keeps it, and searches and filters by itself.
    private static async Task<Results<Ok<CollectionResponse>, StatusCodeHttpResult>> ListAsync(
        IItemRepository items,
        Changes changes,
        HttpContext context,
        CancellationToken cancellationToken)
    {
        // Read before the items, so a change in between leads to one refresh too many and never to one too few.
        var version = changes.CollectionVersion;
        var tag = $"\"{version}\"";
        context.Response.Headers.ETag = tag;
        context.Response.Headers.CacheControl = "no-cache";
        if (context.Request.GetTypedHeaders().IfNoneMatch.Any(known => known.Tag == tag))
        {
            return TypedResults.StatusCode(StatusCodes.Status304NotModified);
        }

        var list = await items.ListAsync(cancellationToken);
        return TypedResults.Ok(new CollectionResponse(version, [.. list.Select(item => item.ToResponse())]));
    }

    private static async Task<Results<Created<ItemResponse>, ValidationProblem>> AddAsync(ItemInput input, AddItem addItem, CancellationToken cancellationToken) =>
        await addItem.ExecuteAsync(input, cancellationToken) switch
        {
            AddItemOutcome.Added added => TypedResults.Created($"{Route}/{added.Item.Id.Value}", added.Item.ToResponse()),
            AddItemOutcome.Refused refused => TypedResults.ValidationProblem(refused.Errors),
            _ => throw new System.Diagnostics.UnreachableException(),
        };

    private static async Task<Results<Ok<ItemResponse>, NotFound, ValidationProblem>> ChangeAsync(Guid id, ItemInput input, ChangeItems changeItems, CancellationToken cancellationToken) =>
        await changeItems.ExecuteAsync(new Dictionary<ItemId, ItemInput> { [new ItemId(id)] = input }, cancellationToken) switch
        {
            ChangeItemsOutcome.Changed { Items: [var item] } => TypedResults.Ok(item.ToResponse()),
            ChangeItemsOutcome.Refused refused => TypedResults.ValidationProblem(refused.Errors),
            _ => TypedResults.NotFound(),
        };

    private static async Task<Results<Ok<IReadOnlyList<ItemResponse>>, ValidationProblem>> ChangeSeveralAsync(ChangeSeveralBody body, ChangeItems changeItems, CancellationToken cancellationToken)
    {
        var inputs = (body.Items ?? []).DistinctBy(item => item.Id).ToDictionary(item => new ItemId(item.Id), ItemInput (item) => item);
        return await changeItems.ExecuteAsync(inputs, cancellationToken) switch
        {
            ChangeItemsOutcome.Changed changed => TypedResults.Ok<IReadOnlyList<ItemResponse>>([.. changed.Items.Select(item => item.ToResponse())]),
            ChangeItemsOutcome.Refused refused => TypedResults.ValidationProblem(refused.Errors),
            _ => throw new System.Diagnostics.UnreachableException(),
        };
    }

    private static async Task<Results<NoContent, NotFound>> DeleteAsync(Guid id, DeleteItem deleteItem, CancellationToken cancellationToken) =>
        await deleteItem.ExecuteAsync(new ItemId(id), cancellationToken) ? TypedResults.NoContent() : TypedResults.NotFound();

    private static async Task<Results<Ok<IReadOnlyList<Source>>, NotFound>> ReadSourcesAsync(Guid id, IItemRepository items, CancellationToken cancellationToken) =>
        await items.FindAsync(new ItemId(id), cancellationToken) is { } item ? TypedResults.Ok(item.Sources) : TypedResults.NotFound();
}
