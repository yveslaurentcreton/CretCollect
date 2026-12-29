using SkiaSharp;

namespace Api.Pictures;

// Decodes a picture and draws it again: upright, without the white around a box, and in the sizes that the screens need.
internal sealed class PictureDrawing : IDisposable
{
    // More than any scan or phone gives. It keeps a small file from unpacking into gigabytes.
    private const long MaximumPixels = 60_000_000;
    private const int Quality = 82;

    private static readonly SKSamplingOptions Smooth = new(SKFilterMode.Linear, SKMipmapMode.Linear);

    private readonly SKImage _image;

    private PictureDrawing(SKImage image) => _image = image;

    public int Width => _image.Width;

    public int Height => _image.Height;

    // Null when the content is not a picture that can be read.
    public static PictureDrawing? Read(byte[] content)
    {
        using var data = SKData.CreateCopy(content);
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.Info.Width <= 0 || codec.Info.Height <= 0 || (long)codec.Info.Width * codec.Info.Height > MaximumPixels)
        {
            return null;
        }

        using var bitmap = new SKBitmap(new SKImageInfo(codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, SKAlphaType.Premul));
        return codec.GetPixels(bitmap.Info, bitmap.GetPixels()) is SKCodecResult.Success or SKCodecResult.IncompleteInput
            ? new PictureDrawing(WithoutBorder(Upright(bitmap, codec.EncodedOrigin)))
            : null;
    }

    public byte[] DrawWithin(int width, int height)
    {
        var scale = Math.Min(1f, Math.Min((float)width / Width, (float)height / Height));
        using var image = Draw(Math.Max(1, (int)MathF.Round(Width * scale)), Math.Max(1, (int)MathF.Round(Height * scale)));
        using var encoded = image.Encode(SKEncodedImageFormat.Webp, Quality);
        return encoded.ToArray();
    }

    public string AverageColor()
    {
        // In steps, because one step to a single pixel would look at a few pixels only.
        using var small = Draw(16, 16);
        using var pixels = SKBitmap.FromImage(small);
        var colors = pixels.Pixels;
        return $"#{(int)colors.Average(color => color.Red):x2}{(int)colors.Average(color => color.Green):x2}{(int)colors.Average(color => color.Blue):x2}";
    }

    public void Dispose() => _image.Dispose();

    // On white, because a picture of a product may be cut out.
    private SKImage Draw(int width, int height)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul));
        surface.Canvas.Clear(SKColors.White);
        surface.Canvas.DrawImage(_image, new SKRect(0, 0, width, height), Smooth);
        return surface.Snapshot();
    }

    private static SKImage WithoutBorder(SKImage image)
    {
        using var points = image.PeekPixels();
        var inside = WhiteBorder.FindInside(points);
        if (inside.Size == image.Info.Size)
        {
            return image;
        }

        using (image)
        {
            return image.Subset(inside);
        }
    }

    // A phone stores a photo as its sensor saw it, and notes how it was held.
    private static SKImage Upright(SKBitmap bitmap, SKEncodedOrigin origin)
    {
        if (origin is SKEncodedOrigin.TopLeft or SKEncodedOrigin.Default)
        {
            return SKImage.FromBitmap(bitmap);
        }

        var isTurned = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var width = isTurned ? bitmap.Height : bitmap.Width;
        var height = isTurned ? bitmap.Width : bitmap.Height;
        using var surface = SKSurface.Create(new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul));
        surface.Canvas.SetMatrix(MatrixFor(origin, width, height));
        using var image = SKImage.FromBitmap(bitmap);
        surface.Canvas.DrawImage(image, 0, 0, SKSamplingOptions.Default);
        return surface.Snapshot();
    }

    private static SKMatrix MatrixFor(SKEncodedOrigin origin, int width, int height) => origin switch
    {
        SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, width, 0, 1, 0, 0, 0, 1),
        SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, width, 0, -1, height, 0, 0, 1),
        SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, height, 0, 0, 1),
        SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightTop => new SKMatrix(0, -1, width, 1, 0, 0, 0, 0, 1),
        SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, width, -1, 0, height, 0, 0, 1),
        SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, height, 0, 0, 1),
        _ => SKMatrix.Identity,
    };
}
