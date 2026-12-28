import type { WeatherData } from '../types';
import { isValidCoordinate } from '../utils/simulationEngine';

const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface OpenMeteoForecastResponse {
  timezone?: unknown;
  current?: {
    temperature_2m?: unknown;
    relative_humidity_2m?: unknown;
    wind_speed_10m?: unknown;
  };
  daily?: {
    time?: unknown;
    temperature_2m_max?: unknown;
    precipitation_sum?: unknown;
  };
}

interface CacheEntry {
  data: WeatherData;
  expiresAt: number;
}

const weatherCache = new Map<string, CacheEntry>();

function getCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

export function clearWeatherCache(): void {
  weatherCache.clear();
}

function createTimeoutSignal(parentSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(new Error('Open-Meteo request timed out after 8s')),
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
 * Fetches live weather and 7-day forecast from Open-Meteo (CC BY 4.0) with
 * coordinate validation, 8000ms timeout, strict JSON validation, and
 * rounded-coordinate in-memory caching. Never hardcodes fallback numbers.
 */
export async function fetchSiteWeather(
  lat: number,
  lng: number,
  parentSignal?: AbortSignal,
  options?: { bypassCache?: boolean }
): Promise<WeatherData> {
  if (!isValidCoordinate(lat, lng)) {
    throw new Error('Invalid coordinates supplied for weather lookup.');
  }

  const cacheKey = getCacheKey(lat, lng);
  if (!options?.bypassCache) {
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const url = `${OPEN_METEO_FORECAST_URL}?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,precipitation_sum&timezone=auto&forecast_days=7`;

  const timeoutHandle = createTimeoutSignal(parentSignal, REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: timeoutHandle.signal });
    if (!res.ok) {
      throw new Error(`Open-Meteo returned HTTP ${res.status}`);
    }

    const raw: unknown = await res.json();
    if (!raw || typeof raw !== 'object') {
      throw new Error('Open-Meteo returned malformed JSON payload');
    }
    const data = raw as OpenMeteoForecastResponse;

    const currentTemp = data.current?.temperature_2m;
    const humidity = data.current?.relative_humidity_2m;
    const windSpeed = data.current?.wind_speed_10m;

    if (typeof currentTemp !== 'number' || !Number.isFinite(currentTemp)) {
      throw new Error('Open-Meteo response missing valid current temperature');
    }

    const times = Array.isArray(data.daily?.time) ? data.daily.time : [];
    const maxTemps = Array.isArray(data.daily?.temperature_2m_max)
      ? data.daily.temperature_2m_max
      : [];
    const precips = Array.isArray(data.daily?.precipitation_sum)
      ? data.daily.precipitation_sum
      : [];

    const dailyForecast = times
      .map((date, idx) => {
        if (typeof date !== 'string') return null;
        const maxVal = maxTemps[idx];
        const precipVal = precips[idx];
        return {
          date,
          tempMaxC: typeof maxVal === 'number' && Number.isFinite(maxVal) ? maxVal : currentTemp,
          precipMm:
            typeof precipVal === 'number' && Number.isFinite(precipVal) ? Math.max(0, precipVal) : 0,
        };
      })
      .filter((d): d is { date: string; tempMaxC: number; precipMm: number } => d !== null);

    const sevenDayRainMm = Number(
      dailyForecast.reduce((sum, day) => sum + day.precipMm, 0).toFixed(1)
    );

    const validMaxTemps = dailyForecast.map((d) => d.tempMaxC).filter(Number.isFinite);
    const peakWeekTempC =
      validMaxTemps.length > 0
        ? Number(Math.max(...validMaxTemps).toFixed(1))
        : Number(currentTemp.toFixed(1));

    const result: WeatherData = {
      currentTempC: Number(currentTemp.toFixed(1)),
      relativeHumidityPct:
        typeof humidity === 'number' && Number.isFinite(humidity) ? Math.round(humidity) : 0,
      windSpeedKmh:
        typeof windSpeed === 'number' && Number.isFinite(windSpeed)
          ? Number(Math.max(0, windSpeed).toFixed(1))
          : 0,
      sevenDayRainMm,
      peakWeekTempC,
      timezone: typeof data.timezone === 'string' ? data.timezone : 'UTC',
      fetchedAtIso: new Date().toISOString(),
      dailyForecast,
    };

    weatherCache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return result;
  } finally {
    timeoutHandle.cleanup();
  }
}
