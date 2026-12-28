namespace Api.Queue;

// Made by the device that scans, so that sending a code again after a lost connection does not add it twice.
internal readonly record struct QueueEntryId(Guid Value);
