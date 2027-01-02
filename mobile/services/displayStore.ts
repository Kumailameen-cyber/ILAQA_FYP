// Display-only data on the phone (SQLite): the last territories and the
// runner's last stats, as the server sent them, for showing offline. Rules
// are in displayCache.ts. Never used for claiming land or "land won".
// Every function here is safe: if the database fails, the app carries on.

import { getDatabase } from './runStorage';
import {
  WriteTicket,
  mayWrite,
  parseSnapshot,
  safely,
} from './displayCache';

export type DisplayKind = 'territories' | 'stats';

// Changes at every sign-out. A request remembers it when it starts (the
// ticket) and is refused if it finished after a sign-out.
let generation = 0;
let activeRunnerId: string | null = null;
let tableReady: Promise<void> | null = null;

// Called when a runner is signed in (login or restored session).
export function setDisplayRunner(runnerId: string | null): void {
  activeRunnerId = runnerId;
}

export function displayTicket(runnerId: string): WriteTicket {
  return { generation, runnerId };
}

// Created here, apart from the run tables, so a problem with this cache can
// never touch runs or GPS points.
async function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      const db = await getDatabase();
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS display_cache (
          owner_user_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          json TEXT NOT NULL,
          saved_at INTEGER NOT NULL,
          PRIMARY KEY (owner_user_id, kind)
        );
      `);
    })().catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  return tableReady;
}

export function saveDisplay(
  kind: DisplayKind,
  data: unknown,
  ticket: WriteTicket
): Promise<void> {
  return safely(async () => {
    await ensureTable();
    const db = await getDatabase();
    // Checked right before the write: the runner must still be signed in and
    // be the same runner as when the request started. Nothing is awaited
    // between this check and the start of the write.
    if (!mayWrite(ticket, { generation, runnerId: activeRunnerId })) return;
    await db.runAsync(
      `INSERT OR REPLACE INTO display_cache (owner_user_id, kind, json, saved_at)
       VALUES (?, ?, ?, ?)`,
      [
        ticket.runnerId,
        kind,
        JSON.stringify({ runnerId: ticket.runnerId, data }),
        Date.now(),
      ]
    );
  }, undefined);
}

export function loadDisplay(kind: DisplayKind, runnerId: string): Promise<unknown | null> {
  return safely(async () => {
    await ensureTable();
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ json: string }>(
      'SELECT json FROM display_cache WHERE owner_user_id = ? AND kind = ?',
      [runnerId, kind]
    );
    return parseSnapshot(row?.json ?? null, runnerId);
  }, null);
}

// Every sign-out: forget the runner at once (so a request still in flight
// cannot write afterwards), then delete the saved rows of every runner. Only
// this table: GPS points and the run in progress are not touched.
export function clearDisplayCache(): Promise<void> {
  generation += 1;
  activeRunnerId = null;
  return safely(async () => {
    await ensureTable();
    const db = await getDatabase();
    await db.runAsync('DELETE FROM display_cache');
  }, undefined);
}
