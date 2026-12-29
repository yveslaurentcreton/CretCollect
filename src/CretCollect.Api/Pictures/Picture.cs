namespace Api.Pictures;

// A stored picture. Color is the one that tells the cover apart, and Edge the one at its left side, where the spine of the
// box begins.
internal sealed record Picture(string Id, int Width, int Height, string Color, string Edge);
