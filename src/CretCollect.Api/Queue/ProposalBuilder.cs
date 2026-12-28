using System.Text.Json;
using System.Text.Json.Nodes;
using Api.Collection;
using Api.Lookups;

namespace Api.Queue;

// Turns a document of CretProduct into the fields of the collection. The keys of its attributes are those of fields.json;
// what is not a field here is left out.
internal static class ProposalBuilder
{
    private const string CodeNotSeen = "codeNotSeen";

    public static string? TypeOf(ItemKind? kind) => kind switch
    {
        ItemKind.Game => "game",
        ItemKind.Film => "film",
        ItemKind.Music => "music",
        ItemKind.Book => "book",
        _ => null,
    };

    public static Proposal Build(LookupDocument document, QueueEntry entry, IReadOnlyList<ProposedPicture> pictures)
    {
        var product = document.Product!;
        var kind = KindOf(product.Type);
        var disagreements = ReadDisagreements(document, kind);
        return new Proposal
        {
            Kind = kind,
            Title = kind == ItemKind.Other || string.IsNullOrWhiteSpace(product.Model) ? product.Name : product.Model,
            Barcode = entry.Barcode ?? product.Eans.Select(Barcode.Read).FirstOrDefault(barcode => barcode is not null),
            Details = ReadDetails(document, kind),
            Pictures = pictures,
            Versions = [.. document.Versions.Select(version => new ProposedVersion(version.Name, version.Mpn, version.Query, IsCurrent(version, product)))],
            Disagreements = disagreements,
            Doubts = [.. FindDoubts(document, entry, kind, pictures, disagreements)],
            Sources = [.. document.Sources.Select(source => new Source(string.IsNullOrWhiteSpace(source.Title) ? source.Url : source.Title, source.Url))],
        };
    }

    public static PictureMatch? MatchOf(LookupImage image)
    {
        if (image.Chosen)
        {
            return PictureMatch.Same;
        }

        return Enum.TryParse<PictureMatch>(image.Version, ignoreCase: true, out var match) ? match : null;
    }

    private static ItemKind KindOf(string type) =>
        Enum.GetValues<ItemKind>().Where(kind => TypeOf(kind) == type).Select(kind => (ItemKind?)kind).FirstOrDefault() ?? ItemKind.Other;

    private static bool IsCurrent(LookupVersion version, LookupProduct product) => version.Mpn is not null && version.Mpn == product.Mpn;

    private static FieldValues ReadDetails(LookupDocument document, ItemKind kind)
    {
        var values = new List<KeyValuePair<string, JsonNode>>();
        foreach (var field in FieldCatalog.DetailsOf(kind))
        {
            var given = field.Key switch
            {
                "code" => JsonSerializer.SerializeToElement(document.Product!.Mpn),
                "brand" => JsonSerializer.SerializeToElement(document.Product!.Brand),
                _ => document.Attributes.FirstOrDefault(attribute => attribute.Key == field.Key)?.Value ?? default,
            };
            if (Read(field, given) is { } value)
            {
                values.Add(KeyValuePair.Create(field.Key, value));
            }
        }

        return FieldValues.Of(values);
    }

    private static List<Disagreement> ReadDisagreements(LookupDocument document, ItemKind kind)
    {
        var disagreements = new List<Disagreement>();
        foreach (var field in FieldCatalog.DetailsOf(kind))
        {
            if (document.Attributes.FirstOrDefault(attribute => attribute.Key == field.Key) is not { Deviations.Count: > 0 } attribute)
            {
                continue;
            }

            var options = attribute.Deviations.Select(deviation => (deviation.Value, deviation.Sources))
                .Prepend((attribute.Value, attribute.Sources))
                .Select(option => (Value: Read(field, option.Item1), Pages: option.Item2.Count))
                .Where(option => option.Value is not null)
                .Select(option => new DisagreementOption(option.Value!, option.Pages))
                .ToList();
            if (options.Count > 1)
            {
                disagreements.Add(new Disagreement(field.Key, field.Telling && attribute.Certainty == LookupAttribute.Disputed, options));
            }
        }

        return disagreements;
    }

    private static IEnumerable<Doubt> FindDoubts(
        LookupDocument document,
        QueueEntry entry,
        ItemKind kind,
        IReadOnlyList<ProposedPicture> pictures,
        List<Disagreement> disagreements)
    {
        if (document.Versions.Count > 1 && !entry.IsVersionChosen)
        {
            yield return Doubt.Version;
        }

        if (document.Doubts.Contains(CodeNotSeen))
        {
            yield return Doubt.Source;
        }

        if (disagreements.Exists(disagreement => disagreement.IsDoubt))
        {
            yield return Doubt.Details;
        }

        // Nobody looks at the pictures of other products, and there is little to get wrong about them.
        var isJudgedFine = pictures.Count == 0 || pictures[0].Match == PictureMatch.Same || (pictures[0].Match is null && pictures.Count == 1);
        if (kind != ItemKind.Other && !isJudgedFine)
        {
            yield return Doubt.Cover;
        }
    }

    // CretProduct writes several names as one text: "English, French".
    private static JsonNode? Read(FieldDefinition field, JsonElement given)
    {
        var input = (field.Form, given.ValueKind) switch
        {
            (FieldForm.List, JsonValueKind.String) => JsonSerializer.SerializeToElement(given.GetString()!.Split(',')),
            (FieldForm.Text, JsonValueKind.Number) => JsonSerializer.SerializeToElement(given.GetRawText()),
            _ => given,
        };
        return FieldReader.TryRead(field, input, out var value) ? value : null;
    }
}
