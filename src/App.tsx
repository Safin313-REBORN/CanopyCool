import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClimateStrip } from './components/ClimateStrip';
import { ConstraintControls } from './components/ConstraintControls';
import { ImpactDashboard } from './components/ImpactDashboard';
import { MapWorkspace } from './components/MapWorkspace';
import { MethodologyModal } from './components/MethodologyModal';
import { SpeciesList } from './components/SpeciesList';
import { SurvivalPlanModal } from './components/SurvivalPlanModal';
import { TopBar } from './components/TopBar';
import { DEMO_PRESETS } from './data/demoPresets';
import { fetchRegionalGbifOccurrences } from './services/gbif';
import { fetchSiteWeather } from './services/openMeteo';
import type {
  DemoPreset,
  GbifRegionalObservations,
  GeocoderResult,
  LatLngPoint,
  SiteConstraints,
  WeatherData,
} from './types';
import {
  calculatePolygonCentroid,
  isStructuralFilterActive,
  recommendPlants,
  runSimulation,
  validatePolygon,
} from './utils/simulationEngine';
import {
  buildSurvivalPlan,
  downloadTextFile,
  formatSurvivalPlanMarkdown,
} from './utils/survivalPlan';

const DEFAULT_CENTER: LatLngPoint = DEMO_PRESETS[0].center;
const DEFAULT_CONSTRAINTS: SiteConstraints = {
  spaceType: 'ground',
  sunExposure: 'full',
  watering: 'medium',
};

export function App() {
  const [mapCenter, setMapCenter] = useState<LatLngPoint>(DEFAULT_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(17);
  const [viewTrigger, setViewTrigger] = useState<number>(0);

  const [siteName, setSiteName] = useState<string>('Custom Planting Zone');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [polygon, setPolygon] = useState<LatLngPoint[]>([]);
  const [constraints, setConstraints] = useState<SiteConstraints>(DEFAULT_CONSTRAINTS);
  const [maturityYear, setMaturityYear] = useState<number>(5);

  // Live API states (no hardcoded climate fallbacks)
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [gbifObs, setGbifObs] = useState<GbifRegionalObservations | null>(null);
  const [gbifLoading, setGbifLoading] = useState<boolean>(false);
  const [gbifError, setGbifError] = useState<string | null>(null);

  const [zoneValidationError, setZoneValidationError] = useState<string | null>(null);

  // Modals
  const [methodologyOpen, setMethodologyOpen] = useState<boolean>(false);
  const [survivalPlanOpen, setSurvivalPlanOpen] = useState<boolean>(false);

  const weatherAbortRef = useRef<AbortController | null>(null);
  const gbifAbortRef = useRef<AbortController | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const hasZone = polygon.length >= 3;

  const areaM2 = useMemo(() => (hasZone ? validatePolygon(polygon).areaM2 : 0), [hasZone, polygon]);
  const centroid = useMemo(
    () => (hasZone ? calculatePolygonCentroid(polygon) : mapCenter),
    [hasZone, polygon, mapCenter]
  );

  const loadWeather = useCallback(async (lat: number, lng: number, bypassCache = false) => {
    weatherAbortRef.current?.abort();
    const controller = new AbortController();
    weatherAbortRef.current = controller;

    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const data = await fetchSiteWeather(lat, lng, controller.signal, { bypassCache });
      if (weatherAbortRef.current === controller) {
        setWeather(data);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && weatherAbortRef.current === controller) {
        setWeather(null);
        setWeatherError('Live Open-Meteo weather request failed.');
      }
    } finally {
      if (weatherAbortRef.current === controller) {
        setWeatherLoading(false);
      }
    }
  }, []);

  const loadGbif = useCallback(async (lat: number, lng: number, bypassCache = false) => {
    gbifAbortRef.current?.abort();
    const controller = new AbortController();
    gbifAbortRef.current = controller;

    setGbifLoading(true);
    setGbifError(null);
    try {
      const data = await fetchRegionalGbifOccurrences(lat, lng, controller.signal, { bypassCache });
      if (gbifAbortRef.current === controller) {
        setGbifObs(data);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && gbifAbortRef.current === controller) {
        setGbifObs(null);
        setGbifError('Live GBIF occurrence lookup failed.');
      }
    } finally {
      if (gbifAbortRef.current === controller) {
        setGbifLoading(false);
      }
    }
  }, []);

  // Fetch live Open-Meteo + GBIF keyed by rounded coordinate (~1.1 km cache bucket)
  useEffect(() => {
    if (!hasZone) {
      lastFetchedKeyRef.current = null;
      return;
    }

    const key = `${centroid.lat.toFixed(2)},${centroid.lng.toFixed(2)}`;
    if (lastFetchedKeyRef.current === key) return;
    lastFetchedKeyRef.current = key;

    void loadWeather(centroid.lat, centroid.lng);
    void loadGbif(centroid.lat, centroid.lng);
  }, [hasZone, centroid.lat, centroid.lng, loadWeather, loadGbif]);

  useEffect(() => {
    return () => {
      weatherAbortRef.current?.abort();
      gbifAbortRef.current?.abort();
    };
  }, []);

  const recommendedPlants = useMemo(() => {
    if (!hasZone) return [];
    // Wait until GBIF finishes (or fails) so we never flash fabricated/premature badges
    if (gbifLoading) return [];
    return recommendPlants(gbifObs, constraints, areaM2, weather);
  }, [hasZone, gbifLoading, gbifObs, constraints, areaM2, weather]);

  const simulation = useMemo(() => {
    if (!hasZone || recommendedPlants.length === 0) return null;
    return runSimulation(areaM2, constraints, recommendedPlants, maturityYear);
  }, [hasZone, areaM2, constraints, recommendedPlants, maturityYear]);

  const plantCapacity = useMemo(() => {
    if (!hasZone) return 0;
    return simulation?.plantCapacity ?? 0;
  }, [hasZone, simulation]);

  const survivalPlan = useMemo(() => {
    if (!hasZone || recommendedPlants.length === 0) return null;
    return buildSurvivalPlan(
      siteName,
      centroid,
      areaM2,
      constraints,
      weather,
      recommendedPlants,
      simulation
    );
  }, [hasZone, siteName, centroid, areaM2, constraints, weather, recommendedPlants, simulation]);

  const handleSelectPreset = (preset: DemoPreset) => {
    setZoneValidationError(null);
    setActivePresetId(preset.id);
    setSiteName(`${preset.label} (${preset.cityLabel})`);
    setConstraints(preset.constraints);
    setPolygon(preset.polygon);
    setMapCenter(preset.center);
    setMapZoom(preset.zoom);
    setViewTrigger((n) => n + 1);
  };

  const handleSelectLocation = (result: GeocoderResult) => {
    setZoneValidationError(null);
    setActivePresetId(null);
    setSiteName(result.shortName);
    setPolygon([]);
    setWeather(null);
    setGbifObs(null);
    setWeatherError(null);
    setGbifError(null);
    lastFetchedKeyRef.current = null;
    setMapCenter({ lat: result.lat, lng: result.lng });
    setMapZoom(18);
    setViewTrigger((n) => n + 1);
  };

  const handlePolygonChange = (points: LatLngPoint[]) => {
    if (points.length === 0) {
      setZoneValidationError(null);
      setPolygon([]);
      setActivePresetId(null);
      setWeather(null);
      setGbifObs(null);
      setWeatherError(null);
      setGbifError(null);
      lastFetchedKeyRef.current = null;
      return;
    }

    const check = validatePolygon(points);
    if (!check.valid) {
      setZoneValidationError(check.reason ?? 'Invalid planting zone.');
      setPolygon([]);
      setActivePresetId(null);
      setWeather(null);
      setGbifObs(null);
      lastFetchedKeyRef.current = null;
      return;
    }

    setZoneValidationError(null);
    setPolygon(points);
    setActivePresetId(null);
    setSiteName('Custom Planting Zone');
  };

  const handleExportPlan = () => {
    if (!survivalPlan) return;
    const slug =
      siteName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'site';
    downloadTextFile(
      `canopycool-30day-plan-${slug}.md`,
      formatSurvivalPlanMarkdown(survivalPlan),
      'text/markdown'
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] lg:h-screen lg:overflow-hidden">
      <TopBar
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        onSelectLocation={handleSelectLocation}
        onOpenMethodology={() => setMethodologyOpen(true)}
        onExportPlan={handleExportPlan}
        canExport={Boolean(survivalPlan)}
      />

      <main className="no-print flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Left Pane (60% desktop width, 55vh mobile height) */}
        <div className="h-[55vh] w-full shrink-0 lg:h-full lg:w-[60%] lg:min-w-0">
          <MapWorkspace
            center={mapCenter}
            zoom={mapZoom}
            viewTrigger={viewTrigger}
            polygon={polygon}
            onPolygonChange={handlePolygonChange}
            areaM2={areaM2}
            plantCapacity={plantCapacity}
            maturityYear={maturityYear}
            onMaturityYearChange={setMaturityYear}
            simulation={simulation}
            validationError={zoneValidationError}
            onDismissValidationError={() => setZoneValidationError(null)}
          />
        </div>

        {/* Right Pane (40% desktop width, min-w-[420px], independently scrollable) */}
        <aside
          aria-label="Simulation telemetry and controls"
          className="pane-scroll w-full flex-1 border-t border-slate-200 bg-[#F8FAFC] p-4 lg:h-full lg:w-[40%] lg:min-w-[420px] lg:overflow-y-auto lg:border-t-0 lg:border-l"
        >
          <div className="mx-auto flex max-w-[680px] flex-col gap-4 pb-4">
            <ClimateStrip
              weather={weather}
              loading={weatherLoading}
              error={weatherError}
              hasSite={hasZone}
              onRetry={() => {
                if (hasZone) void loadWeather(centroid.lat, centroid.lng, true);
              }}
            />

            <ConstraintControls constraints={constraints} onChange={setConstraints} />

            <ImpactDashboard
              simulation={simulation}
              maturityYear={maturityYear}
              hasZone={hasZone}
              loading={gbifLoading || weatherLoading}
              onOpenMethodology={() => setMethodologyOpen(true)}
            />

            <SpeciesList
              plants={recommendedPlants}
              totalGbifSampled={gbifObs?.totalResults ?? 0}
              loading={gbifLoading}
              error={gbifError}
              hasZone={hasZone}
              structuralFilterActive={isStructuralFilterActive(constraints)}
              onRetry={() => {
                if (hasZone) void loadGbif(centroid.lat, centroid.lng, true);
              }}
              onOpenSurvivalPlan={() => setSurvivalPlanOpen(true)}
            />
          </div>
        </aside>
      </main>

      <MethodologyModal
        open={methodologyOpen}
        onClose={() => setMethodologyOpen(false)}
        constraints={constraints}
        weather={weather}
        simulation={simulation}
      />

      <SurvivalPlanModal
        open={survivalPlanOpen}
        onClose={() => setSurvivalPlanOpen(false)}
        plan={survivalPlan}
      />
    </div>
  );
}

export default App;
