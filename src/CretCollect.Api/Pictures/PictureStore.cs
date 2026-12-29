using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Api.Data;
using Microsoft.Extensions.Options;

namespace Api.Pictures;

// Keeps pictures as files, named after their content: the original, a small one for lists, a large one for a page of its
// own, and a note with its size and colours.
internal sealed partial class PictureStore(IOptions<DataOptions> options)
{
    public const int MaximumBytes = 20 * 1024 * 1024;

    private const int IdLength = 32;

    // A part of every id. A device keeps for good what it saw under an id, so what is drawn in another way needs another.
    private const byte Drawing = 3;
    private const string Note = ".json";

    private readonly string _directory = options.Value.PictureDirectory;

    // Null when the content is not a picture.
    public async Task<Picture?> AddAsync(byte[] content, CancellationToken cancellationToken)
    {
        var id = IdOf(content);
        if (await FindAsync(id, cancellationToken) is { } known)
        {
            return known;
        }

        if (ExtensionOf(content) is not { } extension || PictureDrawing.Read(content) is not { } drawing)
        {
            return null;
        }

        using (drawing)
        {
            var (telling, edge) = drawing.FindColors();
            var picture = new Picture(id, drawing.Width, drawing.Height, telling, edge);
            Directory.CreateDirectory(_directory);
            await WriteAsync(id + extension, content, cancellationToken);
            await WriteAsync($"{id}-s.webp", drawing.DrawWithin(420, 600), cancellationToken);
            await WriteAsync($"{id}-l.webp", drawing.DrawWithin(1200, 1600), cancellationToken);

            // Last, because it says that the others are there.
            await WriteAsync(id + Note, JsonSerializer.SerializeToUtf8Bytes(picture, JsonSerializerOptions.Web), cancellationToken);
            return picture;
        }
    }

    public async Task<Picture?> FindAsync(string id, CancellationToken cancellationToken)
    {
        var note = Path.Combine(_directory, id + Note);
        return Ids().IsMatch(id) && File.Exists(note)
            ? JsonSerializer.Deserialize<Picture>(await File.ReadAllBytesAsync(note, cancellationToken), JsonSerializerOptions.Web)
            : null;
    }

    public string? FindFile(string name)
    {
        var path = Path.Combine(_directory, name);
        return FileNames().IsMatch(name) && File.Exists(path) ? path : null;
    }

    public static string MediaTypeOf(string path) => Path.GetExtension(path) switch
    {
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => "image/jpeg",
    };

    // Removes the pictures that nothing uses, except the recent ones: a photo is stored before it is chosen.
    public int RemoveUnused(IReadOnlySet<string> usedIds, DateTimeOffset olderThan)
    {
        if (!Directory.Exists(_directory))
        {
            return 0;
        }

        var unused = Directory.EnumerateFiles(_directory)
            .Where(path => File.GetLastWriteTimeUtc(path) < olderThan.UtcDateTime)
            .Where(path => Path.GetFileName(path) is var name && (name.Length < IdLength || !usedIds.Contains(name[..IdLength])))
            .ToList();
        unused.ForEach(File.Delete);
        return unused.Count(path => path.EndsWith(Note, StringComparison.Ordinal));
    }

    private static string IdOf(byte[] content)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        hash.AppendData(content);
        hash.AppendData([Drawing]);
        return Convert.ToHexStringLower(hash.GetHashAndReset())[..IdLength];
    }

    // The same picture may come in twice at the same moment, so each writes a file of its own first.
    private async Task WriteAsync(string name, byte[] content, CancellationToken cancellationToken)
    {
        var path = Path.Combine(_directory, name);
        var unfinished = $"{path}.{Guid.NewGuid():N}";
        await File.WriteAllBytesAsync(unfinished, content, cancellationToken);
        File.Move(unfinished, path, overwrite: true);
    }

    // From the content: a browser or a site may label anything as an image.
    private static string? ExtensionOf(ReadOnlySpan<byte> content) => content switch
    {
        [0xFF, 0xD8, 0xFF, ..] => ".jpg",
        [0x89, 0x50, 0x4E, 0x47, ..] => ".png",
        [0x52, 0x49, 0x46, 0x46, _, _, _, _, 0x57, 0x45, 0x42, 0x50, ..] => ".webp",
        _ => null,
    };

    [GeneratedRegex("^[0-9a-f]{32}$")]
    private static partial Regex Ids();

    [GeneratedRegex(@"^[0-9a-f]{32}(-[sl]\.webp|\.(jpg|png|webp))$")]
    private static partial Regex FileNames();
}
