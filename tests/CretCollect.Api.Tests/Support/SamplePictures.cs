using SkiaSharp;

namespace Api.Tests.Support;

internal static class SamplePictures
{
    public static byte[] Png(int width, int height, SKColor color)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        surface.Canvas.Clear(color);
        using var image = surface.Snapshot();
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);
        return data.ToArray();
    }

    // A white picture with a teal part, as a JPEG, which is a little noisy where they meet.
    public static byte[] OnWhite(int width, int height, params SKRectI[] parts)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        surface.Canvas.Clear(SKColors.White);
        using var teal = new SKPaint { Color = SKColors.Teal };
        foreach (var part in parts)
        {
            surface.Canvas.DrawRect(part, teal);
        }

        using var image = surface.Snapshot();
        using var data = image.Encode(SKEncodedImageFormat.Jpeg, 75);
        return data.ToArray();
    }

    // A cover of 300 by 400 points on one colour, with parts in others.
    public static byte[] Cover(SKColor ground, params (SKRectI Place, SKColor Color)[] parts)
    {
        using var surface = SKSurface.Create(new SKImageInfo(300, 400));
        surface.Canvas.Clear(ground);
        foreach (var (place, color) in parts)
        {
            using var paint = new SKPaint { Color = color };
            surface.Canvas.DrawRect(place, paint);
        }

        using var image = surface.Snapshot();
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);
        return data.ToArray();
    }

    // As a phone stores it when it is held upright: the sensor's picture lies on its side, with a note to turn it a
    // quarter to the right. Its left half is red, so the upright picture is red at the top.
    public static byte[] PhotoOnItsSide(int width, int height)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        surface.Canvas.Clear(SKColors.Blue);
        using var red = new SKPaint { Color = SKColors.Red };
        surface.Canvas.DrawRect(0, 0, width / 2f, height, red);
        using var image = surface.Snapshot();
        using var data = image.Encode(SKEncodedImageFormat.Jpeg, 95);
        var jpeg = data.ToArray();

        // APP1 with one TIFF entry: tag 0x0112 (orientation), type SHORT, value 6.
        byte[] note =
        [
            0xFF, 0xE1, 0x00, 0x22, .. "Exif\0\0"u8, .. "MM"u8, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08,
            0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        ];
        return [.. jpeg[..2], .. note, .. jpeg[2..]];
    }
}
