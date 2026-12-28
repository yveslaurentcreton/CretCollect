using System.Text.Json;
using Api.Collection;

namespace Api.Tests.Collection;

public sealed class FieldTests
{
    private static readonly string[] Languages = ["en", "nl"];

    private static IEnumerable<FieldDefinition> AllFields =>
        Enum.GetValues<ItemKind>().SelectMany(kind => FieldCatalog.DetailsOf(kind).Concat(FieldCatalog.CopyOf(kind))).Distinct();

    [Fact]
    public void Kinds_AreThoseOfTheCode() => Assert.Equal(Enum.GetValues<ItemKind>(), FieldCatalog.Kinds.Select(kind => kind.Key));

    [Fact]
    public void Names_AreThereInEveryLanguage()
    {
        // Arrange
        var names = FieldCatalog.Kinds.SelectMany(kind => new[] { kind.Name, kind.Plural })
            .Concat(AllFields.Select(field => field.Name))
            .Concat(AllFields.SelectMany(field => field.Choices).Select(choice => choice.Name));

        // Act
        var incomplete = names.Where(name => !name.Keys.Order().SequenceEqual(Languages) || name.Values.Any(string.IsNullOrWhiteSpace));

        // Assert
        Assert.Empty(incomplete);
    }

    [Fact]
    public void Keys_AreUniqueWithinAKind()
    {
        // Act
        var twice = Enum.GetValues<ItemKind>()
            .SelectMany(kind => FieldCatalog.DetailsOf(kind).Concat(FieldCatalog.CopyOf(kind)).GroupBy(field => field.Key).Where(group => group.Count() > 1).Select(group => $"{kind} {group.Key}"));

        // Assert
        Assert.Empty(twice);
    }

    [Fact]
    public void Choices_BelongToChoiceFieldsOnly() => Assert.All(AllFields, field => Assert.Equal(field.Form == FieldForm.Choice, field.Choices.Count > 0));

    [Theory]
    [InlineData("title", FieldForm.Text, "\"  PAL \"", "\"PAL\"")]
    [InlineData("list", FieldForm.List, "[\"English\", \" Dutch \", \"\", \"english\"]", "[\"English\",\"Dutch\"]")]
    [InlineData("number", FieldForm.Number, "112", "112")]
    [InlineData("day", FieldForm.Date, "\"2003-05-02\"", "\"2003-05-02\"")]
    [InlineData("month", FieldForm.Date, "\"2003-05\"", "\"2003-05\"")]
    [InlineData("year", FieldForm.Date, "\"2003\"", "\"2003\"")]
    [InlineData("price", FieldForm.Price, "24.955", "24.96")]
    [InlineData("rating", FieldForm.Rating, "5", "5")]
    internal void TryRead_AValueOfTheField_IsWrittenInItsForm(string key, FieldForm form, string input, string expected)
    {
        // Act
        var fits = FieldReader.TryRead(Field(key, form), JsonElement.Parse(input), out var value);

        // Assert
        Assert.True(fits);
        Assert.Equal(expected, value!.ToJsonString());
    }

    [Theory]
    [InlineData("null")]
    [InlineData("\" \"")]
    [InlineData("[]")]
    [InlineData("[\"\"]")]
    public void TryRead_AnEmptyValue_IsNoValue(string input)
    {
        // Act
        var fits = FieldReader.TryRead(Field("list", FieldForm.List), JsonElement.Parse(input), out var value);

        // Assert
        Assert.True(fits);
        Assert.Null(value);
    }

    [Theory]
    [InlineData(FieldForm.Text, "5")]
    [InlineData(FieldForm.List, "\"English\"")]
    [InlineData(FieldForm.Number, "\"5\"")]
    [InlineData(FieldForm.Number, "-1")]
    [InlineData(FieldForm.Number, "1.5")]
    [InlineData(FieldForm.Date, "\"02/05/2003\"")]
    [InlineData(FieldForm.Date, "\"2003-13\"")]
    [InlineData(FieldForm.Price, "-3")]
    [InlineData(FieldForm.Rating, "6")]
    [InlineData(FieldForm.Rating, "0")]
    [InlineData(FieldForm.Choice, "\"broken\"")]
    internal void TryRead_AnotherValue_DoesNotFit(FieldForm form, string input) =>
        Assert.False(FieldReader.TryRead(Field("field", form), JsonElement.Parse(input), out _));

    private static FieldDefinition Field(string key, FieldForm form) => new() { Key = key, Form = form, Kinds = [ItemKind.Game], Name = new Dictionary<string, string>() };
}
