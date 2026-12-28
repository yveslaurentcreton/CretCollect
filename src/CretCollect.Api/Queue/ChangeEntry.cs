using Api.Data;
using Api.Live;

namespace Api.Queue;

// Changes one entry on the user's word: choose a version, look up again, remove.
internal sealed class ChangeEntry(IQueueRepository queue, IUnitOfWork unitOfWork, QueueGate gate, QueueSignal signal, Changes changes)
{
    private readonly IQueueRepository _queue = queue;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly QueueGate _gate = gate;
    private readonly QueueSignal _signal = signal;
    private readonly Changes _changes = changes;

    // Null when there is no such entry any more.
    public async Task<QueueEntry?> ExecuteAsync(QueueEntryId id, Action<QueueEntry> change, CancellationToken cancellationToken)
    {
        using (await _gate.EnterAsync(cancellationToken))
        {
            if (await _queue.FindAsync(id, cancellationToken) is not { IsOpen: true } entry)
            {
                return null;
            }

            change(entry);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            _changes.EntryChanged(entry);
            _signal.Set();
            return entry;
        }
    }
}
