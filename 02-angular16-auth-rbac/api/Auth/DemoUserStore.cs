using System.Security.Cryptography;
using System.Text;

namespace Api.Auth;

public sealed record DemoUser(string Username, string DisplayName, string Password, string[] Roles, string Department);

/// <summary>
/// In-memory users. DEMO ONLY: plain-text passwords. A real system uses ASP.NET Core Identity /
/// an IdP (Entra ID, Auth0, Keycloak) with hashed passwords.
/// </summary>
public sealed class DemoUserStore
{
    private readonly Dictionary<string, DemoUser> _users = new(StringComparer.OrdinalIgnoreCase)
    {
        ["alice"] = new("alice", "Alice Admin", "alice123", ["Admin"], "it"),
        ["bob"] = new("bob", "Bob Manager", "bob123", ["Manager"], "finance"),
        ["carol"] = new("carol", "Carol User", "carol123", ["User"], "sales"),
    };

    public DemoUser? Find(string username) => _users.GetValueOrDefault(username);

    public DemoUser? Validate(string? username, string? password)
    {
        if (string.IsNullOrWhiteSpace(username) || password is null) return null;
        var user = Find(username);
        if (user is null) return null;
        // Constant-time compare (habit worth showing even for a demo).
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(user.Password), Encoding.UTF8.GetBytes(password))
            ? user
            : null;
    }
}
