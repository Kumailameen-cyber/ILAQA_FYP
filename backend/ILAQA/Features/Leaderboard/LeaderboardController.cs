using ILAQA.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ILAQA.Features.Leaderboard;

// /api/stats/me and /api/leaderboard — the runner dashboard (FR-22) and
// the Karachi rankings (FR-23). Thin controller: each endpoint only calls
// LeaderboardService.
[ApiController]
[Route("api")]
[Authorize]
public sealed class LeaderboardController(LeaderboardService leaderboard) : ControllerBase
{
    // The signed-in runner's land, runs, distance and ranks.
    [HttpGet("stats/me")]
    public async Task<MyStatsResponse> GetMyStats() =>
        await leaderboard.GetMyStatsAsync(User.GetRequiredUserId());

    // Another runner's profile numbers. 404 when the profile is private
    // (unless it is the caller's own).
    [HttpGet("runners/{runnerId}/stats")]
    public async Task<RunnerStatsResponse> GetRunnerStats(string runnerId) =>
        await leaderboard.GetRunnerStatsAsync(User.GetRequiredUserId(), runnerId);

    // Karachi ranking: ?metric=area|distance|territories (default area),
    // ?limit=1..100 (default 50), optional ?area=<slug> (a Karachi neighbourhood,
    // area and territories only). Includes the viewer's own row.
    [HttpGet("leaderboard")]
    public async Task<LeaderboardResponse> GetLeaderboard(
        [FromQuery] string? metric, [FromQuery] int? limit, [FromQuery] string? area) =>
        await leaderboard.GetLeaderboardAsync(User.GetRequiredUserId(), metric, limit, area);
}
