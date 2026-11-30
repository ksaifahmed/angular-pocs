using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Api.Auth;

public sealed record TokenResponse(string AccessToken, string RefreshToken, int ExpiresIn, string TokenType = "Bearer");

/// <summary>Creates signed access tokens (JWT) and opaque refresh tokens.</summary>
public sealed class TokenService(IOptions<JwtOptions> options, RefreshTokenStore refreshTokens, TimeProvider clock)
{
    // Short claim names shared with the SPA (web/src/app/core/auth/jwt.ts).
    public const string RoleClaim = "role";
    public const string NameClaim = "name";

    private readonly JwtOptions _jwt = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    public TokenResponse Issue(DemoUser user, string? familyId = null)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Username),
            new(NameClaim, user.DisplayName),
            new("department", user.Department),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
        };
        // Multiple role claims serialize as a JSON array: "role": ["A","B"]; one role -> "role": "A".
        claims.AddRange(user.Roles.Select(r => new Claim(RoleClaim, r)));

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _jwt.Issuer,
            Audience = _jwt.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now,
            NotBefore = now,
            Expires = now.AddSeconds(_jwt.AccessTokenSeconds),
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.SigningKey)), SecurityAlgorithms.HmacSha256),
        };

        var accessToken = _handler.CreateToken(descriptor);
        var refreshToken = refreshTokens.Issue(user.Username, familyId, TimeSpan.FromDays(_jwt.RefreshTokenDays));
        return new TokenResponse(accessToken, refreshToken, _jwt.AccessTokenSeconds);
    }
}
