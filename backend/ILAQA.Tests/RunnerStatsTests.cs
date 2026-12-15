using System.Reflection;
using System.Text.Json;
using ILAQA.Common;
using ILAQA.Data;
using ILAQA.Features.Leaderboard;
using ILAQA.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ILAQA.Tests;

// Runner profiles from the leaderboard: LeaderboardEntry.RunnerId (only for a
// public profile or the viewer) and GET /api/runners/{runnerId}/stats. The
// rules are pure functions, so no database is needed.
public class RunnerStatsTests
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private static ApplicationUser User(string id, bool isPublic, string? picture = "https://x/p.jpg") => new()
    {
        Id = id, UserName = id, DisplayName = "Name " + id, IsProfilePublic = isPublic, ProfilePictureUrl = picture
    };

    private static RunnerTotals Totals(string id, double area) => new(id, 1, area, 0, 0, 0);

    // ---------- 1. LeaderboardEntry.RunnerId ----------

    [Fact]
    public void RunnerId_IsSetForPublicRunners_AndForMe_ButNeverForAPrivateRunner()
    {
        var users = new Dictionary<string, ApplicationUser>
        {
            ["pub"] = User("pub", true), ["priv"] = User("priv", false), ["me"] = User("me", false)
        };
        var board = LeaderboardRules.BuildBoard(
            [Totals("pub", 300), Totals("priv", 200), Totals("me", 100)], users, LeaderboardMetric.Area, "me", 10);

        var byId = board.Entries.ToDictionary(e => e.Name);
        Assert.Equal("pub", byId["Name pub"].RunnerId);
        Assert.Equal("me", byId["Name me"].RunnerId);
        Assert.Null(byId["Anonymous profile"].RunnerId);
        Assert.Equal("me", board.Me!.RunnerId);
    }

    [Fact]
    public void RunnerId_IsNull_WhenTheUserRowIsMissing() =>
        Assert.Null(LeaderboardRules.RunnerIdFor(null, "viewer"));

    [Fact]
    public void LeaderboardEntry_JsonKeepsOldFields_AndAddsRunnerId()
    {
        var entry = new LeaderboardEntry(1, "Ali", 2.5, false, "#123456") { RunnerId = "u1" };
        var json = JsonSerializer.SerializeToElement(entry, Web);

        Assert.Equal(
            new[] { "rank", "name", "value", "isMine", "colorHex", "runnerId" },
            json.EnumerateObject().Select(p => p.Name));

        var anonymous = JsonSerializer.SerializeToElement(
            new LeaderboardEntry(1, "Anonymous profile", 2.5, false, "#123456"), Web);
        Assert.Equal(JsonValueKind.Null, anonymous.GetProperty("runnerId").ValueKind);
    }

    // ---------- 2. Who may open a profile ----------

    [Theory]
    [InlineData(true, "someone", true)]
    [InlineData(false, "owner", true)]
    [InlineData(false, "someone", false)]
    public void CanViewProfile_PublicOrMe(bool isPublic, string viewer, bool expected) =>
        Assert.Equal(expected, LeaderboardRules.CanViewProfile(User("owner", isPublic), viewer));

    [Fact]
    public void MissingRunner_CannotBeViewed() =>
        Assert.False(LeaderboardRules.CanViewProfile(null, "viewer"));

    [Fact]
    public void ProfilePrivateError_IsA404WithThePlainMessage()
    {
        var error = ApiException.NotFound(LeaderboardRules.ProfilePrivateMessage);

        Assert.Equal(404, error.StatusCode);
        Assert.Equal("This profile is private.", Assert.IsType<ErrorResponse>(error.Body).Message);
    }

    // ---------- The response ----------

    [Fact]
    public void RunnerStats_HasTheSameNumbersAsMyStats_PlusNameColourAndPicture()
    {
        var all = new[]
        {
            new RunnerTotals("a", 2, 500, 3000, 4, 7200), new RunnerTotals("b", 1, 900, 1000, 1, 600)
        };
        var mine = LeaderboardRules.StatsFor("a", all, 1, 1);

        var stats = LeaderboardRules.RunnerStatsFor(User("a", true), "someone", mine);

        Assert.Equal("Name a", stats.Name);
        Assert.Equal(ILAQA.Services.TerritoryDetectionService.OwnerColor("a"), stats.ColorHex);
        Assert.Equal("https://x/p.jpg", stats.ProfilePictureUrl);
        Assert.Equal(mine.TerritoryCount, stats.TerritoryCount);
        Assert.Equal(mine.TotalAreaSquareMeters, stats.TotalAreaSquareMeters);
        Assert.Equal(mine.ShieldedCount, stats.ShieldedCount);
        Assert.Equal(mine.VulnerableCount, stats.VulnerableCount);
        Assert.Equal(mine.CompletedRuns, stats.CompletedRuns);
        Assert.Equal(mine.TotalDistanceMeters, stats.TotalDistanceMeters);
        Assert.Equal(mine.TotalActiveSeconds, stats.TotalActiveSeconds);
        Assert.Equal(mine.AreaRank, stats.AreaRank);
        Assert.Equal(mine.DistanceRank, stats.DistanceRank);
        Assert.Equal(mine.TerritoryRank, stats.TerritoryRank);
    }

    [Fact]
    public void RunnerStats_JsonHasNoEmailIdRoutesOrLocations()
    {
        var stats = LeaderboardRules.RunnerStatsFor(
            User("a", true), "someone", LeaderboardRules.StatsFor("a", [], 0, 0));
        var keys = JsonSerializer.SerializeToElement(stats, Web).EnumerateObject().Select(p => p.Name).ToList();

        Assert.Equal(
            new[]
            {
                "name", "colorHex", "profilePictureUrl", "territoryCount", "totalAreaSquareMeters",
                "shieldedCount", "vulnerableCount", "completedRuns", "totalDistanceMeters",
                "totalActiveSeconds", "areaRank", "distanceRank", "territoryRank"
            },
            keys);
    }

    // ---------- The query reads only what the profile needs ----------

    [Fact]
    public void ProfileQuery_ReadsNoEmailOrPasswordColumns()
    {
        using var db = new ApplicationDbContext(
            new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseNpgsql("Host=unused", npgsql => npgsql.UseNetTopologySuite()).Options);

        var sql = RunnerProfileQueries.ProfileOf(db, "u1").ToQueryString();

        Assert.StartsWith("SELECT", sql.Split('\n').First(l => !l.TrimStart().StartsWith("--")).Trim());
        Assert.DoesNotContain("Email", sql);
        Assert.DoesNotContain("PasswordHash", sql);
        Assert.DoesNotContain("PhoneNumber", sql);
        Assert.Contains("ProfilePictureUrl", sql);
    }

    // ---------- The route ----------

    [Fact]
    public void Route_IsAuthorized_GetRunnersIdStats()
    {
        var type = typeof(LeaderboardController);
        var action = type.GetMethod("GetRunnerStats")!;

        Assert.NotNull(type.GetCustomAttribute<AuthorizeAttribute>());
        Assert.Equal("runners/{runnerId}/stats", action.GetCustomAttribute<HttpGetAttribute>()!.Template);
        Assert.Equal("runnerId", action.GetParameters().Single().Name);
    }
}
