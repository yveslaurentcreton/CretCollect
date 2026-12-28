using Api.Pictures;

namespace Api.Collection;

// What an item starts with. Its values are checked already.
internal sealed record ItemDraft
{
    public required ItemKind Kind { get; init; }

    public required string Title { get; init; }

    public required string? Barcode { get; init; }

    public required Picture? Picture { get; init; }

    public required FieldValues Details { get; init; }

    public required FieldValues Copy { get; init; }

    public required IReadOnlyList<Source> Sources { get; init; }
}

// One copy of something in the collection. Two copies of the same game are two items, so each has its own state and place.
internal sealed class Item
{
    private Item()
    {
    }

    public ItemId Id { get; private set; }

    public ItemKind Kind { get; private set; }

    public string Title { get; private set; } = "";

    public string? Barcode { get; private set; }

    public Picture? Picture { get; private set; }

    public FieldValues Details { get; private set; } = FieldValues.Empty;

    public FieldValues Copy { get; private set; } = FieldValues.Empty;

    public IReadOnlyList<Source> Sources { get; private set; } = [];

    public DateTimeOffset AddedAt { get; private set; }

    public DateTimeOffset ChangedAt { get; private set; }

    public static Item Add(ItemDraft draft, DateTimeOffset now) => new()
    {
        Id = ItemId.Create(),
        Kind = draft.Kind,
        Title = draft.Title,
        Barcode = draft.Barcode,
        Picture = draft.Picture,
        Details = draft.Details,
        Copy = draft.Copy,
        Sources = draft.Sources,
        AddedAt = now,
        ChangedAt = now,
    };

    // Another kind has other fields, so what does not exist there is dropped.
    public void Change(ItemDraft changed, DateTimeOffset now)
    {
        Kind = changed.Kind;
        Title = changed.Title;
        Barcode = changed.Barcode;
        Picture = changed.Picture;
        Details = changed.Details.Only(FieldCatalog.DetailsOf(changed.Kind));
        Copy = changed.Copy.Only(FieldCatalog.CopyOf(changed.Kind));
        ChangedAt = now;
    }

    public ItemDraft ToDraft() => new()
    {
        Kind = Kind,
        Title = Title,
        Barcode = Barcode,
        Picture = Picture,
        Details = Details,
        Copy = Copy,
        Sources = Sources,
    };
}
