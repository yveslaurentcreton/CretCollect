using System.Text.Json;
using System.Text.Json.Nodes;
using Api.Pictures;

namespace Api.Collection;

// What a user fills in or changes. What is absent stays as it is; an empty value removes it.
internal record ItemInput
{
    public ItemKind? Kind { get; init; }

    public string? Title { get; init; }

    public string? Barcode { get; init; }

    public string? PictureId { get; init; }

    public IReadOnlyDictionary<string, JsonElement> Details { get; init; } = new Dictionary<string, JsonElement>();

    public IReadOnlyDictionary<string, JsonElement> Copy { get; init; } = new Dictionary<string, JsonElement>();
}

internal sealed record OneOfSeveral : ItemInput
{
    public required Guid Id { get; init; }
}

internal abstract record ItemInputOutcome
{
    private ItemInputOutcome()
    {
    }

    public sealed record Accepted(ItemDraft Draft) : ItemInputOutcome;

    // By field, such as "title" or "details.platform".
    public sealed record Refused(IDictionary<string, string[]> Errors) : ItemInputOutcome;
}

// Applies what a user filled in to what is there, and checks it against the fields.
internal sealed class ItemInputs(PictureStore pictures)
{
    private const int MaximumTitle = 300;

    private readonly PictureStore _pictures = pictures;

    public async Task<ItemInputOutcome> ApplyAsync(ItemInput input, ItemDraft draft, CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>();
        var kind = input.Kind ?? draft.Kind;
        var title = (input.Title ?? draft.Title).Trim();
        if (title.Length is 0 or > MaximumTitle)
        {
            errors["title"] = [$"Give a title of at most {MaximumTitle} characters."];
        }

        var applied = new ItemDraft
        {
            Kind = kind,
            Title = title,
            Barcode = ReadBarcode(input.Barcode, draft.Barcode, errors),
            Picture = await ReadPictureAsync(input.PictureId, draft.Picture, errors, cancellationToken),
            Details = draft.Details.With(ReadFields("details", FieldCatalog.DetailsOf(kind), input.Details, errors)).Only(FieldCatalog.DetailsOf(kind)),
            Copy = draft.Copy.With(ReadFields("copy", FieldCatalog.CopyOf(kind), input.Copy, errors)).Only(FieldCatalog.CopyOf(kind)),
            Sources = draft.Sources,
        };
        return errors.Count == 0 ? new ItemInputOutcome.Accepted(applied) : new ItemInputOutcome.Refused(errors);
    }

    // Only the fields of one's own copy, for a code that is not known yet.
    public static FieldValues ReadCopy(ItemKind? kind, IReadOnlyDictionary<string, JsonElement> input)
    {
        var known = kind is null ? FieldCatalog.Kinds.SelectMany(definition => FieldCatalog.CopyOf(definition.Key)) : FieldCatalog.CopyOf(kind.Value);
        return FieldValues.Empty.With(ReadFields("copy", known.DistinctBy(field => field.Key), input, []));
    }

    private static string? ReadBarcode(string? input, string? current, Dictionary<string, string[]> errors)
    {
        if (input is null)
        {
            return current;
        }

        if (string.IsNullOrWhiteSpace(input))
        {
            return null;
        }

        if (Barcode.Read(input) is not { } barcode)
        {
            errors["barcode"] = ["This is not a barcode, or its check digit is wrong."];
            return current;
        }

        return barcode;
    }

    private async Task<Picture?> ReadPictureAsync(string? input, Picture? current, Dictionary<string, string[]> errors, CancellationToken cancellationToken)
    {
        if (input is null || input == current?.Id)
        {
            return current;
        }

        if (input.Length == 0)
        {
            return null;
        }

        if (await _pictures.FindAsync(input, cancellationToken) is not { } picture)
        {
            errors["pictureId"] = ["This picture does not exist."];
            return current;
        }

        return picture;
    }

    private static List<KeyValuePair<string, JsonNode?>> ReadFields(string part, IEnumerable<FieldDefinition> fields, IReadOnlyDictionary<string, JsonElement> input, Dictionary<string, string[]> errors)
    {
        var known = fields.ToDictionary(field => field.Key);
        var values = new List<KeyValuePair<string, JsonNode?>>();
        foreach (var (key, given) in input)
        {
            if (known.TryGetValue(key, out var field) && FieldReader.TryRead(field, given, out var value))
            {
                values.Add(KeyValuePair.Create(key, value));
            }
            else
            {
                errors[$"{part}.{key}"] = [known.ContainsKey(key) ? "This is not a value for this field." : "This field does not exist for this kind."];
            }
        }

        return values;
    }
}
