import { getBlob, ref } from 'firebase/storage';
import { storage } from './firebase';

export interface ProtectedFileSource {
  storagePath?: string | null;
  fallbackUrl?: string | null;
}

/**
 * Resolves and opens a private student document via authenticated Firebase Storage fetch.
 * Always evaluates storage.rules on every read via getBlob() and never falls back to getDownloadURL().
 */
export async function openProtectedStorageFile({
  storagePath,
  fallbackUrl,
}: ProtectedFileSource): Promise<void> {
  const cleanPath = typeof storagePath === 'string' ? storagePath.trim() : '';
  if (cleanPath) {
    if (!storage) {
      throw new Error('Firebase Storage is not initialized.');
    }
    const fileRef = ref(storage, cleanPath);
    const blob = await getBlob(fileRef);
    const objectUrl = URL.createObjectURL(blob);
    window.open(objectUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    return;
  }

  const cleanFallback = typeof fallbackUrl === 'string' ? fallbackUrl.trim() : '';
  if (cleanFallback && /^https?:\/\//i.test(cleanFallback)) {
    window.open(cleanFallback, '_blank', 'noopener,noreferrer');
    return;
  }

  throw new Error('No accessible resume file reference is attached.');
}
