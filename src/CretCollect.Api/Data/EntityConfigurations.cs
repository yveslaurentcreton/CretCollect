using Api.Collection;
using Api.Pictures;
using Api.Places;
using Api.Queue;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Api.Data;

internal sealed class ItemConfiguration : IEntityTypeConfiguration<Item>
{
    public void Configure(EntityTypeBuilder<Item> builder)
    {
        builder.Property(item => item.Picture).HasConversion<JsonConverter<Picture>, ReplacedAsAWhole<Picture>>();
        builder.Property(item => item.Sources).HasConversion<JsonConverter<IReadOnlyList<Source>>, ReplacedAsAWhole<IReadOnlyList<Source>>>();
    }
}

internal sealed class QueueEntryConfiguration : IEntityTypeConfiguration<QueueEntry>
{
    public void Configure(EntityTypeBuilder<QueueEntry> builder)
    {
        builder.Property(entry => entry.Proposal).HasConversion<JsonConverter<Proposal>, ReplacedAsAWhole<Proposal>>();
        builder.HasIndex(entry => new { entry.State, entry.Position });
    }
}

internal sealed class PlaceConfiguration : IEntityTypeConfiguration<Place>
{
    public void Configure(EntityTypeBuilder<Place> builder) => builder.HasKey(place => place.Name);
}
