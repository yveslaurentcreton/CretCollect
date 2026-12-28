using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Api.Pictures;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Api.Collection;

internal sealed record ExportedItem
{
    public required Guid Id { get; init; }

    public required ItemKind Kind { get; init; }

    public required string Title { get; init; }

    public required string? Barcode { get; init; }

    public required Picture? Picture { get; init; }

    public required FieldValues Details { get; init; }

    public required FieldValues Copy { get; init; }

    public required IReadOnlyList<Source> Sources { get; init; }

    public required DateTimeOffset AddedAt { get; init; }

    public required DateTimeOffset ChangedAt { get; init; }
}

internal sealed record ExportedCollection(DateTimeOffset ExportedAt, IReadOnlyList<ExportedItem> Items);

// The whole collection as a file: complete as JSON, or as a table with a column per field.
internal static class CollectionExport
{
    private const string Route = "/api/export";
    private const char ForDecimalComma = ';';

    public static void MapExport(this IEndpointRouteBuilder routes)
    {
        routes.MapGet(Route + "/collection.json", WriteJsonAsync);
        routes.MapGet(Route + "/collection.csv", WriteTableAsync);
    }

    private static async Task<Ok<ExportedCollection>> WriteJsonAsync(IItemRepository items, TimeProvider time, HttpContext context, CancellationToken cancellationToken)
    {
        context.Response.Headers.ContentDisposition = "attachment; filename=\"collection.json\"";
        var list = await items.ListAsync(cancellationToken);
        return TypedResults.Ok(new ExportedCollection(time.GetUtcNow(), [.. list.Select(ToExport)]));
    }

    // Spreadsheets that write a decimal comma expect a semicolon between the columns.
    private static async Task<FileContentHttpResult> WriteTableAsync(IItemRepository items, char? separator, CancellationToken cancellationToken)
    {
        var between = separator == ForDecimalComma ? ForDecimalComma : ',';
        var fields = FieldCatalog.Kinds.SelectMany(kind => FieldCatalog.DetailsOf(kind.Key)).Select(field => field.Key).Distinct().ToList();
        var copyFields = FieldCatalog.Kinds.SelectMany(kind => FieldCatalog.CopyOf(kind.Key)).Select(field => field.Key).Distinct().ToList();
        var table = new StringBuilder();
        AppendRow(table, between, ["kind", "title", "barcode", .. fields, .. copyFields, "addedAt"]);
        foreach (var item in await items.ListAsync(cancellationToken))
        {
            AppendRow(table, between,
            [
                JsonNamingPolicy.CamelCase.ConvertName(item.Kind.ToString()),
                item.Title,
                item.Barcode ?? "",
                .. fields.Select(key => ToCell(item.Details.Find(key), between)),
                .. copyFields.Select(key => ToCell(item.Copy.Find(key), between)),
                item.AddedAt.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            ]);
        }

        // With a byte order mark, by which spreadsheets recognize UTF-8.
        return TypedResults.File([.. Encoding.UTF8.Preamble, .. Encoding.UTF8.GetBytes(table.ToString())], "text/csv; charset=utf-8", "collection.csv");
    }

    private static string ToCell(JsonNode? value, char separator) => value switch
    {
        null => "",
        JsonArray list => string.Join(", ", list.Select(entry => entry!.GetValue<string>())),
        JsonValue number when number.TryGetValue<decimal>(out var amount) => amount.ToString(CultureInfo.InvariantCulture).Replace('.', separator == ForDecimalComma ? ',' : '.'),
        _ => value.GetValue<string>(),
    };

    private static void AppendRow(StringBuilder table, char separator, IEnumerable<string> cells) => table.AppendJoin(separator, cells.Select(Quote)).Append("\r\n");

    // A title from the web that starts like a formula would be run by a spreadsheet; an apostrophe makes it text.
    private static string Quote(string cell)
    {
        var text = cell.Length > 0 && cell[0] is ('=' or '+' or '@' or '\t' or '\r') ? $"'{cell}" : cell;
        return text.AsSpan().IndexOfAny(",;\"\r\n") >= 0 ? $"\"{text.Replace("\"", "\"\"", StringComparison.Ordinal)}\"" : text;
    }

    private static ExportedItem ToExport(Item item) => new()
    {
        Id = item.Id.Value,
        Kind = item.Kind,
        Title = item.Title,
        Barcode = item.Barcode,
        Picture = item.Picture,
        Details = item.Details,
        Copy = item.Copy,
        Sources = item.Sources,
        AddedAt = item.AddedAt,
        ChangedAt = item.ChangedAt,
    };
}
