using Api.Data;
using Api.Live;

namespace Api.Collection;

internal sealed class DeleteItem(IItemRepository items, IUnitOfWork unitOfWork, Changes changes)
{
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly Changes _changes = changes;

    // False when there is no such item.
    public async Task<bool> ExecuteAsync(ItemId id, CancellationToken cancellationToken)
    {
        if (await _items.FindAsync(id, cancellationToken) is not { } item)
        {
            return false;
        }

        _items.Remove(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _changes.ItemRemoved(id);
        return true;
    }
}
