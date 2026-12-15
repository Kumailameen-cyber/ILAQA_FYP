// Numbers shown on the Home run panel: the clock, the pace and "your land".
// Display only: nothing here is sent to the server or used for claiming.

const MIN_PACE_METERS = 50;

// 1458 -> "00:24:18" (the board always shows hours).
export function formatClock(totalSeconds: number): string {
  const seconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0;
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${pad(Math.floor(seconds / 3600))}:${pad(
    Math.floor((seconds % 3600) / 60)
  )}:${pad(seconds % 60)}`;
}

// Minutes:seconds per km, or dashes until the run is at least 50 m long.
export function formatPace(
  distanceMeters: number,
  elapsedSeconds: number
): string {
  if (
    !Number.isFinite(distanceMeters) ||
    !Number.isFinite(elapsedSeconds) ||
    distanceMeters < MIN_PACE_METERS ||
    elapsedSeconds <= 0
  ) {
    return '--:--';
  }

  // Round once, then split, so the seconds can never show 60.
  const secondsPerKm = Math.round(elapsedSeconds / (distanceMeters / 1000));

  return `${Math.floor(secondsPerKm / 60)}:${String(secondsPerKm % 60).padStart(
    2,
    '0'
  )}`;
}

// 48320.4 -> "48,320"
export function formatLandArea(areaSquareMeters: number): string {
  const area = Number.isFinite(areaSquareMeters)
    ? Math.max(0, Math.round(areaSquareMeters))
    : 0;

  return area.toLocaleString('en-US');
}

type OwnedTerritory = {
  isMine?: boolean;
  areaSquareMeters: number;
};

// Total area and number of the runner's own territories.
export function summarizeOwnLand(territories: OwnedTerritory[]) {
  let areaSquareMeters = 0;
  let count = 0;

  for (const territory of territories) {
    if (!territory.isMine) continue;

    count += 1;
    if (Number.isFinite(territory.areaSquareMeters)) {
      areaSquareMeters += territory.areaSquareMeters;
    }
  }

  return { areaSquareMeters, count };
}
