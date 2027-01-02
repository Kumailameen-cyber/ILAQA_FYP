// Why a run cannot start (location refused, GPS off, background refused) and
// when to explain before Android's first prompt. No imports, so it is tested
// on its own (tests/locationAccess.test.ts). It changes no run or GPS rule.

export type LocationIssue = 'foreground-denied' | 'gps-off' | 'background-denied';

// What is known so far. startRun checks one step at a time, so a step that is
// not checked yet is left out (undefined) and is not a problem.
export function locationAccess(state: {
  foreground: string;
  servicesEnabled?: boolean;
  background?: string;
}): 'ok' | LocationIssue {
  if (state.foreground !== 'granted') return 'foreground-denied';
  if (state.servicesEnabled === false) return 'gps-off';
  if (state.background !== undefined && state.background !== 'granted') {
    return 'background-denied';
  }
  return 'ok';
}

// Explain first only when Android will really show its prompt and the runner
// has not been through the explanation yet. When Android will not prompt any
// more (canAskAgain false), only Settings can help: that screen comes instead.
export function needsWhyScreen(
  permission: { status: string; canAskAgain: boolean },
  seen: boolean
): boolean {
  return permission.status !== 'granted' && permission.canAskAgain && !seen;
}

export type IssueScreen = {
  title: string;
  body: string;
  // Which Settings page OPEN SETTINGS opens.
  settings: 'app' | 'gps';
};

export function issueScreen(issue: LocationIssue): IssueScreen {
  if (issue === 'gps-off') {
    return {
      title: 'GPS is switched off',
      body: "ILAQA can't find you while your phone's location is off. Open Settings, switch Location on, then come back.",
      settings: 'gps',
    };
  }
  if (issue === 'background-denied') {
    return {
      title: 'Allow location all the time',
      body: 'To record your run while your phone is locked, open Settings, choose Permissions, then Location, and pick "Allow all the time".',
      settings: 'app',
    };
  }
  return {
    title: 'Location is off for ILAQA',
    body: "ILAQA can't see where you are, so you can't start a run. Open Settings, choose Permissions, then Location, and allow it.",
    settings: 'app',
  };
}
