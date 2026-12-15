// Another runner's public stats for the Ranks screen (RunnerSheet and the
// area leader card): GET /api/runners/{runnerId}/stats. A runner without a
// runnerId (private profile) or a 404 is "private".

import { useCallback, useEffect, useState } from 'react';
import { authFetch, errorMessage } from '../services/api';
import { LeaderboardEntry, RunnerStats } from '../services/ranks';

export type RunnerStatsState =
  | { kind: 'loading' }
  | { kind: 'ready'; stats: RunnerStats }
  | { kind: 'private' }
  | { kind: 'error'; message: string };

// entry null = nothing to load.
export function useRunnerStats(entry: LeaderboardEntry | null) {
  const [state, setState] = useState<RunnerStatsState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!entry) return;
    if (!entry.runnerId) {
      setState({ kind: 'private' });
      return;
    }

    let active = true;
    setState({ kind: 'loading' });
    authFetch(`/api/runners/${entry.runnerId}/stats`)
      .then(async (response) => {
        if (!active) return;
        if (response.status === 404) {
          setState({ kind: 'private' });
          return;
        }
        if (!response.ok) throw new Error('Unable to load this runner.');
        const stats: RunnerStats = await response.json();
        if (active) setState({ kind: 'ready', stats });
      })
      .catch((error) => {
        if (active) setState({ kind: 'error', message: errorMessage(error, 'Something went wrong.') });
      });

    return () => {
      active = false;
    };
  }, [entry, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { state, retry };
}
