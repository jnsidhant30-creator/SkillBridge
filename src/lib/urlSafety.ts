/**
 * Strict External URL Safety Utility
 * Ensures rendered external anchor hrefs use parsed http/https URLs without embedded credentials.
 */
export function sanitizeExternalUrl(raw?: string | null, allowImplicitHttps = false): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed);
  const candidate = !hasScheme && allowImplicitHttps ? `https://${trimmed}` : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}
