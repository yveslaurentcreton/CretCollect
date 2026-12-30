using Api.Collection;
using Api.Data;
using Api.Live;

namespace Api.Queue;

internal abstract record KeepOutcome
{
    private KeepOutcome()
    {
    }

    public sealed record Kept(Item Item) : KeepOutcome;

    public sealed record Refused(IDictionary<string, string[]> Errors) : KeepOutcome;

    public sealed record NotFound : KeepOutcome;
}

// Makes items of entries: one with what the user changed, or all of a list as they are.
internal sealed class KeepEntries(IQueueRepository queue, IItemRepository items, IUnitOfWork unitOfWork, ItemInputs inputs, QueueGate gate, Changes changes, TimeProvider time)
{
    private readonly IQueueRepository _queue = queue;
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly ItemInputs _inputs = inputs;
    private readonly QueueGate _gate = gate;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<KeepOutcome> KeepAsync(QueueEntryId id, ItemInput input, CancellationToken cancellationToken)
    {
        using (await _gate.EnterAsync(cancellationToken))
        {
            if (await _queue.FindAsync(id, cancellationToken) is not { IsOpen: true } entry)
            {
                return new KeepOutcome.NotFound();
            }

            var outcome = await _inputs.ApplyAsync(input, DraftOf(entry), cancellationToken);
            if (outcome is ItemInputOutcome.Refused refused)
            {
                return new KeepOutcome.Refused(refused.Errors);
            }

            var item = Keep(entry, ((ItemInputOutcome.Accepted)outcome).Draft);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            Tell([entry], [item]);
            return new KeepOutcome.Kept(item);
        }
    }

    // Only what is ready: what is in doubt is for the user to look at first.
    public async Task<IReadOnlyList<Item>> KeepReadyAsync(IReadOnlyList<QueueEntryId> ids, CancellationToken cancellationToken)
    {
        using (await _gate.EnterAsync(cancellationToken))
        {
            var entries = new List<QueueEntry>();
            var items = new List<Item>();
            foreach (var id in ids.Distinct())
            {
                if (await _queue.FindAsync(id, cancellationToken) is { State: QueueState.Ready } entry)
                {
                    entries.Add(entry);
                    items.Add(Keep(entry, DraftOf(entry)));
                }
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            Tell(entries, items);
            return items;
        }
    }

    private Item Keep(QueueEntry entry, ItemDraft draft)
    {
        var now = _time.GetUtcNow();
        var item = Item.Add(draft, now);
        _items.Add(item);
        entry.Keep(item.Id, now);
        return item;
    }

    private void Tell(List<QueueEntry> entries, List<Item> items)
    {
        _changes.ItemsChanged(items);
        entries.ForEach(_changes.EntryChanged);
    }

    // Without a proposal the user fills everything in.
    private static ItemDraft DraftOf(QueueEntry entry)
    {
        var kind = entry.Proposal?.Kind ?? entry.Kind ?? ItemKind.Other;
        return new ItemDraft
        {
            Kind = kind,
            Title = entry.Proposal?.Title ?? (entry.Barcode is null ? entry.Text : ""),
            Barcode = entry.Proposal?.Barcode ?? entry.Barcode,
            Picture = entry.Proposal?.Pictures.Select(proposed => proposed.Picture).FirstOrDefault(),
            Details = entry.Proposal?.Details ?? FieldValues.Empty,
            Copy = entry.Copy.Only(FieldCatalog.CopyOf(kind)),
            Sources = entry.Proposal?.Sources ?? [],
        };
    }
}
