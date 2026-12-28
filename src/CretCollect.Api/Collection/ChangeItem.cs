using Api.Data;
using Api.Live;

namespace Api.Collection;

internal sealed class ChangeItem(IItemRepository items, IUnitOfWork unitOfWork, ItemInputs inputs, Changes changes, TimeProvider time)
{
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly ItemInputs _inputs = inputs;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<ChangeItemOutcome> ExecuteAsync(ItemId id, ItemInput input, CancellationToken cancellationToken)
    {
        if (await _items.FindAsync(id, cancellationToken) is not { } item)
        {
            return new ChangeItemOutcome.NotFound();
        }

        var outcome = await _inputs.ApplyAsync(input, item.ToDraft(), cancellationToken);
        if (outcome is ItemInputOutcome.Refused refused)
        {
            return new ChangeItemOutcome.Refused(refused.Errors);
        }

        item.Change(((ItemInputOutcome.Accepted)outcome).Draft, _time.GetUtcNow());
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _changes.ItemChanged(item);
        return new ChangeItemOutcome.Done(item);
    }
}
