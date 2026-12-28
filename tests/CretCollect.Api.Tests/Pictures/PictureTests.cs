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
        Assert.Equal("#008080", picture.Text("color"));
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
