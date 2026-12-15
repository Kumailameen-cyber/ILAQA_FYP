namespace ILAQA.Features.Leaderboard;

// One Karachi neighbourhood for the area leaderboard: a circle on the map.
public sealed record KarachiArea(string Slug, string Label, double Latitude, double Longitude, double RadiusMeters);

// The fixed list behind GET /api/leaderboard?area=<slug>. The slugs are the
// ones the mobile app uses. Centres and radii are rough circles, not official
// boundaries; change them here only.
public static class KarachiAreas
{
    public static readonly IReadOnlyList<KarachiArea> All =
    [
        new("dha", "DHA", 24.7980, 67.0700, 5000),
        new("clifton", "Clifton", 24.8200, 67.0300, 3000),
        new("pechs", "PECHS", 24.8700, 67.0500, 2000),
        new("gulshan-e-iqbal", "Gulshan-e-Iqbal", 24.9200, 67.0900, 3000),
        new("nazimabad", "Nazimabad", 24.9100, 67.0300, 2000),
        new("north-nazimabad", "North Nazimabad", 24.9380, 67.0400, 2500),
        new("saddar", "Saddar", 24.8600, 67.0100, 1500),
        new("malir-cantt", "Malir Cantt", 24.9500, 67.2000, 4000),
        new("korangi", "Korangi", 24.8300, 67.1300, 4000),
        new("gulistan-e-jauhar", "Gulistan-e-Jauhar", 24.9200, 67.1300, 3000)
    ];

    // Slug match ignores case and surrounding spaces.
    public static KarachiArea? Find(string slug) =>
        All.FirstOrDefault(a => string.Equals(a.Slug, slug.Trim(), StringComparison.OrdinalIgnoreCase));
}
