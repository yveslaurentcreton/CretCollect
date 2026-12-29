using SkiaSharp;

namespace Api.Pictures;

// The two colours of a cover that a screen builds on: the one that tells it apart, and the one at its left side, where
// the spine of the box begins.
internal static class CoverColors
{
    // More of a cover than this says nothing new about its colours.
    public const int Width = 60;
    public const int Height = 80;

    // Every box of a platform has the same band at the top, and the marks of rating and publisher at the bottom.
    private const int Top = Height * 15 / 100;
    private const int Bottom = Height * 87 / 100;
    private const int EdgeWidth = 3;

    private const int Hues = 36;

    // Less than this is grey, and has no hue to speak of.
    private const double Grey = 0.012;

    public static (string Telling, string Edge) Find(SKBitmap cover)
    {
        var points = (from y in Enumerable.Range(Top, Bottom - Top) from x in Enumerable.Range(0, Width) select (X: x, Color: cover.GetPixel(x, y))).ToList();
        return (ToHex(FindTelling([.. points.Select(point => point.Color)])), ToHex(MedianOf([.. points.Where(point => point.X < EdgeWidth).Select(point => point.Color)])));
    }

    // The hue that has the most colour in it, and not the largest part: a black cover with a red title is red.
    private static SKColor FindTelling(SKColor[] colors)
    {
        var points = colors.Select(color => (Color: color, Tone: ToneOf(color))).ToList();
        if (points.Average(point => point.Tone.Chroma) < Grey)
        {
            return Blend(points.Select(point => (point.Color, Weight: 1d)));
        }

        var strengths = new double[Hues];
        foreach (var (_, tone) in points)
        {
            strengths[tone.Hue] += tone.Strength;
        }

        var strongest = Enumerable.Range(0, Hues).MaxBy(hue => Enumerable.Range(-2, 5).Sum(step => strengths[(hue + step + Hues) % Hues] / (1 + Math.Abs(step))));
        return Blend(points.Where(point => DistanceBetween(point.Tone.Hue, strongest) <= 2).Select(point => (point.Color, point.Tone.Strength)));
    }

    private static int DistanceBetween(int hue, int other) => Math.Min(Math.Abs(hue - other), Hues - Math.Abs(hue - other));

    private static SKColor Blend(IEnumerable<(SKColor Color, double Weight)> parts)
    {
        var all = parts.ToList();
        var total = all.Sum(part => part.Weight);
        byte Mix(Func<SKColor, byte> channel) => (byte)Math.Round(all.Sum(part => channel(part.Color) * part.Weight) / total);
        return new SKColor(Mix(color => color.Red), Mix(color => color.Green), Mix(color => color.Blue));
    }

    // The middle one of each channel, so that a picture that touches the side does not count.
    private static SKColor MedianOf(SKColor[] colors)
    {
        byte Middle(Func<SKColor, byte> channel) => colors.Select(channel).Order().ElementAt(colors.Length / 2);
        return new SKColor(Middle(color => color.Red), Middle(color => color.Green), Middle(color => color.Blue));
    }

    private static string ToHex(SKColor color) => $"#{color.Red:x2}{color.Green:x2}{color.Blue:x2}";

    // How colourful a point is, in OKLab, where equal numbers look equally strong in every hue. What is nearly black or
    // white counts less, because its colour is hardly seen.
    private static (int Hue, double Chroma, double Strength) ToneOf(SKColor color)
    {
        var (red, green, blue) = (Linear(color.Red), Linear(color.Green), Linear(color.Blue));
        var l = Math.Cbrt((0.4122214708 * red) + (0.5363325363 * green) + (0.0514459929 * blue));
        var m = Math.Cbrt((0.2119034982 * red) + (0.6806995451 * green) + (0.1073969566 * blue));
        var s = Math.Cbrt((0.0883024619 * red) + (0.2817188376 * green) + (0.6299787005 * blue));
        var lightness = (0.2104542553 * l) + (0.7936177850 * m) - (0.0040720468 * s);
        var a = (1.9779984951 * l) - (2.4285922050 * m) + (0.4505937099 * s);
        var b = (0.0259040371 * l) + (0.7827717662 * m) - (0.8086757660 * s);
        var chroma = Math.Sqrt((a * a) + (b * b));
        var turn = (Math.Atan2(b, a) / Math.Tau) + 1;
        return ((int)(turn * Hues) % Hues, chroma, chroma * chroma * (lightness is > 0.18 and < 0.95 ? 1 : 0.2));
    }

    private static double Linear(byte channel)
    {
        var part = channel / 255d;
        return part <= 0.04045 ? part / 12.92 : Math.Pow((part + 0.055) / 1.055, 2.4);
    }
}
