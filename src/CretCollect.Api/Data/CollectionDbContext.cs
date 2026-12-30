using Api.Collection;
using Api.Places;
using Api.Queue;
using Microsoft.EntityFrameworkCore;

namespace Api.Data;

internal sealed class CollectionDbContext(DbContextOptions<CollectionDbContext> options) : DbContext(options), IUnitOfWork
{
    public DbSet<Item> Items => Set<Item>();

    public DbSet<QueueEntry> QueueEntries => Set<QueueEntry>();

    public DbSet<Place> Places => Set<Place>();

    // SQLite cannot sort or compare a date with an offset.
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTimeOffset>().HaveConversion<UnixMillisecondsConverter>();
        configurationBuilder.Properties<ItemId>().HaveConversion<ItemIdConverter>();
        configurationBuilder.Properties<QueueEntryId>().HaveConversion<QueueEntryIdConverter>();
        configurationBuilder.Properties<ItemKind>().HaveConversion<string>();
        configurationBuilder.Properties<QueueState>().HaveConversion<string>();
        configurationBuilder.Properties<FieldValues>().HaveConversion<FieldValuesConverter, ReplacedAsAWhole<FieldValues>>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) => modelBuilder.ApplyConfigurationsFromAssembly(typeof(CollectionDbContext).Assembly);
}
