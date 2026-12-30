using Api.Collection;

namespace Api.Queue;

internal enum QueueState
{
    Waiting,
    Searching,
    Ready,
    Check,
    NotFound,
    Failed,

    // The last two are kept for a day, to undo them.
    Kept,
    Removed,
}

internal sealed record NewQueueEntry(QueueEntryId Id, string Text, ItemKind? Kind, FieldValues Copy);

// A code on its way into the collection.
internal sealed class QueueEntry
{
    private QueueEntry()
    {
    }

    public QueueEntryId Id { get; private set; }

    // The order in which the codes came in.
    public long Position { get; private set; }

    // What was scanned or typed.
    public string Text { get; private set; } = "";

    public string? Barcode { get; private set; }

    // The kind that the user expects, or null to find out.
    public ItemKind? Kind { get; private set; }

    // What the user said about the copy beforehand, such as its place.
    public FieldValues Copy { get; private set; } = FieldValues.Empty;

    // What is asked: the text, or the version that the user chose.
    public string Query { get; private set; } = "";

    public bool IsVersionChosen { get; private set; }

    // Whether to look again on the web for what is known already.
    public bool AsksAgain { get; private set; }

    public QueueState State { get; private set; }

    public QueueState StateBefore { get; private set; }

    public Guid? LookupId { get; private set; }

    // How far the lookup is, in the words of CretProduct.
    public string? Step { get; private set; }

    public string? Error { get; private set; }

    public Proposal? Proposal { get; private set; }

    public ItemId? ItemId { get; private set; }

    public DateTimeOffset EnteredAt { get; private set; }

    public DateTimeOffset ChangedAt { get; private set; }

    public bool IsOpen => State is not (QueueState.Kept or QueueState.Removed);

    public bool IsBeingLookedUp => State is QueueState.Waiting or QueueState.Searching;

    public static QueueEntry Enter(NewQueueEntry entry, long position, DateTimeOffset now)
    {
        var barcode = Collection.Barcode.Read(entry.Text);
        return new QueueEntry
        {
            Id = entry.Id,
            Position = position,
            Text = entry.Text,
            Barcode = barcode,
            Kind = barcode is not null && Collection.Barcode.IsBook(barcode) ? ItemKind.Book : entry.Kind,
            Copy = entry.Copy,
            Query = barcode ?? entry.Text,
            State = QueueState.Waiting,
            EnteredAt = now,
            ChangedAt = now,
        };
    }

    // CretProduct did not answer. A lookup that it was busy with is read again later.
    public void Postpone(DateTimeOffset now)
    {
        State = QueueState.Waiting;
        Step = null;
        ChangedAt = now;
    }

    public void StartSearching(Guid lookupId, DateTimeOffset now)
    {
        State = QueueState.Searching;
        LookupId = lookupId;
        Error = null;
        ChangedAt = now;
    }

    public void Report(string? step, Proposal? proposal, DateTimeOffset now)
    {
        Step = step;
        Proposal = proposal ?? Proposal;
        ChangedAt = now;
    }

    public void Propose(Proposal proposal, DateTimeOffset now)
    {
        Proposal = proposal;
        Finish(proposal.Doubts.Count == 0 ? QueueState.Ready : QueueState.Check, now);
    }

    public void FindNothing(DateTimeOffset now)
    {
        Proposal = null;
        Finish(QueueState.NotFound, now);
    }

    public void Fail(string? error, DateTimeOffset now)
    {
        Error = error;
        Finish(QueueState.Failed, now);
    }

    // The proposal stays, so the user sees what is being replaced.
    public void ChooseVersion(string query, DateTimeOffset now)
    {
        Query = query;
        IsVersionChosen = true;
        Wait(now);
    }

    public void SearchAgain(ItemKind? kind, DateTimeOffset now)
    {
        // A lookup that was only interrupted or postponed has no answer yet, so there is nothing to ask again.
        AsksAgain = State is QueueState.NotFound or QueueState.Ready or QueueState.Check;
        Kind = kind;
        Query = Barcode ?? Text;
        IsVersionChosen = false;
        Proposal = null;
        Wait(now);
    }

    public void ChangeCopy(FieldValues copy, DateTimeOffset now)
    {
        Copy = copy;
        ChangedAt = now;
    }

    public void Keep(ItemId itemId, DateTimeOffset now)
    {
        ItemId = itemId;
        Close(QueueState.Kept, now);
    }

    public void Remove(DateTimeOffset now) => Close(QueueState.Removed, now);

    public void Restore(DateTimeOffset now)
    {
        ItemId = null;
        State = StateBefore;
        ChangedAt = now;
        if (IsBeingLookedUp)
        {
            Wait(now);
        }
    }

    private void Wait(DateTimeOffset now)
    {
        State = QueueState.Waiting;
        LookupId = null;
        Step = null;
        Error = null;
        ChangedAt = now;
    }

    private void Finish(QueueState state, DateTimeOffset now)
    {
        State = state;
        Step = null;
        AsksAgain = false;
        ChangedAt = now;
    }

    private void Close(QueueState state, DateTimeOffset now)
    {
        StateBefore = State;
        State = state;
        ChangedAt = now;
    }
}
