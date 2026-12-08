using ILAQA.Data;
using ILAQA.Features.Leaderboard;
using ILAQA.Models;
using Microsoft.EntityFrameworkCore;

namespace ILAQA.Features.Public;

// The database reads behind the public guest website, kept as plain
// IQueryables so a test can check the SQL they produce (ToQueryString)
// without a database. All are read-only (AsNoTracking, SELECT only).
public static class PublicQueries
{
    // Each runner's land now (Active + Vulnerable): count and total area.
    public static IQueryable<RunnerTotals> LandTotals(ApplicationDbContext db) =>
        db.Territories.AsNoTracking()
            .Where(t => t.Status == "Active" || t.Status == "Vulnerable")
            .GroupBy(t => t.OwnerUserId)
            .Select(g => new RunnerTotals(g.Key, g.Count(), g.Sum(t => t.AreaSquareMeters), 0, 0, 0));

    // Each runner's finished runs: cleaned distance, run count and time.
    public static IQueryable<RunnerTotals> RunTotals(ApplicationDbContext db) =>
        db.Runs.AsNoTracking()
            .Where(r => r.Status == "Completed")
            .GroupBy(r => r.UserId)
            .Select(g => new RunnerTotals(
                g.Key, 0, 0, g.Sum(r => r.TotalDistanceMeters), g.Count(), g.Sum(r => r.ActiveSeconds)));

    // When any territory last changed. Every change (claim, takeover, merge,
    // shield renewal, vulnerable) sets UpdatedAt, so the newest one is it.
    public static IQueryable<DateTime?> NewestChange(ApplicationDbContext db) =>
        db.Territories.AsNoTracking()
            .OrderByDescending(t => t.UpdatedAt)
            .Select(t => (DateTime?)t.UpdatedAt)
            .Take(1);

    // Only the owner columns a label needs (never password, email or phone).
    public static IQueryable<ApplicationUser> Owners(ApplicationDbContext db, IReadOnlyCollection<string> userIds) =>
        db.Users.AsNoTracking()
            .Where(u => userIds.Contains(u.Id))
            .Select(u => new ApplicationUser
            {
                Id = u.Id, UserName = u.UserName, DisplayName = u.DisplayName, IsProfilePublic = u.IsProfilePublic
            });
}
