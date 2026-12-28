using Api.Data;
using Api.Live;

namespace Api.Queue;

// Puts codes in the queue. A code that came in before, by its id, is left alone.
internal sealed class EnterCodes(IQueueRepository queue, IUnitOfWork unitOfWork, QueueGate gate, QueueSignal signal, Changes changes, TimeProvider time)
{
    private readonly IQueueRepository _queue = queue;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly QueueGate _gate = gate;
    private readonly QueueSignal _signal = signal;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<IReadOnlyList<QueueEntry>> ExecuteAsync(IReadOnlyList<NewQueueEntry> codes, CancellationToken cancellationToken)
    {
        var entries = new List<QueueEntry>();
        var added = new List<QueueEntry>();
        using (await _gate.EnterAsync(cancellationToken))
        {
            var position = await _queue.ReadLastPositionAsync(cancellationToken);
            foreach (var code in codes.DistinctBy(code => code.Id))
            {
                if (await _queue.FindAsync(code.Id, cancellationToken) is { } known)
                {
                    entries.Add(known);
                    continue;
                }

                var entry = QueueEntry.Enter(code, ++position, _time.GetUtcNow());
                _queue.Add(entry);
                added.Add(entry);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        added.ForEach(_changes.EntryChanged);
        _signal.Set();
        return [.. entries, .. added];
    }
}
