// Another runner's public stats for the Ranks screen (RunnerSheet and the
// area leader card): GET /api/runners/{runnerId}/stats. A runner without a
// runnerId (private profile) or a 404 is "private".

import { useCallback, useEffect, useState } from 'react';
import { authFetch, responseFailure } from '../services/api';
import { inlineFailureText } from '../services/errorText';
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
        if (!response.ok) throw await responseFailure(response);
        const stats: RunnerStats = await response.json();
        if (active) setState({ kind: 'ready', stats });
      })
      .catch((error) => {
        if (!active) return;
        const message = inlineFailureText(error, "Couldn't load this runner.");
        // Nothing to show when the session ended: the Welcome screen says it.
        setState(message ? { kind: 'error', message } : { kind: 'loading' });
      });

    return () => {
      active = false;
    };
  }, [entry, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { state, retry };
}
