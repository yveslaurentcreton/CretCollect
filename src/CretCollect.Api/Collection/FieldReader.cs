using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Api.Collection;

// Brings a value into the form of its field, as far as that is possible.
internal static class FieldReader
{
    public const int MaximumText = 300;

    private const int MaximumLongText = 10_000;
    private const int MaximumListed = 60;
    private const int MaximumNumber = 1_000_000;
    private const int HighestRating = 5;

    private static readonly string[] DateNotations = ["yyyy-MM-dd", "yyyy-MM", "yyyy"];

    // The value, null when it is empty, or false when it does not fit the field.
    public static bool TryRead(FieldDefinition field, JsonElement input, out JsonNode? value)
    {
        value = null;
        if (IsEmpty(input))
        {
            return true;
        }

        value = field.Form switch
        {
            FieldForm.Text or FieldForm.Place => ReadText(input, MaximumText),
            FieldForm.LongText => ReadText(input, MaximumLongText),
            FieldForm.List => ReadList(input),
            FieldForm.Number => ReadNumber(input),
            FieldForm.Date => ReadDate(input),
            FieldForm.Price => ReadPrice(input),
            FieldForm.Choice => ReadChoice(field, input),
            FieldForm.Rating => ReadRating(input),
            _ => throw new System.Diagnostics.UnreachableException(),
        };
        return value is not null;
    }

    private static bool IsEmpty(JsonElement input) => input.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => true,
        JsonValueKind.String => string.IsNullOrWhiteSpace(input.GetString()),
        JsonValueKind.Array => input.EnumerateArray().All(IsEmpty),
        _ => false,
    };

    private static JsonValue? ReadText(JsonElement input, int maximum) =>
        input.ValueKind == JsonValueKind.String && input.GetString()!.Trim() is var text && text.Length <= maximum ? JsonValue.Create(text) : null;

    private static JsonArray? ReadList(JsonElement input)
    {
        if (input.ValueKind != JsonValueKind.Array || input.EnumerateArray().Any(entry => entry.ValueKind != JsonValueKind.String))
        {
            return null;
        }

        var texts = input.EnumerateArray().Select(entry => entry.GetString()!.Trim()).Where(text => text.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        return texts.Count <= MaximumListed && texts.TrueForAll(text => text.Length <= MaximumText) ? new JsonArray([.. texts.Select(text => JsonValue.Create(text))]) : null;
    }

    private static JsonValue? ReadNumber(JsonElement input) =>
        input.ValueKind == JsonValueKind.Number && input.TryGetInt32(out var number) && number is >= 0 and <= MaximumNumber ? JsonValue.Create(number) : null;

    private static JsonValue? ReadDate(JsonElement input) =>
        input.ValueKind == JsonValueKind.String && DateOnly.TryParseExact(input.GetString(), DateNotations, CultureInfo.InvariantCulture, DateTimeStyles.None, out _)
            ? JsonValue.Create(input.GetString())
            : null;

    private static JsonValue? ReadPrice(JsonElement input) =>
        input.ValueKind == JsonValueKind.Number && input.TryGetDecimal(out var price) && price is >= 0 and <= MaximumNumber
            ? JsonValue.Create(decimal.Round(price, 2, MidpointRounding.AwayFromZero))
            : null;

    private static JsonValue? ReadChoice(FieldDefinition field, JsonElement input) =>
        input.ValueKind == JsonValueKind.String && field.Choices.Any(choice => choice.Key == input.GetString()) ? JsonValue.Create(input.GetString()) : null;

    private static JsonValue? ReadRating(JsonElement input) =>
        input.ValueKind == JsonValueKind.Number && input.TryGetInt32(out var rating) && rating is >= 1 and <= HighestRating ? JsonValue.Create(rating) : null;
}
