import type { GeocoderResult } from '../types';
import { sanitizeExternalText } from '../utils/sanitize';
import { isValidCoordinate } from '../utils/simulationEngine';

interface NominatimRawItem {
  place_id?: unknown;
  display_name?: unknown;
  name?: unknown;
  lat?: unknown;
  lon?: unknown;
}

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const REQUEST_TIMEOUT_MS = 8000;

function createTimeoutSignal(parentSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(new Error('Nominatim request timed out after 8s')),
    timeoutMs
  );

  const onParentAbort = () => {
    controller.abort(parentSignal?.reason ?? new Error('Aborted'));
  };

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeoutId);
      parentSignal?.removeEventListener('abort', onParentAbort);
    },
  };
}

/**
 * Searches OpenStreetMap Nominatim with 8000ms AbortController timeout,
 * strict JSON shape validation, and text sanitization.
 */
export async function searchNominatim(
  query: string,
  parentSignal?: AbortSignal
): Promise<GeocoderResult[]> {
  const trimmed = sanitizeExternalText(query, 120);
  if (trimmed.length < 2) return [];

  const url = `${NOMINATIM_SEARCH_URL}?format=json&q=${encodeURIComponent(trimmed)}&limit=5`;
  const timeoutHandle = createTimeoutSignal(parentSignal, REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      signal: timeoutHandle.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`Nominatim search failed (HTTP ${res.status})`);
    }

    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) {
      throw new Error('Nominatim returned malformed JSON payload');
    }

    const results: GeocoderResult[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const row = item as NominatimRawItem;

      const lat = typeof row.lat === 'string' ? Number.parseFloat(row.lat) : Number.NaN;
      const lng = typeof row.lon === 'string' ? Number.parseFloat(row.lon) : Number.NaN;
      if (!isValidCoordinate(lat, lng)) continue;

      const displayName = sanitizeExternalText(row.display_name, 180);
      if (!displayName) continue;

      const name = sanitizeExternalText(row.name, 80);
      const segments = displayName.split(',').map((s) => s.trim());
      const shortName =
        name.length > 0
          ? [name, segments[1]].filter(Boolean).join(', ')
          : segments.slice(0, 2).join(', ');

      const placeId =
        typeof row.place_id === 'number' && Number.isFinite(row.place_id)
          ? row.place_id
          : results.length + 1;

      results.push({
        placeId,
        displayName,
        shortName: shortName || displayName,
        lat,
        lng,
      });
    }

    return results;
  } finally {
    timeoutHandle.cleanup();
  }
}
