using Api.Data;
using Api.Live;

namespace Api.Collection;

internal abstract record ChangeItemsOutcome
{
    private ChangeItemsOutcome()
    {
    }

    // Without the ones that do not exist, or not any more.
    public sealed record Changed(IReadOnlyList<Item> Items) : ChangeItemsOutcome;

    public sealed record Refused(IDictionary<string, string[]> Errors) : ChangeItemsOutcome;
}

// Changes one item or several: all of them, or none when a value does not fit.
internal sealed class ChangeItems(IItemRepository items, IUnitOfWork unitOfWork, ItemInputs inputs, Changes changes, TimeProvider time)
{
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly ItemInputs _inputs = inputs;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<ChangeItemsOutcome> ExecuteAsync(IReadOnlyDictionary<ItemId, ItemInput> inputs, CancellationToken cancellationToken)
    {
        var items = await _items.FindAsync([.. inputs.Keys], cancellationToken);
        var now = _time.GetUtcNow();
        foreach (var item in items)
        {
            var outcome = await _inputs.ApplyAsync(inputs[item.Id], item.ToDraft(), cancellationToken);
            if (outcome is ItemInputOutcome.Refused refused)
            {
                return new ChangeItemsOutcome.Refused(refused.Errors);
            }

            item.Change(((ItemInputOutcome.Accepted)outcome).Draft, now);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _changes.ItemsChanged(items);
        return new ChangeItemsOutcome.Changed(items);
    }
}
