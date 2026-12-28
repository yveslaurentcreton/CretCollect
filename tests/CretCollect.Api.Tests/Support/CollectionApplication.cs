using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Api.Lookups;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Api.Tests.Support;

// The whole application in memory, with a real database file and pictures of its own. Only CretProduct and the clock are
// replaced.
internal sealed class CollectionApplication(string? directory = null, bool looksUp = true, StubCretProduct? cretProduct = null) : WebApplicationFactory<Program>
{
    private readonly bool _looksUp = looksUp;

    public string Directory { get; } = directory ?? System.IO.Directory.CreateTempSubdirectory("collection-").FullName;

    public StubCretProduct CretProduct { get; } = cretProduct ?? new StubCretProduct();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Data:Directory", Directory);
        builder.UseSetting("Lookups:Address", _looksUp ? "http://cretproduct.example" : "");
        builder.ConfigureLogging(logging => logging.ClearProviders());
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<TimeProvider>(new FastTime());
            services.AddHttpClient<ILookupClient, CretProductClient>()
                .ConfigurePrimaryHttpMessageHandler(() => CretProduct)
                .SetHandlerLifetime(Timeout.InfiniteTimeSpan);
        });
    }
}

internal static class CollectionClientExtensions
{
    private static readonly TimeSpan Patience = TimeSpan.FromSeconds(20);

    public static async Task<Guid> EnterAsync(this HttpClient client, string text, CancellationToken cancellationToken, string? kind = null, object? copy = null)
    {
        var id = Guid.NewGuid();
        await client.PostAsync("/api/queue", new { codes = new[] { new { id, text, kind, copy = copy ?? new { } } } }, cancellationToken);
        return id;
    }

    // Waits until the entry is in one of the states.
    public static async Task<JsonObject> WaitForAsync(this HttpClient client, Guid entryId, CancellationToken cancellationToken, params string[] states)
    {
        using var patience = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        patience.CancelAfter(Patience);
        while (true)
        {
            var entry = (await client.ReadQueueAsync(patience.Token)).SingleOrDefault(entry => entry["id"]!.GetValue<Guid>() == entryId);
            if (entry is not null && states.Contains(entry["state"]!.GetValue<string>()))
            {
                return entry;
            }

            await Task.Delay(10, patience.Token);
        }
    }

    public static async Task<IReadOnlyList<JsonObject>> ReadQueueAsync(this HttpClient client, CancellationToken cancellationToken) =>
        [.. (await client.GetFromJsonAsync<JsonObject>("/api/queue", cancellationToken))!["entries"]!.AsArray().Select(entry => entry!.AsObject())];

    public static async Task<IReadOnlyList<JsonObject>> ReadItemsAsync(this HttpClient client, CancellationToken cancellationToken) =>
        [.. (await client.GetFromJsonAsync<JsonObject>("/api/items", cancellationToken))!["items"]!.AsArray().Select(item => item!.AsObject())];

    // Sends a change that has to succeed, and reads the answer.
    public static async Task<JsonNode> PostAsync(this HttpClient client, string path, object body, CancellationToken cancellationToken)
    {
        var response = await client.PostAsJsonAsync(path, body, cancellationToken);
        Assert.True(response.IsSuccessStatusCode, $"{path}: {(int)response.StatusCode} {await response.Content.ReadAsStringAsync(cancellationToken)}");
        return (await response.Content.ReadFromJsonAsync<JsonNode>(cancellationToken))!;
    }

    public static async Task<IReadOnlyList<string>> ReadErrorsAsync(this HttpResponseMessage response, CancellationToken cancellationToken) =>
        [.. (await response.Content.ReadFromJsonAsync<JsonObject>(cancellationToken))!["errors"]!.AsObject().Select(error => error.Key).Order()];

    public static string Text(this JsonNode node, string key) => node[key]!.GetValue<string>();
}
