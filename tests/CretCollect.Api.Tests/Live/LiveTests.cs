using System.Net;
using System.Net.Http.Json;
using System.Net.ServerSentEvents;
using System.Text.Json.Nodes;
using Api.Tests.Support;

namespace Api.Tests.Live;

public sealed class LiveTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Events_AChangeOnAnotherDevice_ArrivesAtOnce()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        await using var stream = await client.GetStreamAsync(new Uri("/api/events", UriKind.Relative), Cancellation);
        await using var events = SseParser.Create(stream).EnumerateAsync(Cancellation).Where(change => change.EventType != "still").GetAsyncEnumerator(Cancellation);
        await events.MoveNextAsync();

        // Act
        var item = await client.PostAsync("/api/items", new { title = "Sky Harbour" }, Cancellation);
        await events.MoveNextAsync();
        var added = (events.Current.EventType, Data: JsonNode.Parse(events.Current.Data)!);
        await client.DeleteAsync($"/api/items/{item["id"]}", Cancellation);
        await events.MoveNextAsync();
        var removed = (events.Current.EventType, Data: JsonNode.Parse(events.Current.Data)!);

        // Assert
        Assert.Equal("items", added.EventType);
        Assert.Equal("Sky Harbour", Assert.Single(added.Data["items"]!.AsArray())!.Text("title"));
        Assert.Equal("itemRemoved", removed.EventType);
        Assert.Equal(item["id"]!.GetValue<string>(), removed.Data.Text("id"));
        Assert.NotEqual(added.Data.Text("version"), removed.Data.Text("version"));
    }

    [Fact]
    public async Task Events_SeveralItemsAtOnce_ArriveInOneMessage()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var ids = new List<JsonNode>();
        foreach (var title in new[] { "Sky Harbour", "Night Ferry", "Orbit Janitor" })
        {
            ids.Add((await client.PostAsync("/api/items", new { title }, Cancellation))["id"]!);
        }

        await using var stream = await client.GetStreamAsync(new Uri("/api/events", UriKind.Relative), Cancellation);
        await using var events = SseParser.Create(stream).EnumerateAsync(Cancellation).Where(change => change.EventType != "still").GetAsyncEnumerator(Cancellation);
        await events.MoveNextAsync();

        // Act
        await client.PatchAsJsonAsync("/api/items", new { items = ids.Select(id => new { id, copy = new { location = "Attic" } }) }, Cancellation);
        await events.MoveNextAsync();

        // Assert
        Assert.Equal("items", events.Current.EventType);
        var items = JsonNode.Parse(events.Current.Data)!["items"]!.AsArray();
        Assert.Equal(3, items.Count);
        Assert.All(items, item => Assert.Equal("Attic", item!["copy"]!.Text("location")));
    }

    [Theory]
    [InlineData("Sec-Fetch-Site", "cross-site", HttpStatusCode.Forbidden)]
    [InlineData("Sec-Fetch-Site", "same-site", HttpStatusCode.Forbidden)]
    [InlineData("Sec-Fetch-Site", "same-origin", HttpStatusCode.Created)]
    [InlineData("Origin", "http://elsewhere.example", HttpStatusCode.Forbidden)]
    [InlineData("Origin", "null", HttpStatusCode.Forbidden)]
    [InlineData("Origin", "http://localhost", HttpStatusCode.Created)]
    [InlineData("X-Nothing", "a script or another application", HttpStatusCode.Created)]
    public async Task Change_FromAnotherWebsite_IsRefused(string header, string value, HttpStatusCode expected)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        client.DefaultRequestHeaders.Add(header, value);

        // Act
        var response = await client.PostAsJsonAsync("/api/items", new { title = "Sky Harbour" }, Cancellation);

        // Assert
        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public async Task LookupService_SaysWhetherItAnswers()
    {
        // Arrange
        await using var application = new CollectionApplication();
        await using var without = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var there = await client.GetFromJsonAsync<JsonObject>("/api/lookup-service", Cancellation);
        application.CretProduct.IsUnreachable = true;
        var away = await client.GetFromJsonAsync<JsonObject>("/api/lookup-service", Cancellation);
        var off = await without.CreateClient().GetFromJsonAsync<JsonObject>("/api/lookup-service", Cancellation);

        // Assert
        Assert.Equal("""{"isOn":true,"status":{"version":"0.2.0","lookupsToday":3,"maximumPerDay":50,"hasProvider":true}}""", there!.ToJsonString());
        Assert.Equal("""{"isOn":true,"status":null}""", away!.ToJsonString());
        Assert.Equal("""{"isOn":false,"status":null}""", off!.ToJsonString());
    }
}
