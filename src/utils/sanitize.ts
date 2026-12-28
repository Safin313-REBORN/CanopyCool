/**
 * Output and external-input sanitization helpers for untrusted API strings
 * (Nominatim display names, GBIF taxon labels) before rendering or Markdown export.
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F-\u009F]/g;
const ANGLE_BRACKETS_RE = /[<>]/g;
const UNSAFE_TAXON_RE = /[^A-Za-z0-9 .×\-'()]/g;

export function sanitizeExternalText(input: unknown, maxLen = 160): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(ANGLE_BRACKETS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeTaxonName(input: unknown, maxLen = 100): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(UNSAFE_TAXON_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMarkdownCell(input: unknown, maxLen = 160): string {
  const base = sanitizeExternalText(input, maxLen);
  return base
    .replace(/[\r\n]+/g, ' ')
    .replace(/[|`[\]\\]/g, '')
    .replace(/^[#>*\-+]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSafeExternalHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
