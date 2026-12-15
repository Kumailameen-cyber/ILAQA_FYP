using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;
using ILAQA.Common;
using ILAQA.Data;
using ILAQA.Features.Leaderboard;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ILAQA.Tests;

// GET /api/leaderboard?area=<slug>: rank only land inside a Karachi
// neighbourhood circle. The list and the rules are tested without a
// database; the SQL is checked with ToQueryString.
public class LeaderboardAreaTests
{
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private static ApplicationDbContext Db() => new(
        new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql("Host=unused", npgsql => npgsql.UseNetTopologySuite())
            .Options);

    private static readonly string[] Slugs =
    [
        "dha", "clifton", "pechs", "gulshan-e-iqbal", "nazimabad", "north-nazimabad",
        "saddar", "malir-cantt", "korangi", "gulistan-e-jauhar"
    ];

    // ---------- The fixed list ----------

    [Fact]
    public void AreaList_HasTheTenAgreedSlugs_InsideKarachi()
    {
        Assert.Equal(Slugs.OrderBy(s => s), KarachiAreas.All.Select(a => a.Slug).OrderBy(s => s));

        foreach (var area in KarachiAreas.All)
        {
            Assert.False(string.IsNullOrWhiteSpace(area.Label));
            // Same Karachi box as GPS cleaning (lat 24.70-25.50, lng 66.50-67.60).
            Assert.InRange(area.Latitude, 24.70, 25.50);
            Assert.InRange(area.Longitude, 66.50, 67.60);
            Assert.InRange(area.RadiusMeters, 500, 10_000);
        }
    }

    [Theory]
    [InlineData("dha", "dha")]
    [InlineData("  Clifton ", "clifton")]
    [InlineData("GULSHAN-E-IQBAL", "gulshan-e-iqbal")]
    public void KnownSlug_IsFound_IgnoringCaseAndSpaces(string text, string slug)
    {
        Assert.True(LeaderboardRules.TryParseArea(text, out var area));
        Assert.Equal(slug, area!.Slug);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void NoArea_MeansWholeCity(string? text)
    {
        Assert.True(LeaderboardRules.TryParseArea(text, out var area));
        Assert.Null(area);
    }

    [Theory]
    [InlineData("lahore")]
    [InlineData("dha;drop")]
    [InlineData("1")]
    public void UnknownSlug_IsRejected(string text) =>
        Assert.False(LeaderboardRules.TryParseArea(text, out _));

    // ---------- 400 before any database work ----------

    [Theory]
    [InlineData("lahore")]
    [InlineData("dha;drop")]
    public async Task UnknownArea_Is400WithAPlainMessage(string area)
    {
        var service = new LeaderboardService(null!); // never reached: validation comes first

        var error = await Assert.ThrowsAsync<ApiException>(
            () => service.GetLeaderboardAsync("viewer", "area", 10, area));

        Assert.Equal(400, error.StatusCode);
        Assert.Equal("Unknown area.", Assert.IsType<ErrorResponse>(error.Body).Message);
    }

    // ---------- The response ----------

    private static LeaderboardResponse Board() => new("area", [], null);

    [Fact]
    public void NoAreaParam_ResponseJsonIsUnchanged()
    {
        var response = LeaderboardRules.WithArea(Board(), null);

        Assert.Equal("{\"metric\":\"area\",\"entries\":[],\"me\":null}", JsonSerializer.Serialize(response, Web));
    }

    [Fact]
    public void AreaApplied_ResponseNamesTheArea()
    {
        var dha = KarachiAreas.All.Single(a => a.Slug == "dha");
        var json = JsonSerializer.SerializeToElement(LeaderboardRules.WithArea(Board(), dha), Web);

        Assert.Equal("dha", json.GetProperty("area").GetString());
        Assert.False(json.TryGetProperty("areaNote", out _));
    }

    [Fact]
    public void DistanceWithArea_IgnoresTheArea_AndSaysSo()
    {
        var dha = KarachiAreas.All.Single(a => a.Slug == "dha");
        var board = new LeaderboardResponse("distance", [], null);
        var json = JsonSerializer.SerializeToElement(LeaderboardRules.WithArea(board, dha), Web);

        Assert.False(json.TryGetProperty("area", out _));
        Assert.Equal("Distance is city-wide only; area ignored.", json.GetProperty("areaNote").GetString());
    }

    [Theory]
    [InlineData("area", true)]
    [InlineData("territories", true)]
    [InlineData("distance", false)]
    public void OnlyAreaAndTerritoriesUseTheCircle(string metric, bool uses)
    {
        Assert.True(LeaderboardRules.TryParseMetric(metric, out var parsed));
        Assert.Equal(uses, LeaderboardRules.MetricUsesArea(parsed));
    }

    // ---------- The SQL ----------

    [Fact]
    public void LandInArea_IsOneReadOnlySelect_UsingGeographyMetres()
    {
        using var db = Db();
        var dha = KarachiAreas.All.Single(a => a.Slug == "dha");
        var sql = Regex.Replace(
            string.Join(" ", LeaderboardAreaQueries.LandInArea(db, dha).ToQueryString().Split('\n')
                .Where(line => !line.TrimStart().StartsWith("--"))), @"\s+", " ");

        Assert.Contains("ST_Intersection(t.\"Boundary\"::geography", sql);
        Assert.Contains("ST_Intersects(t.\"Boundary\"::geography", sql);
        Assert.Contains("ST_Buffer(", sql);
        Assert.Contains("::geography", sql);
        Assert.Contains("ST_Area(", sql);
        Assert.Contains("t.\"Status\" IN ('Active', 'Vulnerable')", sql);
        Assert.Contains("GROUP BY t.\"OwnerUserId\"", sql);
        Assert.DoesNotMatch(@"\b(INSERT|UPDATE|DELETE|MERGE|ALTER|DROP|TRUNCATE|CREATE|GRANT|FOR UPDATE|pg_advisory)\b", sql);
        // Centre and radius are parameters, never pasted into the text.
        Assert.DoesNotContain(dha.Latitude.ToString(System.Globalization.CultureInfo.InvariantCulture), sql);
    }

    // ---------- The route ----------

    [Fact]
    public void Route_ReadsMetricLimitAndAreaFromTheQueryString()
    {
        var action = typeof(LeaderboardController).GetMethod("GetLeaderboard")!;

        Assert.Equal(
            new[] { "metric", "limit", "area" },
            action.GetParameters().Where(p => p.GetCustomAttribute<FromQueryAttribute>() != null).Select(p => p.Name));
    }
}
