using System.Text.Json;
using Api.Collection;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Queue;

internal sealed record EnterCodesBody(IReadOnlyList<CodeBody>? Codes);

internal sealed record CodeBody
{
    public required Guid Id { get; init; }

    public required string Text { get; init; }

    public ItemKind? Kind { get; init; }

    // What holds for this copy, such as its place, by field.
    public IReadOnlyDictionary<string, JsonElement> Copy { get; init; } = new Dictionary<string, JsonElement>();
}

internal sealed record ChooseVersionBody(string? Query);

internal sealed record SearchAgainBody(ItemKind? Kind);

internal sealed record KeepReadyBody(IReadOnlyList<Guid>? Ids);

internal static class QueueEndpoints
{
    private const string Route = "/api/queue";
    private const int MaximumCodes = 500;
    private const int MaximumLength = 200;

    public static void MapQueue(this IEndpointRouteBuilder routes)
    {
        routes.MapGet(Route, ListAsync);
        routes.MapPost(Route, EnterAsync);
        routes.MapPost(Route + "/resume", Resume);
        routes.MapPost(Route + "/keep", KeepReadyAsync);
        routes.MapPost(Route + "/{id:guid}/version", ChooseVersionAsync);
        routes.MapPost(Route + "/{id:guid}/again", SearchAgainAsync);
        routes.MapPost(Route + "/{id:guid}/keep", KeepAsync);
        routes.MapPost(Route + "/{id:guid}/restore", RestoreAsync);
        routes.MapDelete(Route + "/{id:guid}", RemoveAsync);
    }

    private static async Task<Ok<QueueResponse>> ListAsync(IQueueRepository queue, QueuePauses pauses, CancellationToken cancellationToken)
    {
        var entries = await queue.ListOpenAsync(cancellationToken);
        return TypedResults.Ok(new QueueResponse(pauses.Current, [.. entries.Select(entry => entry.ToResponse())]));
    }

    private static async Task<Results<Ok<IReadOnlyList<QueueEntryResponse>>, ValidationProblem>> EnterAsync(EnterCodesBody body, EnterCodes enterCodes, CancellationToken cancellationToken)
    {
        if (body.Codes is not { Count: > 0 and <= MaximumCodes } codes)
        {
            return Invalid("codes", $"Give between 1 and {MaximumCodes} codes.");
        }

        if (codes.Any(code => string.IsNullOrWhiteSpace(code.Text) || code.Text.Trim().Length > MaximumLength))
        {
            return Invalid("codes", $"Give a barcode, the code on a disc or a title of at most {MaximumLength} characters.");
        }

        var entries = await enterCodes.ExecuteAsync([.. codes.Select(ToEntry)], cancellationToken);
        return TypedResults.Ok<IReadOnlyList<QueueEntryResponse>>([.. entries.Select(entry => entry.ToResponse())]);
    }

    private static NoContent Resume(QueuePauses pauses)
    {
        pauses.End();
        return TypedResults.NoContent();
    }

    private static async Task<Ok<IReadOnlyList<ItemResponse>>> KeepReadyAsync(KeepReadyBody body, KeepEntries keepEntries, CancellationToken cancellationToken)
    {
        var items = await keepEntries.KeepReadyAsync([.. (body.Ids ?? []).Select(id => new QueueEntryId(id))], cancellationToken);
        return TypedResults.Ok<IReadOnlyList<ItemResponse>>([.. items.Select(item => item.ToResponse())]);
    }

    private static async Task<Results<Ok<ItemResponse>, NotFound, ValidationProblem>> KeepAsync(Guid id, ItemInput input, KeepEntries keepEntries, CancellationToken cancellationToken) =>
        await keepEntries.KeepAsync(new QueueEntryId(id), input, cancellationToken) switch
        {
            KeepOutcome.Kept kept => TypedResults.Ok(kept.Item.ToResponse()),
            KeepOutcome.Refused refused => TypedResults.ValidationProblem(refused.Errors),
            _ => TypedResults.NotFound(),
        };

    private static async Task<Results<Ok<QueueEntryResponse>, NotFound, ValidationProblem>> ChooseVersionAsync(
        Guid id,
        ChooseVersionBody body,
        ChangeEntry changeEntry,
        TimeProvider time,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(body.Query) || body.Query.Length > MaximumLength)
        {
            return Invalid("query", "Give the question of the version.");
        }

        return Changed(await changeEntry.ExecuteAsync(new QueueEntryId(id), entry => entry.ChooseVersion(body.Query, time.GetUtcNow()), cancellationToken));
    }

    private static async Task<Results<Ok<QueueEntryResponse>, NotFound, ValidationProblem>> SearchAgainAsync(
        Guid id,
        SearchAgainBody body,
        ChangeEntry changeEntry,
        TimeProvider time,
        CancellationToken cancellationToken) =>
        Changed(await changeEntry.ExecuteAsync(new QueueEntryId(id), entry => entry.SearchAgain(body.Kind, time.GetUtcNow()), cancellationToken));

    private static async Task<Results<Ok<QueueEntryResponse>, NotFound, ValidationProblem>> RemoveAsync(Guid id, ChangeEntry changeEntry, TimeProvider time, CancellationToken cancellationToken) =>
        Changed(await changeEntry.ExecuteAsync(new QueueEntryId(id), entry => entry.Remove(time.GetUtcNow()), cancellationToken));

    private static async Task<Results<Ok<QueueEntryResponse>, NotFound, ValidationProblem>> RestoreAsync(Guid id, RestoreEntry restoreEntry, CancellationToken cancellationToken) =>
        Changed(await restoreEntry.ExecuteAsync(new QueueEntryId(id), cancellationToken));

    // What does not fit a field of a copy is dropped: a code is never refused for it.
    private static NewQueueEntry ToEntry(CodeBody code) => new(new QueueEntryId(code.Id), code.Text.Trim(), code.Kind, ItemInputs.ReadCopy(code.Kind, code.Copy));

    private static Results<Ok<QueueEntryResponse>, NotFound, ValidationProblem> Changed(QueueEntry? entry) =>
        entry is null ? TypedResults.NotFound() : TypedResults.Ok(entry.ToResponse());

    private static ValidationProblem Invalid(string field, string message) =>
        TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
