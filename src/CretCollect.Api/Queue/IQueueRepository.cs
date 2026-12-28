namespace Api.Queue;

internal interface IQueueRepository
{
    void Add(QueueEntry entry);

    Task<QueueEntry?> FindAsync(QueueEntryId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<QueueEntry>> ListOpenAsync(CancellationToken cancellationToken);

    // Entries to look up, in their order, with those that were being looked up when the service stopped.
    Task<IReadOnlyList<QueueEntryId>> ListToLookUpAsync(CancellationToken cancellationToken);

    Task<long> ReadLastPositionAsync(CancellationToken cancellationToken);

    Task<int> DeleteClosedAsync(DateTimeOffset before, CancellationToken cancellationToken);
}
