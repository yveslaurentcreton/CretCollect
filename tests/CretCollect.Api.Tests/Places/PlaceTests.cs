using System.Net;
using System.Net.Http.Json;
using System.Net.ServerSentEvents;
using System.Text.Json.Nodes;
using Api.Tests.Support;

namespace Api.Tests.Places;

public sealed class PlaceTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Add_SeveralPlaces_AreListedOnceAndInOrder()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        await client.PostAsync("/api/places", new { name = "Study" }, Cancellation);
        await client.PostAsync("/api/places", new { name = " Attic, shelf 2 " }, Cancellation);
        var again = await client.PostAsync("/api/places", new { name = "Study" }, Cancellation);

        // Assert
        Assert.Equal("""["Attic, shelf 2","Study"]""", again.ToJsonString());
        Assert.Equal(["Attic, shelf 2", "Study"], await ReadAsync(client));
    }

    [Theory]
    [InlineData("/api/places", """{"name":" "}""", "name")]
    [InlineData("/api/places/replace", """{"by":"Attic"}""", "name")]
    public async Task Change_WithoutAName_IsRefused(string path, string body, string field)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var response = await client.PostAsJsonAsync(path, JsonNode.Parse(body), Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal([field], await response.ReadErrorsAsync(Cancellation));
    }

    [Fact]
    public async Task Replace_ByANewName_TakesItemsAndTheQueueAlong()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/places", new { name = "Attic" }, Cancellation);
        await client.PostAsync("/api/items", new { title = "Sky Harbour", copy = new { location = "Attic", rating = 4 } }, Cancellation);
        await client.PostAsync("/api/items", new { title = "Night Ferry", copy = new { location = "Attic, shelf 2" } }, Cancellation);
        await client.EnterAsync("Orbit Janitor", Cancellation, copy: new { location = "Attic" });

        // Act
        await client.PostAsync("/api/places/replace", new { name = "Attic", by = "Loft" }, Cancellation);

        // Assert
        Assert.Equal(["Loft"], await ReadAsync(client));
        Assert.Equal(["Night Ferry: Attic, shelf 2", "Sky Harbour: Loft"], await ReadItemPlacesAsync(client));
        Assert.Equal("Loft", Assert.Single(await client.ReadQueueAsync(Cancellation))["copy"]!.Text("location"));
    }

    [Theory]
    [InlineData("Study", new[] { "Night Ferry: Study", "Sky Harbour: Study" }, new[] { "Study" })]
    [InlineData(null, new[] { "Night Ferry: Study", "Sky Harbour: " }, new[] { "Study" })]
    [InlineData("Attic", new[] { "Night Ferry: Study", "Sky Harbour: Attic" }, new[] { "Attic", "Study" })]
    public async Task Replace_ByAnotherPlaceOrNone_LeavesOneLess(string? by, string[] items, string[] places)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/places", new { name = "Attic" }, Cancellation);
        await client.PostAsync("/api/places", new { name = "Study" }, Cancellation);
        await client.PostAsync("/api/items", new { title = "Sky Harbour", copy = new { location = "Attic" } }, Cancellation);
        await client.PostAsync("/api/items", new { title = "Night Ferry", copy = new { location = "Study" } }, Cancellation);

        // Act
        await client.PostAsync("/api/places/replace", new { name = "Attic", by }, Cancellation);

        // Assert
        Assert.Equal(places, await ReadAsync(client));
        Assert.Equal(items, await ReadItemPlacesAsync(client));
    }

    [Fact]
    public async Task Replace_WhileAnotherDeviceIsOpen_TellsItWhatBecameOfThePlace()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await client.PostAsync("/api/items", new { title = "Sky Harbour", copy = new { location = "Attic" } }, Cancellation);
        await using var stream = await client.GetStreamAsync(new Uri("/api/events", UriKind.Relative), Cancellation);
        await using var events = SseParser.Create(stream).EnumerateAsync(Cancellation).Where(change => change.EventType != "still").GetAsyncEnumerator(Cancellation);
        await events.MoveNextAsync();

        // Act: a place that an item has, but that nobody listed.
        await client.PostAsync("/api/places/replace", new { name = "Attic", by = "Loft" }, Cancellation);
        await events.MoveNextAsync();
        var places = (events.Current.EventType, events.Current.Data);
        await events.MoveNextAsync();

        // Assert
        Assert.Equal(("places", """{"places":["Loft"],"replaced":"Attic","by":"Loft"}"""), places);
        Assert.Equal("items", events.Current.EventType);
    }

    private static async Task<string[]> ReadAsync(HttpClient client) => (await client.GetFromJsonAsync<string[]>("/api/places", Cancellation))!;

    private static async Task<IEnumerable<string>> ReadItemPlacesAsync(HttpClient client) =>
        (await client.ReadItemsAsync(Cancellation)).Select(item => $"{item.Text("title")}: {item["copy"]!["location"]}").Order(StringComparer.Ordinal);
}
