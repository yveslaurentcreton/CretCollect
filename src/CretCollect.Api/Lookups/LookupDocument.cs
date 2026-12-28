using System.Text.Json;

namespace Api.Lookups;

// What CretProduct answers, as far as it is used here. Its lists may get new values, so they are read as text.
internal sealed record LookupDocument
{
    public const string Found = "found";
    public const string Uncertain = "uncertain";
    public const string NotFound = "notFound";
    public const string Failed = "failed";

    public required Guid Id { get; init; }

    public required string Status { get; init; }

    public LookupProgress? Progress { get; init; }

    public IReadOnlyList<string> Doubts { get; init; } = [];

    public string? Error { get; init; }

    public LookupProduct? Product { get; init; }

    public IReadOnlyList<LookupVersion> Versions { get; init; } = [];

    public IReadOnlyList<LookupAttribute> Attributes { get; init; } = [];

    public IReadOnlyList<LookupImage> Images { get; init; } = [];

    public IReadOnlyList<LookupSource> Sources { get; init; } = [];

    public bool IsFinished => Status is Found or Uncertain or NotFound or Failed;
}

internal sealed record LookupProgress(string? Step);

internal sealed record LookupProduct
{
    public required string Type { get; init; }

    public required string Name { get; init; }

    public string? Brand { get; init; }

    public string? Model { get; init; }

    public string? Mpn { get; init; }

    public IReadOnlyList<string> Eans { get; init; } = [];
}

internal sealed record LookupVersion(string Name, string? Mpn, string? Ean, string Query);

internal sealed record LookupAttribute
{
    public const string Disputed = "disputed";

    public required string Key { get; init; }

    public JsonElement Value { get; init; }

    public string? Certainty { get; init; }

    public IReadOnlyList<int> Sources { get; init; } = [];

    public IReadOnlyList<LookupDeviation> Deviations { get; init; } = [];
}

internal sealed record LookupDeviation(JsonElement Value, IReadOnlyList<int> Sources);

// Version: whether it shows exactly this version. Chosen: someone picked it by hand, which settles that.
internal sealed record LookupImage(string Url, string? Version, string? Seen, bool Chosen = false);

internal sealed record LookupSource(int Id, string Url, string? Title);
