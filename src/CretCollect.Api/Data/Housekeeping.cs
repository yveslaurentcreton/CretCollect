using Api.Collection;
using Api.Pictures;
using Api.Queue;

namespace Api.Data;

// Removes what nothing needs any more: entries that can no longer be undone, and pictures that were not chosen.
internal sealed partial class Housekeeping(IServiceScopeFactory scopes, PictureStore pictures, TimeProvider time, ILogger<Housekeeping> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(1);
    private static readonly TimeSpan KeptFor = TimeSpan.FromDays(1);

    private readonly IServiceScopeFactory _scopes = scopes;
    private readonly PictureStore _pictures = pictures;
    private readonly TimeProvider _time = time;
    private readonly ILogger<Housekeeping> _logger = logger;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval, _time);
        do
        {
            try
            {
                await CleanUpAsync(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    internal async Task CleanUpAsync(CancellationToken cancellationToken)
    {
        var before = _time.GetUtcNow() - KeptFor;
        await using var scope = _scopes.CreateAsyncScope();
        var entries = scope.ServiceProvider.GetRequiredService<IQueueRepository>();
        await entries.DeleteClosedAsync(before, cancellationToken);
        var items = await scope.ServiceProvider.GetRequiredService<IItemRepository>().ListAsync(cancellationToken);
        var open = await entries.ListOpenAsync(cancellationToken);
        var used = items.Select(item => item.Picture?.Id).Concat(open.SelectMany(entry => entry.Proposal?.Pictures ?? []).Select(proposed => proposed.Picture.Id)).OfType<string>().ToHashSet();
        var removed = _pictures.RemoveUnused(used, before);
        LogRemoved(removed);
    }

    [LoggerMessage(Level = LogLevel.Debug, Message = "Removed {Count} pictures that nothing uses.")]
    private partial void LogRemoved(int count);

    [LoggerMessage(Level = LogLevel.Error, Message = "Cleaning up failed. It is tried again in an hour.")]
    private partial void LogFailed(Exception exception);
}
