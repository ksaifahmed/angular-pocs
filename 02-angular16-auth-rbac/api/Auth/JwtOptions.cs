namespace Api.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "auth-rbac-poc-api";
    public string Audience { get; set; } = "auth-rbac-poc-spa";

    /// <summary>HS256 key. DEMO ONLY value lives in appsettings.Development.json.</summary>
    public string SigningKey { get; set; } = "";

    /// <summary>Access token lifetime. 30 s in Development so silent refresh is visible.</summary>
    public int AccessTokenSeconds { get; set; } = 300;

    public int RefreshTokenDays { get; set; } = 7;
}

public static class Policies
{
    public const string ManagerOrAdmin = "ManagerOrAdmin";
    public const string FinanceDepartment = "FinanceDepartment";
}
