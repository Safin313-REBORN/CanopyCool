import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Download, Loader2, MapPin, Search, X } from 'lucide-react';
import { DEMO_PRESETS } from '../data/demoPresets';
import { searchNominatim } from '../services/nominatim';
import type { DemoPreset, GeocoderResult } from '../types';

interface TopBarProps {
  activePresetId: string | null;
  onSelectPreset: (preset: DemoPreset) => void;
  onSelectLocation: (result: GeocoderResult) => void;
  onOpenMethodology: () => void;
  onExportPlan: () => void;
  canExport: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activePresetId,
  onSelectPreset,
  onSelectLocation,
  onOpenMethodology,
  onExportPlan,
  canExport,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocoderResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [justExported, setJustExported] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsSearching(true);
      setSearchError(null);
      try {
        const items = await searchNominatim(trimmed, controller.signal);
        setResults(items);
        setDropdownOpen(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('Geocoder lookup unavailable.');
          setResults([]);
          setDropdownOpen(true);
        }
      } finally {
        if (abortRef.current === controller) {
          setIsSearching(false);
        }
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [query]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsSearching(true);
    setSearchError(null);

    try {
      const items = await searchNominatim(trimmed, controller.signal);
      setResults(items);
      setDropdownOpen(true);
      if (items.length === 1) {
        onSelectLocation(items[0]);
        setQuery(items[0].shortName);
        setDropdownOpen(false);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setSearchError('Geocoder lookup unavailable.');
        setDropdownOpen(true);
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleExportClick = () => {
    if (!canExport) return;
    onExportPlan();
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 1800);
  };

  return (
    <header className="no-print sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 lg:h-14 lg:flex-nowrap lg:py-0">
      {/* Left: Brand Wordmark */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#BBF7D0] bg-[#F0FDF4]"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4 10H20M4 15H20M10 4V20M15 4V20"
              stroke="#BBF7D0"
              strokeWidth="1.25"
            />
            <path
              d="M6.5 17.5C6.5 11.2 10.8 6.5 17.5 6.5C17.5 13.2 12.8 17.5 6.5 17.5Z"
              fill="#14532D"
            />
            <path
              d="M6.5 17.5L13 11"
              stroke="#F0FDF4"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">
            CanopyCool
          </span>
          <span className="hidden rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 xl:inline-block">
            Urban Micro-Climate Simulator
          </span>
        </div>
      </div>

      {/* Center: Nominatim Search + 3 Instant Demo Preset Pills */}
      <div className="order-3 flex w-full flex-wrap items-center gap-2 lg:order-2 lg:w-auto lg:flex-nowrap lg:justify-center">
        <div ref={searchContainerRef} className="relative w-full sm:w-[320px]">
          <form onSubmit={handleSubmit} className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="location-search-input"
              name="location-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (results.length > 0 || searchError) setDropdownOpen(true);
              }}
              placeholder="Search address, school, or city..."
              aria-label="Search location"
              className="h-8 w-full rounded-md border border-slate-200 bg-slate-100 pr-8 pl-8 text-[13px] text-slate-900 placeholder:text-slate-500 transition-colors focus:border-[#14532D] focus:bg-white focus:outline-none"
            />
            {isSearching ? (
              <Loader2 className="absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-500" />
            ) : query.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                  setSearchError(null);
                  setDropdownOpen(false);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </form>

          {dropdownOpen && (
            <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              {searchError ? (
                <div className="bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {searchError}
                </div>
              ) : results.length === 0 ? (
                <div className="px-3 py-2 text-xs text-slate-500">
                  No matching locations found.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {results.map((item) => (
                    <li key={item.placeId}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectLocation(item);
                          setQuery(item.shortName);
                          setDropdownOpen(false);
                        }}
                        className="flex w-full items-start gap-2 px-3 py-2 text-left transition-colors hover:bg-slate-50"
                      >
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-900">
                            {item.shortName}
                          </div>
                          <div className="truncate text-[11px] text-slate-500">
                            {item.displayName}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto"
          role="group"
          aria-label="Instant demo presets"
        >
          {DEMO_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`h-7 shrink-0 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#14532D] bg-[#F0FDF4] text-[#14532D]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
        <button
          type="button"
          onClick={onOpenMethodology}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Methodology &amp; Citations</span>
          <span className="sm:hidden">Methodology</span>
        </button>

        <button
          type="button"
          onClick={handleExportClick}
          disabled={!canExport}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
            canExport
              ? 'bg-[#14532D] text-white hover:bg-[#166534]'
              : 'cursor-not-allowed bg-slate-200 text-slate-500'
          }`}
        >
          {justExported ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Exported</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export Plan</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
