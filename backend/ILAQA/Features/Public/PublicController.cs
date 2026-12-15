using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ILAQA.Features.Public;

// /api/public/* — the unauthenticated guest website (FR-24). GET only, no
// sign-in, limited per IP address. Thin controller: each endpoint only calls
// PublicService. Never returns ids, GPS points or routes (FR-21, NFR-07).
[ApiController]
[Route("api/public")]
[AllowAnonymous]
[EnableRateLimiting(PublicRules.RateLimitPolicy)]
public sealed class PublicController(PublicService publicData) : ControllerBase
{
    // All Active and Vulnerable land: boundary, holes, owner colour and label.
    [HttpGet("territories")]
    public async Task<List<PublicTerritoryDto>> GetTerritories() =>
        await publicData.GetTerritoriesAsync();

    // City totals and the top 10 runners by area.
    [HttpGet("summary")]
    public async Task<PublicSummaryResponse> GetSummary() =>
        await publicData.GetSummaryAsync();

    // Karachi ranking for guests: ?metric=area|distance|territories (default
    // area), ?limit=1..50 (default 10). Only rank, name, value and colour.
    [HttpGet("leaderboard")]
    public async Task<List<PublicRankEntry>> GetLeaderboard([FromQuery] string? metric, [FromQuery] int? limit) =>
        await publicData.GetLeaderboardAsync(metric, limit);

    // Wake-up call: the website calls this first so a scaled-to-zero API
    // starts. No database call and no service, just {"status":"ok"}.
    [HttpGet("health")]
    public PublicHealthResponse GetHealth() => new("ok");
}
