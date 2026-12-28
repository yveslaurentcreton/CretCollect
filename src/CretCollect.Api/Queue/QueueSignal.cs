namespace Api.Queue;

// Wakes the worker when there is something to look up, so a code does not wait for the next round.
internal sealed class QueueSignal
{
    private volatile TaskCompletionSource _work = Create();

    public Task Work => _work.Task;

    public void Set() => _work.TrySetResult();

    public void Reset()
    {
        if (_work.Task.IsCompleted)
        {
            _work = Create();
        }
    }

    private static TaskCompletionSource Create() => new(TaskCreationOptions.RunContinuationsAsynchronously);
}
