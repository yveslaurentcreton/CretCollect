using System.Text.Json.Nodes;
using Api.Collection;
using Api.Pictures;

namespace Api.Queue;

// What a lookup found, in the fields of the collection.
internal sealed record Proposal
{
    public required ItemKind Kind { get; init; }

    public required string Title { get; init; }

    public required string? Barcode { get; init; }

    public required FieldValues Details { get; init; }

    // The first one is the best.
    public required IReadOnlyList<ProposedPicture> Pictures { get; init; }

    // What the code may stand for when it fits several versions.
    public required IReadOnlyList<ProposedVersion> Versions { get; init; }

    public required IReadOnlyList<Disagreement> Disagreements { get; init; }

    public required IReadOnlyList<Doubt> Doubts { get; init; }

    public required IReadOnlyList<Source> Sources { get; init; }
}

internal enum PictureMatch
{
    Same,
    Unclear,
    Different,
}

// Match: whether it shows exactly this version. Null when nobody looked. Seen: what is visible on it.
internal sealed record ProposedPicture(Picture Picture, PictureMatch? Match, string? Seen);

// Query: the question that leads to exactly this version.
internal sealed record ProposedVersion(string Name, string? Code, string Query, bool IsCurrent);

// Pages that say different things about a field. The first option is the proposed one.
internal sealed record Disagreement(string Field, bool IsDoubt, IReadOnlyList<DisagreementOption> Options);

internal sealed record DisagreementOption(JsonNode Value, int Pages);

// What the user has to look at before the entry is kept.
internal enum Doubt
{
    Version,
    Details,
    Cover,

    // The code itself was not seen on a page, so it may be another product.
    Source,
}
