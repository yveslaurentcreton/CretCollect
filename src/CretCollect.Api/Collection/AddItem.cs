using Api.Data;
using Api.Live;

namespace Api.Collection;

internal abstract record ChangeItemOutcome
{
    private ChangeItemOutcome()
    {
    }

    public sealed record Done(Item Item) : ChangeItemOutcome;

    public sealed record Refused(IDictionary<string, string[]> Errors) : ChangeItemOutcome;

    public sealed record NotFound : ChangeItemOutcome;
}

internal sealed class AddItem(IItemRepository items, IUnitOfWork unitOfWork, ItemInputs inputs, Changes changes, TimeProvider time)
{
    private readonly IItemRepository _items = items;
    private readonly IUnitOfWork _unitOfWork = unitOfWork;
    private readonly ItemInputs _inputs = inputs;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task<ChangeItemOutcome> ExecuteAsync(ItemInput input, CancellationToken cancellationToken)
    {
        var blank = new ItemDraft { Kind = ItemKind.Other, Title = "", Barcode = null, Picture = null, Details = FieldValues.Empty, Copy = FieldValues.Empty, Sources = [] };
        var outcome = await _inputs.ApplyAsync(input, blank, cancellationToken);
        if (outcome is ItemInputOutcome.Refused refused)
        {
            return new ChangeItemOutcome.Refused(refused.Errors);
        }

        var item = Item.Add(((ItemInputOutcome.Accepted)outcome).Draft, _time.GetUtcNow());
        _items.Add(item);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _changes.ItemChanged(item);
        return new ChangeItemOutcome.Done(item);
    }
}
