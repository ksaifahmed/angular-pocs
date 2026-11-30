using System.Net;
using System.Net.Http.Json;
using Api.Auth;

namespace Api.Tests;

public class AuthTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Login_ValidCredentials_ReturnsTokens()
    {
        var tokens = await _client.LoginAsync("alice", "alice123");

        Assert.False(string.IsNullOrEmpty(tokens.AccessToken));
        Assert.False(string.IsNullOrEmpty(tokens.RefreshToken));
        Assert.Equal(30, tokens.ExpiresIn); // Development config
        Assert.Equal("Bearer", tokens.TokenType);
    }

    [Theory]
    [InlineData("alice", "wrong")]
    [InlineData("nobody", "x")]
    [InlineData("", "")]
    public async Task Login_InvalidCredentials_Returns401ProblemDetails(string user, string password)
    {
        var res = await _client.PostAsJsonAsync("/auth/login", new { username = user, password });

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task AccessToken_UsesShortRoleAndCustomClaims()
    {
        var tokens = await _client.LoginAsync("bob", "bob123");
        var payload = TestHelpers.DecodePayload(tokens.AccessToken);

        Assert.Equal("Manager", payload.GetProperty("role").GetString());
        Assert.Equal("finance", payload.GetProperty("department").GetString());
        Assert.Equal("bob", payload.GetProperty("sub").GetString());
        Assert.Equal("Bob Manager", payload.GetProperty("name").GetString());
        Assert.False(payload.TryGetProperty("http://schemas.microsoft.com/ws/2008/06/identity/claims/role", out _));
        var lifetime = payload.GetProperty("exp").GetInt64() - payload.GetProperty("iat").GetInt64();
        Assert.Equal(30, lifetime);
    }

    [Fact]
    public async Task Refresh_RotatesToken_AndOldTokenIsRejected()
    {
        var first = await _client.LoginAsync("carol", "carol123");

        var res = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = first.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var second = (await res.Content.ReadFromJsonAsync<TokenResponse>())!;
        Assert.NotEqual(first.RefreshToken, second.RefreshToken);
        Assert.NotEqual(first.AccessToken, second.AccessToken);

        // New access token works.
        var me = await _client.GetWithTokenAsync("/api/me", second.AccessToken);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);

        // Old refresh token can't be used again.
        var reuse = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = first.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, reuse.StatusCode);
    }

    [Fact]
    public async Task Refresh_ReuseOfRotatedToken_RevokesWholeFamily()
    {
        var first = await _client.LoginAsync("carol", "carol123");
        var second = (await (await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = first.RefreshToken }))
            .Content.ReadFromJsonAsync<TokenResponse>())!;

        // Attacker replays the stolen (already rotated) token ...
        var replay = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = first.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, replay.StatusCode);
        Assert.Contains("reuse", await replay.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);

        // ... so even the legitimate newest token of that family is now dead.
        var legit = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = second.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, legit.StatusCode);
    }

    [Fact]
    public async Task Refresh_GarbageToken_Returns401()
    {
        var res = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = "not-a-token" });
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Logout_RevokesRefreshToken()
    {
        var tokens = await _client.LoginAsync("alice", "alice123");

        var logout = await _client.PostAsJsonAsync("/auth/logout", new { refreshToken = tokens.RefreshToken });
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var refresh = await _client.PostAsJsonAsync("/auth/refresh", new { refreshToken = tokens.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }
}

public class TokenExpiryTests
{
    [Fact]
    public async Task ExpiredAccessToken_Returns401_WithInvalidTokenChallenge()
    {
        using var factory = new ApiFactory();
        // 5 s, not 1 s: on a loaded machine login + the first call took > 1 s, so the "still valid" check was flaky.
        factory.Overrides["Jwt:AccessTokenSeconds"] = "5";
        var client = factory.CreateClient();

        var tokens = await client.LoginAsync("alice", "alice123");
        Assert.Equal(5, tokens.ExpiresIn);
        Assert.Equal(HttpStatusCode.OK, (await client.GetWithTokenAsync("/api/me", tokens.AccessToken)).StatusCode);

        await Task.Delay(TimeSpan.FromSeconds(6.2)); // ClockSkew = 0, so no 5-minute grace period

        var res = await client.GetWithTokenAsync("/api/me", tokens.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Contains("invalid_token", res.Headers.WwwAuthenticate.ToString());

        // The refresh token is still valid -> the SPA can recover silently.
        var refreshed = await client.PostAsJsonAsync("/auth/refresh", new { refreshToken = tokens.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
    }
}
