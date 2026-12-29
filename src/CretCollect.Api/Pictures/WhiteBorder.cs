using SkiaSharp;

namespace Api.Pictures;

// Shops show a box on a white square. That white is no part of the cover, and would make the box smaller than the others
// in the collection. A cover that is white itself keeps its margins: the white is cut off only around straight sides.
internal static class WhiteBorder
{
    // How light the outermost line has to be, with room for a speck.
    private const int White = 250;
    private const float Specks = 0.005f;

    // Further inward a JPEG is less exact, most of all close to the box. Darker than this is something, and so many
    // points of a line may be.
    private const int Something = 215;
    private const float Noise = 0.02f;

    // An edge shows something over this share of its length, or it is the side of a letter. It may lie a little askew.
    private const int Shown = 238;
    private const float Straight = 0.75f;
    private const float Askew = 0.02f;

    // The box is at least this share of the picture, in both directions.
    private const float Smallest = 0.35f;

    // The box within the white, or the whole picture. A point has four bytes: red, green, blue and opacity.
    public static SKRectI FindInside(SKPixmap picture)
    {
        var columns = new Lines(picture, AreRows: false);
        var rows = new Lines(picture, AreRows: true);
        var (left, right) = CountWhite(columns);
        var (top, bottom) = CountWhite(rows);

        // Every side has to be that of a box. The lines of a text are wide enough at the top and the bottom, but not at
        // the left and the right.
        return AreSides(columns, left, right) && AreSides(rows, top, bottom)
            ? new SKRectI(left, top, picture.Width - right, picture.Height - bottom)
            : new SKRectI(0, 0, picture.Width, picture.Height);
    }

    // How many lines are white at the start and at the end. White on one side only belongs to the cover.
    private static (int Start, int End) CountWhite(Lines lines)
    {
        var start = CountWhite(lines, 0, 1);
        var end = CountWhite(lines, lines.Count - 1, -1);
        return start == 0 || end == 0 ? (0, 0) : (start, end);
    }

    private static bool AreSides(Lines lines, int start, int end) =>
        start == 0
        || (lines.Count - start - end >= lines.Count * Smallest && IsStraight(lines, start, 1) && IsStraight(lines, lines.Count - 1 - end, -1));

    private static int CountWhite(Lines lines, int outermost, int inward)
    {
        if (lines.ShareBelow(White, outermost) > Specks)
        {
            return 0;
        }

        var count = 1;
        while (count < lines.Count && lines.ShareBelow(Something, outermost + (count * inward)) <= Noise)
        {
            count++;
        }

        return count;
    }

    // Measured along the box itself, because there may be white beyond both ends of its side.
    private static bool IsStraight(Lines lines, int line, int inward)
    {
        var depth = Math.Max(3, (int)(lines.Count * Askew));
        var places = Enumerable.Range(0, lines.Points)
            .Where(place => Enumerable.Range(0, depth).Any(step => lines.LightAt(line + (step * inward), place) < Shown))
            .ToList();
        if (places.Count == 0)
        {
            return false;
        }

        var length = places[^1] - places[0] + 1;
        return length >= lines.Points * Smallest && places.Count >= length * Straight;
    }

    // The columns or the rows of a picture. Of a long one some points are enough to judge it by.
    private readonly record struct Lines(SKPixmap Picture, bool AreRows)
    {
        private const int Enough = 400;

        public int Count => AreRows ? Picture.Height : Picture.Width;

        public int Points => Math.Min(Enough, Length);

        private int Length => AreRows ? Picture.Width : Picture.Height;

        public float ShareBelow(int light, int line)
        {
            var count = 0;
            for (var place = 0; place < Points; place++)
            {
                count += LightAt(line, place) < light ? 1 : 0;
            }

            return (float)count / Points;
        }

        // The darkest of the three colours on a white ground, because a picture may be cut out.
        public int LightAt(int line, int place)
        {
            var along = place * Length / Points;
            var (x, y) = AreRows ? (along, line) : (line, along);
            var point = Picture.GetPixelSpan().Slice((y * Picture.RowBytes) + (x * 4), 4);
            return Math.Min(point[0], Math.Min(point[1], point[2])) + 255 - point[3];
        }
    }
}
