using Api.Collection;
using Microsoft.EntityFrameworkCore;

namespace Api.Data;

internal sealed class ItemRepository(CollectionDbContext database) : IItemRepository
{
    private readonly CollectionDbContext _database = database;

    public void Add(Item item) => _database.Items.Add(item);

    public void Remove(Item item) => _database.Items.Remove(item);

    public async Task<Item?> FindAsync(ItemId id, CancellationToken cancellationToken) =>
        await _database.Items.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Item>> FindAsync(IReadOnlyCollection<ItemId> ids, CancellationToken cancellationToken) =>
        await _database.Items.Where(item => ids.Contains(item.Id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Item>> ListAsync(CancellationToken cancellationToken) =>
        await _database.Items.AsNoTracking().OrderByDescending(item => item.AddedAt).ToListAsync(cancellationToken);
}
