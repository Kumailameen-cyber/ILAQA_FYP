using System.Text.Json.Serialization;

namespace ILAQA.Features.Leaderboard;

// What a Karachi ranking is ordered by (FR-23).
public enum LeaderboardMetric
{
    Area,        // m² of land owned now (Active + Vulnerable)
    Distance,    // cleaned walking/running distance of finished runs
    Territories  // number of territories owned now
}

// One runner's totals, read from the database.
public sealed record RunnerTotals(
    string UserId, int TerritoryCount, double AreaSquareMeters,
    double DistanceMeters, int CompletedRuns, int ActiveSeconds);

// ---------- Responses ----------

// One row of the ranking. Private runners are "Anonymous profile" to
// everyone except themselves; no GPS or routes are sent, and the id only for
// public profiles.
public sealed record LeaderboardEntry(int Rank, string Name, double Value, bool IsMine, string ColorHex)
{
    // The runner's id, so the app can open their profile. Only set for a public
    // profile or the viewer; null for "Anonymous profile".
    public string? RunnerId { get; init; }
}

// GET /api/leaderboard: the top rows, plus the viewer's own row (null when
// they have nothing to rank yet).
public sealed record LeaderboardResponse(string Metric, List<LeaderboardEntry> Entries, LeaderboardEntry? Me)
{
    // Only with ?area=: the slug that was applied, or a note when it was
    // ignored (distance is city-wide). Left out of the JSON when null.
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Area { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? AreaNote { get; init; }
}

// GET /api/runners/{runnerId}/stats: another runner's public profile numbers
// (same numbers as /api/stats/me). No email, id, routes or locations.
public sealed record RunnerStatsResponse(
    string Name, string ColorHex, string? ProfilePictureUrl,
    int TerritoryCount, double TotalAreaSquareMeters, int ShieldedCount, int VulnerableCount,
    int CompletedRuns, double TotalDistanceMeters, int TotalActiveSeconds,
    int? AreaRank, int? DistanceRank, int? TerritoryRank);

// GET /api/stats/me: the runner dashboard (FR-22). Ranks are null until
// the runner has something to rank.
public sealed record MyStatsResponse(
    int TerritoryCount, double TotalAreaSquareMeters, int ShieldedCount, int VulnerableCount,
    int CompletedRuns, double TotalDistanceMeters, int TotalActiveSeconds,
    int? AreaRank, int? DistanceRank, int? TerritoryRank);
