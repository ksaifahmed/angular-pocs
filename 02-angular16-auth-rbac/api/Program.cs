using System.Text;
using Api.Auth;
using Api.Endpoints;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// ---------- Options ----------
builder.Services.AddOptions<JwtOptions>()
    .Bind(builder.Configuration.GetSection(JwtOptions.SectionName))
    .Validate(o => Encoding.UTF8.GetByteCount(o.SigningKey) >= 32, "Jwt:SigningKey must be at least 32 bytes (HS256).")
    .ValidateOnStart();

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<DemoUserStore>();
builder.Services.AddSingleton<RefreshTokenStore>();
builder.Services.AddSingleton<TokenService>();

// ProblemDetails for every error response (incl. empty 401/403 bodies via UseStatusCodePages).
builder.Services.AddProblemDetails();

// ---------- Authentication (JWT bearer) ----------
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();

// Configure JwtBearer lazily from IOptions<JwtOptions> so tests can override config.
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOptions>>((bearer, jwtOptions) =>
    {
        var jwt = jwtOptions.Value;

        // Keep the short JWT claim names ("sub", "role", "name", "department") instead of
        // mapping them to the long WS-* URIs (http://schemas.microsoft.com/ws/2008/06/identity/claims/role).
        bearer.MapInboundClaims = false;

        bearer.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
            ValidateLifetime = true,
            // Default skew is 5 minutes, which would hide a 30 s demo lifetime.
            ClockSkew = TimeSpan.Zero,
            // Tell ASP.NET which claim carries roles / name -> IsInRole(), RequireRole(), [Authorize(Roles=..)] work.
            RoleClaimType = TokenService.RoleClaim,
            NameClaimType = TokenService.NameClaim,
        };
    });

// ---------- Authorization (roles + policies) ----------
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.ManagerOrAdmin, p => p.RequireRole("Manager", "Admin"))
    .AddPolicy(Policies.FinanceDepartment, p => p.RequireClaim("department", "finance"));

// ---------- CORS ----------
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["http://localhost:4202"];
builder.Services.AddCors(o => o.AddPolicy("spa", p => p
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()
    // Without this the browser hides Content-Disposition from JavaScript on cross-origin responses.
    .WithExposedHeaders("Content-Disposition")));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors("spa");
app.UseAuthentication();
app.UseAuthorization();

app.MapAuthEndpoints();
app.MapDemoApiEndpoints();
app.MapFileEndpoints();
app.MapProfileEndpoints();

app.Run();

// Exposed for WebApplicationFactory<Program> in api.Tests.
public partial class Program;
