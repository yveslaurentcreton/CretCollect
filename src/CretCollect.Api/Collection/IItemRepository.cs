namespace Api.Collection;

internal interface IItemRepository
{
    void Add(Item item);

    void Remove(Item item);

    Task<Item?> FindAsync(ItemId id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Item>> FindAsync(IReadOnlyCollection<ItemId> ids, CancellationToken cancellationToken);

    Task<IReadOnlyList<Item>> ListAsync(CancellationToken cancellationToken);
}
