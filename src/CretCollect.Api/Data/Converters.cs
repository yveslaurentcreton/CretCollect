using System.Text.Json;
using System.Text.Json.Serialization;
using Api.Collection;
using Api.Queue;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Api.Data;

internal sealed class UnixMillisecondsConverter() : ValueConverter<DateTimeOffset, long>(
    date => date.ToUnixTimeMilliseconds(),
    milliseconds => DateTimeOffset.FromUnixTimeMilliseconds(milliseconds));

internal sealed class ItemIdConverter() : ValueConverter<ItemId, Guid>(id => id.Value, value => new ItemId(value));

internal sealed class QueueEntryIdConverter() : ValueConverter<QueueEntryId, Guid>(id => id.Value, value => new QueueEntryId(value));

internal sealed class FieldValuesConverter() : ValueConverter<FieldValues, string>(values => values.ToJson(), json => FieldValues.FromJson(json));

internal sealed class JsonConverter<T>() : ValueConverter<T, string>(
    value => JsonSerializer.Serialize(value, StoredJson.Options),
    json => JsonSerializer.Deserialize<T>(json, StoredJson.Options)!)
    where T : class;

internal static class StoredJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };
}

// For a value that is replaced and never changed in place, so another reference is another value.
internal sealed class ReplacedAsAWhole<T>() : ValueComparer<T>((left, right) => ReferenceEquals(left, right), value => value.GetHashCode(), value => value)
    where T : class;
