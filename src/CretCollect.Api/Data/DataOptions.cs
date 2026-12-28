using System.ComponentModel.DataAnnotations;

namespace Api.Data;

internal sealed class DataOptions
{
    public const string Section = "Data";

    // Holds the database and the pictures.
    [Required]
    public string Directory { get; set; } = "data";

    public string DatabaseFile => Path.Combine(FullPath, "collection.db");

    public string PictureDirectory => Path.Combine(FullPath, "pictures");

    private string FullPath => Path.GetFullPath(Directory);
}
