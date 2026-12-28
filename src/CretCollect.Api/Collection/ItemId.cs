namespace Api.Collection;

internal readonly record struct ItemId(Guid Value)
{
    public static ItemId Create() => new(Guid.CreateVersion7());
}
