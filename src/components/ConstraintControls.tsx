import React from 'react';
import { Droplets, ShieldAlert, Sun, Trees } from 'lucide-react';
import type { SiteConstraints, SpaceType, SunExposure, WateringLevel } from '../types';

interface ConstraintControlsProps {
  constraints: SiteConstraints;
  onChange: (next: SiteConstraints) => void;
}

interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

const SPACE_OPTIONS: SegmentOption<SpaceType>[] = [
  { value: 'ground', label: 'Ground' },
  { value: 'rooftop', label: 'Rooftop' },
  { value: 'balcony', label: 'Balcony' },
];

const SUN_OPTIONS: SegmentOption<SunExposure>[] = [
  { value: 'full', label: 'Full Sun' },
  { value: 'partial', label: 'Partial' },
  { value: 'shade', label: 'Shade' },
];

const WATER_OPTIONS: SegmentOption<WateringLevel>[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

function SegmentedControl<T extends string>({
  label,
  icon,
  options,
  value,
  onSelect,
}: {
  label: string;
  icon: React.ReactNode;
  options: SegmentOption<T>[];
  value: T;
  onSelect: (val: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-slate-600">
        {icon}
        <span>{label}</span>
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-3 rounded-md border border-slate-200 bg-slate-100 p-0.5"
      >
        {options.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(option.value)}
              className={`h-7 rounded-[4px] text-xs font-medium transition-colors ${
                active
                  ? 'border border-slate-200/80 bg-white text-[#14532D] shadow-xs'
                  : 'border border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ConstraintControls: React.FC<ConstraintControlsProps> = ({
  constraints,
  onChange,
}) => {
  const showStructuralNotice =
    constraints.spaceType === 'rooftop' || constraints.spaceType === 'balcony';

  return (
    <section
      aria-label="Site Constraints"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-slate-600">
          Site Constraints
        </h2>
        <span className="text-[11px] text-slate-500">Live species filter</span>
      </div>

      <div className="space-y-3">
        <SegmentedControl
          label="Space Type"
          icon={<Trees className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />}
          options={SPACE_OPTIONS}
          value={constraints.spaceType}
          onSelect={(spaceType) => onChange({ ...constraints, spaceType })}
        />

        <SegmentedControl
          label="Sun Exposure"
          icon={<Sun className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />}
          options={SUN_OPTIONS}
          value={constraints.sunExposure}
          onSelect={(sunExposure) => onChange({ ...constraints, sunExposure })}
        />

        <SegmentedControl
          label="Watering"
          icon={<Droplets className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />}
          options={WATER_OPTIONS}
          value={constraints.watering}
          onSelect={(watering) => onChange({ ...constraints, watering })}
        />
      </div>

      {showStructuralNotice && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] leading-snug text-[#14532D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" aria-hidden="true" />
          <span>
            Deep-rooted trees excluded for structural safety; prioritizing native vines &amp; shrubs.
          </span>
        </div>
      )}
    </section>
  );
};
