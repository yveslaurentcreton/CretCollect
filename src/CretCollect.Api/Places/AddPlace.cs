using Api.Data;
using Api.Live;

namespace Api.Places;

// Puts a place in the list. One that is there already stays as it is.
internal sealed class AddPlace(IPlaceRepository places, IUnitOfWork unitOfWork, Changes changes)
{
    private readonly IPlaceRepository _places = places;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly Changes _changes = changes;

    public async Task<IReadOnlyList<string>> ExecuteAsync(string name, CancellationToken cancellationToken)
    {
        if (await _places.FindAsync(name, cancellationToken) is not null)
        {
            return await _places.ListNamesAsync(cancellationToken);
        }

        _places.Add(Place.Named(name));
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        var names = await _places.ListNamesAsync(cancellationToken);
        _changes.PlacesChanged(names);
        return names;
    }
}
