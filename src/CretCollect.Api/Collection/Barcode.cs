namespace Api.Collection;

// EAN-8, UPC-A, EAN-13, GTIN-14 and ISBN-10, all written as 13 digits, or 14 when the packaging digit is not 0. The
// screens have the same rules in barcode.ts.
internal static class Barcode
{
    private const string BookPrefix = "978";
    private const int WrittenLength = 13;

    public static bool HasBarcodeLength(ReadOnlySpan<char> text) => text.Length is 8 or 12 or 13 or 14 && !text.ContainsAnyExceptInRange('0', '9');

    // Null when the text is not a barcode, or when its check digit is wrong.
    public static string? Read(string text)
    {
        var digits = text.Replace(" ", "", StringComparison.Ordinal).Replace("-", "", StringComparison.Ordinal);
        if (HasBarcodeLength(digits))
        {
            return CheckDigitOf(digits.AsSpan(0, digits.Length - 1)) == digits[^1] - '0' ? digits.TrimStart('0').PadLeft(WrittenLength, '0') : null;
        }

        return IsOldBookNumber(digits) ? FromOldBookNumber(digits) : null;
    }

    public static bool IsBook(string barcode) =>
        barcode.StartsWith(BookPrefix, StringComparison.Ordinal) || (barcode.StartsWith("979", StringComparison.Ordinal) && !barcode.StartsWith("9790", StringComparison.Ordinal));

    // GS1 modulo 10: weights 3, 1, 3, … from the digit left of the check digit.
    private static int CheckDigitOf(ReadOnlySpan<char> digits)
    {
        var sum = 0;
        var weight = 3;
        for (var i = digits.Length - 1; i >= 0; i--)
        {
            sum += (digits[i] - '0') * weight;
            weight = 4 - weight;
        }

        return (10 - (sum % 10)) % 10;
    }

    // ISBN-10: weights 10 down to 1, modulo 11, with X for 10 at the end.
    private static bool IsOldBookNumber(string text)
    {
        if (text.Length != 10 || text.AsSpan(0, 9).ContainsAnyExceptInRange('0', '9') || text[9] is not ((>= '0' and <= '9') or 'X' or 'x'))
        {
            return false;
        }

        var sum = text[9] is 'X' or 'x' ? 10 : text[9] - '0';
        for (var i = 0; i < 9; i++)
        {
            sum += (text[i] - '0') * (10 - i);
        }

        return sum % 11 == 0;
    }

    private static string FromOldBookNumber(string text)
    {
        var digits = BookPrefix + text[..9];
        return $"{digits}{CheckDigitOf(digits)}";
    }
}
