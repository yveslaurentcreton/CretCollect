using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Api.Collection;
using Api.Data;
using Api.Lookups;

namespace Api.Tests.Documentation;

// The documentation lists the fields and the settings. These tests keep those lists equal to the code.
public sealed partial class DocumentationTests
{
    private const string Language = "en";

    private static readonly string Docs = Path.Combine(FindRoot(), "docs");

    // To write the page again after a change of a field: UPDATE_DOCS=1 dotnet test
    [Fact]
    public async Task FieldsPage_ListsEveryFieldOfEveryKind()
    {
        // Arrange
        var file = Path.Combine(Docs, "fields.md");
        var expected = PageOfTheFields();
        if (Environment.GetEnvironmentVariable("UPDATE_DOCS") == "1")
        {
            await File.WriteAllTextAsync(file, expected, TestContext.Current.CancellationToken);
        }

        // Act
        var page = await File.ReadAllTextAsync(file, TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(expected, page.ReplaceLineEndings("\n"));
    }

    [Fact]
    public async Task ConfigurationPage_ListsExactlyTheSettingsThatExist()
    {
        // Arrange
        var settings = SettingsOf<DataOptions>(DataOptions.Section)
            .Concat(SettingsOf<LookupOptions>(LookupOptions.Section))
            .Concat(SettingsOf<CollectionOptions>(CollectionOptions.Section));

        // Act
        var page = await File.ReadAllTextAsync(Path.Combine(Docs, "configuration.md"), TestContext.Current.CancellationToken);
        var documented = Setting().Matches(page).Select(match => match.Groups[1].Value).Distinct();

        // Assert
        Assert.Equal(settings.Order(StringComparer.Ordinal), documented.Order(StringComparer.Ordinal));
    }

    private static IEnumerable<string> SettingsOf<T>(string section) => typeof(T)
        .GetProperties(BindingFlags.Public | BindingFlags.Instance)
        .Where(property => property.SetMethod is not null)
        .Select(property => $"{section}__{property.Name}");

    private static string PageOfTheFields()
    {
        var page = new StringBuilder("""
            # Fields

            Every item has a title, a cover and a barcode, the fields of its kind, and those of
            your own copy. What is not filled in is not shown.

            Fields that propose values accept any other one as well, because a collection always
            holds something that nobody thought of. The key is the name of a field in the
            [API](api.md) and in the table that you can [download](collection.md#taking-your-data-along).


            """.ReplaceLineEndings("\n"));
        foreach (var kind in FieldCatalog.Kinds)
        {
            Append(page, kind.Plural[Language], $"The kind `{JsonNamingPolicy.CamelCase.ConvertName(kind.Key.ToString())}`.", FieldCatalog.DetailsOf(kind.Key));
        }

        var copy = FieldCatalog.Kinds.SelectMany(kind => FieldCatalog.CopyOf(kind.Key)).DistinctBy(field => field.Key);
        Append(page, "My copy", "For every kind, as far as it makes sense there.", copy);
        return $"{page.ToString().TrimEnd('\n')}\n";
    }

    private static void Append(StringBuilder page, string title, string text, IEnumerable<FieldDefinition> fields)
    {
        page.Append(Invariant($"## {title}\n\n{text}\n\n| Field | Key | Form |\n| --- | --- | --- |\n"));
        foreach (var field in fields)
        {
            page.Append(Invariant($"| {field.Name[Language]} | `{field.Key}` | {FormOf(field)} |\n"));
        }

        page.Append('\n');
    }

    private static string FormOf(FieldDefinition field) => field.Form switch
    {
        FieldForm.Choice => string.Join(", ", field.Choices.Select(choice => choice.Name[Language])),
        FieldForm.Text when field.Suggestions.Count > 0 => Invariant($"Text, with {field.Suggestions.Count} proposals such as {string.Join(", ", field.Suggestions.Take(3)).Replace("|", "\\|", StringComparison.Ordinal)}"),
        FieldForm.Number when field.Unit is not null => $"Number, in {field.Unit}",
        FieldForm.Date => "Date: a year, a month or a day",
        FieldForm.List => "Several texts",
        FieldForm.LongText => "Text of several lines",
        FieldForm.Price => "Amount",
        FieldForm.Rating => "1 to 5 stars",
        FieldForm.Place => "One of [your places](collection.md#your-places)",
        _ => field.Form.ToString(),
    };

    private static string FindRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(directory.FullName, "CretCollect.slnx")))
        {
            directory = directory.Parent ?? throw new DirectoryNotFoundException("The repository was not found above the tests.");
        }

        return directory.FullName;
    }

    private static string Invariant(FormattableString text) => FormattableString.Invariant(text);

    [GeneratedRegex(@"^\| `([A-Z][A-Za-z]+__[A-Za-z]+)` \|", RegexOptions.Multiline)]
    private static partial Regex Setting();
}
