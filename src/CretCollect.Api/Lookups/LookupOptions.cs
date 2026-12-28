using System.ComponentModel.DataAnnotations;

namespace Api.Lookups;

internal sealed class LookupOptions : IValidatableObject
{
    public const string Section = "Lookups";

    // Where CretProduct answers, such as http://cretproduct:8080. Empty when there is none.
    public string Address { get; set; } = "";

    // How many codes are looked up at the same time.
    [Range(1, 10)]
    public int AtOnce { get; set; } = 4;

    public bool IsOn => Address.Length > 0;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (IsOn && !(Uri.TryCreate(Address, UriKind.Absolute, out var address) && address.Scheme is "http" or "https"))
        {
            yield return new ValidationResult("Lookups:Address has to be an http or https address, such as http://cretproduct:8080.", [nameof(Address)]);
        }
    }
}
