using Api.Collection;

namespace Api.Tests.Collection;

public sealed class BarcodeTests
{
    [Theory]
    [InlineData("9520000123451", "9520000123451")]
    [InlineData("952-0000 123451", "9520000123451")]
    [InlineData("095200012342", "0095200012342")]
    [InlineData("95200002", "0000095200002")]
    [InlineData("0306406152", "9780306406157")]
    [InlineData("097522980X", "9780975229804")]
    public void Read_ABarcode_WritesItInThirteenDigits(string text, string expected) => Assert.Equal(expected, Barcode.Read(text));

    [Theory]
    [InlineData("9520000123452")]
    [InlineData("0306406153")]
    [InlineData("SLES-99001")]
    [InlineData("Sky Harbour")]
    [InlineData("12345")]
    [InlineData("")]
    public void Read_NoBarcodeOrAWrongCheckDigit_GivesNothing(string text) => Assert.Null(Barcode.Read(text));

    [Theory]
    [InlineData("9780306406157", true)]
    [InlineData("9791234567896", true)]
    [InlineData("9790000000001", false)]
    [InlineData("9520000123451", false)]
    public void IsBook_TheirPrefixes_AreRecognized(string barcode, bool expected) => Assert.Equal(expected, Barcode.IsBook(barcode));
}
