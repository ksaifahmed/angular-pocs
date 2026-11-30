using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace Api.Tests;

public class FileAndValidationTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Download_WithoutToken_Returns401()
    {
        var res = await _client.GetAsync("/files/report");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Download_ReturnsFile_WithContentDisposition_AndExposedHeader()
    {
        var token = (await _client.LoginAsync("carol", "carol123")).AccessToken;
        var req = new HttpRequestMessage(HttpMethod.Get, "/files/report?format=csv&rows=100");
        req.Headers.Authorization = new("Bearer", token);
        req.Headers.Add("Origin", "http://localhost:4202");

        var res = await _client.SendAsync(req);

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        Assert.Equal("text/csv", res.Content.Headers.ContentType?.MediaType);

        var cd = res.Content.Headers.ContentDisposition!;
        Assert.Equal("attachment", cd.DispositionType);
        // RFC 5987 extended value carries the real UTF-8 name.
        Assert.Equal("Quartalsbericht-Zürich.csv", Uri.UnescapeDataString(cd.FileNameStar!));
        Assert.Contains("filename*=UTF-8''", res.Content.Headers.GetValues("Content-Disposition").Single());

        Assert.NotNull(res.Content.Headers.ContentLength); // enables progress 'total' on the client

        Assert.Contains("Content-Disposition", res.Headers.GetValues("Access-Control-Expose-Headers").Single(),
            StringComparison.OrdinalIgnoreCase);

        var text = Encoding.UTF8.GetString(await res.Content.ReadAsByteArrayAsync());
        Assert.StartsWith("id,region,product,units,revenue", text);
        Assert.Equal(101, text.Split('\n', StringSplitOptions.RemoveEmptyEntries).Length);
    }

    [Fact]
    public async Task BrokenDownload_ReturnsProblemDetailsJson()
    {
        var token = (await _client.LoginAsync("carol", "carol123")).AccessToken;
        var res = await _client.GetWithTokenAsync("/files/broken", token);

        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Report not available", body.GetProperty("title").GetString());
        Assert.Equal("missing-2024-Q3", body.GetProperty("reportId").GetString());
    }

    [Fact]
    public async Task Profile_Invalid_Returns400ValidationProblemDetails()
    {
        var token = (await _client.LoginAsync("bob", "bob123")).AccessToken;
        var res = await _client.PostWithTokenAsync("/api/profile",
            new { displayName = "", email = "taken@example.com", age = 12, website = "ftp://files" }, token);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal("application/problem+json", res.Content.Headers.ContentType?.MediaType);

        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(400, body.GetProperty("status").GetInt32());
        Assert.Equal("One or more validation errors occurred.", body.GetProperty("title").GetString());
        var errors = body.GetProperty("errors");
        Assert.Equal("Display name is required.", errors.GetProperty("displayName")[0].GetString());
        Assert.Equal("This email is already registered.", errors.GetProperty("email")[0].GetString());
        Assert.Equal("Age must be between 18 and 120.", errors.GetProperty("age")[0].GetString());
        Assert.Equal("Website must be an absolute http(s) URL.", errors.GetProperty("website")[0].GetString());
    }

    [Fact]
    public async Task Profile_FormLevelError_UsesEmptyKey()
    {
        var token = (await _client.LoginAsync("bob", "bob123")).AccessToken;
        var res = await _client.PostWithTokenAsync("/api/profile",
            new { displayName = "bob", email = "bob@example.com", age = 30 }, token);

        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        var errors = (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("errors");
        Assert.True(errors.TryGetProperty("", out var formErrors));
        Assert.Equal("Display name and email local part must differ.", formErrors[0].GetString());
    }

    [Fact]
    public async Task Profile_Valid_Returns200()
    {
        var token = (await _client.LoginAsync("bob", "bob123")).AccessToken;
        var res = await _client.PostWithTokenAsync("/api/profile",
            new { displayName = "Bobby", email = "bob@example.com", age = 41, website = "https://bob.example" }, token);

        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }
}
