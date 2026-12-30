using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Api.Tests.Support;

namespace Api.Tests.Collection;

public sealed class ItemTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Add_ByHand_IsInTheCollectionWithItsFields()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var added = await client.PostAsync("/api/items", new
        {
            kind = "book",
            title = " The Lighthouse Keeper ",
            barcode = "0-306-40615-2",
            details = new { author = new[] { "Alex Example" }, pages = 312 },
            copy = new { location = "Study", rating = 4, price = 12.5 },
        }, Cancellation);

        // Assert
        var item = Assert.Single(await client.ReadItemsAsync(Cancellation));
        Assert.Equal(added.Text("title"), item.Text("title"));
        Assert.Equal("The Lighthouse Keeper", item.Text("title"));
        Assert.Equal("9780306406157", item.Text("barcode"));
        Assert.Equal("Alex Example", item["details"]!["author"]![0]!.GetValue<string>());
        Assert.Equal(12.5m, item["copy"]!["price"]!.GetValue<decimal>());
    }

    [Fact]
    public async Task Add_ValuesThatDoNotFit_AreNamedAndNothingIsAdded()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var response = await client.PostAsJsonAsync("/api/items", new
        {
            kind = "book",
            title = "",
            barcode = "123",
            pictureId = "../../secret",
            details = new { platform = "Wii", pages = "many" },
            copy = new { condition = "broken" },
        }, Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(["barcode", "copy.condition", "details.pages", "details.platform", "pictureId", "title"], await response.ReadErrorsAsync(Cancellation));
        Assert.Empty(await client.ReadItemsAsync(Cancellation));
    }

    [Fact]
    public async Task Change_SomeFields_LeavesTheOthersAlone()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var item = await client.PostAsync("/api/items", new { kind = "game", title = "Sky Harbour", details = new { platform = "Wii", region = "PAL" }, copy = new { location = "Attic" } }, Cancellation);

        // Act
        var response = await client.PatchAsJsonAsync($"/api/items/{item["id"]}", new { details = new { region = "" }, copy = new { completeness = "complete" } }, Cancellation);

        // Assert
        var changed = (await response.Content.ReadFromJsonAsync<JsonObject>(Cancellation))!;
        Assert.Equal("Sky Harbour", changed.Text("title"));
        Assert.Equal("""{"platform":"Wii"}""", changed["details"]!.ToJsonString());
        Assert.Equal("""{"location":"Attic","completeness":"complete"}""", changed["copy"]!.ToJsonString());
    }

    [Fact]
    public async Task Change_TheKind_DropsTheFieldsThatDoNotExistThere()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var item = await client.PostAsync("/api/items", new { kind = "game", title = "Sky Harbour", details = new { platform = "Wii", edition = "Steelbook" }, copy = new { completeness = "loose" } }, Cancellation);

        // Act
        var response = await client.PatchAsJsonAsync($"/api/items/{item["id"]}", new { kind = "book", details = new { pages = 90 } }, Cancellation);

        // Assert
        var changed = (await response.Content.ReadFromJsonAsync<JsonObject>(Cancellation))!;
        Assert.Equal("""{"edition":"Steelbook","pages":90}""", changed["details"]!.ToJsonString());
        Assert.Equal("{}", changed["copy"]!.ToJsonString());
    }

    [Fact]
    public async Task ChangeSeveral_EachGetsItsOwnValuesAndTheRestStays()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var game = await client.PostAsync("/api/items", new { kind = "game", title = "Sky Harbour", details = new { platform = "Wii" }, copy = new { location = "Attic", tags = new[] { "Gift" } } }, Cancellation);
        var book = await client.PostAsync("/api/items", new { kind = "book", title = "The Salt Ledger", copy = new { rating = 4 } }, Cancellation);
        var other = await client.PostAsync("/api/items", new { title = "Night Ferry", copy = new { location = "Attic" } }, Cancellation);

        // Act
        var response = await client.PatchAsJsonAsync("/api/items", new
        {
            items = new object[]
            {
                new { id = game["id"], copy = new { location = "Study", tags = new[] { "Gift", "Flea market" } } },
                new { id = book["id"], copy = new { location = "Study", rating = "" } },
                new { id = Guid.NewGuid(), copy = new { location = "Study" } },
            },
        }, Cancellation);

        // Assert
        var changed = (await response.Content.ReadFromJsonAsync<JsonArray>(Cancellation))!;
        Assert.Equal(["Sky Harbour", "The Salt Ledger"], changed.Select(item => item!.Text("title")).Order());
        var copies = (await client.ReadItemsAsync(Cancellation)).ToDictionary(item => item.Text("title"), item => item["copy"]!.ToJsonString());
        Assert.Equal("{\"location\":\"Study\",\"tags\":[\"Gift\",\"Flea market\"]}", copies["Sky Harbour"]);
        Assert.Equal("{\"location\":\"Study\"}", copies["The Salt Ledger"]);
        Assert.Equal(other["copy"]!.ToJsonString(), copies["Night Ferry"]);
    }

    [Fact]
    public async Task ChangeSeveral_OneValueDoesNotFit_ChangesNone()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var game = await client.PostAsync("/api/items", new { kind = "game", title = "Sky Harbour" }, Cancellation);
        var book = await client.PostAsync("/api/items", new { kind = "book", title = "The Salt Ledger" }, Cancellation);
        var known = (await client.GetAsync("/api/items", Cancellation)).Headers.ETag!;

        // Act: a book is not played with or without its box.
        var response = await client.PatchAsJsonAsync("/api/items", new { items = new[] { new { id = game["id"], copy = new { completeness = "boxed" } }, new { id = book["id"], copy = new { completeness = "boxed" } } } }, Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(["copy.completeness"], await response.ReadErrorsAsync(Cancellation));
        Assert.Equal(HttpStatusCode.NotModified, (await AskAsync(client, known)).StatusCode);
        Assert.All(await client.ReadItemsAsync(Cancellation), item => Assert.Equal("{}", item["copy"]!.ToJsonString()));
    }

    [Fact]
    public async Task Change_AnItemThatIsGone_IsNotFound()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var response = await client.PatchAsJsonAsync($"/api/items/{Guid.NewGuid()}", new { title = "Sky Harbour" }, Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Delete_AnItem_RemovesItOnce()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var item = await client.PostAsync("/api/items", new { title = "Sky Harbour" }, Cancellation);

        // Act
        var first = await client.DeleteAsync($"/api/items/{item["id"]}", Cancellation);
        var second = await client.DeleteAsync($"/api/items/{item["id"]}", Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, second.StatusCode);
        Assert.Empty(await client.ReadItemsAsync(Cancellation));
    }

    [Fact]
    public async Task List_NothingChanged_AnswersThatItIsTheSame()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/items", new { title = "Sky Harbour" }, Cancellation);
        var known = (await client.GetAsync("/api/items", Cancellation)).Headers.ETag!;

        // Act
        var unchanged = await AskAsync(client, known);
        await client.PostAsync("/api/items", new { title = "Night Ferry" }, Cancellation);
        var changed = await AskAsync(client, known);

        // Assert
        Assert.Equal(HttpStatusCode.NotModified, unchanged.StatusCode);
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
    }

    [Fact]
    public async Task ExportTable_HasAColumnPerFieldAndIsSafeInASpreadsheet()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/items", new
        {
            kind = "film",
            title = "=Tide; \"Low\"",
            details = new { subtitles = new[] { "Dutch", "French" }, runtime = 96 },
            copy = new { price = 7.5, notes = "Two\nlines" },
        }, Cancellation);

        // Act
        var comma = await ReadTableAsync(client, "/api/export/collection.csv");
        var semicolon = await ReadTableAsync(client, "/api/export/collection.csv?separator=;");

        // Assert
        Assert.Equal("film", comma["kind"]);
        Assert.Equal("\"'=Tide; \"\"Low\"\"\"", comma["title"]);
        Assert.Equal("\"Dutch, French\"", semicolon["subtitles"]);
        Assert.Equal("96", comma["runtime"]);
        Assert.Equal("7.5", comma["price"]);
        Assert.Equal("\"7,5\"", semicolon["price"]);
    }

    [Fact]
    public async Task ExportComplete_HoldsEverything()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/items", new { kind = "music", title = "Harbour Lights", details = new { artist = "Robin Sample" } }, Cancellation);

        // Act
        var response = await client.GetAsync("/api/export/collection.json", Cancellation);

        // Assert
        Assert.Equal("collection.json", response.Content.Headers.ContentDisposition!.FileName!.Trim('"'));
        var item = (await response.Content.ReadFromJsonAsync<JsonObject>(Cancellation))!["items"]![0]!;
        Assert.Equal("Robin Sample", item["details"]!.Text("artist"));
        Assert.NotNull(item["sources"]);
    }

    private static async Task<HttpResponseMessage> AskAsync(HttpClient client, EntityTagHeaderValue known)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/items");
        request.Headers.IfNoneMatch.Add(known);
        return await client.SendAsync(request, Cancellation);
    }

    // The one row, by column. Good enough for a table in which only the asked cells hold a separator.
    private static async Task<Dictionary<string, string>> ReadTableAsync(HttpClient client, string path)
    {
        var separator = path.EndsWith(';') ? ';' : ',';
        var text = (await client.GetStringAsync(new Uri(path, UriKind.Relative), Cancellation)).TrimStart('\uFEFF');
        var end = text.IndexOf("\r\n", StringComparison.Ordinal);
        var header = text[..end].Split(separator);
        var cells = new List<string>();
        var start = 0;
        var row = text[(end + 2)..].TrimEnd();
        var isQuoted = false;
        for (var i = 0; i < row.Length; i++)
        {
            isQuoted ^= row[i] == '"';
            if (row[i] == separator && !isQuoted)
            {
                cells.Add(row[start..i]);
                start = i + 1;
            }
        }

        cells.Add(row[start..]);
        return header.Zip(cells).ToDictionary(pair => pair.First, pair => pair.Second);
    }
}
