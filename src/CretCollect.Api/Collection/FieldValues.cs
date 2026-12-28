using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;

namespace Api.Collection;

// Values by the key of their field, each in the form of that field. Never changed in place.
[JsonConverter(typeof(FieldValuesConverter))]
internal sealed class FieldValues
{
    private readonly JsonObject _values;

    private FieldValues(JsonObject values) => _values = values;

    public static FieldValues Empty { get; } = new([]);

    public static FieldValues Of(IEnumerable<KeyValuePair<string, JsonNode>> values) =>
        new(new JsonObject(values.Select(value => KeyValuePair.Create(value.Key, (JsonNode?)value.Value.DeepClone()))));

    public static FieldValues FromJson(string json) => new(JsonNode.Parse(json)!.AsObject());

    public JsonNode? Find(string key) => _values[key];

    // A change without a value removes the field.
    public FieldValues With(IEnumerable<KeyValuePair<string, JsonNode?>> changes)
    {
        var values = _values.DeepClone().AsObject();
        foreach (var (key, value) in changes)
        {
            if (value is null)
            {
                values.Remove(key);
            }
            else
            {
                values[key] = value.DeepClone();
            }
        }

        return new FieldValues(values);
    }

    public FieldValues Only(IEnumerable<FieldDefinition> fields)
    {
        var keys = fields.Select(field => field.Key).ToHashSet();
        return Of(_values.Where(value => value.Value is not null && keys.Contains(value.Key)).Select(value => KeyValuePair.Create(value.Key, value.Value!)));
    }

    public string ToJson() => _values.ToJsonString(JsonSerializerOptions.Web);

    private sealed class FieldValuesConverter : JsonConverter<FieldValues>
    {
        public override FieldValues Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) => new(JsonNode.Parse(ref reader)!.AsObject());

        public override void Write(Utf8JsonWriter writer, FieldValues value, JsonSerializerOptions options) => value._values.WriteTo(writer, options);
    }
}
