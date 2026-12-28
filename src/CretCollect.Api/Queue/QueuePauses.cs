using Api.Live;

namespace Api.Queue;

internal enum PauseReason
{
    // CretProduct does not answer.
    Unreachable,

    // It has no AI provider yet.
    NoProvider,

    // It reached its maximum of lookups for a day.
    MaximumReached,
}

internal sealed record QueuePause(PauseReason Reason, DateTimeOffset Until);

// Holds the whole queue for a while when CretProduct cannot look anything up. After a restart it is simply tried again.
internal sealed class QueuePauses(QueueSignal signal, Changes changes, TimeProvider time)
{
    private static readonly TimeSpan[] WhenUnreachable = [TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(15), TimeSpan.FromMinutes(1), TimeSpan.FromMinutes(5)];
    private static readonly TimeSpan WithoutProvider = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan AtMaximum = TimeSpan.FromMinutes(10);

    private readonly QueueSignal _signal = signal;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;
    private readonly Lock _lock = new();
    private QueuePause? _current;
    private int _failures;

    public QueuePause? Current
    {
        get
        {
            lock (_lock)
            {
                return _current is { } pause && pause.Until > _time.GetUtcNow() ? pause : null;
            }
        }
    }

    public void Begin(PauseReason reason)
    {
        QueuePause pause;
        lock (_lock)
        {
            // Several lookups fail at the same moment; together they are one failure.
            if (_current is { } current && current.Reason == reason && current.Until > _time.GetUtcNow())
            {
                return;
            }

            var length = reason switch
            {
                PauseReason.Unreachable => WhenUnreachable[Math.Min(_failures, WhenUnreachable.Length - 1)],
                PauseReason.NoProvider => WithoutProvider,
                _ => AtMaximum,
            };
            _failures++;
            pause = _current = new QueuePause(reason, _time.GetUtcNow() + length);
        }

        _changes.PauseChanged(pause);
    }

    // CretProduct answers again, or the user wants to try now.
    public void End()
    {
        lock (_lock)
        {
            _failures = 0;
            if (_current is null)
            {
                return;
            }

            _current = null;
        }

        _changes.PauseChanged(null);
        _signal.Set();
    }
}
