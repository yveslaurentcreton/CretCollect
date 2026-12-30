using Api.Places;
using Microsoft.EntityFrameworkCore;

namespace Api.Data;

internal sealed class PlaceRepository(CollectionDbContext database) : IPlaceRepository
{
    private readonly CollectionDbContext _database = database;

    public void Add(Place place) => _database.Places.Add(place);

    public void Remove(Place place) => _database.Places.Remove(place);

    public async Task<Place?> FindAsync(string name, CancellationToken cancellationToken) =>
        await _database.Places.FirstOrDefaultAsync(place => place.Name == name, cancellationToken);

    public async Task<IReadOnlyList<string>> ListNamesAsync(CancellationToken cancellationToken) =>
        await _database.Places.OrderBy(place => place.Name).Select(place => place.Name).ToListAsync(cancellationToken);
}
