namespace Api.Pictures;

// A stored picture. Color is its average, to show in its place until it is there.
internal sealed record Picture(string Id, int Width, int Height, string Color);
