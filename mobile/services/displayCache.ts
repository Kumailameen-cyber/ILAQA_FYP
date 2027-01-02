// Display-only data the app keeps on the phone for offline use: the last
// territories and the runner's last stats, as the server sent them. Pure
// rules here (tests/displayCache.test.ts); the SQLite part is displayStore.ts.
// Never use this data for claiming land or "land won".

export const OFFLINE_LABEL = 'Offline - showing last saved data';
export const COULDNT_REFRESH_LABEL = "Couldn't refresh - showing last saved data";

// What was saved is { runnerId, data }. Returns the data only when it belongs
// to this runner; anything missing or broken is null.
export function parseSnapshot(raw: string | null, runnerId: string): unknown | null {
  if (!raw) return null;
  try {
    const snapshot = JSON.parse(raw);
    if (!snapshot || typeof snapshot !== 'object') return null;
    if (snapshot.runnerId !== runnerId) return null;
    return snapshot.data ?? null;
  } catch {
    return null;
  }
}

// fresh = loaded from the server this session, saved = from the phone.
export function mapView(loaded: boolean, hasSaved: boolean): 'fresh' | 'saved' | 'none' {
  if (loaded) return 'fresh';
  return hasSaved ? 'saved' : 'none';
}

// A figure the app does not know is a dash, never 0.
export function landText(value: number | null, format: (value: number) => string): string {
  return value === null ? '—' : format(value);
}

export type WriteTicket = { generation: number; runnerId: string };
export type SessionNow = { generation: number; runnerId: string | null };

// Checked right before saving: a request that started for one runner must not
// write after that runner signed out (the generation changes at every
// sign-out) or after another runner signed in.
export function mayWrite(ticket: WriteTicket, now: SessionNow): boolean {
  return (
    now.runnerId !== null &&
    now.runnerId === ticket.runnerId &&
    now.generation === ticket.generation
  );
}

// Only shown when there is saved data on screen. Offline only when the
// network really failed.
export function refreshLabel(
  failure: 'none' | 'network' | 'server',
  hasData: boolean
): string | null {
  if (!hasData || failure === 'none') return null;
  return failure === 'network' ? OFFLINE_LABEL : COULDNT_REFRESH_LABEL;
}

// The saved data is a convenience: if the database cannot be read, written or
// cleared, the app carries on (login, sign-out and runs never wait on it).
export async function safely<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (error) {
    console.log('ILAQA display cache:', String(error));
    return fallback;
  }
}
