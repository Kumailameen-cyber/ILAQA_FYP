// Karachi neighbourhoods for the Ranks screen: a circle on the map each. The
// slug, centre and radius are the same as the backend's KarachiAreas.cs (the
// slug is sent to the leaderboard as &area=<slug>). Rough circles, not
// official boundaries. Only the slug leaves the phone, never coordinates.

export type Neighbourhood = {
  slug: string;
  label: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
};

export const NEIGHBOURHOODS: Neighbourhood[] = [
  { slug: 'dha', label: 'DHA', latitude: 24.798, longitude: 67.07, radiusMeters: 5000 },
  { slug: 'clifton', label: 'Clifton', latitude: 24.82, longitude: 67.03, radiusMeters: 3000 },
  { slug: 'pechs', label: 'PECHS', latitude: 24.87, longitude: 67.05, radiusMeters: 2000 },
  { slug: 'gulshan-e-iqbal', label: 'Gulshan-e-Iqbal', latitude: 24.92, longitude: 67.09, radiusMeters: 3000 },
  { slug: 'nazimabad', label: 'Nazimabad', latitude: 24.91, longitude: 67.03, radiusMeters: 2000 },
  { slug: 'north-nazimabad', label: 'North Nazimabad', latitude: 24.938, longitude: 67.04, radiusMeters: 2500 },
  { slug: 'saddar', label: 'Saddar', latitude: 24.86, longitude: 67.01, radiusMeters: 1500 },
  { slug: 'malir-cantt', label: 'Malir Cantt', latitude: 24.95, longitude: 67.2, radiusMeters: 4000 },
  { slug: 'korangi', label: 'Korangi', latitude: 24.83, longitude: 67.13, radiusMeters: 4000 },
  { slug: 'gulistan-e-jauhar', label: 'Gulistan-e-Jauhar', latitude: 24.92, longitude: 67.13, radiusMeters: 3000 },
];

const EARTH_RADIUS_METERS = 6371000;

// Straight-line distance between two points (haversine), in metres.
export function distanceMeters(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(latitudeB - latitudeA);
  const dLng = toRadians(longitudeB - longitudeA);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) * Math.cos(toRadians(latitudeB)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

// The neighbourhood a point is in. Inside several circles: the nearest centre
// wins. Outside all of them: null.
export function findNeighbourhood(latitude: number, longitude: number): Neighbourhood | null {
  let best: Neighbourhood | null = null;
  let bestDistance = Infinity;
  for (const area of NEIGHBOURHOODS) {
    const distance = distanceMeters(latitude, longitude, area.latitude, area.longitude);
    if (distance <= area.radiusMeters && distance < bestDistance) {
      best = area;
      bestDistance = distance;
    }
  }
  return best;
}
