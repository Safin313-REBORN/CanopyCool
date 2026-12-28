import type { DemoPreset } from '../types';

/**
 * Three real-world coordinate demo presets with exact target footprints:
 * - School Courtyard: Ground, Full Sun, ~350 m²
 * - Urban Rooftop: Rooftop, Full Sun, ~120 m² (auto-triggers root-safe vine/shrub mode)
 * - Street Median: Ground, Partial Sun, ~90 m²
 */
export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'school-courtyard',
    label: 'School Courtyard',
    cityLabel: 'Brooklyn, NY',
    center: { lat: 40.6782, lng: -73.9442 },
    zoom: 19,
    // ~350 m² courtyard rectangle (21.5m × 16.3m)
    polygon: [
      { lat: 40.678273, lng: -73.944327 },
      { lat: 40.678273, lng: -73.944073 },
      { lat: 40.678127, lng: -73.944073 },
      { lat: 40.678127, lng: -73.944327 },
    ],
    constraints: {
      spaceType: 'ground',
      sunExposure: 'full',
      watering: 'medium',
    },
  },
  {
    id: 'urban-rooftop',
    label: 'Urban Rooftop',
    cityLabel: 'Chicago, IL',
    center: { lat: 41.8858, lng: -87.6324 },
    zoom: 19,
    // ~120 m² flat roof rectangle (12.5m × 9.6m)
    polygon: [
      { lat: 41.885843, lng: -87.632475 },
      { lat: 41.885843, lng: -87.632325 },
      { lat: 41.885757, lng: -87.632325 },
      { lat: 41.885757, lng: -87.632475 },
    ],
    constraints: {
      spaceType: 'rooftop',
      sunExposure: 'full',
      watering: 'low',
    },
  },
  {
    id: 'street-median',
    label: 'Street Median',
    cityLabel: 'Los Angeles, CA',
    center: { lat: 34.0522, lng: -118.2437 },
    zoom: 19,
    // ~90 m² elongated median strip (22.5m × 4.0m)
    polygon: [
      { lat: 34.052218, lng: -118.243822 },
      { lat: 34.052218, lng: -118.243578 },
      { lat: 34.052182, lng: -118.243578 },
      { lat: 34.052182, lng: -118.243822 },
    ],
    constraints: {
      spaceType: 'ground',
      sunExposure: 'partial',
      watering: 'low',
    },
  },
];
