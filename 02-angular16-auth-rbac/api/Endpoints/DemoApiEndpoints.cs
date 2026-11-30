using System.Security.Claims;
using Api.Auth;
using Microsoft.AspNetCore.Authorization;

namespace Api.Endpoints;

public sealed record Product(int Id, string Name, string Category, decimal Price, string Description);

public static class DemoApiEndpoints
{
    private static readonly Product[] Products =
    [
        new(1, "Mechanical Keyboard", "peripherals", 129.00m, "Hot-swappable switches, aluminium case."),
        new(2, "4K Monitor", "displays", 449.00m, "27 inch IPS, USB-C 90 W."),
        new(3, "Noise-cancelling Headset", "audio", 199.00m, "ANC, 30 h battery."),
        new(4, "Ergonomic Mouse", "peripherals", 79.00m, "Vertical design, 4000 dpi."),
        new(5, "Webcam", "video", 99.00m, "1080p60, auto-framing."),
    ];

    public static void MapDemoApiEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api");

        // ---- Anonymous ----
        api.MapGet("/public/info", () => Results.Ok(new { message = "Anyone can read this.", serverTime = DateTimeOffset.UtcNow }))
            .AllowAnonymous();

        api.MapGet("/products", (string? sort) =>
        {
            IEnumerable<Product> q = sort switch
            {
                "price" => Products.OrderBy(p => p.Price),
                "-price" => Products.OrderByDescending(p => p.Price),
                "name" => Products.OrderBy(p => p.Name),
                _ => Products,
            };
            return Results.Ok(q);
        }).AllowAnonymous();

        api.MapGet("/products/{id:int}", (int id) =>
            Products.FirstOrDefault(p => p.Id == id) is { } p
                ? Results.Ok(p)
                : Results.Problem(statusCode: 404, title: $"Product {id} not found."))
            .AllowAnonymous();

        // ---- Any authenticated user ----
        api.MapGet("/me", (ClaimsPrincipal user) => Results.Ok(new
        {
            name = user.Identity!.Name,                        // from NameClaimType = "name"
            username = user.FindFirstValue("sub"),
            roles = user.FindAll(TokenService.RoleClaim).Select(c => c.Value),
            department = user.FindFirstValue("department"),
            isAdmin = user.IsInRole("Admin"),                    // works because RoleClaimType = "role"
        })).RequireAuthorization();

        // ---- Role-restricted: same as [Authorize(Roles = "Admin")] on a controller ----
        api.MapGet("/admin/stats", () => Results.Ok(new { activeUsers = 3, refreshTokensIssuedToday = 42, secret = "admin-only data" }))
            .RequireAuthorization(new AuthorizeAttribute { Roles = "Admin" });

        // ---- Policy-restricted (role based) ----
        api.MapGet("/manager/team", () => Results.Ok(new[] { "bob", "carol" }))
            .RequireAuthorization(Policies.ManagerOrAdmin);

        // ---- Policy-restricted (claim based): roles are not enough, Admin alice (dept=it) is denied ----
        api.MapGet("/finance/reports", () => Results.Ok(new { quarter = "Q3", revenue = 1_250_000, currency = "EUR" }))
            .RequireAuthorization(Policies.FinanceDepartment);
    }
}
