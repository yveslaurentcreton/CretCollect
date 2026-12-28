using Api.Lookups;
using Microsoft.Extensions.Options;

namespace Api.Queue;

// Looks up what is in the queue, a few at a time and in the order in which it came in.
internal sealed partial class QueueWorker(
    IServiceScopeFactory scopes,
    LookUpEntry lookUpEntry,
    QueueSignal signal,
    QueuePauses pauses,
    TimeProvider time,
    IOptions<LookupOptions> options,
    ILogger<QueueWorker> logger) : BackgroundService
{
    // Every change of the queue gives a signal. This is for the end of a pause.
    private static readonly TimeSpan Round = TimeSpan.FromSeconds(2);

    private readonly IServiceScopeFactory _scopes = scopes;
    private readonly LookUpEntry _lookUpEntry = lookUpEntry;
    private readonly QueueSignal _signal = signal;
    private readonly QueuePauses _pauses = pauses;
    private readonly TimeProvider _time = time;
    private readonly LookupOptions _options = options.Value;
    private readonly ILogger<QueueWorker> _logger = logger;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.IsOn)
        {
            LogOff();
            return;
        }

        var running = new Dictionary<QueueEntryId, Task>();
        while (!stoppingToken.IsCancellationRequested)
        {
            // Before looking, so a code that comes in meanwhile is not missed.
            _signal.Reset();
            foreach (var finished in running.Where(lookup => lookup.Value.IsCompleted).Select(lookup => lookup.Key).ToList())
            {
                running.Remove(finished);
            }

            if (_pauses.Current is null)
            {
                foreach (var id in (await ListAsync(stoppingToken)).Where(id => !running.ContainsKey(id)).Take(_options.AtOnce - running.Count).ToList())
                {
                    running[id] = LookUpAsync(id, stoppingToken);
                }
            }

            await Task.WhenAny([_signal.Work, Task.Delay(Round, _time, stoppingToken), .. running.Values]);
        }

        await Task.WhenAll(running.Values);
    }

    private async Task<IReadOnlyList<QueueEntryId>> ListAsync(CancellationToken cancellationToken)
    {
        await using var scope = _scopes.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<IQueueRepository>().ListToLookUpAsync(cancellationToken);
    }

    private async Task LookUpAsync(QueueEntryId id, CancellationToken stoppingToken)
    {
        try
        {
            await _lookUpEntry.ExecuteAsync(id, stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // It goes on after the restart.
        }
        catch (Exception exception)
        {
            LogFailed(exception, id.Value);
            await _lookUpEntry.FailAsync(id, stoppingToken);
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "No address of CretProduct is set, so nothing is looked up.")]
    private partial void LogOff();

    [LoggerMessage(Level = LogLevel.Error, Message = "Looking up entry {EntryId} failed.")]
    private partial void LogFailed(Exception exception, Guid entryId);
}
