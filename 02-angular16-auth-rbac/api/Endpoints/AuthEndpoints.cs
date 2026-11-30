using Api.Auth;

namespace Api.Endpoints;

public sealed record LoginRequest(string? Username, string? Password);
public sealed record RefreshRequest(string? RefreshToken);

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/auth").AllowAnonymous();

        auth.MapPost("/login", (LoginRequest req, DemoUserStore users, TokenService tokens) =>
        {
            var user = users.Validate(req.Username, req.Password);
            return user is null
                ? Results.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid username or password.")
                : Results.Ok(tokens.Issue(user));
        });

        // The refresh token travels in the body here (simple for a cross-origin SPA demo).
        // Production alternative: an httpOnly, Secure, SameSite cookie scoped to /auth/refresh — see docs/03.
        auth.MapPost("/refresh", (RefreshRequest req, RefreshTokenStore store, DemoUserStore users, TokenService tokens,
            ILoggerFactory lf) =>
        {
            var result = store.Consume(req.RefreshToken);
            switch (result.Outcome)
            {
                case RefreshOutcome.Rotated:
                    // Re-read the user so role changes take effect on the next refresh.
                    var user = users.Find(result.Username!);
                    return user is null
                        ? Results.Problem(statusCode: 401, title: "User no longer exists.")
                        : Results.Ok(tokens.Issue(user, result.FamilyId));
                case RefreshOutcome.ReuseDetected:
                    lf.CreateLogger("Auth").LogWarning("Refresh token reuse detected for {User}; family {Family} revoked",
                        result.Username, result.FamilyId);
                    return Results.Problem(statusCode: 401, title: "Refresh token reuse detected. Session revoked.");
                case RefreshOutcome.Expired:
                    return Results.Problem(statusCode: 401, title: "Refresh token expired.");
                default:
                    return Results.Problem(statusCode: 401, title: "Invalid refresh token.");
            }
        });

        auth.MapPost("/logout", (RefreshRequest req, RefreshTokenStore store) =>
        {
            store.Revoke(req.RefreshToken);
            return Results.NoContent();
        });
    }
}
