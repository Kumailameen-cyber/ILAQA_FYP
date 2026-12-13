// Cleans a typed or pasted verification code: digits only, first six kept.
// The code boxes accept up to 12 characters so "123 456" can be pasted.

export const OTP_LENGTH = 6;

export function cleanOtpCode(text: string): string {
  return text.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
}
