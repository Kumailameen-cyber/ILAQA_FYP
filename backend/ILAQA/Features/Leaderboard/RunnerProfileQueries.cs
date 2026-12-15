using Microsoft.EntityFrameworkCore;
using ILAQA.Data;
using ILAQA.Models;

namespace ILAQA.Features.Leaderboard;

// The one read of a runner's profile for GET /api/runners/{runnerId}/stats:
// only the columns the page shows (never email, password or phone).
public static class RunnerProfileQueries
{
    public static IQueryable<ApplicationUser> ProfileOf(ApplicationDbContext db, string runnerId) =>
        db.Users.AsNoTracking()
            .Where(u => u.Id == runnerId)
            .Select(u => new ApplicationUser
            {
                Id = u.Id, UserName = u.UserName, DisplayName = u.DisplayName,
                IsProfilePublic = u.IsProfilePublic, ProfilePictureUrl = u.ProfilePictureUrl
            });
}
