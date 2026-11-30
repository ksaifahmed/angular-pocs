using System.Net.Mail;
using System.Security.Claims;

namespace Api.Endpoints;

public sealed record ProfileRequest(string? DisplayName, string? Email, int? Age, string? Website);

public static class ProfileEndpoints
{
    // "Server-only" knowledge the client cannot validate on its own.
    private static readonly HashSet<string> TakenEmails = new(StringComparer.OrdinalIgnoreCase) { "taken@example.com" };

    public static void MapProfileEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/profile", (ProfileRequest req, ClaimsPrincipal user) =>
        {
            var errors = Validate(req);
            if (errors.Count > 0)
            {
                // -> 400, Content-Type: application/problem+json
                // { "type": "...", "title": "One or more validation errors occurred.", "status": 400,
                //   "errors": { "email": ["..."], "displayName": ["..."] } }
                return Results.ValidationProblem(errors);
            }
            return Results.Ok(new { saved = true, by = user.Identity!.Name, profile = req });
        }).RequireAuthorization();
    }

    public static Dictionary<string, string[]> Validate(ProfileRequest req)
    {
        var errors = new Dictionary<string, List<string>>();
        void Add(string key, string msg)
        {
            if (!errors.TryGetValue(key, out var list)) errors[key] = list = [];
            list.Add(msg);
        }

        if (string.IsNullOrWhiteSpace(req.DisplayName)) Add("displayName", "Display name is required.");
        else if (req.DisplayName.Trim().Length is < 2 or > 50) Add("displayName", "Display name must be 2-50 characters.");
        else if (req.DisplayName.Contains("admin", StringComparison.OrdinalIgnoreCase))
            Add("displayName", "Display name must not contain 'admin'.");

        if (string.IsNullOrWhiteSpace(req.Email)) Add("email", "Email is required.");
        else if (!MailAddress.TryCreate(req.Email, out var parsed) || parsed.Address != req.Email || !req.Email.Contains('.'))
            Add("email", "Email is not a valid address.");
        else if (TakenEmails.Contains(req.Email)) Add("email", "This email is already registered.");

        if (req.Age is null) Add("age", "Age is required.");
        else if (req.Age is < 18 or > 120) Add("age", "Age must be between 18 and 120.");

        if (!string.IsNullOrWhiteSpace(req.Website) &&
            !(Uri.TryCreate(req.Website, UriKind.Absolute, out var uri) && (uri.Scheme == "http" || uri.Scheme == "https")))
            Add("website", "Website must be an absolute http(s) URL.");

        // Cross-field / form-level rule -> empty key ("") is the ASP.NET convention for model-level errors.
        if (req.Email is not null && req.DisplayName is not null &&
            req.Email.StartsWith(req.DisplayName.Trim() + "@", StringComparison.OrdinalIgnoreCase))
            Add("", "Display name and email local part must differ.");

        return errors.ToDictionary(kv => kv.Key, kv => kv.Value.ToArray());
    }
}
