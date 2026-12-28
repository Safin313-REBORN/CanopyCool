import React from 'react';
import { ArrowRight, CloudRain, Leaf, Thermometer } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SimulationResult, YearlyImpactPoint } from '../types';
import { formatCompactNumber } from '../utils/simulationEngine';

interface ImpactDashboardProps {
  simulation: SimulationResult | null;
  maturityYear: number;
  hasZone: boolean;
  loading: boolean;
  onOpenMethodology: () => void;
}

const EMPTY_TRAJECTORY: YearlyImpactPoint[] = [1, 2, 3, 4, 5].map((year) => ({
  year,
  label: `Yr ${year}`,
  maturityFactor: 0,
  canopyCoveragePct: 0,
  surfaceCoolingC: 0,
  airCoolingC: 0,
  stormwaterLitersYr: 0,
  carbonKgYr: 0,
}));

export const ImpactDashboard: React.FC<ImpactDashboardProps> = ({
  simulation,
  maturityYear,
  hasZone,
  loading,
  onOpenMethodology,
}) => {
  const dimmed = !hasZone || (!simulation && !loading);
  const chartData = simulation ? simulation.trajectory : EMPTY_TRAJECTORY;

  return (
    <section
      aria-label="Verified Impact Simulation"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-slate-600">
          Verified Impact Simulation
        </h2>
        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 tabular-nums">
          Year {maturityYear} View
        </span>
      </div>

      {/* 3-Column KPI Grid */}
      <div className={`grid grid-cols-3 gap-2.5 transition-opacity ${dimmed ? 'opacity-55' : 'opacity-100'}`}>
        <div className="rounded-md border border-slate-200 border-t-2 border-t-[#C2410C] bg-slate-50/40 p-2.5">
          <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
            <Thermometer className="h-3.5 w-3.5 shrink-0 text-[#C2410C]" aria-hidden="true" />
            <span className="truncate">Surface Cooling</span>
          </div>
          {loading && hasZone && !simulation ? (
            <div className="h-5 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="font-mono text-[17px] font-semibold leading-tight text-slate-900 tabular-nums">
              {simulation ? `-${simulation.surfaceCoolingC.toFixed(1)}` : '—'}
              {simulation && <span className="ml-0.5 text-[11px] font-normal text-slate-500">°C</span>}
            </div>
          )}
          <div className="mt-0.5 font-mono text-[10px] text-[#0369A1] tabular-nums">
            {simulation ? `Air: -${simulation.airCoolingC.toFixed(1)} °C` : 'EPA shade est.'}
          </div>
        </div>

        <div className="rounded-md border border-slate-200 border-t-2 border-t-[#0369A1] bg-slate-50/40 p-2.5">
          <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
            <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#0369A1]" aria-hidden="true" />
            <span className="truncate">Stormwater</span>
          </div>
          {loading && hasZone && !simulation ? (
            <div className="h-5 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="font-mono text-[17px] font-semibold leading-tight text-slate-900 tabular-nums">
              {simulation ? formatCompactNumber(simulation.stormwaterLitersYr) : '—'}
              {simulation && <span className="ml-0.5 text-[11px] font-normal text-slate-500">L/yr</span>}
            </div>
          )}
          <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
            {simulation ? `${simulation.canopyCoveragePct.toFixed(0)}% canopy` : 'i-Tree model'}
          </div>
        </div>

        <div className="rounded-md border border-slate-200 border-t-2 border-t-[#14532D] bg-slate-50/40 p-2.5">
          <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
            <Leaf className="h-3.5 w-3.5 shrink-0 text-[#14532D]" aria-hidden="true" />
            <span className="truncate">Carbon Uptake</span>
          </div>
          {loading && hasZone && !simulation ? (
            <div className="h-5 w-16 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="font-mono text-[17px] font-semibold leading-tight text-slate-900 tabular-nums">
              {simulation ? simulation.carbonKgYr.toFixed(1) : '—'}
              {simulation && <span className="ml-0.5 text-[10px] font-normal text-slate-500">kg/yr</span>}
            </div>
          )}
          <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
            {simulation ? 'CO2 equiv.' : 'Annual uptake'}
          </div>
        </div>
      </div>

      {/* 1-5 Year Trajectory AreaChart */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-600">
            1–5 Year Cooling Trajectory (°C surface reduction)
          </span>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            {simulation ? `${simulation.totalRecommendedUnits} units planted` : 'Awaiting zone'}
          </span>
        </div>

        <div className="h-[164px] w-full rounded-md border border-slate-100 bg-slate-50/40 pt-2 pr-2 pb-1 pl-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="canopyCoolingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0369A1" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0369A1" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#F1F5F9" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
                tick={{
                  fill: '#64748B',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => `-${val}°`}
                tick={{
                  fill: '#64748B',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              />
              <Tooltip
                cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0 || !simulation) return null;
                  const pt = payload[0].payload as YearlyImpactPoint;
                  return (
                    <div className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-[11px] shadow-sm">
                      <div className="mb-1 font-semibold text-slate-900">
                        Year {pt.year} ({Math.round(pt.maturityFactor * 100)}% maturity · {pt.canopyCoveragePct.toFixed(1)}% canopy)
                      </div>
                      <div className="space-y-0.5 font-mono text-[11px] tabular-nums">
                        <div className="flex justify-between gap-4 text-[#C2410C]">
                          <span>Surface Δ</span>
                          <span>-{pt.surfaceCoolingC.toFixed(1)} °C</span>
                        </div>
                        <div className="flex justify-between gap-4 text-[#0369A1]">
                          <span>Air Δ</span>
                          <span>-{pt.airCoolingC.toFixed(1)} °C</span>
                        </div>
                        <div className="flex justify-between gap-4 text-[#0369A1]">
                          <span>Stormwater</span>
                          <span>{formatCompactNumber(pt.stormwaterLitersYr)} L/yr</span>
                        </div>
                        <div className="flex justify-between gap-4 text-[#14532D]">
                          <span>Carbon</span>
                          <span>{pt.carbonKgYr.toFixed(1)} kg/yr</span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              {simulation && (
                <ReferenceLine
                  x={`Yr ${maturityYear}`}
                  stroke="#14532D"
                  strokeWidth={1.5}
                  strokeDasharray="3 2"
                />
              )}
              <Area
                type="monotone"
                dataKey="surfaceCoolingC"
                stroke="#0369A1"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#canopyCoolingFill)"
                isAnimationActive={false}
                dot={{ r: 3, fill: '#0369A1', strokeWidth: 1.5, stroke: '#FFFFFF' }}
                activeDot={{ r: 4.5, fill: '#14532D', strokeWidth: 2, stroke: '#FFFFFF' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Inline Citation Link */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        <span>Based on U.S. EPA &amp; i-Tree models</span>
        <button
          type="button"
          onClick={onOpenMethodology}
          className="inline-flex items-center gap-1 font-medium text-[#14532D] transition-colors hover:text-[#166534] hover:underline"
        >
          <span>View formulas</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
