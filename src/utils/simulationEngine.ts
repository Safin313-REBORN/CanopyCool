import turfArea from '@turf/area';
import turfCentroid from '@turf/centroid';
import { polygon as turfPolygon } from '@turf/helpers';
import { VERIFIED_PLANTS } from '../data/verifiedPlants';
import type {
  ClimateBand,
  GbifRegionalObservations,
  LatLngPoint,
  PlantCategory,
  RecommendedPlant,
  SimulationResult,
  SiteConstraints,
  VerifiedPlant,
  WeatherData,
  YearlyImpactPoint,
} from '../types';

export const MATURITY_CURVE: readonly number[] = [0.25, 0.45, 0.65, 0.85, 1.0];
export const MIN_POLYGON_AREA_M2 = 1;
export const MAX_POLYGON_AREA_M2 = 50_000_000;

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

// i-Tree / CITYgreen mature annual stormwater retention benchmarks (L/yr per unit)
export const STORMWATER_RATE_L_YR: Record<PlantCategory, number> = {
  tree: 856,
  shrub: 250,
  vine: 150,
};

// i-Tree Eco mature annual carbon uptake benchmarks (kg CO2/yr per unit)
export const CARBON_RATE_KG_YR: Record<PlantCategory, number> = {
  tree: 21,
  shrub: 6,
  vine: 3,
};

export interface PolygonValidationResult {
  valid: boolean;
  areaM2: number;
  reason: string | null;
}

export function toGeoJsonPolygon(points: LatLngPoint[]) {
  const ring = points.map((p) => [p.lng, p.lat] as [number, number]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return turfPolygon([ring]);
}

/**
 * Computes exact WGS84 geodesic polygon area in square meters using @turf/area.
 * Returns 0 for malformed shapes or invalid coordinates (never NaN/Infinity).
 */
export function calculatePolygonAreaM2(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;
  if (!points.every((p) => isValidCoordinate(p.lat, p.lng))) return 0;
  try {
    const area = turfArea(toGeoJsonPolygon(points));
    return Number.isFinite(area) && area > 0 ? area : 0;
  } catch {
    return 0;
  }
}

/**
 * Validates polygon vertex bounds and area limits (> 1 m² and < 50,000,000 m²).
 */
export function validatePolygon(points: LatLngPoint[]): PolygonValidationResult {
  if (points.length < 3) {
    return {
      valid: false,
      areaM2: 0,
      reason: 'A planting zone requires at least 3 valid vertices.',
    };
  }
  if (!points.every((p) => isValidCoordinate(p.lat, p.lng))) {
    return {
      valid: false,
      areaM2: 0,
      reason: 'Invalid coordinates detected (lat must be -90..90, lng -180..180).',
    };
  }
  const areaM2 = calculatePolygonAreaM2(points);
  if (!Number.isFinite(areaM2) || areaM2 <= MIN_POLYGON_AREA_M2) {
    return {
      valid: false,
      areaM2: 0,
      reason: `Drawn zone must be larger than ${MIN_POLYGON_AREA_M2} m².`,
    };
  }
  if (areaM2 >= MAX_POLYGON_AREA_M2) {
    return {
      valid: false,
      areaM2,
      reason: 'Drawn zone exceeds the 50 km² (50,000,000 m²) simulation limit. Zoom in and draw a smaller site.',
    };
  }
  return { valid: true, areaM2, reason: null };
}

/**
 * Computes the centroid [lng, lat] -> { lat, lng } using @turf/centroid.
 */
export function calculatePolygonCentroid(points: LatLngPoint[]): LatLngPoint {
  const validPts = points.filter((p) => isValidCoordinate(p.lat, p.lng));
  if (validPts.length < 3) {
    return validPts[0] ?? { lat: 40.6782, lng: -73.9442 };
  }
  try {
    const feature = turfCentroid(toGeoJsonPolygon(validPts));
    const [lng, lat] = feature.geometry.coordinates;
    if (isValidCoordinate(lat, lng)) {
      return { lat, lng };
    }
  } catch {
    // Fall back safely below
  }
  return validPts[0];
}

export function formatCoordinates(lat: number, lng: number, precision = 5): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(precision)}°${latDir}, ${Math.abs(lng).toFixed(precision)}°${lngDir}`;
}

export function formatCompactNumber(value: number, decimals = 0): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function isStructuralFilterActive(constraints: SiteConstraints): boolean {
  return constraints.spaceType === 'rooftop' || constraints.spaceType === 'balcony';
}

export function getCanopyFootprintM2(canopySpreadM: number): number {
  const radius = canopySpreadM / 2;
  return Math.PI * radius * radius;
}

/**
 * Classifies site climate temperature band from live Open-Meteo data.
 */
export function classifyClimateBand(weather: WeatherData | null): ClimateBand {
  if (!weather) return 'temperate';
  const refTemp = Math.max(weather.currentTempC, weather.peakWeekTempC);
  if (refTemp >= 30) return 'hot';
  if (refTemp >= 20) return 'warm';
  if (refTemp >= 10) return 'temperate';
  return 'cool';
}

/**
 * Computes integer plant capacity for a usable area fraction (75% of polygon area)
 * divided by mature canopy footprint (π × r²), floored to minimum 1 if area >= 2 m².
 */
export function calculatePlantCapacityForFootprint(
  areaM2: number,
  canopyFootprintM2: number
): number {
  if (
    !Number.isFinite(areaM2) ||
    !Number.isFinite(canopyFootprintM2) ||
    areaM2 < 2 ||
    canopyFootprintM2 <= 0
  ) {
    return 0;
  }
  const usableArea = areaM2 * 0.75;
  return Math.max(1, Math.floor(usableArea / canopyFootprintM2));
}

function matchGbifOccurrence(
  plant: VerifiedPlant,
  gbifObs: GbifRegionalObservations | null
): { count: number; level: 'species' | 'genus' | 'none' } {
  if (!gbifObs) return { count: 0, level: 'none' };
  const spKey = plant.scientificName.toLowerCase();
  const spCount = gbifObs.observedSpecies[spKey] ?? 0;
  if (spCount > 0) {
    return { count: spCount, level: 'species' };
  }
  const genKey = plant.genus.toLowerCase();
  const genCount = gbifObs.observedGenera[genKey] ?? 0;
  if (genCount > 0) {
    return { count: genCount, level: 'genus' };
  }
  return { count: 0, level: 'none' };
}

function scoreTraitFit(plant: VerifiedPlant, constraints: SiteConstraints): number {
  let score = 0;

  if (plant.sun.includes(constraints.sunExposure)) {
    score += 22;
  } else if (
    constraints.sunExposure === 'partial' &&
    (plant.sun.includes('full') || plant.sun.includes('shade'))
  ) {
    score += 10;
  }

  if (plant.water.includes(constraints.watering)) {
    score += 20;
  } else if (constraints.watering === 'medium') {
    score += 10;
  } else if (constraints.watering === 'low' && plant.water.includes('medium')) {
    score += 4;
  }

  if (!isStructuralFilterActive(constraints) && plant.category === 'tree') {
    score += 4;
  }
  if (isStructuralFilterActive(constraints) && (plant.category === 'vine' || plant.category === 'shrub')) {
    score += 4;
  }

  return score;
}

/**
 * Recommends 3–5 verified plants matched to live GBIF regional occurrences.
 * Strictly excludes deep-rooted trees (rootSafe: false) on rooftops & balconies.
 * Never fabricates a GBIF badge: if fewer than 3 regional GBIF matches exist for
 * the active constraints, fills remaining slots by live climate temperature band
 * labeled transparently as 'Climate-Zone Match'.
 */
export function recommendPlants(
  gbifObs: GbifRegionalObservations | null,
  constraints: SiteConstraints,
  areaM2: number,
  weather: WeatherData | null
): RecommendedPlant[] {
  const restrictRoots = isStructuralFilterActive(constraints);
  const eligible = VERIFIED_PLANTS.filter((plant) => (restrictRoots ? plant.rootSafe : true));
  const climateBand = classifyClimateBand(weather);

  const gbifMatches: Array<{ plant: VerifiedPlant; count: number; level: 'species' | 'genus'; score: number }> = [];
  const climateCandidates: Array<{ plant: VerifiedPlant; score: number }> = [];

  for (const plant of eligible) {
    const traitScore = scoreTraitFit(plant, constraints);
    const bandMatch = plant.climateBands.includes(climateBand);
    const gbif = matchGbifOccurrence(plant, gbifObs);

    if (gbif.level !== 'none') {
      const levelBonus = gbif.level === 'species' ? 18 : 10;
      const obsBonus = Math.min(18, Math.log10(gbif.count + 1) * 14);
      gbifMatches.push({
        plant,
        count: gbif.count,
        level: gbif.level,
        score: traitScore + levelBonus + obsBonus + (bandMatch ? 8 : 0),
      });
    } else if (bandMatch) {
      climateCandidates.push({
        plant,
        score: traitScore + 10,
      });
    }
  }

  gbifMatches.sort((a, b) => b.score - a.score);
  climateCandidates.sort((a, b) => b.score - a.score);

  const targetCount = areaM2 >= 2 && areaM2 < 20 ? 3 : 5;
  const chosen: Array<{
    plant: VerifiedPlant;
    verificationBadge: 'GBIF Regional Match' | 'Climate-Zone Match';
    gbifOccurrenceCount: number;
    gbifMatchLevel: 'species' | 'genus' | 'climate-zone';
    score: number;
  }> = [];

  const usedIds = new Set<string>();

  // Prioritize diverse GBIF matches (mix trees + understory on ground; shrubs + vines on rooftop/balcony)
  const addFromList = (
    list: typeof gbifMatches,
    limit: number
  ) => {
    for (const item of list) {
      if (chosen.length >= limit) break;
      if (usedIds.has(item.plant.id)) continue;
      usedIds.add(item.plant.id);
      chosen.push({
        plant: item.plant,
        verificationBadge: 'GBIF Regional Match',
        gbifOccurrenceCount: item.count,
        gbifMatchLevel: item.level,
        score: item.score,
      });
    }
  };

  if (!restrictRoots) {
    const gbifTrees = gbifMatches.filter((m) => m.plant.category === 'tree');
    const gbifUnder = gbifMatches.filter((m) => m.plant.category !== 'tree');
    addFromList(gbifTrees, areaM2 >= 150 ? 2 : 1);
    addFromList(gbifUnder, targetCount);
    addFromList(gbifMatches, targetCount);
  } else {
    const gbifShrubs = gbifMatches.filter((m) => m.plant.category === 'shrub');
    const gbifVines = gbifMatches.filter((m) => m.plant.category === 'vine');
    addFromList(gbifVines, 2);
    addFromList(gbifShrubs, targetCount);
    addFromList(gbifMatches, targetCount);
  }

  // Transparently fill via live climate temperature band if fewer than 3 (or target) GBIF matches
  if (chosen.length < Math.min(targetCount, Math.max(3, chosen.length))) {
    const needTotal = Math.max(3, Math.min(targetCount, eligible.length));
    const climatePreferred = restrictRoots
      ? [
          ...climateCandidates.filter((c) => c.plant.category === 'vine').slice(0, 2),
          ...climateCandidates.filter((c) => c.plant.category === 'shrub'),
          ...climateCandidates,
        ]
      : [
          ...climateCandidates.filter((c) => c.plant.category === 'tree').slice(0, 2),
          ...climateCandidates.filter((c) => c.plant.category !== 'tree'),
          ...climateCandidates,
        ];

    for (const item of climatePreferred) {
      if (chosen.length >= needTotal) break;
      if (usedIds.has(item.plant.id)) continue;
      usedIds.add(item.plant.id);
      chosen.push({
        plant: item.plant,
        verificationBadge: 'Climate-Zone Match',
        gbifOccurrenceCount: 0,
        gbifMatchLevel: 'climate-zone',
        score: item.score,
      });
    }
  }

  // Final safeguard only if a climate band had fewer than 3 eligible species
  if (chosen.length < 3) {
    const remaining = eligible
      .filter((p) => !usedIds.has(p.id))
      .map((plant) => ({ plant, score: scoreTraitFit(plant, constraints) }))
      .sort((a, b) => b.score - a.score);
    for (const item of remaining) {
      if (chosen.length >= 3) break;
      usedIds.add(item.plant.id);
      chosen.push({
        plant: item.plant,
        verificationBadge: 'Climate-Zone Match',
        gbifOccurrenceCount: 0,
        gbifMatchLevel: 'climate-zone',
        score: item.score,
      });
    }
  }

  // Allocate unit counts using 75% usable area / mature canopy footprint (π × r²), min 1 if area >= 2 m²
  const usableAreaM2 = areaM2 * 0.75;
  const slotAreaM2 = usableAreaM2 / Math.max(1, chosen.length);

  return chosen.map((entry) => {
    const footprint = getCanopyFootprintM2(entry.plant.canopySpreadM);
    const recommendedUnits =
      areaM2 < 2
        ? 0
        : Math.max(1, Math.floor(slotAreaM2 / footprint));

    return {
      ...entry.plant,
      verificationBadge: entry.verificationBadge,
      gbifOccurrenceCount: entry.gbifOccurrenceCount,
      gbifMatchLevel: entry.gbifMatchLevel,
      recommendedUnits,
      canopyFootprintM2: Number(footprint.toFixed(1)),
      score: Number(entry.score.toFixed(1)),
    };
  });
}

/**
 * Pure deterministic EPA & i-Tree environmental simulation engine (Years 1–5).
 */
export function runSimulation(
  areaM2: number,
  constraints: SiteConstraints,
  plants: RecommendedPlant[],
  selectedYear: number
): SimulationResult {
  const safeYear = Number.isFinite(selectedYear)
    ? Math.min(5, Math.max(1, Math.round(selectedYear)))
    : 5;
  const structuralFilterActive = isStructuralFilterActive(constraints);
  const validArea =
    Number.isFinite(areaM2) && areaM2 > MIN_POLYGON_AREA_M2 && areaM2 < MAX_POLYGON_AREA_M2
      ? areaM2
      : 0;
  const safeArea = Math.max(1, validArea);

  const totalRecommendedUnits = validArea > 0
    ? plants.reduce((sum, p) => sum + (Number.isFinite(p.recommendedUnits) ? Math.max(0, p.recommendedUnits) : 0), 0)
    : 0;
  const totalMatureCanopyArea = validArea > 0
    ? plants.reduce(
        (sum, p) => sum + Math.max(0, p.recommendedUnits) * getCanopyFootprintM2(p.canopySpreadM),
        0
      )
    : 0;

  // Average canopy footprint across recommended mix for headline unit capacity readout
  const avgFootprint =
    plants.length > 0
      ? plants.reduce((sum, p) => sum + getCanopyFootprintM2(p.canopySpreadM), 0) / plants.length
      : 0;
  const computedCapacity =
    validArea > 0 && avgFootprint > 0 ? calculatePlantCapacityForFootprint(validArea, avgFootprint) : 0;
  const plantCapacity = Math.max(totalRecommendedUnits, computedCapacity);

  const canopyCoverageRatio = validArea > 0 ? Math.min(1, totalMatureCanopyArea / safeArea) : 0;

  const trajectory: YearlyImpactPoint[] = MATURITY_CURVE.map((m, idx) => {
    const year = idx + 1;
    const surfaceCoolingC =
      totalRecommendedUnits > 0
        ? Math.min(15.0, +(11.0 * canopyCoverageRatio * m).toFixed(1))
        : 0;
    const airCoolingC =
      totalRecommendedUnits > 0
        ? Math.min(3.5, +(2.0 * canopyCoverageRatio * m).toFixed(1))
        : 0;
    const stormwaterLitersYr = Math.round(
      plants.reduce((sum, p) => sum + p.recommendedUnits * STORMWATER_RATE_L_YR[p.category] * m, 0)
    );
    const carbonKgYr = +plants
      .reduce((sum, p) => sum + p.recommendedUnits * CARBON_RATE_KG_YR[p.category] * m, 0)
      .toFixed(1);

    return {
      year,
      label: `Yr ${year}`,
      maturityFactor: m,
      canopyCoveragePct: +(canopyCoverageRatio * m * 100).toFixed(1),
      surfaceCoolingC,
      airCoolingC,
      stormwaterLitersYr,
      carbonKgYr,
    };
  });

  const active = trajectory[safeYear - 1];

  return {
    selectedYear: safeYear,
    surfaceCoolingC: active.surfaceCoolingC,
    airCoolingC: active.airCoolingC,
    stormwaterLitersYr: active.stormwaterLitersYr,
    carbonKgYr: active.carbonKgYr,
    canopyCoverageRatio: Number((canopyCoverageRatio * MATURITY_CURVE[safeYear - 1]).toFixed(3)),
    canopyCoveragePct: active.canopyCoveragePct,
    plantCapacity,
    totalRecommendedUnits,
    trajectory,
    structuralFilterActive,
  };
}
