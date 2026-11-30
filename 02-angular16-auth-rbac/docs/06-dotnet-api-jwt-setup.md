# 06 - The .NET 10 API: JWT bearer, roles, policies, rotating refresh tokens, CORS

## What

`api/` is an ASP.NET Core **minimal API** (.NET 10) that:
- issues **HS256 JWT access tokens** (30 s lifetime in Development) and **opaque refresh tokens**,
- validates tokens with `Microsoft.AspNetCore.Authentication.JwtBearer`,
- protects endpoints with `RequireAuthorization()` - roles (`[Authorize(Roles = "Admin")]` equivalent) and policies,
- rotates refresh tokens with **reuse detection**,
- returns **ProblemDetails** for every error (incl. empty 401/403 via `UseStatusCodePages`),
- allows CORS from `http://localhost:4202` and **exposes `Content-Disposition`**.

| File | Role |
|---|---|
| `api/Program.cs` | DI, JwtBearer, authorization policies, CORS, middleware order |
| `api/Auth/JwtOptions.cs` | strongly-typed `Jwt` config section + policy names |
| `api/Auth/TokenService.cs` | creates access tokens (`JsonWebTokenHandler`) + asks the store for a refresh token |
| `api/Auth/RefreshTokenStore.cs` | in-memory rotating refresh tokens, family revocation |
| `api/Auth/DemoUserStore.cs` | alice/bob/carol (DEMO ONLY plain-text passwords) |
| `api/Endpoints/*.cs` | auth, demo, file and profile endpoints |
| `api/appsettings.Development.json` | **DEMO ONLY** signing key, `AccessTokenSeconds: 30` |

## JwtBearer configuration - `api/Program.cs`

```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();

// Configured lazily from IOptions<JwtOptions> so WebApplicationFactory tests can override config.
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOptions>>((bearer, jwtOptions) =>
    {
        var jwt = jwtOptions.Value;
        bearer.MapInboundClaims = false;            // keep "role" instead of the long ClaimTypes.Role URI
        bearer.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,  ValidIssuer = jwt.Issuer,
            ValidateAudience = true, ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero,              // default 5 min would hide a 30 s lifetime
            RoleClaimType = TokenService.RoleClaim, // "role"
            NameClaimType = TokenService.NameClaim, // "name"
        };
    });
```

### Role claim naming (the classic gotcha)

- `ClaimTypes.Role` = `http://schemas.microsoft.com/ws/2008/06/identity/claims/role`.
- With `MapInboundClaims = true` (the default), an incoming `"role"` is renamed to that URI and `IsInRole` works.
- With `MapInboundClaims = false` you keep short names (nicer for the SPA and logs) **but must set
  `RoleClaimType = "role"`**, otherwise `[Authorize(Roles="Admin")]` silently returns 403 for everyone.
- Tokens issued by Entra ID use `roles` (plural) - set `RoleClaimType = "roles"` there.

The POC test `AuthTests.AccessToken_UsesShortRoleAndCustomClaims` asserts the token has `role` and not the URI;
`AuthorizationTests.Me_WithToken_ReturnsRolesFromShortRoleClaim` asserts `User.IsInRole("Admin")` is true.

## Authorization - roles and policies

```csharp
builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.ManagerOrAdmin, p => p.RequireRole("Manager", "Admin"))          // any of
    .AddPolicy(Policies.FinanceDepartment, p => p.RequireClaim("department", "finance"));

api.MapGet("/admin/stats", ...).RequireAuthorization(new AuthorizeAttribute { Roles = "Admin" });
api.MapGet("/manager/team", ...).RequireAuthorization(Policies.ManagerOrAdmin);
api.MapGet("/finance/reports", ...).RequireAuthorization(Policies.FinanceDepartment);
```

| Endpoint | anonymous | carol (User, sales) | bob (Manager, finance) | alice (Admin, it) |
|---|---|---|---|---|
| GET /api/public/info | 200 | 200 | 200 | 200 |
| GET /api/me | **401** | 200 | 200 | 200 |
| GET /api/admin/stats | 401 | **403** | **403** | 200 |
| GET /api/manager/team | 401 | 403 | 200 | 200 |
| GET /api/finance/reports | 401 | 403 | 200 | **403** (role is not enough) |

## Access tokens - `api/Auth/TokenService.cs`

```csharp
var claims = new List<Claim> {
    new(JwtRegisteredClaimNames.Sub, user.Username),
    new(NameClaim, user.DisplayName),
    new("department", user.Department),
    new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
};
claims.AddRange(user.Roles.Select(r => new Claim(RoleClaim, r)));
var descriptor = new SecurityTokenDescriptor {
    Issuer = _jwt.Issuer, Audience = _jwt.Audience, Subject = new ClaimsIdentity(claims),
    IssuedAt = now, NotBefore = now, Expires = now.AddSeconds(_jwt.AccessTokenSeconds),
    SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(key), SecurityAlgorithms.HmacSha256),
};
var accessToken = new JsonWebTokenHandler().CreateToken(descriptor);
```
`JsonWebTokenHandler` (Microsoft.IdentityModel.JsonWebTokens) is the modern, faster replacement for `JwtSecurityTokenHandler`
and is what JwtBearer uses for validation since .NET 8.

## Refresh tokens: rotation + reuse detection - `api/Auth/RefreshTokenStore.cs`

- Random 384-bit token, **only its SHA-256 hash is stored**.
- Each token belongs to a **family** (one login session).
- `/auth/refresh` atomically marks the presented token **used** and issues a new token in the same family.
- Presenting a **used** token = replay (stolen or a client bug) -> **revoke the whole family**; even the newest token dies.
- `/auth/logout` revokes the family.
- `/auth/refresh` re-reads the user, so role changes apply on the next refresh.

```csharp
public RefreshResult Consume(string? token)
{
    lock (_gate)
    {
        if (!_byHash.TryGetValue(Hash(token), out var entry) || entry.Revoked) return new(RefreshOutcome.Invalid);
        if (entry.Used) { RevokeFamilyUnsafe(entry.FamilyId); return new(RefreshOutcome.ReuseDetected, ...); }
        if (entry.ExpiresAt <= clock.GetUtcNow()) return new(RefreshOutcome.Expired);
        entry.Used = true;
        return new(RefreshOutcome.Rotated, entry.Username, entry.FamilyId);
    }
}
```
This is why the SPA **must** de-duplicate concurrent refreshes (doc 03): two parallel refreshes with the same token
would look like a replay. Production systems often add a short grace window (e.g. 10 s) where the previous token
returns the same new pair.

## CORS + middleware order

```csharp
builder.Services.AddCors(o => o.AddPolicy("spa", p => p
    .WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()
    .WithExposedHeaders("Content-Disposition")));

app.UseExceptionHandler();
app.UseStatusCodePages();   // ProblemDetails body for empty 401/403
app.UseCors("spa");         // before auth: 401/403 responses still carry CORS headers
app.UseAuthentication();
app.UseAuthorization();
```
If CORS headers are missing on a 401, the browser reports `status: 0` and the SPA can't refresh.
Bearer tokens in a header (not cookies) mean no `AllowCredentials()` and no CSRF exposure.

## Configuration and secrets

`appsettings.json` has an empty `SigningKey`; `ValidateOnStart()` fails fast unless a 32+ byte key is configured.
`appsettings.Development.json` contains a key labelled **DEMO ONLY**. Real deployments: user-secrets locally,
Key Vault / environment variables in production, or better asymmetric keys (RS256/ES256) from an IdP with JWKS so
the API never holds the signing secret.

## Pitfalls

- `ClockSkew` default 5 minutes: "my 30 s token still works after a minute".
- `MapInboundClaims` + `RoleClaimType` mismatch -> everything 403.
- Forgetting `ValidateAudience`/`ValidateIssuer` -> tokens for other APIs are accepted.
- Symmetric keys shorter than 256 bits -> `IDX10720` at runtime.
- Long-lived access tokens can't be revoked (stateless) - keep them short; revocation lives on the refresh token.
- Reading config in `Program.cs` before `Build()` can bypass test overrides; configure options lazily (done here).
- `UseCors` after `UseAuthorization` -> preflights/401s without CORS headers.

## Interview Q&A

**Q1. 401 vs 403 in ASP.NET Core?**
401 is the *challenge* (no/invalid/expired token - `WWW-Authenticate: Bearer error="invalid_token"`); 403 is *forbid*
(authenticated, but the policy failed). The SPA refreshes on 401 and shows "access denied" on 403.

**Q2. Why short access tokens + refresh tokens?**
JWTs are validated statelessly, so they can't be revoked before `exp`. Short lifetimes bound the damage of a leak and make
role changes take effect quickly; the refresh token (stateful, revocable, rotated) keeps the UX smooth.

**Q3. What is refresh-token rotation and reuse detection?**
Every refresh returns a new refresh token and invalidates the old one. If an invalidated token is presented again,
someone has a copy -> revoke the whole session family. Tested in `AuthTests.Refresh_ReuseOfRotatedToken_RevokesWholeFamily`.

**Q4. Roles vs policies vs requirements?**
`[Authorize(Roles = "A,B")]` is a shortcut for a role requirement (any of). Policies name a set of requirements
(`RequireRole`, `RequireClaim`, `RequireAssertion`, custom `IAuthorizationRequirement` + handler). For per-resource rules
("only the owner can edit") use `IAuthorizationService.AuthorizeAsync(user, resource, policy)` inside the endpoint.

**Q5. How do you integration-test auth in ASP.NET Core?**
`WebApplicationFactory<Program>` hosts the real pipeline in memory; log in through the real `/auth/login`, then call
endpoints with the token. Override config (e.g. `Jwt:AccessTokenSeconds=1`) via `ConfigureAppConfiguration` to test expiry.
See `api.Tests/`.

**Q6. HS256 or RS256?**
HS256 (shared secret) is fine when the same service issues and validates. When other services validate tokens, use
asymmetric keys (RS256/ES256) so they only hold the public key (published via JWKS); this is what IdPs do.

## Tests (`api.Tests/`)

- `AuthTests.cs` - login ok/invalid (3 cases), short claims, rotation + old token rejected, reuse revokes family,
  garbage token, logout revokes; `TokenExpiryTests` (1 s lifetime -> 401 `invalid_token` -> refresh still works).
- `AuthorizationTests.cs` - anonymous 200, no token 401, tampered token 401, `IsInRole` via short claim, Admin endpoint
  per user, anonymous admin 401 (not 403), ManagerOrAdmin policy, FinanceDepartment claim policy, 403 ProblemDetails,
  products 404 ProblemDetails, CORS preflight, unknown origin.
- `FileAndValidationTests.cs` - download auth, headers (`filename*`, `Content-Length`, exposed header), broken download
  ProblemDetails, validation 400 with all keys, form-level `""` key, valid 200.
