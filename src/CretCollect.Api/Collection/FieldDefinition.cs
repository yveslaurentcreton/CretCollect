using System.Text.Json.Serialization;

namespace Api.Collection;

[JsonConverter(typeof(JsonStringEnumConverter<FieldForm>))]
internal enum FieldForm
{
    Text,
    LongText,
    List,
    Number,
    Date,
    Price,
    Choice,
    Rating,

    // The name of a place, out of the list of the user.
    Place,
}

internal sealed record FieldChoice(string Key, IReadOnlyDictionary<string, string> Name);

// One entry of fields.json.
internal sealed record FieldDefinition
{
    public required string Key { get; init; }

    public required IReadOnlyList<ItemKind> Kinds { get; init; }

    public required FieldForm Form { get; init; }

    // By language.
    public required IReadOnlyDictionary<string, string> Name { get; init; }

    public string? Unit { get; init; }

    // Offered while typing. Any other value is accepted as well.
    public IReadOnlyList<string> Suggestions { get; init; } = [];

    // The only values, for a field that the application does something with.
    public IReadOnlyList<FieldChoice> Choices { get; init; } = [];

    public bool Filter { get; init; }

    // Whether the value tells versions of one title apart. Then a disagreement between pages is for the user to settle.
    public bool Telling { get; init; }
}
