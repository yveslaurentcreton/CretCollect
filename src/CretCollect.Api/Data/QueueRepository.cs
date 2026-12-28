using Api.Queue;
using Microsoft.EntityFrameworkCore;

namespace Api.Data;

internal sealed class QueueRepository(CollectionDbContext database) : IQueueRepository
{
    private readonly CollectionDbContext _database = database;

    public void Add(QueueEntry entry) => _database.QueueEntries.Add(entry);

    public async Task<QueueEntry?> FindAsync(QueueEntryId id, CancellationToken cancellationToken) =>
        await _database.QueueEntries.FirstOrDefaultAsync(entry => entry.Id == id, cancellationToken);

    public async Task<IReadOnlyList<QueueEntry>> ListOpenAsync(CancellationToken cancellationToken) => await _database.QueueEntries.AsNoTracking()
        .Where(entry => entry.State != QueueState.Kept && entry.State != QueueState.Removed)
        .OrderBy(entry => entry.Position)
        .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<QueueEntryId>> ListToLookUpAsync(CancellationToken cancellationToken) => await _database.QueueEntries
        .Where(entry => entry.State == QueueState.Waiting || entry.State == QueueState.Searching)
        .OrderBy(entry => entry.Position)
        .Select(entry => entry.Id)
        .ToListAsync(cancellationToken);

    public async Task<long> ReadLastPositionAsync(CancellationToken cancellationToken) =>
        await _database.QueueEntries.MaxAsync(entry => (long?)entry.Position, cancellationToken) ?? 0;

    public async Task<int> DeleteClosedAsync(DateTimeOffset before, CancellationToken cancellationToken) => await _database.QueueEntries
        .Where(entry => (entry.State == QueueState.Kept || entry.State == QueueState.Removed) && entry.ChangedAt < before)
        .ExecuteDeleteAsync(cancellationToken);
}
