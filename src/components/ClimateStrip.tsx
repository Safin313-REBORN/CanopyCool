import React from 'react';
import { AlertTriangle, CloudRain, RefreshCw, Thermometer, ThermometerSun } from 'lucide-react';
import type { WeatherData } from '../types';

interface ClimateStripProps {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  hasSite: boolean;
}

function formatUpdatedLabel(iso: string): string {
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const ClimateStrip: React.FC<ClimateStripProps> = ({
  weather,
  loading,
  error,
  onRetry,
  hasSite,
}) => {
  return (
    <section
      aria-label="Live Site Climate Strip"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-slate-600">
          Live Site Climate
        </h2>
        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
          Open-Meteo
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-100"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-3 gap-2.5" aria-busy="true" aria-label="Loading climate data">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="rounded-md border border-slate-100 bg-slate-50 p-2.5">
              <div className="mb-2 h-2.5 w-16 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-14 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-2.5">
            <div className="mb-1 flex items-center gap-1 text-[11px] text-slate-600">
              <Thermometer className="h-3.5 w-3.5 shrink-0 text-[#C2410C]" aria-hidden="true" />
              <span className="truncate">Current Temp</span>
            </div>
            <div className="font-mono text-base font-semibold tracking-tight text-slate-900 tabular-nums">
              {weather ? `${weather.currentTempC.toFixed(1)}°C` : '—'}
            </div>
          </div>

          <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-2.5">
            <div className="mb-1 flex items-center gap-1 text-[11px] text-slate-600">
              <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" aria-hidden="true" />
              <span className="truncate">7-Day Rain</span>
            </div>
            <div className="font-mono text-base font-semibold tracking-tight text-slate-900 tabular-nums">
              {weather ? `${weather.sevenDayRainMm.toFixed(1)} mm` : '—'}
            </div>
          </div>

          <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-2.5">
            <div className="mb-1 flex items-center gap-1 text-[11px] text-slate-600">
              <ThermometerSun className="h-3.5 w-3.5 shrink-0 text-[#C2410C]" aria-hidden="true" />
              <span className="truncate">Peak Week</span>
            </div>
            <div className="font-mono text-base font-semibold tracking-tight text-slate-900 tabular-nums">
              {weather ? `${weather.peakWeekTempC.toFixed(1)}°C` : '—'}
            </div>
          </div>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          {weather
            ? `Source: Open-Meteo Live API · Updated ${formatUpdatedLabel(weather.fetchedAtIso)}`
            : hasSite
              ? 'Source: Open-Meteo Live API · Waiting for response'
              : 'Source: Open-Meteo Live API · Select or draw a zone'}
        </span>
        {weather && (
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            RH {weather.relativeHumidityPct}% · Wind {weather.windSpeedKmh.toFixed(1)} km/h
          </span>
        )}
      </div>
    </section>
  );
};
