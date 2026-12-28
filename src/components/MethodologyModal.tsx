import React, { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { SimulationResult, SiteConstraints, WeatherData } from '../types';
import { MATURITY_CURVE } from '../utils/simulationEngine';

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
  constraints: SiteConstraints;
  weather: WeatherData | null;
  simulation: SimulationResult | null;
}

export const MethodologyModal: React.FC<MethodologyModalProps> = ({
  open,
  onClose,
  constraints,
  weather,
  simulation,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows = [
    {
      category: 'Geospatial Math',
      source: '@turf/area & @turf/centroid (WGS84)',
      formula: 'usableArea = 0.75 × turf.area(polygon); capacity = floor(usableArea / (π × r²))',
      detail:
        'Calculates exact WGS84 geodesic square-meter area and centroid [lng, lat] from the drawn polygon, reserving 25% clearance for spacing and walkways.',
    },
    {
      category: 'Cooling Model',
      source: 'U.S. EPA Urban Heat Island Compendium',
      formula:
        'surfaceCoolingC = min(15.0, 11.0 × coverageRatio × m(year)); airCoolingC = min(3.5, 2.0 × coverageRatio × m(year))',
      detail:
        'Grounded in EPA findings of 11–25 °C shaded surface drops and 2–5 °C mature grove air cooling. coverageRatio = min(1, totalMatureCanopyArea / polygonArea).',
    },
    {
      category: 'Stormwater Retention',
      source: 'i-Tree / CITYgreen Benchmarks',
      formula: 'stormwaterLitersYr = Σ (count × rate_category × m(year))',
      detail:
        'Uses ~856 L/yr (226 gal/yr) per mature urban tree, 250 L/yr per shrub, and 150 L/yr per dense vine, scaled linearly by the Year 1–5 maturity factor.',
    },
    {
      category: 'Carbon Uptake',
      source: 'i-Tree Eco Maturity Tiers',
      formula: 'carbonKgYr = Σ (count × rate_category × m(year))',
      detail:
        'Uses 21 kg CO2/yr per mature urban tree, 6 kg CO2/yr per mature shrub, and 3 kg CO2/yr per dense vine, scaled by m(year).',
    },
    {
      category: 'Maturity Growth Curve',
      source: 'Deterministic 1–5 Year Ramp',
      formula: `m(year 1..5) = [${MATURITY_CURVE.join(', ')}]`,
      detail:
        'Conservative establishment curve driving both the Recharts AreaChart trajectory and the interactive Thermal Cooling Overlay ramp (#EA580C → #0369A1 → #15803D).',
    },
    {
      category: 'Live Weather API',
      source: 'Open-Meteo (CC BY 4.0)',
      formula: 'GET /v1/forecast?current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,precipitation_sum',
      detail:
        'Provides live air temperature, humidity, wind speed, 7-day precipitation sum (calibrating the 30-day watering schedule), and peak 7-day temperature.',
    },
    {
      category: 'Biodiversity Verification',
      source: 'GBIF Occurrence API',
      formula: 'GET /v1/occurrence/search?kingdomKey=6&hasCoordinate=true&limit=100 (±0.25° box)',
      detail:
        'Cross-references observed plant species/genera against verified urban traits. When fewer than 3 regional GBIF matches exist, remaining slots use the live temperature band labeled transparently as Climate-Zone Match.',
    },
    {
      category: 'Maps & Geocoding',
      source: 'OpenStreetMap / Nominatim & Esri',
      formula: 'Esri World Imagery (Satellite) + OpenStreetMap (Street) + Nominatim',
      detail:
        'Free public basemaps and location geocoding requiring zero API keys. Nominatim search results fly directly to target coordinates.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-modal-title"
      className="no-print fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
            <h2
              id="methodology-modal-title"
              className="text-sm font-semibold text-slate-900"
            >
              Methodology &amp; Citations — How It&apos;s Calculated
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close methodology modal"
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pane-scroll overflow-y-auto p-5">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full table-fixed border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="w-[30%] px-3.5 py-2.5 sm:w-48">Component &amp; Source</th>
                  <th className="w-[70%] px-3.5 py-2.5 sm:w-auto">Model Basis &amp; Exact Formula</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row) => (
                  <tr key={row.category} className="align-top">
                    <td className="break-words px-3.5 py-3">
                      <div className="font-semibold text-slate-900">{row.category}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{row.source}</div>
                    </td>
                    <td className="min-w-0 px-3.5 py-3">
                      <code className="block break-all rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-[#14532D]">
                        {row.formula}
                      </code>
                      <p className="mt-1.5 break-words leading-relaxed text-slate-600">{row.detail}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Active Session Parameters
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-slate-700 sm:grid-cols-4 tabular-nums">
              <div>
                <span className="text-slate-500">Space:</span> {constraints.spaceType}
              </div>
              <div>
                <span className="text-slate-500">Sun:</span> {constraints.sunExposure}
              </div>
              <div>
                <span className="text-slate-500">Water:</span> {constraints.watering}
              </div>
              <div>
                <span className="text-slate-500">Peak Wk:</span>{' '}
                {weather ? `${weather.peakWeekTempC.toFixed(1)} °C` : '—'}
              </div>
              <div>
                <span className="text-slate-500">7-Day Rain:</span>{' '}
                {weather ? `${weather.sevenDayRainMm.toFixed(1)} mm` : '—'}
              </div>
              <div>
                <span className="text-slate-500">Canopy:</span>{' '}
                {simulation ? `${simulation.canopyCoveragePct.toFixed(1)}%` : '—'}
              </div>
              <div>
                <span className="text-slate-500">Year:</span>{' '}
                {simulation ? `Yr ${simulation.selectedYear}` : '—'}
              </div>
              <div>
                <span className="text-slate-500">Units:</span>{' '}
                {simulation ? simulation.totalRecommendedUnits : '—'}
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Credits: Weather data by{' '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#14532D] underline hover:text-[#166534]"
            >
              Open-Meteo.com (CC BY 4.0)
            </a>
            . Plant occurrence records by{' '}
            <a
              href="https://www.gbif.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#14532D] underline hover:text-[#166534]"
            >
              GBIF (Global Biodiversity Information Facility)
            </a>
            . Map tiles &amp; geocoding by{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#14532D] underline hover:text-[#166534]"
            >
              OpenStreetMap / Nominatim
            </a>{' '}
            and Esri World Imagery. Cooling and retention benchmarks adapted from{' '}
            <a
              href="https://www.epa.gov/heatislands"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#14532D] underline hover:text-[#166534]"
            >
              U.S. EPA Urban Heat Island Compendium
            </a>{' '}
            and{' '}
            <a
              href="https://www.itreetools.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#14532D] underline hover:text-[#166534]"
            >
              i-Tree / CITYgreen
            </a>
            .
          </p>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md bg-[#14532D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#166534]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
