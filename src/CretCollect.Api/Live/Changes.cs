using System.Collections.Concurrent;
using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Threading.Channels;
using Api.Collection;
using Api.Queue;
using Microsoft.AspNetCore.Http.Json;
using Microsoft.Extensions.Options;

namespace Api.Live;

// Tells every open screen what changed. One application serves one collection, so this lives in memory.
internal sealed class Changes(IOptions<JsonOptions> json, IHostApplicationLifetime lifetime)
{
    private static readonly TimeSpan Heartbeat = TimeSpan.FromSeconds(20);

    private readonly JsonSerializerOptions _json = json.Value.SerializerOptions;
    private readonly CancellationToken _stopping = lifetime.ApplicationStopping;
    private readonly ConcurrentDictionary<Channel<SseItem<string>>, byte> _listeners = new();

    // Two starts of the service never have a version in common.
    private readonly string _start = Guid.NewGuid().ToString("N")[..8];
    private long _changes;

    // Another value after every change of an item.
    public string CollectionVersion => $"{_start}-{Interlocked.Read(ref _changes)}";

    // All of them in one message, because a screen draws the collection anew for each message.
    public void ItemsChanged(IReadOnlyCollection<Item> items)
    {
        if (items.Count == 0)
        {
            return;
        }

        Interlocked.Increment(ref _changes);
        Send("items", new { items = items.Select(item => item.ToResponse()), version = CollectionVersion });
    }

    public void ItemRemoved(ItemId id)
    {
        Interlocked.Increment(ref _changes);
        Send("itemRemoved", new { id = id.Value, version = CollectionVersion });
    }

    // Says as well which place was replaced and by what, for a device that remembers one.
    public void PlacesChanged(IReadOnlyList<string> places, string? replaced = null, string? by = null) => Send("places", new { places, replaced, by });

    public void EntryChanged(QueueEntry entry) => Send("entry", entry.ToResponse());

    public void PauseChanged(QueuePause? pause) => Send("pause", new { pause });

    public async IAsyncEnumerable<SseItem<string>> ListenAsync([EnumeratorCancellation] CancellationToken cancellationToken)
    {
        // An open connection would otherwise hold up the end of the service.
        using var ending = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, _stopping);
        var channel = Channel.CreateUnbounded<SseItem<string>>(new UnboundedChannelOptions { SingleReader = true });
        _listeners.TryAdd(channel, 0);
        try
        {
            yield return new SseItem<string>("{}", "ready");
            while (!ending.IsCancellationRequested)
            {
                if (await HasNewsAsync(channel.Reader, ending.Token))
                {
                    while (channel.Reader.TryRead(out var change))
                    {
                        yield return change;
                    }
                }
                else if (!ending.IsCancellationRequested)
                {
                    yield return new SseItem<string>("{}", "still");
                }
            }
        }
        finally
        {
            _listeners.TryRemove(channel, out _);
        }
    }

    // False after a while without news. Something is sent then, so that a proxy keeps the connection open.
    private static async Task<bool> HasNewsAsync(ChannelReader<SseItem<string>> reader, CancellationToken cancellationToken)
    {
        using var patience = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        patience.CancelAfter(Heartbeat);
        try
        {
            return await reader.WaitToReadAsync(patience.Token);
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }

    private void Send(string kind, object change)
    {
        var item = new SseItem<string>(JsonSerializer.Serialize(change, _json), kind);
        foreach (var listener in _listeners.Keys)
        {
            listener.Writer.TryWrite(item);
        }
    }
}
