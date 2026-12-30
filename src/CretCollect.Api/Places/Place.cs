using System.Text.Json.Nodes;
using Api.Collection;

namespace Api.Places;

// A place that the user listed to choose from. An item holds the name of its place as text, so a place that is not in the
// list is no mistake.
internal sealed class Place
{
    // The field of a copy that holds it.
    private const string Field = "location";

    private Place()
    {
    }

    public string Name { get; private set; } = "";

    public static Place Named(string name) => new() { Name = name };

    public static bool Holds(string name, FieldValues copy) => copy.Find(Field)?.GetValue<string>() == name;

    public static FieldValues Move(FieldValues copy, string? to) => copy.With([KeyValuePair.Create(Field, to is null ? null : (JsonNode?)JsonValue.Create(to))]);
}
