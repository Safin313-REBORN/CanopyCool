import type { GbifRegionalObservations } from '../types';
import { sanitizeTaxonName } from '../utils/sanitize';
import { isValidCoordinate } from '../utils/simulationEngine';

const GBIF_OCCURRENCE_URL = 'https://api.gbif.org/v1/occurrence/search';
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface GbifOccurrenceRecord {
  genus?: unknown;
  species?: unknown;
}

interface GbifOccurrenceResponse {
  results?: unknown;
}

interface CacheEntry {
  data: GbifRegionalObservations;
  expiresAt: number;
}

const gbifCache = new Map<string, CacheEntry>();

function getCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

export function clearGbifCache(): void {
  gbifCache.clear();
}

function createTimeoutSignal(parentSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(new Error('GBIF request timed out after 8s')),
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
 * Fetches live Plantae (kingdomKey=6) occurrences within ±0.25° of the site
 * centroid with coordinate validation, 8000ms timeout, strict JSON validation,
 * taxon sanitization, and rounded-coordinate in-memory caching.
 */
export async function fetchRegionalGbifOccurrences(
  lat: number,
  lng: number,
  parentSignal?: AbortSignal,
  options?: { bypassCache?: boolean }
): Promise<GbifRegionalObservations> {
  if (!isValidCoordinate(lat, lng)) {
    throw new Error('Invalid coordinates supplied for GBIF lookup.');
  }

  const cacheKey = getCacheKey(lat, lng);
  if (!options?.bypassCache) {
    const cached = gbifCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const minLat = Math.max(-85, lat - 0.25).toFixed(4);
  const maxLat = Math.min(85, lat + 0.25).toFixed(4);
  const minLng = Math.max(-180, lng - 0.25).toFixed(4);
  const maxLng = Math.min(180, lng + 0.25).toFixed(4);

  const url = `${GBIF_OCCURRENCE_URL}?kingdomKey=6&decimalLatitude=${minLat},${maxLat}&decimalLongitude=${minLng},${maxLng}&hasCoordinate=true&limit=100`;

  const timeoutHandle = createTimeoutSignal(parentSignal, REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: timeoutHandle.signal });
    if (!res.ok) {
      throw new Error(`GBIF returned HTTP ${res.status}`);
    }

    const raw: unknown = await res.json();
    if (!raw || typeof raw !== 'object') {
      throw new Error('GBIF returned malformed JSON payload');
    }

    const data = raw as GbifOccurrenceResponse;
    if (!Array.isArray(data.results)) {
      throw new Error('GBIF response missing results array');
    }

    const observedSpecies: Record<string, number> = {};
    const observedGenera: Record<string, number> = {};

    for (const item of data.results) {
      if (!item || typeof item !== 'object') continue;
      const row = item as GbifOccurrenceRecord;

      const cleanSpecies = sanitizeTaxonName(row.species).toLowerCase();
      if (cleanSpecies) {
        observedSpecies[cleanSpecies] = (observedSpecies[cleanSpecies] ?? 0) + 1;
      }

      const cleanGenus = sanitizeTaxonName(row.genus).toLowerCase();
      if (cleanGenus) {
        observedGenera[cleanGenus] = (observedGenera[cleanGenus] ?? 0) + 1;
      }
    }

    const result: GbifRegionalObservations = {
      observedSpecies,
      observedGenera,
      totalResults: data.results.length,
      fetchedAtIso: new Date().toISOString(),
    };

    gbifCache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return result;
  } finally {
    timeoutHandle.cleanup();
  }
}
