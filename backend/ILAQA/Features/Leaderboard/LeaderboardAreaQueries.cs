using ILAQA.Data;
using Microsoft.EntityFrameworkCore;

namespace ILAQA.Features.Leaderboard;

// One owner's land inside an area circle (read-only).
public sealed class AreaLandRow
{
    public string OwnerUserId { get; set; } = "";
    public int Count { get; set; }
    public double Area { get; set; }
}

// The only raw SQL of the area leaderboard. EF cannot measure in metres, so
// the boundary is cast to geography (metres): ST_Buffer makes the circle,
// ST_Intersects picks the land that touches it, ST_Intersection cuts the land
// to the circle and ST_Area measures only that part. Centre and radius are
// parameters (never pasted into the text).
public static class LeaderboardAreaQueries
{
    public static IQueryable<AreaLandRow> LandInArea(ApplicationDbContext db, KarachiArea area) =>
        db.Database.SqlQuery<AreaLandRow>($"""
            SELECT t."OwnerUserId" AS "OwnerUserId",
                   count(*)::int AS "Count",
                   COALESCE(sum(ST_Area(ST_Intersection(t."Boundary"::geography, c.circle))), 0)::double precision AS "Area"
            FROM "Territories" AS t
            CROSS JOIN (
                SELECT ST_Buffer(ST_SetSRID(ST_MakePoint({area.Longitude}, {area.Latitude}), 4326)::geography, {area.RadiusMeters}) AS circle
            ) AS c
            WHERE t."Status" IN ('Active', 'Vulnerable')
              AND ST_Intersects(t."Boundary"::geography, c.circle)
            GROUP BY t."OwnerUserId"
            """);
}
