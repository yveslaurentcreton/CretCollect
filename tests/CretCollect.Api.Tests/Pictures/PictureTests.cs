using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Api.Data;
using Api.Pictures;
using Api.Tests.Support;
using Microsoft.Extensions.DependencyInjection;
using SkiaSharp;

namespace Api.Tests.Pictures;

public sealed class PictureTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Add_APicture_IsServedInTheSizesOfTheScreens()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var content = SamplePictures.Png(1500, 2100, SKColors.Teal);

        // Act
        var picture = await UploadAsync(client, content);
        var id = picture.Text("id");
        using var small = await ReadAsync(client, $"{id}-s.webp");
        using var large = await ReadAsync(client, $"{id}-l.webp");
        var original = await client.GetByteArrayAsync($"/api/pictures/{id}.png", Cancellation);

        // Assert
        Assert.Equal((1500, 2100), (picture["width"]!.GetValue<int>(), picture["height"]!.GetValue<int>()));
        Assert.Equal(("#008080", "#008080"), (picture.Text("color"), picture.Text("edge")));
        Assert.Equal((420, 588), (small.Width, small.Height));
        Assert.Equal((1143, 1600), (large.Width, large.Height));
        Assert.Equal(content, original);
    }

    [Fact]
    public async Task Add_APhotoThatLiesOnItsSide_IsTurnedUpright()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var picture = await UploadAsync(client, SamplePictures.PhotoOnItsSide(80, 40));
        using var shown = await ReadAsync(client, $"{picture.Text("id")}-l.webp");

        // Assert
        Assert.Equal((40, 80), (shown.Width, shown.Height));
        Assert.True(shown.GetPixel(20, 10) is { Red: > 200, Blue: < 60 }, "The top is red.");
        Assert.True(shown.GetPixel(20, 70) is { Red: < 60, Blue: > 200 }, "The bottom is blue.");
    }

    [Theory]
    [InlineData(55, 0, 345, 400)]
    [InlineData(70, 30, 330, 370)]
    public async Task Add_ABoxOnWhite_IsShownWithoutTheWhite(int left, int top, int right, int bottom)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var picture = await UploadAsync(client, SamplePictures.OnWhite(400, 400, new SKRectI(left, top, right, bottom)));
        using var shown = await ReadAsync(client, $"{picture.Text("id")}-l.webp");

        // Assert
        Assert.InRange(shown.Width, right - left - 2, right - left + 2);
        Assert.InRange(shown.Height, bottom - top - 2, bottom - top + 2);
        Assert.Equal((shown.Width, shown.Height), (picture["width"]!.GetValue<int>(), picture["height"]!.GetValue<int>()));
    }

    public static TheoryData<string, SKRectI[]> CoversThatAreWhite => new()
    {
        { "a word in the middle", [new SKRectI(90, 180, 210, 210)] },
        { "lines of a text", [.. Enumerable.Range(0, 9).Select(line => new SKRectI(60, 40 + (line * 36), 240, 52 + (line * 36)))] },
        { "a picture that reaches the edge on one side", [new SKRectI(80, 0, 300, 400)] },
        { "a header and nothing below it", [new SKRectI(0, 0, 300, 40), new SKRectI(60, 120, 240, 300)] },
        { "nothing at all", [] },
    };

    [Theory]
    [MemberData(nameof(CoversThatAreWhite))]
    public async Task Add_ACoverThatIsWhiteItself_StaysWhole(string cover, SKRectI[] parts)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var picture = await UploadAsync(client, SamplePictures.OnWhite(300, 400, parts));

        // Assert
        Assert.True((picture["width"]!.GetValue<int>(), picture["height"]!.GetValue<int>()) == (300, 400), cover);
    }

    [Fact]
    public async Task Add_ACover_GivesTheColorThatTellsItApartAndThatOfItsLeftSide()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var platform = (new SKRectI(0, 0, 300, 50), SKColors.Blue);
        var title = (new SKRectI(90, 140, 210, 200), new SKColor(0xC0, 0x20, 0x20));
        var rating = (new SKRectI(0, 360, 40, 400), SKColors.Lime);

        // Act
        var picture = await UploadAsync(client, SamplePictures.Cover(new SKColor(0xEC, 0xE8, 0xE4), platform, title, rating));

        // Assert
        AssertNear("#c02020", picture.Text("color"));
        AssertNear("#ece8e4", picture.Text("edge"));
    }

    [Fact]
    public async Task Add_ACoverWithoutColor_GivesItsGrey()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var picture = await UploadAsync(client, SamplePictures.Cover(SKColors.Black, (new SKRectI(150, 0, 300, 400), new SKColor(0x80, 0x80, 0x80))));

        // Assert
        AssertNear("#404040", picture.Text("color"));
        AssertNear("#000000", picture.Text("edge"));
    }

    [Theory]
    [InlineData("just text")]
    [InlineData("\u0089PNG and then nothing that follows")]
    [InlineData("<svg xmlns='http://www.w3.org/2000/svg'/>")]
    public async Task Add_SomethingElse_IsRefused(string content)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        using var body = new ByteArrayContent(System.Text.Encoding.Latin1.GetBytes(content));

        // Act
        var response = await client.PostAsync("/api/pictures", body, Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("..%2Fcollection.db")]
    [InlineData("0123456789abcdef0123456789abcdef.json")]
    [InlineData("0123456789abcdef0123456789abcdef-s.webp")]
    public async Task Read_AnotherFileOrAnUnknownPicture_IsNotFound(string name)
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();

        // Act
        var response = await client.GetAsync($"/api/pictures/{name}", Cancellation);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task CleanUp_RemovesOldPicturesThatNothingUses()
    {
        // Arrange
        await using var application = new CollectionApplication(looksUp: false);
        using var client = application.CreateClient();
        var used = (await UploadAsync(client, SamplePictures.Png(30, 40, SKColors.Red))).Text("id");
        var unused = (await UploadAsync(client, SamplePictures.Png(30, 40, SKColors.Green))).Text("id");
        await client.PostAsync("/api/items", new { title = "Sky Harbour", pictureId = used }, Cancellation);
        foreach (var file in Directory.EnumerateFiles(Path.Combine(application.Directory, "pictures")))
        {
            File.SetLastWriteTimeUtc(file, DateTime.UtcNow.AddDays(-2));
        }

        var recent = (await UploadAsync(client, SamplePictures.Png(30, 40, SKColors.Blue))).Text("id");

        // Act
        await application.Services.GetServices<Microsoft.Extensions.Hosting.IHostedService>().OfType<Housekeeping>().Single().CleanUpAsync(Cancellation);

        // Assert
        var pictures = application.Services.GetRequiredService<PictureStore>();
        Assert.NotNull(await pictures.FindAsync(used, Cancellation));
        Assert.NotNull(await pictures.FindAsync(recent, Cancellation));
        Assert.Null(await pictures.FindAsync(unused, Cancellation));
        Assert.Null(pictures.FindFile($"{unused}-s.webp"));
    }

    // Where two parts of a picture meet, its colours mix a little when it is made smaller.
    private static void AssertNear(string expected, string actual)
    {
        var (wanted, found) = (SKColor.Parse(expected), SKColor.Parse(actual));
        var difference = new[] { wanted.Red - found.Red, wanted.Green - found.Green, wanted.Blue - found.Blue }.Max(Math.Abs);
        Assert.True(difference <= 4, $"{actual} is not {expected}.");
    }

    private static async Task<JsonObject> UploadAsync(HttpClient client, byte[] content)
    {
        using var body = new ByteArrayContent(content);
        var response = await client.PostAsync("/api/pictures", body, Cancellation);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonObject>(Cancellation))!;
    }

    private static async Task<SKBitmap> ReadAsync(HttpClient client, string name)
    {
        var response = await client.GetAsync($"/api/pictures/{name}", Cancellation);
        response.EnsureSuccessStatusCode();
        Assert.Equal("image/webp", response.Content.Headers.ContentType!.MediaType);
        Assert.Contains("immutable", response.Headers.CacheControl!.ToString(), StringComparison.Ordinal);
        return SKBitmap.Decode(await response.Content.ReadAsByteArrayAsync(Cancellation));
    }
}
