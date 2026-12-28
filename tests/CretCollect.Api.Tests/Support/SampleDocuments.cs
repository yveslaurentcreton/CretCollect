using System.Text.Json.Nodes;

namespace Api.Tests.Support;

// Documents as CretProduct gives them, about products that do not exist.
internal static class SampleDocuments
{
    public const string Barcode = "9520000123451";
    public const string Code = "SLES-99001";
    public const string Front = "front.png";

    public static JsonObject Game(string status = "found", string code = Code) => new()
    {
        ["id"] = Guid.NewGuid().ToString(),
        ["status"] = status,
        ["query"] = Barcode,
        ["fromStorage"] = false,
        ["progress"] = null,
        ["doubts"] = new JsonArray(),
        ["error"] = null,
        ["product"] = new JsonObject
        {
            ["id"] = Guid.NewGuid().ToString(),
            ["type"] = "game",
            ["name"] = "Sky Harbour (PlayStation 2)",
            ["brand"] = "Contoso Games",
            ["model"] = "Sky Harbour",
            ["mpn"] = code,
            ["eans"] = new JsonArray(Barcode),
        },
        ["versions"] = new JsonArray(),
        ["attributes"] = new JsonArray(
            Attribute("platform", "PlayStation 2"),
            Attribute("region", "PAL"),
            Attribute("edition", "Standard"),
            Attribute("genre", "Adventure"),
            Attribute("releaseDate", "2003-05-02"),
            Attribute("ageRating", null)),
        ["images"] = new JsonArray(Image(Front, "same")),
        ["sources"] = new JsonArray(
            new JsonObject { ["id"] = 1, ["url"] = "https://northwind.example/sky-harbour", ["title"] = "Sky Harbour at Northwind", ["kind"] = "shop", ["code"] = "seen" },
            new JsonObject { ["id"] = 2, ["url"] = "https://collectors.example/sky-harbour", ["title"] = "", ["kind"] = "database", ["code"] = "seen" }),
        ["run"] = null,
    };

    public static JsonObject Running(string id, string step) => new()
    {
        ["id"] = id,
        ["status"] = "running",
        ["query"] = Barcode,
        ["progress"] = new JsonObject { ["step"] = step, ["searches"] = 1 },
        ["product"] = null,
    };

    public static JsonObject NotFound() => new() { ["id"] = Guid.NewGuid().ToString(), ["status"] = "notFound", ["query"] = Barcode, ["product"] = null };

    public static JsonObject WithVersions(this JsonObject document, params (string Name, string Code)[] versions)
    {
        document["status"] = "uncertain";
        document["doubts"] = new JsonArray("severalMatches");
        document["versions"] = new JsonArray([.. versions.Select(version => new JsonObject
        {
            ["name"] = version.Name,
            ["mpn"] = version.Code,
            ["ean"] = Barcode,
            ["query"] = version.Code,
            ["productId"] = null,
        })]);
        return document;
    }

    public static JsonObject WithDispute(this JsonObject document, string key, string value, string other)
    {
        var attributes = document["attributes"]!.AsArray();
        attributes.Remove(attributes.First(attribute => attribute!["key"]!.GetValue<string>() == key));
        var disputed = Attribute(key, value);
        disputed["certainty"] = "disputed";
        disputed["deviations"] = new JsonArray(new JsonObject { ["value"] = other, ["sources"] = new JsonArray(2) });
        attributes.Add(disputed);
        return document;
    }

    public static JsonObject WithImages(this JsonObject document, params (string Name, string? Version)[] images)
    {
        document["images"] = new JsonArray([.. images.Select(image => Image(image.Name, image.Version))]);
        return document;
    }

    private static JsonObject Attribute(string key, string? value) => new()
    {
        ["key"] = key,
        ["value"] = value,
        ["unit"] = null,
        ["certainty"] = value is null ? null : "confirmed",
        ["sources"] = value is null ? new JsonArray() : new JsonArray(1, 2),
        ["deviations"] = new JsonArray(),
    };

    private static JsonObject Image(string name, string? version) => new()
    {
        ["url"] = $"/api/images/{name}",
        ["width"] = 60,
        ["height"] = 80,
        ["source"] = 1,
        ["view"] = version is null ? null : "front",
        ["version"] = version,
        ["seen"] = "European box",
        ["chosen"] = false,
    };
}
