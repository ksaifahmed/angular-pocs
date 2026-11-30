using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Api.Tests;

public class AuthorizationTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    private static readonly Dictionary<string, string> Passwords = new()
    {
        ["alice"] = "alice123", ["bob"] = "bob123", ["carol"] = "carol123",
    };

    private async Task<string> TokenFor(string user) => (await _client.LoginAsync(user, Passwords[user])).AccessToken;

    [Fact]
    public async Task PublicEndpoint_Anonymous_Returns200()
    {
        var res = await _client.GetAsync("/api/public/info");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task AuthenticatedEndpoint_WithoutToken_Returns401()
    {
        var res = await _client.GetAsync("/api/me");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Contains("Bearer", res.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task AuthenticatedEndpoint_WithTamperedToken_Returns401()
    {
        var token = await TokenFor("carol");
        var tampered = token[..^4] + (token[^4..] == "AAAA" ? "BBBB" : "AAAA");
        var res = await _client.GetWithTokenAsync("/api/me", tampered);
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Me_WithToken_ReturnsRolesFromShortRoleClaim()
    {
        var res = await _client.GetWithTokenAsync("/api/me", await TokenFor("alice"));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Alice Admin", body.GetProperty("name").GetString());
        Assert.Equal("Admin", body.GetProperty("roles")[0].GetString());
        Assert.True(body.GetProperty("isAdmin").GetBoolean()); // User.IsInRole works => RoleClaimType = "role"
    }

    [Theory]
    [InlineData("alice", HttpStatusCode.OK)]
    [InlineData("bob", HttpStatusCode.Forbidden)]
    [InlineData("carol", HttpStatusCode.Forbidden)]
    public async Task AdminEndpoint_RoleRestricted(string user, HttpStatusCode expected)
    {
        var res = await _client.GetWithTokenAsync("/api/admin/stats", await TokenFor(user));
        Assert.Equal(expected, res.StatusCode);
    }

    [Fact]
    public async Task AdminEndpoint_Anonymous_Returns401_Not403()
    {
        var res = await _client.GetAsync("/api/admin/stats");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Theory]
    [InlineData("alice", HttpStatusCode.OK)]
    [InlineData("bob", HttpStatusCode.OK)]
    [InlineData("carol", HttpStatusCode.Forbidden)]
    public async Task ManagerOrAdminPolicy(string user, HttpStatusCode expected)
    {
        var res = await _client.GetWithTokenAsync("/api/manager/team", await TokenFor(user));
        Assert.Equal(expected, res.StatusCode);
    }

    [Theory]
    [InlineData("alice", HttpStatusCode.Forbidden)] // Admin role, but department=it
    [InlineData("bob", HttpStatusCode.OK)]          // department=finance
    [InlineData("carol", HttpStatusCode.Forbidden)]
    public async Task FinanceDepartmentClaimPolicy(string user, HttpStatusCode expected)
    {
        var res = await _client.GetWithTokenAsync("/api/finance/reports", await TokenFor(user));
        Assert.Equal(expected, res.StatusCode);
    }

    [Fact]
    public async Task Forbidden_ReturnsProblemDetailsBody()
    {
        var res = await _client.GetWithTokenAsync("/api/admin/stats", await TokenFor("carol"));
        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Products_KnownAndUnknownId()
    {
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync("/api/products/2")).StatusCode);
        var missing = await _client.GetAsync("/api/products/999");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("application/problem+json", missing.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Cors_Preflight_AllowsSpaOrigin_AndAuthorizationHeader()
    {
        var req = new HttpRequestMessage(HttpMethod.Options, "/api/me");
        req.Headers.Add("Origin", "http://localhost:4202");
        req.Headers.Add("Access-Control-Request-Method", "GET");
        req.Headers.Add("Access-Control-Request-Headers", "authorization");
        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.NoContent, res.StatusCode);
        Assert.Equal("http://localhost:4202", res.Headers.GetValues("Access-Control-Allow-Origin").Single());
        Assert.Contains("authorization", string.Join(",", res.Headers.GetValues("Access-Control-Allow-Headers")),
            StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Cors_UnknownOrigin_GetsNoAllowOriginHeader()
    {
        var req = new HttpRequestMessage(HttpMethod.Get, "/api/public/info");
        req.Headers.Add("Origin", "http://evil.example");
        var res = await _client.SendAsync(req);
        Assert.False(res.Headers.Contains("Access-Control-Allow-Origin"));
    }
}
