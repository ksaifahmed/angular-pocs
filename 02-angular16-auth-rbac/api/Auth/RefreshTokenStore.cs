using System.Security.Cryptography;
using System.Text;

namespace Api.Auth;

public enum RefreshOutcome { Rotated, Invalid, Expired, ReuseDetected }

public sealed record RefreshResult(RefreshOutcome Outcome, string? Username = null, string? FamilyId = null);

/// <summary>
/// In-memory rotating refresh tokens with reuse detection.
/// - Only a SHA-256 hash of each token is stored (a DB leak doesn't leak usable tokens).
/// - Each successful refresh marks the old token as used and the caller issues a new one in the same "family".
/// - Presenting an already-used token means it was stolen or replayed: the whole family is revoked.
/// A real system persists this in a DB/Redis; this store is lost on restart.
/// </summary>
public sealed class RefreshTokenStore(TimeProvider clock)
{
    private sealed class Entry
    {
        public required string Username { get; init; }
        public required string FamilyId { get; init; }
        public required DateTimeOffset ExpiresAt { get; init; }
        public bool Used { get; set; }
        public bool Revoked { get; set; }
    }

    private readonly Dictionary<string, Entry> _byHash = new();
    private readonly Lock _gate = new();

    public string Issue(string username, string? familyId, TimeSpan lifetime)
    {
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48))
            .Replace('+', '-').Replace('/', '_').TrimEnd('=');
        lock (_gate)
        {
            _byHash[Hash(token)] = new Entry
            {
                Username = username,
                FamilyId = familyId ?? Guid.NewGuid().ToString("N"),
                ExpiresAt = clock.GetUtcNow().Add(lifetime),
            };
        }
        return token;
    }

    /// <summary>Atomically validates and consumes a refresh token.</summary>
    public RefreshResult Consume(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return new(RefreshOutcome.Invalid);
        lock (_gate)
        {
            if (!_byHash.TryGetValue(Hash(token), out var entry) || entry.Revoked)
                return new(RefreshOutcome.Invalid);

            if (entry.Used)
            {
                RevokeFamilyUnsafe(entry.FamilyId);
                return new(RefreshOutcome.ReuseDetected, entry.Username, entry.FamilyId);
            }

            if (entry.ExpiresAt <= clock.GetUtcNow())
                return new(RefreshOutcome.Expired);

            entry.Used = true;
            return new(RefreshOutcome.Rotated, entry.Username, entry.FamilyId);
        }
    }

    public void Revoke(string? token)
    {
        if (string.IsNullOrWhiteSpace(token)) return;
        lock (_gate)
        {
            if (_byHash.TryGetValue(Hash(token), out var entry)) RevokeFamilyUnsafe(entry.FamilyId);
        }
    }

    private void RevokeFamilyUnsafe(string familyId)
    {
        foreach (var e in _byHash.Values.Where(e => e.FamilyId == familyId)) e.Revoked = true;
    }

    private static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
