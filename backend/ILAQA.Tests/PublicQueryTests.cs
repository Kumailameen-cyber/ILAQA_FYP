using System.Text.RegularExpressions;
using ILAQA.Data;
using ILAQA.Features.Public;
using Microsoft.EntityFrameworkCore;

namespace ILAQA.Tests;

// The SQL behind the public guest endpoints (FR-24), checked with
// ToQueryString: no database is needed. Each query must be one read-only
// SELECT that reads only the columns it needs.
public class PublicQueryTests
{
    private static ApplicationDbContext Db() => new(
        new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql("Host=unused", npgsql => npgsql.UseNetTopologySuite())
            .Options);

    // The SQL without parameter comments, on one line.
    private static string Sql(IQueryable query) =>
        Regex.Replace(
            string.Join(" ", query.ToQueryString().Split('\n').Where(line => !line.TrimStart().StartsWith("--"))),
            @"\s+", " ").Trim();

    private static void AssertReadOnlySelect(string sql)
    {
        Assert.StartsWith("SELECT ", sql);
        Assert.Equal(1, Regex.Matches(sql, @"\bSELECT\b").Count);
        Assert.DoesNotMatch(@"\b(INSERT|UPDATE|DELETE|MERGE|ALTER|DROP|TRUNCATE|CREATE|GRANT|FOR UPDATE|pg_advisory)\b", sql);
    }

    [Fact]
    public void LandTotals_GroupsActiveAndVulnerableLandPerOwner()
    {
        using var db = Db();
        var sql = Sql(PublicQueries.LandTotals(db));

        AssertReadOnlySelect(sql);
        Assert.Equal(
            "SELECT t.\"OwnerUserId\", count(*)::int, COALESCE(sum(t.\"AreaSquareMeters\"), 0.0) " +
            "FROM \"Territories\" AS t WHERE t.\"Status\" IN ('Active', 'Vulnerable') GROUP BY t.\"OwnerUserId\"",
            sql);
    }

    [Fact]
    public void RunTotals_AddsUpFinishedRunsPerRunner_WithoutGps()
    {
        using var db = Db();
        var sql = Sql(PublicQueries.RunTotals(db));

        AssertReadOnlySelect(sql);
        Assert.Contains("FROM \"Runs\" AS r WHERE r.\"Status\" = 'Completed' GROUP BY r.\"UserId\"", sql);
        Assert.Contains("sum(r.\"TotalDistanceMeters\")", sql);
        Assert.DoesNotContain("RunGpsPoints", sql);
    }

    [Fact]
    public void Owners_ReadsOnlyTheLabelColumns_NeverPasswordOrContactData()
    {
        using var db = Db();
        var sql = Sql(PublicQueries.Owners(db, ["a", "b"]));

        AssertReadOnlySelect(sql);
        Assert.Equal(
            "SELECT a.\"Id\", a.\"UserName\", a.\"DisplayName\", a.\"IsProfilePublic\" " +
            "FROM \"AspNetUsers\" AS a WHERE a.\"Id\" = ANY (@__userIds_0)",
            sql);
        foreach (var secret in new[] { "PasswordHash", "Email", "PhoneNumber", "SecurityStamp", "ActiveSessionId" })
            Assert.DoesNotContain(secret, sql);
    }

    [Fact]
    public void NewestChange_ReadsOneTimeOnly_NewestFirst()
    {
        using var db = Db();
        var sql = Sql(PublicQueries.NewestChange(db));

        AssertReadOnlySelect(sql);
        Assert.Equal(
            "SELECT t.\"UpdatedAt\" FROM \"Territories\" AS t ORDER BY t.\"UpdatedAt\" DESC LIMIT @__p_0",
            sql);
        Assert.Contains("@__p_0='1'", PublicQueries.NewestChange(db).ToQueryString());
    }

    // Tracking off: the public endpoints never load entities that a later
    // SaveChanges could write back.
    [Fact]
    public void AllPublicQueries_AreNoTracking()
    {
        using var db = Db();
        IQueryable[] queries =
        [
            PublicQueries.LandTotals(db), PublicQueries.RunTotals(db),
            PublicQueries.Owners(db, ["a"]), PublicQueries.NewestChange(db)
        ];

        foreach (var query in queries)
            Assert.Contains("AsNoTracking", query.Expression.ToString());
    }
}
