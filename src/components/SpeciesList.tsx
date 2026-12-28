import React from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import type { RecommendedPlant } from '../types';
import { formatCompactNumber } from '../utils/simulationEngine';

interface SpeciesListProps {
  plants: RecommendedPlant[];
  totalGbifSampled: number;
  loading: boolean;
  error: string | null;
  hasZone: boolean;
  structuralFilterActive: boolean;
  onRetry: () => void;
  onOpenSurvivalPlan: () => void;
}

export const SpeciesList: React.FC<SpeciesListProps> = ({
  plants,
  totalGbifSampled,
  loading,
  error,
  hasZone,
  structuralFilterActive,
  onRetry,
  onOpenSurvivalPlan,
}) => {
  const gbifCount = plants.filter((p) => p.verificationBadge === 'GBIF Regional Match').length;

  return (
    <section
      aria-label="Climate-Matched Native Species"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-slate-600">
          Climate-Matched Native Species
        </h2>
        <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#14532D] tabular-nums">
          {hasZone && plants.length > 0 ? `${gbifCount}/${plants.length} GBIF` : 'GBIF Verified'}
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
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading GBIF native species">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="rounded-md border border-slate-200/80 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200" />
                <div className="h-3.5 w-16 animate-pulse rounded bg-slate-200" />
              </div>
              <div className="mb-2 h-2.5 w-24 animate-pulse rounded bg-slate-200" />
              <div className="flex gap-1.5">
                <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-14 animate-pulse rounded bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      ) : !hasZone ? (
        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
          <Sprout className="mx-auto mb-2 h-5 w-5 text-slate-400" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-700">No planting zone selected</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Draw a zone or choose a Demo Preset to verify regional plants via live GBIF records.
          </p>
        </div>
      ) : plants.length === 0 ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600">
          No matching species available for these constraints. Try adjusting sun exposure or watering.
        </div>
      ) : (
        <div className="space-y-2.5">
          {plants.map((plant) => {
            const isGbif = plant.verificationBadge === 'GBIF Regional Match';
            return (
              <article
                key={plant.id}
                className="rounded-md border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[13px] font-semibold text-slate-900">
                      {plant.commonName}
                    </h3>
                    <p className="truncate text-xs italic text-slate-500">
                      {plant.scientificName}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      Recommended: {plant.recommendedUnits}
                    </div>
                    <div className="text-[10px] capitalize text-slate-500">
                      {plant.category} · {plant.maturityTier}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {isGbif ? (
                    <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-medium text-[#14532D]">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      <span>GBIF Regional Match</span>
                      <span className="font-mono text-[10px] opacity-80 tabular-nums">
                        ({plant.gbifOccurrenceCount} obs · {plant.gbifMatchLevel})
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                      <Globe className="h-3 w-3 text-slate-500" aria-hidden="true" />
                      <span>Climate-Zone Match</span>
                    </span>
                  )}

                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 tabular-nums">
                    Canopy: {plant.canopySpreadM.toFixed(1)}m
                  </span>

                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                      plant.rootSafe
                        ? 'border-sky-200 bg-sky-50 text-[#0369A1]'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {plant.rootSafe ? 'Root-Safe' : 'In-Ground Only'}
                  </span>
                </div>
              </article>
            );
          })}

          <div className="pt-0.5 text-[11px] text-slate-500">
            Cross-referenced against{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {formatCompactNumber(totalGbifSampled)}
            </span>{' '}
            live GBIF Plantae occurrences within ±0.25°
            {structuralFilterActive ? ' (deep-rooted trees excluded).' : '.'}
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={!hasZone || plants.length === 0}
        onClick={onOpenSurvivalPlan}
        className={`mt-4 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors ${
          hasZone && plants.length > 0
            ? 'bg-[#14532D] text-white hover:bg-[#166534]'
            : 'cursor-not-allowed bg-slate-200 text-slate-500'
        }`}
      >
        <ClipboardList className="h-4 w-4" aria-hidden="true" />
        <span>Generate 30-Day Survival &amp; Planting Plan</span>
      </button>
    </section>
  );
};
