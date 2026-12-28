import { describe, expect, it } from 'vitest';
import { DEMO_PRESETS } from '../../data/demoPresets';
import type { GbifRegionalObservations, SiteConstraints, WeatherData } from '../../types';
import {
  MATURITY_CURVE,
  calculatePlantCapacityForFootprint,
  calculatePolygonAreaM2,
  calculatePolygonCentroid,
  isValidCoordinate,
  recommendPlants,
  runSimulation,
  validatePolygon,
} from '../simulationEngine';
import {
  isSafeExternalHttpsUrl,
  sanitizeExternalText,
  sanitizeMarkdownCell,
  sanitizeTaxonName,
} from '../sanitize';
import { buildSurvivalPlan } from '../survivalPlan';

const SAMPLE_WEATHER: WeatherData = {
  currentTempC: 24.5,
  relativeHumidityPct: 58,
  windSpeedKmh: 11.2,
  sevenDayRainMm: 4.0,
  peakWeekTempC: 27.8,
  timezone: 'America/New_York',
  fetchedAtIso: '2026-12-28T15:00:00Z',
  dailyForecast: [],
};

const RICH_GBIF: GbifRegionalObservations = {
  observedSpecies: {
    'celtis occidentalis': 4,
    'prunus serotina': 3,
    'ilex opaca': 2,
    'hedera helix': 7,
    'lonicera sempervirens': 2,
  },
  observedGenera: {
    celtis: 4,
    prunus: 3,
    ilex: 3,
    hedera: 8,
    lonicera: 11,
    rosa: 4,
    rhus: 2,
  },
  totalResults: 100,
  fetchedAtIso: '2026-12-28T15:00:00Z',
};

const EMPTY_GBIF: GbifRegionalObservations = {
  observedSpecies: {},
  observedGenera: {},
  totalResults: 0,
  fetchedAtIso: '2026-12-28T15:00:00Z',
};

describe('Turf geodesic area & demo presets', () => {
  it('matches exact target preset areas (~350 m², ~120 m², ~90 m²)', () => {
    const courtyard = calculatePolygonAreaM2(DEMO_PRESETS[0].polygon);
    const rooftop = calculatePolygonAreaM2(DEMO_PRESETS[1].polygon);
    const median = calculatePolygonAreaM2(DEMO_PRESETS[2].polygon);

    expect(courtyard).toBeGreaterThan(330);
    expect(courtyard).toBeLessThan(370);
    expect(rooftop).toBeGreaterThan(110);
    expect(rooftop).toBeLessThan(130);
    expect(median).toBeGreaterThan(80);
    expect(median).toBeLessThan(100);
  });

  it('computes accurate centroid inside preset bounds', () => {
    const preset = DEMO_PRESETS[0];
    const centroid = calculatePolygonCentroid(preset.polygon);
    expect(centroid.lat).toBeCloseTo(preset.center.lat, 3);
    expect(centroid.lng).toBeCloseTo(preset.center.lng, 3);
  });
});

describe('Structural safety & honest GBIF vs Climate-Zone matching', () => {
  it('strictly excludes rootSafe: false trees on rooftop and balcony', () => {
    for (const spaceType of ['rooftop', 'balcony'] as const) {
      const constraints: SiteConstraints = {
        spaceType,
        sunExposure: 'full',
        watering: 'low',
      };
      const plants = recommendPlants(RICH_GBIF, constraints, 120, SAMPLE_WEATHER);
      expect(plants.length).toBeGreaterThanOrEqual(3);
      expect(plants.every((p) => p.rootSafe)).toBe(true);
      expect(plants.every((p) => p.category !== 'tree')).toBe(true);
    }
  });

  it('never fabricates a GBIF Regional Match when GBIF returns zero matches', () => {
    const constraints: SiteConstraints = {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    };
    const plants = recommendPlants(EMPTY_GBIF, constraints, 350, SAMPLE_WEATHER);
    expect(plants.length).toBeGreaterThanOrEqual(3);
    expect(plants.every((p) => p.verificationBadge === 'Climate-Zone Match')).toBe(true);
    expect(plants.every((p) => p.gbifOccurrenceCount === 0)).toBe(true);
  });

  it('badges observed species/genera as GBIF Regional Match', () => {
    const constraints: SiteConstraints = {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    };
    const plants = recommendPlants(RICH_GBIF, constraints, 350, SAMPLE_WEATHER);
    expect(plants.some((p) => p.verificationBadge === 'GBIF Regional Match')).toBe(true);
  });
});

describe('Exact EPA / i-Tree simulation engine formulas', () => {
  it('applies [0.25, 0.45, 0.65, 0.85, 1.0] maturity curve and exact rates', () => {
    const constraints: SiteConstraints = {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    };
    const plants = recommendPlants(RICH_GBIF, constraints, 350, SAMPLE_WEATHER);
    const sim = runSimulation(350, constraints, plants, 5);

    expect(sim.trajectory.map((p) => p.maturityFactor)).toEqual([...MATURITY_CURVE]);

    const expectedStormYr5 = plants.reduce(
      (sum, p) => sum + p.recommendedUnits * (p.category === 'tree' ? 856 : p.category === 'shrub' ? 250 : 150),
      0
    );
    const expectedCarbonYr5 = +plants
      .reduce(
        (sum, p) => sum + p.recommendedUnits * (p.category === 'tree' ? 21 : p.category === 'shrub' ? 6 : 3),
        0
      )
      .toFixed(1);

    expect(sim.stormwaterLitersYr).toBe(Math.round(expectedStormYr5));
    expect(sim.carbonKgYr).toBe(expectedCarbonYr5);
    expect(sim.surfaceCoolingC).toBeLessThanOrEqual(15.0);
    expect(sim.airCoolingC).toBeLessThanOrEqual(3.5);
    expect(sim.trajectory[4].stormwaterLitersYr).toBeGreaterThan(sim.trajectory[0].stormwaterLitersYr);
  });
});

describe('Survival plan rainfall threshold (> 20 mm)', () => {
  it('reduces Week 1 manual watering when sevenDayRainMm > 20', () => {
    const constraints: SiteConstraints = {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    };
    const plants = recommendPlants(RICH_GBIF, constraints, 350, SAMPLE_WEATHER);
    const sim = runSimulation(350, constraints, plants, 5);

    const wet = buildSurvivalPlan(
      'Wet Site',
      { lat: 40.6782, lng: -73.9442 },
      350,
      constraints,
      { ...SAMPLE_WEATHER, sevenDayRainMm: 26.5 },
      plants,
      sim
    );
    const dry = buildSurvivalPlan(
      'Dry Site',
      { lat: 40.6782, lng: -73.9442 },
      350,
      constraints,
      { ...SAMPLE_WEATHER, sevenDayRainMm: 3.0 },
      plants,
      sim
    );

    expect(wet.wateringSchedule[0].frequency.toLowerCase()).toContain('reduced');
    expect(wet.wateringSchedule[0].rainfallNote).toContain('26.5 mm');
    expect(dry.wateringSchedule[0].frequency.toLowerCase()).not.toContain('reduced');
  });
});

describe('Invalid / zero-area / out-of-range edge cases (no NaN or Infinity)', () => {
  it('computes accurate usable plant capacity (75% area / footprint, min 1 if >= 2 m²)', () => {
    expect(calculatePlantCapacityForFootprint(100, 10)).toBe(7); // floor(75 / 10)
    expect(calculatePlantCapacityForFootprint(3, 12)).toBe(1); // min 1 if area >= 2
    expect(calculatePlantCapacityForFootprint(1.5, 5)).toBe(0); // below 2 m²
    expect(calculatePlantCapacityForFootprint(Number.NaN, 10)).toBe(0);
  });

  it('rejects out-of-range coordinates, tiny (<1 m²), and oversized (>50M m²) polygons', () => {
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(40, -181)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 0)).toBe(false);
    expect(isValidCoordinate(40.6782, -73.9442)).toBe(true);

    const tiny = [
      { lat: 40.0, lng: -73.0 },
      { lat: 40.0, lng: -73.000002 },
      { lat: 40.000002, lng: -73.000002 },
    ];
    expect(validatePolygon(tiny).valid).toBe(false);

    const huge = [
      { lat: 40.0, lng: -73.0 },
      { lat: 40.0, lng: -72.0 },
      { lat: 41.0, lng: -72.0 },
      { lat: 41.0, lng: -73.0 },
    ];
    expect(validatePolygon(huge).valid).toBe(false);

    const badCoords = [
      { lat: 120, lng: -73 },
      { lat: 40, lng: -73 },
      { lat: 40, lng: -74 },
    ];
    expect(validatePolygon(badCoords).valid).toBe(false);
    expect(calculatePolygonAreaM2(badCoords)).toBe(0);
  });

  it('never produces NaN or Infinity for zero, negative, or NaN simulation inputs', () => {
    const constraints: SiteConstraints = {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    };
    const plants = recommendPlants(RICH_GBIF, constraints, 0, SAMPLE_WEATHER);
    for (const area of [0, -50, Number.NaN, Number.POSITIVE_INFINITY]) {
      const sim = runSimulation(area, constraints, plants, Number.NaN);
      expect(Number.isFinite(sim.surfaceCoolingC)).toBe(true);
      expect(Number.isFinite(sim.airCoolingC)).toBe(true);
      expect(Number.isFinite(sim.stormwaterLitersYr)).toBe(true);
      expect(Number.isFinite(sim.carbonKgYr)).toBe(true);
      expect(sim.surfaceCoolingC).toBe(0);
      expect(sim.stormwaterLitersYr).toBe(0);
      expect(sim.carbonKgYr).toBe(0);
    }
  });
});

describe('External string sanitization & URL safety', () => {
  it('strips HTML tags, control chars, and Markdown injection tokens', () => {
    expect(sanitizeExternalText('<script>alert(1)</script>Central\x00 Park')).toBe(
      'scriptalert(1)/scriptCentral Park'
    );
    expect(sanitizeTaxonName('Quercus agrifolia <img src=x>')).toBe('Quercus agrifolia img srcx');
    expect(sanitizeMarkdownCell('# Heading | [link](evil)\nnewline')).toBe(
      'Heading link(evil) newline'
    );
    expect(isSafeExternalHttpsUrl('https://open-meteo.com/')).toBe(true);
    expect(isSafeExternalHttpsUrl('javascript:alert(1)')).toBe(false);
  });
});
