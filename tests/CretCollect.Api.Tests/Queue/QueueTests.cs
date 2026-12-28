using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Api.Tests.Support;
using SkiaSharp;

namespace Api.Tests.Queue;

public sealed class QueueTests
{
    private const string Barcode = SampleDocuments.Barcode;

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Enter_AKnownGame_IsReadyWithItsFieldsAndCover()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync(Barcode, Cancellation, "game"), Cancellation, "ready");

        // Assert
        var proposal = entry["proposal"]!;
        Assert.Equal("game", proposal.Text("kind"));
        Assert.Equal("Sky Harbour", proposal.Text("title"));
        Assert.Equal(Barcode, proposal.Text("barcode"));
        Assert.Equal(
            """{"platform":"PlayStation 2","region":"PAL","edition":"Standard","genre":["Adventure"],"releaseDate":"2003-05-02","code":"SLES-99001"}""",
            proposal["details"]!.ToJsonString());
        Assert.Equal("same", proposal["pictures"]![0]!.Text("match"));
        Assert.Equal("https://collectors.example/sky-harbour", proposal["sources"]![1]!.Text("title"));
        var question = Assert.Single(application.CretProduct.Questions);
        Assert.Equal("game", question.Text("type"));
    }

    [Fact]
    public async Task Keep_AReadyEntry_IsCompleteWithoutCretProduct()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);
        var id = await client.EnterAsync(Barcode, Cancellation, "game", new { location = "Shelf 2", completeness = "complete" });
        await client.WaitForAsync(id, Cancellation, "ready");

        // Act
        application.CretProduct.IsUnreachable = true;
        await client.PostAsync($"/api/queue/{id}/keep", new { title = "Sky Harbour!", copy = new { rating = 5 } }, Cancellation);

        // Assert
        var item = Assert.Single(await client.ReadItemsAsync(Cancellation));
        Assert.Equal("Sky Harbour!", item.Text("title"));
        Assert.Equal("PlayStation 2", item["details"]!.Text("platform"));
        Assert.Equal("""{"location":"Shelf 2","completeness":"complete","rating":5}""", item["copy"]!.ToJsonString());
        var cover = await client.GetAsync($"/api/pictures/{item["picture"]!.Text("id")}-s.webp", Cancellation);
        Assert.Equal(HttpStatusCode.OK, cover.StatusCode);
        var sources = await client.GetFromJsonAsync<JsonArray>($"/api/items/{item["id"]}/sources", Cancellation);
        Assert.Equal(2, sources!.Count);
        Assert.Empty(await client.ReadQueueAsync(Cancellation));
    }

    [Fact]
    public async Task ChooseVersion_OneOfSeveral_LooksThatOneUp()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.Answer(Barcode, SampleDocuments.Game().WithVersions(("English", "SLES-99001"), ("French", "SLES-99002")));
        application.CretProduct.Answer("SLES-99002", SampleDocuments.Game(code: "SLES-99002").WithVersions(("English", "SLES-99001"), ("French", "SLES-99002")));
        var id = await client.EnterAsync(Barcode, Cancellation, "game");
        var undecided = await client.WaitForAsync(id, Cancellation, "check");

        // Act
        await client.PostAsync($"/api/queue/{id}/version", new { query = "SLES-99002" }, Cancellation);
        var decided = await client.WaitForAsync(id, Cancellation, "ready");

        // Assert
        Assert.Equal("version", Assert.Single(undecided["proposal"]!["doubts"]!.AsArray())!.GetValue<string>());
        Assert.Equal(["True English", "False French"], undecided["proposal"]!["versions"]!.AsArray().Select(version => $"{version!["isCurrent"]!.GetValue<bool>()} {version.Text("name")}"));
        Assert.Equal("SLES-99002", decided["proposal"]!["details"]!.Text("code"));
        Assert.Equal(Barcode, decided["proposal"]!.Text("barcode"));
    }

    [Theory]
    [InlineData("edition", "Standard", "Platinum", "check")]
    [InlineData("releaseDate", "2003-05-02", "2003-06-01", "ready")]
    public async Task Enter_PagesDisagree_AsksOnlyAboutWhatTellsVersionsApart(string key, string value, string other, string expected)
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.Answer(Barcode, SampleDocuments.Game().WithDispute(key, value, other));

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync(Barcode, Cancellation), Cancellation, "ready", "check");

        // Assert
        Assert.Equal(expected, entry.Text("state"));
        var disagreement = Assert.Single(entry["proposal"]!["disagreements"]!.AsArray())!;
        Assert.Equal(key, disagreement.Text("field"));
        Assert.Equal([$"{value} 2", $"{other} 1"], disagreement["options"]!.AsArray().Select(option => $"{option!["value"]} {option["pages"]}"));
    }

    [Theory]
    [InlineData("same", "different", "ready")]
    [InlineData("unclear", null, "check")]
    [InlineData(null, null, "ready")]
    [InlineData(null, "same", "check")]
    public async Task Enter_CoverOfAnotherVersion_HasToBeChecked(string? first, string? second, string expected)
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.AddImage("other.png", SamplePictures.Png(60, 80, SKColors.Olive));
        var images = second is null ? new[] { (SampleDocuments.Front, first) } : [(SampleDocuments.Front, first), ("other.png", second)];
        application.CretProduct.Answer(Barcode, SampleDocuments.Game().WithImages(images));

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync(Barcode, Cancellation), Cancellation, "ready", "check");

        // Assert
        Assert.Equal(expected, entry.Text("state"));
        Assert.Equal(images.Length, entry["proposal"]!["pictures"]!.AsArray().Count);
    }

    [Fact]
    public async Task Enter_CoverThatWasChosenByHand_IsNotAskedAgain()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.AddImage("other.png", SamplePictures.Png(60, 80, SKColors.Olive));
        var document = SampleDocuments.Game().WithImages((SampleDocuments.Front, null), ("other.png", "unclear"));
        document["images"]![0]!["chosen"] = true;
        application.CretProduct.Answer(Barcode, document);

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync(Barcode, Cancellation), Cancellation, "ready", "check");

        // Assert
        Assert.Equal("ready", entry.Text("state"));
    }

    [Fact]
    public async Task Enter_AnotherKindOfProduct_BecomesSomethingElse()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        var document = SampleDocuments.Game().WithImages();
        document["product"]!["type"] = "general";
        document["product"]!["name"] = "Contoso Controller Pro";
        application.CretProduct.Answer("CTRL-9", document);

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync("CTRL-9", Cancellation), Cancellation, "ready");

        // Assert
        Assert.Equal("other", entry["proposal"]!.Text("kind"));
        Assert.Equal("Contoso Controller Pro", entry["proposal"]!.Text("title"));
        Assert.Equal("Contoso Games", entry["proposal"]!["details"]!.Text("brand"));
        Assert.Null(application.CretProduct.Questions.Single()["type"]);
    }

    [Fact]
    public async Task Enter_ABookNumber_IsAskedAsABook()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();

        // Act
        await client.WaitForAsync(await client.EnterAsync("0306406152", Cancellation, "game"), Cancellation, "notFound");

        // Assert
        var question = Assert.Single(application.CretProduct.Questions);
        Assert.Equal("9780306406157", question.Text("query"));
        Assert.Equal("book", question.Text("type"));
    }

    [Fact]
    public async Task Enter_CretProductDoesNotKnowTheType_AsksWithoutIt()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AnswerWhen("Harbour Lights", question => question["type"] is null
            ? StubCretProduct.Json(HttpStatusCode.OK, SampleDocuments.Game().WithImages())
            : StubCretProduct.Json(HttpStatusCode.BadRequest, new JsonObject { ["errors"] = new JsonObject { ["type"] = new JsonArray("This product type does not exist.") } }));

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync("Harbour Lights", Cancellation, "music"), Cancellation, "ready");

        // Assert
        Assert.Equal("game", entry["proposal"]!.Text("kind"));
        Assert.Equal(2, application.CretProduct.Questions.Count);
    }

    [Fact]
    public async Task Again_NothingWasFound_AsksAnewAsAnotherKind()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.AnswerFromStorage(Barcode, SampleDocuments.NotFound());
        application.CretProduct.Answer(Barcode, SampleDocuments.Game());
        var id = await client.EnterAsync(Barcode, Cancellation, "film");
        await client.WaitForAsync(id, Cancellation, "notFound");

        // Act
        await client.PostAsync($"/api/queue/{id}/again", new { kind = "game" }, Cancellation);
        await client.WaitForAsync(id, Cancellation, "ready");

        // Assert
        Assert.Equal(["film False", "game True"], application.CretProduct.Questions.Select(question => $"{question.Text("type")} {question["refresh"]!.GetValue<bool>()}"));
    }

    [Fact]
    public async Task Enter_CretProductIsAway_WaitsAndGoesOnByItself()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);
        application.CretProduct.IsUnreachable = true;

        // Act
        var id = await client.EnterAsync(Barcode, Cancellation, "game");
        var pause = await WaitForPauseAsync(client);
        var waiting = await client.WaitForAsync(id, Cancellation, "waiting");
        application.CretProduct.IsUnreachable = false;
        await client.WaitForAsync(id, Cancellation, "ready");

        // Assert
        Assert.Equal("unreachable", pause.Text("reason"));
        Assert.Null(waiting["proposal"]);
        Assert.Null((await client.GetFromJsonAsync<JsonObject>("/api/queue", Cancellation))!["pause"]);
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, "maximumReached")]
    [InlineData(HttpStatusCode.Conflict, "noProvider")]
    public async Task Resume_AfterAPause_TriesAtOnce(HttpStatusCode refusal, string reason)
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.Refuse(Barcode, refusal);
        application.CretProduct.Answer(Barcode, SampleDocuments.Game());

        // Act
        var id = await client.EnterAsync(Barcode, Cancellation, "game");
        var pause = await WaitForPauseAsync(client);
        (await client.PostAsync(new Uri("/api/queue/resume", UriKind.Relative), null, Cancellation)).EnsureSuccessStatusCode();
        await client.WaitForAsync(id, Cancellation, "ready");

        // Assert
        Assert.Equal(reason, pause.Text("reason"));
    }

    [Fact]
    public async Task Enter_TheLookupFails_SaysSoAndDoesNotRepeatIt()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        var failed = SampleDocuments.NotFound();
        failed["status"] = "failed";
        failed["error"] = "The provider refused.";
        application.CretProduct.Answer(Barcode, failed);

        // Act
        var entry = await client.WaitForAsync(await client.EnterAsync(Barcode, Cancellation), Cancellation, "failed");

        // Assert
        Assert.Equal("The provider refused.", entry.Text("error"));
        Assert.Single(application.CretProduct.Questions);
    }

    [Fact]
    public async Task Enter_TheSameIdTwice_IsOneEntry()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var code = new { id = Guid.NewGuid(), text = Barcode };

        // Act
        await client.PostAsync("/api/queue", new { codes = new[] { code } }, Cancellation);
        await client.PostAsync("/api/queue", new { codes = new[] { code, new { id = Guid.NewGuid(), text = "Night Ferry" } } }, Cancellation);

        // Assert
        Assert.Equal([Barcode, "Night Ferry"], (await client.ReadQueueAsync(Cancellation)).Select(entry => entry.Text("text")));
    }

    [Fact]
    public async Task Restart_ALookupUnderWay_IsPickedUpAgain()
    {
        // Arrange
        var cretProduct = new StubCretProduct { Busy = new TaskCompletionSource() };
        cretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        cretProduct.Answer(Barcode, SampleDocuments.Game());
        string directory;
        Guid id;
        await using (var before = new CollectionApplication(cretProduct: cretProduct))
        {
            using var client = before.CreateClient();
            directory = before.Directory;
            id = await client.EnterAsync(Barcode, Cancellation, "game");
            await client.WaitForAsync(id, Cancellation, "searching");
        }

        // Act
        cretProduct.Busy.SetResult();
        await using var after = new CollectionApplication(directory, cretProduct: cretProduct);
        using var restarted = after.CreateClient();
        await restarted.WaitForAsync(id, Cancellation, "ready");

        // Assert
        Assert.Single(cretProduct.Questions);
        Assert.Single(cretProduct.LookupsRead.Distinct());
    }

    [Fact]
    public async Task Remove_WhileItIsLookedUp_StaysRemoved()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);
        application.CretProduct.Busy = new TaskCompletionSource();
        var id = await client.EnterAsync(Barcode, Cancellation, "game");
        await client.WaitForAsync(id, Cancellation, "searching");

        // Act
        var response = await client.DeleteAsync($"/api/queue/{id}", Cancellation);
        application.CretProduct.Busy.SetResult();
        await Task.Delay(100, Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await client.ReadQueueAsync(Cancellation));
        await client.PostAsync($"/api/queue/{id}/restore", new { }, Cancellation);
        await client.WaitForAsync(id, Cancellation, "ready");
    }

    [Fact]
    public async Task Restore_AfterKeeping_TakesItOutOfTheCollection()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);
        var id = await client.EnterAsync(Barcode, Cancellation, "game");
        await client.WaitForAsync(id, Cancellation, "ready");
        await client.PostAsync($"/api/queue/{id}/keep", new { }, Cancellation);

        // Act
        await client.PostAsync($"/api/queue/{id}/restore", new { }, Cancellation);

        // Assert
        Assert.Empty(await client.ReadItemsAsync(Cancellation));
        Assert.Equal("ready", Assert.Single(await client.ReadQueueAsync(Cancellation)).Text("state"));
    }

    [Fact]
    public async Task KeepReady_AWholeList_LeavesWhatIsInDoubt()
    {
        // Arrange
        await using var application = new CollectionApplication();
        using var client = application.CreateClient();
        PrepareGame(application);
        application.CretProduct.Answer("Night Ferry", SampleDocuments.Game().WithImages().WithVersions(("Wii", "A"), ("Xbox", "B")));
        var ready = await client.EnterAsync(Barcode, Cancellation);
        var doubtful = await client.EnterAsync("Night Ferry", Cancellation);
        await client.WaitForAsync(ready, Cancellation, "ready");
        await client.WaitForAsync(doubtful, Cancellation, "check");

        // Act
        var kept = await client.PostAsync("/api/queue/keep", new { ids = new[] { ready, doubtful, Guid.NewGuid() } }, Cancellation);

        // Assert
        Assert.Single(kept.AsArray());
        Assert.Single(await client.ReadItemsAsync(Cancellation));
        Assert.Equal(doubtful, Assert.Single(await client.ReadQueueAsync(Cancellation))["id"]!.GetValue<Guid>());
    }

    [Fact]
    public async Task Keep_WithoutAnyLookup_TakesWhatIsFilledIn()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var id = await client.EnterAsync(Barcode, Cancellation, "film");

        // Act
        var empty = await client.PostAsJsonAsync($"/api/queue/{id}/keep", new { }, Cancellation);
        await client.PostAsync($"/api/queue/{id}/keep", new { title = "Low Tide", details = new { medium = "DVD" } }, Cancellation);

        // Assert
        Assert.Equal(["title"], await empty.ReadErrorsAsync(Cancellation));
        var item = Assert.Single(await client.ReadItemsAsync(Cancellation));
        Assert.Equal(("film", "Low Tide", Barcode), (item.Text("kind"), item.Text("title"), item.Text("barcode")));
    }

    [Fact]
    public async Task Enter_NothingOrTooMuch_IsRefused()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var none = await client.PostAsJsonAsync("/api/queue", new { codes = Array.Empty<object>() }, Cancellation);
        var blank = await client.PostAsJsonAsync("/api/queue", new { codes = new[] { new { id = Guid.NewGuid(), text = " " } } }, Cancellation);
        var many = await client.PostAsJsonAsync("/api/queue", new { codes = Enumerable.Range(0, 501).Select(number => new { id = Guid.NewGuid(), text = $"{number}" }) }, Cancellation);

        // Assert
        Assert.All([none, blank, many], response => Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode));
    }

    private static void PrepareGame(CollectionApplication application)
    {
        application.CretProduct.AddImage(SampleDocuments.Front, SamplePictures.Png(60, 80, SKColors.Navy));
        application.CretProduct.Answer(Barcode, SampleDocuments.Game());
    }

    private static async Task<JsonObject> WaitForPauseAsync(HttpClient client)
    {
        while (true)
        {
            if ((await client.GetFromJsonAsync<JsonObject>("/api/queue", Cancellation))!["pause"] is JsonObject pause)
            {
                return pause;
            }

            await Task.Delay(5, Cancellation);
        }
    }
}
