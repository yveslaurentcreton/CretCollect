using Api.Collection;

namespace Api.Queue;

internal sealed record QueueEntryResponse
{
    public required Guid Id { get; init; }

    public required long Position { get; init; }

    public required string Text { get; init; }

    public required string? Barcode { get; init; }

    public required ItemKind? Kind { get; init; }

    public required FieldValues Copy { get; init; }

    public required QueueState State { get; init; }

    public required string? Step { get; init; }

    public required string? Error { get; init; }

    public required Proposal? Proposal { get; init; }

    public required Guid? ItemId { get; init; }

    public required DateTimeOffset EnteredAt { get; init; }

    public required DateTimeOffset ChangedAt { get; init; }
}

// Pause: why nothing is looked up at the moment, or null.
internal sealed record QueueResponse(QueuePause? Pause, IReadOnlyList<QueueEntryResponse> Entries);

internal static class QueueMappings
{
    public static QueueEntryResponse ToResponse(this QueueEntry entry) => new()
    {
        Id = entry.Id.Value,
        Position = entry.Position,
        Text = entry.Text,
        Barcode = entry.Barcode,
        Kind = entry.Kind,
        Copy = entry.Copy,
        State = entry.State,
        Step = entry.Step,
        Error = entry.Error,
        Proposal = entry.Proposal,
        ItemId = entry.ItemId?.Value,
        EnteredAt = entry.EnteredAt,
        ChangedAt = entry.ChangedAt,
    };
}
