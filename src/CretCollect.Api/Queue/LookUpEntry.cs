using Api.Data;
using Api.Live;
using Api.Lookups;
using Api.Pictures;

namespace Api.Queue;

// Looks one entry up, from the question to a proposal. That takes a while, in which the user may change or remove the
// entry, so every step reads it again and stops when it is no longer waiting for an answer.
internal sealed class LookUpEntry(IServiceScopeFactory scopes, ILookupClient lookups, PictureStore pictures, QueueGate gate, QueuePauses pauses, Changes changes, TimeProvider time)
{
    // The last step of CretProduct as well, so the user sees one step for all that concerns the cover.
    private const string FetchingStep = "cover";

    private static readonly TimeSpan Interval = TimeSpan.FromMilliseconds(800);

    private readonly IServiceScopeFactory _scopes = scopes;
    private readonly ILookupClient _lookups = lookups;
    private readonly PictureStore _pictures = pictures;
    private readonly QueueGate _gate = gate;
    private readonly QueuePauses _pauses = pauses;
    private readonly Changes _changes = changes;
    private readonly TimeProvider _time = time;

    public async Task ExecuteAsync(QueueEntryId id, CancellationToken cancellationToken)
    {
        if (await ChangeAsync(id, null, _ => { }, cancellationToken) is not { } entry)
        {
            return;
        }

        var answer = await AskAsync(entry, cancellationToken);
        while (answer is LookupAnswer.Document { Value: { IsFinished: false } running })
        {
            if (await ReportAsync(id, running, cancellationToken) is null)
            {
                return;
            }

            await Task.Delay(Interval, _time, cancellationToken);
            answer = await _lookups.ReadAsync(running.Id, cancellationToken);
        }

        await FinishAsync(entry, answer, cancellationToken);
    }

    public Task FailAsync(QueueEntryId id, CancellationToken cancellationToken) => ChangeAsync(id, null, entry => entry.Fail(null, _time.GetUtcNow()), cancellationToken);

    private async Task<LookupAnswer> AskAsync(QueueEntry entry, CancellationToken cancellationToken)
    {
        if (entry.LookupId is { } known && await _lookups.ReadAsync(known, cancellationToken) is var earlier and not LookupAnswer.UnknownLookup)
        {
            return earlier;
        }

        var question = new LookupQuestion(entry.Query, ProposalBuilder.TypeOf(entry.Kind), entry.AsksAgain);
        var answer = await _lookups.StartAsync(question, cancellationToken);
        return answer is LookupAnswer.UnknownType ? await _lookups.StartAsync(question with { Type = null }, cancellationToken) : answer;
    }

    // Only when there is news, so a lookup of twenty seconds does not write twenty times.
    private async Task<QueueEntry?> ReportAsync(QueueEntryId id, LookupDocument running, CancellationToken cancellationToken) =>
        await ChangeAsync(id, entry => entry.LookupId != running.Id || entry.State != QueueState.Searching || entry.Step != running.Progress?.Step, entry =>
        {
            entry.StartSearching(running.Id, _time.GetUtcNow());
            entry.Report(running.Progress?.Step, running.Product is null ? null : ProposalBuilder.Build(running, entry, []), _time.GetUtcNow());
        }, cancellationToken);

    private async Task FinishAsync(QueueEntry asked, LookupAnswer answer, CancellationToken cancellationToken)
    {
        if (answer is LookupAnswer.Document { Value: var document })
        {
            _pauses.End();
            await FinishAsync(asked, document, cancellationToken);
            return;
        }

        if (answer is LookupAnswer.Refused or LookupAnswer.UnknownLookup or LookupAnswer.UnknownType)
        {
            await ChangeAsync(asked.Id, null, entry => entry.Fail((answer as LookupAnswer.Refused)?.Message, _time.GetUtcNow()), cancellationToken);
            return;
        }

        _pauses.Begin(answer switch
        {
            LookupAnswer.NoProvider => PauseReason.NoProvider,
            LookupAnswer.MaximumReached => PauseReason.MaximumReached,
            _ => PauseReason.Unreachable,
        });
        await ChangeAsync(asked.Id, null, entry => entry.Postpone(_time.GetUtcNow()), cancellationToken);
    }

    private async Task FinishAsync(QueueEntry asked, LookupDocument document, CancellationToken cancellationToken)
    {
        // What is known is shown while the pictures come in. That takes longer than others should wait for a change.
        if (document.Product is not null && await ReportAsync(asked.Id, document with { Progress = new LookupProgress(FetchingStep) }, cancellationToken) is null)
        {
            return;
        }

        var proposed = document.Product is null ? [] : await FetchPicturesAsync(document, cancellationToken);
        await ChangeAsync(asked.Id, null, entry =>
        {
            var now = _time.GetUtcNow();
            if (document.Status == LookupDocument.Failed)
            {
                entry.Fail(document.Error, now);
            }
            else if (document.Status == LookupDocument.NotFound || document.Product is null)
            {
                entry.FindNothing(now);
            }
            else
            {
                entry.Propose(ProposalBuilder.Build(document, entry, proposed), now);
            }
        }, cancellationToken);
    }

    private async Task<List<ProposedPicture>> FetchPicturesAsync(LookupDocument document, CancellationToken cancellationToken)
    {
        var proposed = new List<ProposedPicture>();
        foreach (var image in document.Images)
        {
            if (await _lookups.ReadImageAsync(image.Url, cancellationToken) is { } content && await _pictures.AddAsync(content, cancellationToken) is { } picture)
            {
                proposed.Add(new ProposedPicture(picture, ProposalBuilder.MatchOf(image), image.Seen));
            }
        }

        return proposed;
    }

    // The entry as it is now, or null when it is not to be looked up any more.
    private async Task<QueueEntry?> ChangeAsync(QueueEntryId id, Func<QueueEntry, bool>? isNews, Action<QueueEntry> change, CancellationToken cancellationToken)
    {
        await using var scope = _scopes.CreateAsyncScope();
        using (await _gate.EnterAsync(cancellationToken))
        {
            var entry = await scope.ServiceProvider.GetRequiredService<IQueueRepository>().FindAsync(id, cancellationToken);
            if (entry is not { IsBeingLookedUp: true })
            {
                return null;
            }

            if (isNews is null || isNews(entry))
            {
                change(entry);
                if (await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync(cancellationToken) > 0)
                {
                    _changes.EntryChanged(entry);
                }
            }

            return entry;
        }
    }
}
