// How a runner is shown as a badge (map marker and ranks rows): initials,
// whether the profile is anonymous, and a stable palette colour. Pure
// functions, so they are tested with Node.

export const ANONYMOUS_LABEL = 'Anonymous profile';

export function isAnonymousName(name: string | null | undefined): boolean {
  return !name || name === ANONYMOUS_LABEL;
}

// "ABDUL REHMAN" -> "AR", "kumail" -> "K": first letter of the first 2 words.
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

// One palette colour for a runner, chosen from their colorHex (or name) with
// a fixed hash, so the same runner always gets the same colour.
export function pickColor(
  colorHex: string | null | undefined,
  name: string | null | undefined,
  palette: readonly string[]
): string {
  const key = (colorHex ?? name ?? '').toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}
