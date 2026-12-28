export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type SpaceType = 'ground' | 'rooftop' | 'balcony';
export type SunExposure = 'full' | 'partial' | 'shade';
export type WateringLevel = 'low' | 'medium' | 'high';

export interface SiteConstraints {
  spaceType: SpaceType;
  sunExposure: SunExposure;
  watering: WateringLevel;
}

export interface WeatherData {
  currentTempC: number;
  relativeHumidityPct: number;
  windSpeedKmh: number;
  sevenDayRainMm: number;
  peakWeekTempC: number;
  timezone: string;
  fetchedAtIso: string;
  dailyForecast: Array<{
    date: string;
    tempMaxC: number;
    precipMm: number;
  }>;
}

export type PlantCategory = 'tree' | 'shrub' | 'vine';
export type ClimateBand = 'cool' | 'temperate' | 'warm' | 'hot';
export type MaturityTier = 'Fast (2-3 yr)' | 'Moderate (3-5 yr)' | 'Slow (5+ yr)';
export type VerificationBadge = 'GBIF Regional Match' | 'Climate-Zone Match';

export interface VerifiedPlant {
  id: string;
  commonName: string;
  scientificName: string;
  genus: string;
  family: string;
  category: PlantCategory;
  /** Mature canopy spread diameter in meters */
  canopySpreadM: number;
  /** True for shallow/contained root systems safe for rooftops & balconies */
  rootSafe: boolean;
  sun: SunExposure[];
  water: WateringLevel[];
  maturityTier: MaturityTier;
  climateBands: ClimateBand[];
  spacingM: number;
  soilPrep: string;
  careTip: string;
}

export interface GbifRegionalObservations {
  observedSpecies: Record<string, number>;
  observedGenera: Record<string, number>;
  totalResults: number;
  fetchedAtIso: string;
}

export interface RecommendedPlant extends VerifiedPlant {
  verificationBadge: VerificationBadge;
  gbifOccurrenceCount: number;
  gbifMatchLevel: 'species' | 'genus' | 'climate-zone';
  recommendedUnits: number;
  canopyFootprintM2: number;
  score: number;
}

export interface YearlyImpactPoint {
  year: number;
  label: string;
  maturityFactor: number;
  canopyCoveragePct: number;
  surfaceCoolingC: number;
  airCoolingC: number;
  stormwaterLitersYr: number;
  carbonKgYr: number;
}

export interface SimulationResult {
  selectedYear: number;
  surfaceCoolingC: number;
  airCoolingC: number;
  stormwaterLitersYr: number;
  carbonKgYr: number;
  canopyCoverageRatio: number;
  canopyCoveragePct: number;
  plantCapacity: number;
  totalRecommendedUnits: number;
  trajectory: YearlyImpactPoint[];
  structuralFilterActive: boolean;
}

export interface DemoPreset {
  id: string;
  label: string;
  cityLabel: string;
  center: LatLngPoint;
  zoom: number;
  polygon: LatLngPoint[];
  constraints: SiteConstraints;
}

export interface GeocoderResult {
  placeId: number;
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}

export interface WateringWeekItem {
  week: string;
  focus: string;
  frequency: string;
  volumeGuidance: string;
  rainfallNote: string;
}

export interface SurvivalPlanData {
  siteName: string;
  centroid: LatLngPoint;
  areaM2: number;
  constraints: SiteConstraints;
  generatedAtIso: string;
  weather: WeatherData | null;
  plants: RecommendedPlant[];
  simulation: SimulationResult | null;
  soilPrepGuidelines: string[];
  structuralNotes: string[];
  spacingGuidelines: Array<{
    commonName: string;
    scientificName: string;
    category: PlantCategory;
    units: number;
    spacingM: number;
    canopySpreadM: number;
    rootSafe: boolean;
    verificationBadge: VerificationBadge;
  }>;
  wateringSchedule: WateringWeekItem[];
  checklistItems: string[];
}
