using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace Api.Pictures;

internal static class PictureEndpoints
{
    private const string Route = "/api/pictures";

    public static void MapPictures(this IEndpointRouteBuilder routes)
    {
        routes.MapGet(Route + "/{name}", Read);
        routes.MapPost(Route, AddAsync).WithMetadata(new RequestSizeLimitAttribute(PictureStore.MaximumBytes));
    }

    // The name follows from the content, so a stored picture never changes.
    private static Results<PhysicalFileHttpResult, NotFound> Read(string name, PictureStore pictures, HttpContext context)
    {
        if (pictures.FindFile(name) is not { } path)
        {
            return TypedResults.NotFound();
        }

        context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return TypedResults.PhysicalFile(path, PictureStore.MediaTypeOf(path));
    }

    // The body is the picture itself.
    private static async Task<Results<Ok<Picture>, ValidationProblem>> AddAsync(HttpRequest request, PictureStore pictures, CancellationToken cancellationToken)
    {
        using var content = new MemoryStream();
        await request.Body.CopyToAsync(content, cancellationToken);
        return await pictures.AddAsync(content.ToArray(), cancellationToken) is { } picture
            ? TypedResults.Ok(picture)
            : TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["picture"] = ["This is not a JPEG, PNG or WebP picture."] });
    }
}
