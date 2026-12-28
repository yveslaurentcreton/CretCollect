using Api.Pictures;

namespace Api.Collection;

internal sealed record ItemResponse
{
    public required Guid Id { get; init; }

    public required ItemKind Kind { get; init; }

    public required string Title { get; init; }

    public required string? Barcode { get; init; }

    public required Picture? Picture { get; init; }

    public required FieldValues Details { get; init; }

    public required FieldValues Copy { get; init; }

    public required DateTimeOffset AddedAt { get; init; }

    public required DateTimeOffset ChangedAt { get; init; }
}

internal sealed record CollectionResponse(string Version, IReadOnlyList<ItemResponse> Items);

internal static class ItemMappings
{
    public static ItemResponse ToResponse(this Item item) => new()
    {
        Id = item.Id.Value,
        Kind = item.Kind,
        Title = item.Title,
        Barcode = item.Barcode,
        Picture = item.Picture,
        Details = item.Details,
        Copy = item.Copy,
        AddedAt = item.AddedAt,
        ChangedAt = item.ChangedAt,
    };
}
