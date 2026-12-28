using System.Net;
using System.Text.Json;

namespace Api.Lookups;

// Asks CretProduct over its HTTP API: https://yveslaurentcreton.github.io/CretProduct/api/
internal sealed partial class CretProductClient(HttpClient http, ILogger<CretProductClient> logger) : ILookupClient
{
    private const string Lookups = "api/lookups";
    private const string Images = "/api/images/";
    private const int MaximumImageBytes = 12 * 1024 * 1024;

    private readonly HttpClient _http = http;
    private readonly ILogger<CretProductClient> _logger = logger;

    public Task<LookupAnswer> StartAsync(LookupQuestion question, CancellationToken cancellationToken) =>
        AskAsync(() => _http.PostAsJsonAsync(Lookups, question, JsonSerializerOptions.Web, cancellationToken), cancellationToken);

    public Task<LookupAnswer> ReadAsync(Guid lookupId, CancellationToken cancellationToken) =>
        AskAsync(() => _http.GetAsync($"{Lookups}/{lookupId}", cancellationToken), cancellationToken);

    public async Task<byte[]?> ReadImageAsync(string url, CancellationToken cancellationToken)
    {
        // Only its own pictures: an address in the document never leads to another server.
        if (!url.StartsWith(Images, StringComparison.Ordinal) || url.Contains("..", StringComparison.Ordinal))
        {
            return null;
        }

        try
        {
            using var response = await _http.GetAsync(url.TrimStart('/'), cancellationToken);
            return response.IsSuccessStatusCode && response.Content.Headers.ContentLength is null or <= MaximumImageBytes
                ? await response.Content.ReadAsByteArrayAsync(cancellationToken)
                : null;
        }
        catch (Exception exception) when (IsOutage(exception, cancellationToken))
        {
            LogUnreachable(exception.Message);
            return null;
        }
    }

    public async Task<LookupServiceStatus?> ReadStatusAsync(CancellationToken cancellationToken)
    {
        try
        {
            var about = await _http.GetFromJsonAsync<AboutAnswer>("api/about", JsonSerializerOptions.Web, cancellationToken);
            var providers = await _http.GetFromJsonAsync<JsonElement>("api/providers", JsonSerializerOptions.Web, cancellationToken);
            return about is null ? null : new LookupServiceStatus(about.Version, about.LookupsToday, about.MaximumPerDay, providers.GetArrayLength() > 0);
        }
        catch (Exception exception) when (exception is JsonException or InvalidOperationException || IsOutage(exception, cancellationToken))
        {
            LogUnreachable(exception.Message);
            return null;
        }
    }

    private async Task<LookupAnswer> AskAsync(Func<Task<HttpResponseMessage>> ask, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await ask();
            return response.StatusCode switch
            {
                HttpStatusCode.OK or HttpStatusCode.Accepted => await ReadDocumentAsync(response, cancellationToken),
                HttpStatusCode.BadRequest => await ReadRefusalAsync(response, cancellationToken),
                HttpStatusCode.NotFound => new LookupAnswer.UnknownLookup(),
                HttpStatusCode.Conflict => new LookupAnswer.NoProvider(),
                HttpStatusCode.TooManyRequests => new LookupAnswer.MaximumReached(),
                _ => Unexpected(response.StatusCode),
            };
        }
        catch (Exception exception) when (exception is JsonException || IsOutage(exception, cancellationToken))
        {
            LogUnreachable(exception.Message);
            return new LookupAnswer.Unreachable();
        }
    }

    private static async Task<LookupAnswer> ReadDocumentAsync(HttpResponseMessage response, CancellationToken cancellationToken) =>
        new LookupAnswer.Document((await response.Content.ReadFromJsonAsync<LookupDocument>(JsonSerializerOptions.Web, cancellationToken))!);

    private static async Task<LookupAnswer> ReadRefusalAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        var problem = await response.Content.ReadFromJsonAsync<RefusalAnswer>(JsonSerializerOptions.Web, cancellationToken);
        var errors = problem?.Errors ?? [];
        return errors.ContainsKey("type") ? new LookupAnswer.UnknownType() : new LookupAnswer.Refused(string.Join(' ', errors.SelectMany(error => error.Value)));
    }

    private LookupAnswer.Unreachable Unexpected(HttpStatusCode status)
    {
        LogUnreachable($"It answered with status {(int)status}.");
        return new LookupAnswer.Unreachable();
    }

    private static bool IsOutage(Exception exception, CancellationToken cancellationToken) =>
        exception is HttpRequestException or IOException || (exception is OperationCanceledException && !cancellationToken.IsCancellationRequested);

    [LoggerMessage(Level = LogLevel.Warning, Message = "CretProduct could not be asked: {Reason}")]
    private partial void LogUnreachable(string reason);

    private sealed record AboutAnswer(string Version, int LookupsToday, int MaximumPerDay);

    private sealed record RefusalAnswer(Dictionary<string, string[]>? Errors);
}
