namespace Api.Lookups;

internal sealed record LookupQuestion(string Query, string? Type, bool Refresh);

internal abstract record LookupAnswer
{
    private LookupAnswer()
    {
    }

    public sealed record Document(LookupDocument Value) : LookupAnswer;

    public sealed record Refused(string Message) : LookupAnswer;

    // This CretProduct is older than the type that was asked for.
    public sealed record UnknownType : LookupAnswer;

    public sealed record NoProvider : LookupAnswer;

    public sealed record MaximumReached : LookupAnswer;

    public sealed record UnknownLookup : LookupAnswer;

    public sealed record Unreachable : LookupAnswer;
}

internal sealed record LookupServiceStatus(string Version, int LookupsToday, int MaximumPerDay, bool HasProvider);

internal interface ILookupClient
{
    Task<LookupAnswer> StartAsync(LookupQuestion question, CancellationToken cancellationToken);

    Task<LookupAnswer> ReadAsync(Guid lookupId, CancellationToken cancellationToken);

    Task<byte[]?> ReadImageAsync(string url, CancellationToken cancellationToken);

    // Null when it does not answer.
    Task<LookupServiceStatus?> ReadStatusAsync(CancellationToken cancellationToken);
}
