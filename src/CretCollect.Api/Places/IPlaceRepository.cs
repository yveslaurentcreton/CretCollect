namespace Api.Places;

internal interface IPlaceRepository
{
    void Add(Place place);

    void Remove(Place place);

    Task<Place?> FindAsync(string name, CancellationToken cancellationToken);

    Task<IReadOnlyList<string>> ListNamesAsync(CancellationToken cancellationToken);
}
