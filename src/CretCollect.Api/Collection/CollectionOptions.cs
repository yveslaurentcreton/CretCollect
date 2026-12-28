using System.ComponentModel.DataAnnotations;

namespace Api.Collection;

internal sealed class CollectionOptions
{
    public const string Section = "Collection";

    // The currency of the prices, in three letters.
    [Required]
    [RegularExpression("^[A-Z]{3}$")]
    public string Currency { get; set; } = "EUR";
}
