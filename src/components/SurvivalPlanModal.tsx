import React, { useEffect } from 'react';
import { ClipboardList, CloudRain, Download, Printer, ShieldAlert, X } from 'lucide-react';
import type { SurvivalPlanData } from '../types';
import { formatCompactNumber, formatCoordinates } from '../utils/simulationEngine';
import {
  downloadTextFile,
  formatSurvivalPlanMarkdown,
  formatSurvivalPlanText,
} from '../utils/survivalPlan';

interface SurvivalPlanModalProps {
  open: boolean;
  onClose: () => void;
  plan: SurvivalPlanData | null;
}

export const SurvivalPlanModal: React.FC<SurvivalPlanModalProps> = ({
  open,
  onClose,
  plan,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !plan) return null;

  const slug =
    plan.siteName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'site';

  const handleDownloadMd = () => {
    downloadTextFile(
      `canopycool-30day-plan-${slug}.md`,
      formatSurvivalPlanMarkdown(plan),
      'text/markdown'
    );
  };

  const handleDownloadTxt = () => {
    downloadTextFile(
      `canopycool-30day-plan-${slug}.txt`,
      formatSurvivalPlanText(plan),
      'text/plain'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="survival-plan-title"
      className="print-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="print-only-plan flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#14532D]" aria-hidden="true" />
            <div>
              <h2 id="survival-plan-title" className="text-sm font-semibold text-slate-900">
                30-Day Planting &amp; Survival Plan
              </h2>
              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                {plan.siteName} · {formatCoordinates(plan.centroid.lat, plan.centroid.lng, 4)} ·{' '}
                {formatCompactNumber(plan.areaM2, 1)} m²
              </p>
            </div>
          </div>

          <div className="no-print flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              .TXT
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#14532D] px-2.5 text-xs font-medium text-white hover:bg-[#166534]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .md
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close survival plan modal"
              className="ml-1 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="print-scroll-body pane-scroll space-y-5 overflow-y-auto p-5 text-xs">
          {/* Live Weather Calibration Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-200 bg-sky-50/70 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-[#0369A1]">
              <CloudRain className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-medium">
                Week 1 watering calibrated to live Open-Meteo 7-day forecast
              </span>
            </div>
            <div className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
              {plan.weather
                ? `${plan.weather.sevenDayRainMm.toFixed(1)} mm rain · ${plan.weather.currentTempC.toFixed(1)}°C now`
                : 'Awaiting live weather'}
            </div>
          </div>

          {/* Spacing Guidelines Table */}
          <div>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Species Quantities &amp; Spacing Guidelines
            </h3>
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="px-3 py-2">Species</th>
                    <th className="px-3 py-2">Match</th>
                    <th className="px-3 py-2 text-right">Units</th>
                    <th className="px-3 py-2 text-right">Spacing</th>
                    <th className="px-3 py-2 text-right">Canopy</th>
                    <th className="px-3 py-2">Root Class</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plan.spacingGuidelines.map((sp) => (
                    <tr key={sp.scientificName}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">{sp.commonName}</div>
                        <div className="text-[11px] italic text-slate-500">{sp.scientificName}</div>
                      </td>
                      <td className="px-3 py-2 text-[10px] text-slate-600">
                        {sp.verificationBadge}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {sp.units}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                        {sp.spacingM.toFixed(1)} m
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                        {sp.canopySpreadM.toFixed(1)} m
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                            sp.rootSafe
                              ? 'border-sky-200 bg-sky-50 text-[#0369A1]'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {sp.rootSafe ? 'Root-Safe' : 'In-Ground Only'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Soil Prep & Structural Notes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3.5">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Soil &amp; Substrate Prep ({plan.constraints.spaceType})
              </h3>
              <ul className="list-disc space-y-1.5 pl-4 leading-relaxed text-slate-700">
                {plan.soilPrepGuidelines.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4]/70 p-3.5">
              <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Structural &amp; Safety Notes
              </h3>
              <ul className="list-disc space-y-1.5 pl-4 leading-relaxed text-[#14532D]">
                {plan.structuralNotes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Week 1-4 Watering Schedule */}
          <div>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Week 1–4 Watering Schedule
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {plan.wateringSchedule.map((wk) => (
                <div
                  key={wk.week}
                  className="rounded-md border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#14532D]">
                      {wk.week}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">{wk.focus}</span>
                  </div>
                  <div className="mt-1.5 font-semibold text-slate-900">{wk.frequency}</div>
                  <p className="mt-1 leading-snug text-slate-600">{wk.volumeGuidance}</p>
                  <p className="mt-1.5 border-t border-slate-100 pt-1.5 text-[11px] text-[#0369A1]">
                    {wk.rainfallNote}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 30-Day Field Checklist */}
          <div>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Field Execution Checklist
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {plan.checklistItems.map((item, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-slate-700"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-[#14532D]"
                  />
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
