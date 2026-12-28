using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Api.Tests.Support;

// CretProduct with prepared answers, one after the other per question. The last one stays.
internal sealed class StubCretProduct : HttpMessageHandler
{
    private readonly ConcurrentDictionary<string, ConcurrentQueue<Func<JsonObject, HttpResponseMessage>>> _answers = new();
    private readonly ConcurrentDictionary<string, JsonObject> _finished = new();
    private readonly ConcurrentDictionary<string, byte[]> _images = new();

    public ConcurrentQueue<JsonObject> Questions { get; } = new();

    public ConcurrentQueue<string> LookupsRead { get; } = new();

    public bool IsUnreachable { get; set; }

    // Holds back the answers to lookups that are under way.
    public TaskCompletionSource? Busy { get; set; }

    public void AddImage(string name, byte[] content) => _images[$"/api/images/{name}"] = content;

    // First "running", as a real one, and the document when it is read again.
    public void Answer(string query, JsonObject document) => Add(query, _ =>
    {
        var id = document["id"]!.GetValue<string>();
        _finished[id] = document;
        return Json(HttpStatusCode.Accepted, SampleDocuments.Running(id, "identify"));
    });

    public void AnswerFromStorage(string query, JsonObject document) => Add(query, _ => Json(HttpStatusCode.OK, document));

    public void Refuse(string query, HttpStatusCode status, JsonObject? problem = null) => Add(query, _ => Json(status, problem ?? []));

    public void AnswerWhen(string query, Func<JsonObject, HttpResponseMessage> answer) => Add(query, answer);

    public static HttpResponseMessage Json(HttpStatusCode status, JsonNode body) => new(status) { Content = JsonContent.Create(body, options: JsonSerializerOptions.Web) };

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (IsUnreachable)
        {
            throw new HttpRequestException("Connection refused");
        }

        var path = request.RequestUri!.AbsolutePath;
        return (request.Method.Method, path) switch
        {
            ("POST", "/api/lookups") => await StartAsync(request, cancellationToken),
            ("GET", "/api/about") => Json(HttpStatusCode.OK, new JsonObject { ["version"] = "0.2.0", ["lookupsToday"] = 3, ["maximumPerDay"] = 50 }),
            ("GET", "/api/providers") => Json(HttpStatusCode.OK, new JsonArray(new JsonObject { ["name"] = "Stub" })),
            ("GET", _) when _images.TryGetValue(path, out var image) => new HttpResponseMessage { Content = new ByteArrayContent(image) },
            ("GET", _) when path.StartsWith("/api/lookups/", StringComparison.Ordinal) => await ReadAsync(path.Split('/')[^1], cancellationToken),
            _ => new HttpResponseMessage(HttpStatusCode.NotFound),
        };
    }

    private async Task<HttpResponseMessage> StartAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var question = (await request.Content!.ReadFromJsonAsync<JsonObject>(cancellationToken))!;
        Questions.Enqueue(question);
        if (!_answers.TryGetValue(question["query"]!.GetValue<string>(), out var answers))
        {
            return Json(HttpStatusCode.OK, SampleDocuments.NotFound());
        }

        var answer = answers.Count > 1 && answers.TryDequeue(out var next) ? next : answers.First();
        return answer(question);
    }

    private async Task<HttpResponseMessage> ReadAsync(string id, CancellationToken cancellationToken)
    {
        LookupsRead.Enqueue(id);
        if (Busy is { Task.IsCompleted: false })
        {
            await Task.Delay(1, cancellationToken);
            return Json(HttpStatusCode.OK, SampleDocuments.Running(id, "specify"));
        }

        return _finished.TryGetValue(id, out var document) ? Json(HttpStatusCode.OK, document) : new HttpResponseMessage(HttpStatusCode.NotFound);
    }

    private void Add(string query, Func<JsonObject, HttpResponseMessage> answer) => _answers.GetOrAdd(query, _ => new()).Enqueue(answer);
}
