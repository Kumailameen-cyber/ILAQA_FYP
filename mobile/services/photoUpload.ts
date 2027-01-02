// Profile photo upload rules that can be tested on their own
// (tests/photoUpload.test.ts). The backend accepts only these three types.

export type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

// The type to declare for a picked file's mime type, or null when the
// backend would refuse it (HEIC, GIF, empty, ...).
export function declaredPhotoType(mimeType: string): PhotoType | null {
  const type = mimeType.trim().toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg') return 'image/jpeg';
  if (type === 'image/png') return 'image/png';
  if (type === 'image/webp') return 'image/webp';
  return null;
}
