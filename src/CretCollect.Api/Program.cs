using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using Api;
using Api.Collection;
using Api.Data;
using Api.Live;
using Api.Lookups;
using Api.Pictures;
using Api.Places;
using Api.Queue;
using Microsoft.AspNetCore.ResponseCompression;

if (args is [HealthCheckCommand.Name])
{
    return await HealthCheckCommand.RunAsync();
}

var builder = WebApplication.CreateBuilder(args);
builder.Services.ConfigureHttpJsonOptions(json => json.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddHealthChecks();
builder.Services.AddResponseCompression(compression =>
{
    compression.EnableForHttps = true;
    compression.MimeTypes = [.. ResponseCompressionDefaults.MimeTypes, "application/manifest+json", "image/svg+xml"];
});

// The quickest level, which is the standard, makes the collection more than twice as large.
builder.Services.Configure<BrotliCompressionProviderOptions>(brotli => brotli.Level = CompressionLevel.Optimal);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<PictureStore>();
builder.Services.AddSingleton<Changes>();
builder.Services.AddData();
builder.Services.AddCollection();
builder.Services.AddLookups();
builder.Services.AddQueue();
builder.Services.AddPlaces();

var app = builder.Build();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseProtection();
app.UseResponseCompression();

// The page names its scripts by their content. A browser that keeps an old page would ask for scripts that are gone.
var files = new StaticFileOptions
{
    OnPrepareResponse = file => file.Context.Response.Headers.CacheControl =
        file.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable" : "no-cache",
};
app.UseStaticFiles(files);
app.MapHealthChecks("/health");
app.MapOpenApi();
app.MapAbout();
app.MapItems();
app.MapExport();
app.MapPictures();
app.MapQueue();
app.MapPlaces();
app.MapLookupService();
app.MapLive();
app.Map("/api/{**rest}", () => TypedResults.NotFound());
app.MapFallbackToFile("index.html", files);

await app.MigrateDatabaseAsync();
await app.RunAsync();
return 0;
