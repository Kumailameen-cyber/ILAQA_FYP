// The one message shown when the session ends without the runner asking.
// Only the server's code SESSION_REPLACED (another phone logged in) gets the
// "another phone" text; without it the reason is never guessed.
// Tests: tests/sessionEnded.test.ts.

export const SESSION_REPLACED = 'SESSION_REPLACED';

export type SessionEndedNotice = {
  replaced: boolean;
  title: string;
  message: string;
};

// The "code" field of a refused refresh's JSON body, if it is a string.
export function readRefusalCode(body: unknown): string | undefined {
  if (body && typeof body === 'object' && 'code' in body) {
    const code = (body as { code: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
}

export function sessionEndedNotice(code?: string | null): SessionEndedNotice {
  if (code === SESSION_REPLACED) {
    return {
      replaced: true,
      title: 'Logged in on another phone',
      message:
        "Your account was just used to log in on another phone, so this phone was signed out. If this wasn't you, reset your password.",
    };
  }
  return { replaced: false, title: 'Session ended', message: 'Please log in again.' };
}
