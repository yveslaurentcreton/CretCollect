using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Api.Collection;

internal sealed record KindDefinition
{
    public required ItemKind Key { get; init; }

    public required IReadOnlyDictionary<string, string> Name { get; init; }

    public required IReadOnlyDictionary<string, string> Plural { get; init; }
}

// What fields.json defines: the fields of a product, and those of one's own copy of it.
internal static class FieldCatalog
{
    private const string File = "fields.json";

    private static readonly JsonSerializerOptions Reading = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false) },
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    };

    private static readonly Definitions All = Load();

    public static IReadOnlyList<KindDefinition> Kinds => All.Kinds;

    public static IEnumerable<FieldDefinition> DetailsOf(ItemKind kind) => All.Details.Where(field => field.Kinds.Contains(kind));

    public static IEnumerable<FieldDefinition> CopyOf(ItemKind kind) => All.Copy.Where(field => field.Kinds.Contains(kind));

    private static Definitions Load()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(File)!;
        return JsonSerializer.Deserialize<Definitions>(stream, Reading)!;
    }

    private sealed record Definitions
    {
        public required IReadOnlyList<KindDefinition> Kinds { get; init; }

        public required IReadOnlyList<FieldDefinition> Details { get; init; }

        public required IReadOnlyList<FieldDefinition> Copy { get; init; }
    }
}
