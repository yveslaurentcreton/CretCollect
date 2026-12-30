using Api.Collection;
using Api.Data;
using Api.Live;
using Api.Queue;

namespace Api.Places;

// Gives a place another name, and everything that stands there goes along, also what is still in the queue. With the name
// of another place the two become one, and without a name the place goes away.
internal sealed class ReplacePlace(
    IPlaceRepository places,
    IItemRepository items,
    IQueueRepository queue,
    IUnitOfWork unitOfWork,
    QueueGate gate,
    Changes changes,
    TimeProvider time)
{
    private readonly IPlaceRepository _places = places;
    private readonly IItemRepository _items = items;
    private readonly IQueueRepository _queue = queue;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly QueueGate _gate = gate;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<IReadOnlyList<string>> ExecuteAsync(string name, string? by, CancellationToken cancellationToken)
    {
        if (name == by)
        {
            return await _places.ListNamesAsync(cancellationToken);
        }

        using (await _gate.EnterAsync(cancellationToken))
        {
            await ReplaceInListAsync(name, by, cancellationToken);
            var items = await MoveItemsAsync(name, by, cancellationToken);
            var entries = await MoveEntriesAsync(name, by, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            var names = await _places.ListNamesAsync(cancellationToken);
            _changes.PlacesChanged(names, name, by);
            _changes.ItemsChanged(items);
            entries.ForEach(_changes.EntryChanged);
            return names;
        }
    }

    private async Task ReplaceInListAsync(string name, string? by, CancellationToken cancellationToken)
    {
        if (await _places.FindAsync(name, cancellationToken) is { } place)
        {
            _places.Remove(place);
        }

        if (by is not null && await _places.FindAsync(by, cancellationToken) is null)
        {
            _places.Add(Place.Named(by));
        }
    }

    private async Task<IReadOnlyList<Item>> MoveItemsAsync(string name, string? by, CancellationToken cancellationToken)
    {
        var there = (await _items.ListAsync(cancellationToken)).Where(item => Place.Holds(name, item.Copy)).Select(item => item.Id);
        var items = await _items.FindAsync([.. there], cancellationToken);
        foreach (var item in items)
        {
            item.Change(item.ToDraft() with { Copy = Place.Move(item.Copy, by) }, _time.GetUtcNow());
        }

        return items;
    }

    private async Task<List<QueueEntry>> MoveEntriesAsync(string name, string? by, CancellationToken cancellationToken)
    {
        var entries = new List<QueueEntry>();
        foreach (var there in (await _queue.ListOpenAsync(cancellationToken)).Where(entry => Place.Holds(name, entry.Copy)))
        {
            var entry = (await _queue.FindAsync(there.Id, cancellationToken))!;
            entry.ChangeCopy(Place.Move(entry.Copy, by), _time.GetUtcNow());
            entries.Add(entry);
        }

        return entries;
    }
}
