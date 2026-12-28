using Api.Collection;
using Api.Data;
using Api.Live;

namespace Api.Queue;

// Undoes keeping or removing an entry.
internal sealed class RestoreEntry(IQueueRepository queue, IItemRepository items, IUnitOfWork unitOfWork, QueueGate gate, QueueSignal signal, Changes changes, TimeProvider time)
{
    private readonly IQueueRepository _queue = queue;
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly QueueGate _gate = gate;
    private readonly QueueSignal _signal = signal;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    // Null when it was cleaned up already.
    public async Task<QueueEntry?> ExecuteAsync(QueueEntryId id, CancellationToken cancellationToken)
    {
        using (await _gate.EnterAsync(cancellationToken))
        {
            if (await _queue.FindAsync(id, cancellationToken) is not { IsOpen: false } entry)
            {
                return null;
            }

            var item = entry.ItemId is { } itemId ? await _items.FindAsync(itemId, cancellationToken) : null;
            if (item is not null)
            {
                _items.Remove(item);
            }

            entry.Restore(_time.GetUtcNow());
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            if (item is not null)
            {
                _changes.ItemRemoved(item.Id);
            }

            _changes.EntryChanged(entry);
            _signal.Set();
            return entry;
        }
    }
}
