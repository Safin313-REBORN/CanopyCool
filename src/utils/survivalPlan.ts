import type {
  LatLngPoint,
  RecommendedPlant,
  SimulationResult,
  SiteConstraints,
  SurvivalPlanData,
  WateringWeekItem,
  WeatherData,
} from '../types';
import { sanitizeMarkdownCell } from './sanitize';
import { formatCompactNumber, formatCoordinates } from './simulationEngine';

function buildSoilPrepGuidelines(constraints: SiteConstraints): string[] {
  if (constraints.spaceType === 'rooftop') {
    return [
      'Confirm structural live/dead load capacity with a licensed engineer prior to media delivery (target saturated weight <= 120-180 kg/m²).',
      'Install a continuous root barrier membrane over the waterproof deck, topped with a 25-35 mm drainage retention mat and filter fleece.',
      'Use engineered lightweight green-roof media (65-75% expanded shale/pumice, 25-35% screened mature compost) at 150-300 mm depth.',
      'Anchor trellises and tall perimeter planters to resist rooftop wind uplift.',
    ];
  }

  if (constraints.spaceType === 'balcony') {
    return [
      'Verify balcony load limits and distribute heavy planters near structural slab edges or beam lines.',
      'Choose lightweight UV-stabilized resin, fiberglass, or fabric containers with clear drainage holes and drip trays.',
      'Fill with coarse soilless potting mix blended with 20% perlite/pumice to keep wet weight low and airflow high.',
      'Mount rigid trellises securely to balcony frames before installing climbing vines.',
    ];
  }

  return [
    'Check drainage percolation (fill a 300 mm test hole with water and confirm drainage within 4 hours); loosen compacted fill to 350-450 mm.',
    'Excavate planting pits 2x wider than the root ball with the root flare flush with or 25 mm above surrounding grade.',
    'Amend backfill lightly (up to 15-20% aged leaf compost) so roots spread into native urban soil.',
    'Apply a 60-75 mm ring of coarse woodchip mulch pulled back 80-100 mm from stems and trunks.',
  ];
}

function buildStructuralNotes(constraints: SiteConstraints): string[] {
  if (constraints.spaceType === 'rooftop') {
    return [
      'Deep-rooted trees excluded for structural safety; prioritizing native vines & shrubs.',
      'All selected species use shallow or containerized root systems safe for waterproofed roof decks.',
    ];
  }
  if (constraints.spaceType === 'balcony') {
    return [
      'Deep-rooted trees excluded for structural safety; prioritizing native vines & shrubs.',
      'All selected species suit compact 25-60 L containers with zero invasive taproots.',
    ];
  }
  return [
    'Ground site supports in-ground rooting. Verify buried utility clearances before excavating beyond 300 mm.',
    'Maintain 2.5-3.0 m setback between mature canopy trunks and foundations or overhead power lines.',
  ];
}

/**
 * Generates a Week 1-4 watering schedule dynamically calibrated to live
 * Open-Meteo 7-day precipitation (sevenDayRainMm > 20mm reduces manual irrigation).
 */
function buildWateringSchedule(
  constraints: SiteConstraints,
  weather: WeatherData | null
): WateringWeekItem[] {
  const rain7 = weather?.sevenDayRainMm ?? 0;
  const currentTemp = weather?.currentTempC ?? null;
  const isHot = currentTemp !== null && currentTemp >= 28;
  const isCool = currentTemp !== null && currentTemp <= 12;
  const hasWeather = weather !== null;
  const isContainer = constraints.spaceType === 'rooftop' || constraints.spaceType === 'balcony';
  const lowWaterPref = constraints.watering === 'low';

  if (hasWeather && rain7 > 20) {
    return [
      {
        week: 'Week 1 (Days 1-7)',
        focus: 'Rain-assisted seating & drainage check',
        frequency: isContainer
          ? 'Reduced: 1-2 spot-checks (pause if media stays moist)'
          : 'Reduced: Initial planting soak only',
        volumeGuidance: isContainer
          ? 'Check overflow scuppers and drip saucers; skip irrigation if top 30 mm is damp.'
          : '2-3 L/unit only if root balls arrive dry; allow forecast rain to settle soil.',
        rainfallNote: `Significant rain forecast (${rain7.toFixed(1)} mm > 20 mm threshold) — manual Week 1 watering reduced.`,
      },
      {
        week: 'Week 2 (Days 8-14)',
        focus: 'Post-rain moisture monitoring',
        frequency: isContainer ? '2x/week moisture check' : '1x/week deep check',
        volumeGuidance: isContainer
          ? 'Irrigate lightly only when top 30 mm of media dries.'
          : 'Supplement only if top 75 mm of soil is dry between storms.',
        rainfallNote: 'Re-check Open-Meteo 7-day precipitation before increasing schedule.',
      },
      {
        week: 'Week 3 (Days 15-21)',
        focus: 'Lateral root expansion',
        frequency: lowWaterPref ? '1x/week' : isContainer ? '2-3x/week' : '1-2x/week',
        volumeGuidance: isContainer ? '1.5-2.5 L per container, early morning.' : '8-12 L per shrub/vine; 20-25 L per tree.',
        rainfallNote: 'Skip an irrigation cycle following any single storm >= 10 mm.',
      },
      {
        week: 'Week 4 (Days 22-30)',
        focus: 'Hardening & maintenance taper',
        frequency: lowWaterPref ? 'Every 7-10 days' : isContainer ? '2x/week' : '1x/week',
        volumeGuidance: isContainer ? 'Deep saturate until 10% drains from base holes.' : 'Slow drip at canopy dripline.',
        rainfallNote: 'Inspect mulch ring and clear rooftop/median drains.',
      },
    ];
  }

  if (hasWeather && rain7 >= 10) {
    return [
      {
        week: 'Week 1 (Days 1-7)',
        focus: 'Root-ball establishment',
        frequency: isHot ? 'Every other day' : isContainer ? '3x/week' : '2x/week',
        volumeGuidance: isContainer ? '1.5-2.5 L per planter at sunrise.' : '6-10 L per shrub/vine; 18-24 L per tree.',
        rainfallNote: `Moderate rain forecast (${rain7.toFixed(1)} mm in next 7 days) offsets roughly one manual watering cycle.`,
      },
      {
        week: 'Week 2 (Days 8-14)',
        focus: 'Root-to-soil contact',
        frequency: isContainer ? '2-3x/week' : '2x/week',
        volumeGuidance: isContainer ? 'Check moisture at 40 mm depth; avoid standing water.' : 'Deep soak around outer edge of root ball.',
        rainfallNote: 'Pause one session if >= 8 mm falls within 24 hours.',
      },
      {
        week: 'Week 3 (Days 15-21)',
        focus: 'Transpiration balance',
        frequency: lowWaterPref ? '1-2x/week' : isContainer ? '2-3x/week' : '1-2x/week',
        volumeGuidance: isContainer ? '2.0 L per container, morning application.' : '8-12 L per shrub/vine; 20-28 L per tree.',
        rainfallNote: isCool ? 'Cooler air slows evaporation; verify dryness before watering.' : 'Early morning application limits loss.',
      },
      {
        week: 'Week 4 (Days 22-30)',
        focus: 'Drip taper',
        frequency: lowWaterPref ? '1x/week' : isContainer ? '2x/week' : '1x/week',
        volumeGuidance: 'Stretch intervals by 24 hours to drive deeper root anchoring.',
        rainfallNote: 'Check drip emitters and mulch coverage across zone.',
      },
    ];
  }

  const dryNote = hasWeather
    ? `Low rain forecast (${rain7.toFixed(1)} mm in next 7 days)${isHot ? ` with warm air (${currentTemp!.toFixed(1)}°C)` : ''}. Maintain full establishment watering schedule.`
    : 'Connect live Open-Meteo data to calibrate rainfall adjustments automatically.';

  return [
    {
      week: 'Week 1 (Days 1-7)',
      focus: 'Critical transplant hydration',
      frequency: isContainer ? (isHot ? 'Daily (early morning)' : '4-5x/week') : isHot ? 'Every other day' : '3x/week',
      volumeGuidance: isContainer
        ? '2.0-3.0 L per planter until slight base drainage.'
        : '8-12 L per shrub/vine; 25-30 L per tree applied slowly.',
      rainfallNote: dryNote,
    },
    {
      week: 'Week 2 (Days 8-14)',
      focus: 'Prevent transplant wilt',
      frequency: isContainer ? (isHot ? '5-6x/week' : '3-4x/week') : '2-3x/week',
      volumeGuidance: isContainer
        ? 'Water substrate only; avoid wetting foliage in direct midday sun.'
        : 'Slow-soak outer root-ball perimeter; refresh displaced mulch.',
      rainfallNote: 'Check substrate moisture at 50 mm depth before each session.',
    },
    {
      week: 'Week 3 (Days 15-21)',
      focus: 'Deep root encouragement',
      frequency: lowWaterPref ? (isContainer ? '3x/week' : '2x/week') : isContainer ? '4x/week' : '2x/week',
      volumeGuidance: isContainer ? '2.0-2.5 L per container, morning saturation.' : '10-14 L per shrub/vine; 25-35 L per tree.',
      rainfallNote: 'Skip one cycle only if rainfall delivers >= 10 mm.',
    },
    {
      week: 'Week 4 (Days 22-30)',
      focus: 'Establishment stabilization',
      frequency: lowWaterPref ? (isContainer ? '2x/week' : '1x/week') : isContainer ? '3x/week' : '1-2x/week',
      volumeGuidance: 'Transition to longer, deeper cycles to reduce shallow-root dependency.',
      rainfallNote: 'Audit surviving units on Day 30 and replace any stressed specimens.',
    },
  ];
}

export function buildSurvivalPlan(
  siteName: string,
  centroid: LatLngPoint,
  areaM2: number,
  constraints: SiteConstraints,
  weather: WeatherData | null,
  plants: RecommendedPlant[],
  simulation: SimulationResult | null
): SurvivalPlanData {
  return {
    siteName,
    centroid,
    areaM2,
    constraints,
    generatedAtIso: new Date().toISOString(),
    weather,
    plants,
    simulation,
    soilPrepGuidelines: buildSoilPrepGuidelines(constraints),
    structuralNotes: buildStructuralNotes(constraints),
    spacingGuidelines: plants.map((p) => ({
      commonName: p.commonName,
      scientificName: p.scientificName,
      category: p.category,
      units: p.recommendedUnits,
      spacingM: p.spacingM,
      canopySpreadM: p.canopySpreadM,
      rootSafe: p.rootSafe,
      verificationBadge: p.verificationBadge,
    })),
    wateringSchedule: buildWateringSchedule(constraints, weather),
    checklistItems: [
      'Confirm site access, utility/membrane clearances, and water source reach.',
      'Procure regionally grown stock matched to verified scientific names.',
      'Pre-hydrate root balls 15-20 minutes before transplanting.',
      'Set plants strictly at root-flare grade and apply mulch ring or mineral top-dress.',
      'Verify Day 1 drainage, wind anchoring, and baseline site photos.',
      'Inspect leaf turgor and substrate moisture on Days 3, 7, 14, 21, and 30.',
    ],
  };
}

export function formatSurvivalPlanMarkdown(plan: SurvivalPlanData): string {
  const safeSiteName = sanitizeMarkdownCell(plan.siteName, 140) || 'Custom Planting Zone';
  const lines: string[] = [
    `# CanopyCool — 30-Day Planting & Survival Plan`,
    ``,
    `**Site:** ${safeSiteName}`,
    `**Coordinates:** ${formatCoordinates(plan.centroid.lat, plan.centroid.lng)}`,
    `**Planting Zone Area:** ${formatCompactNumber(plan.areaM2, 1)} m²`,
    `**Constraints:** Space=${plan.constraints.spaceType} | Sun=${plan.constraints.sunExposure} | Watering=${plan.constraints.watering}`,
    `**Generated:** ${new Date(plan.generatedAtIso).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    ``,
  ];

  if (plan.weather) {
    lines.push(
      `## Live Weather Snapshot (Open-Meteo)`,
      `- Current Temperature: ${plan.weather.currentTempC.toFixed(1)} °C`,
      `- Relative Humidity: ${plan.weather.relativeHumidityPct}% | Wind: ${plan.weather.windSpeedKmh.toFixed(1)} km/h`,
      `- 7-Day Precipitation Forecast: ${plan.weather.sevenDayRainMm.toFixed(1)} mm`,
      `- Peak Week Temperature: ${plan.weather.peakWeekTempC.toFixed(1)} °C`,
      ``
    );
  }

  if (plan.simulation) {
    lines.push(
      `## Projected Impact (Year ${plan.simulation.selectedYear} Maturity)`,
      `- Estimated Surface Cooling: -${plan.simulation.surfaceCoolingC.toFixed(1)} °C (Air: -${plan.simulation.airCoolingC.toFixed(1)} °C)`,
      `- Stormwater Retained: ${formatCompactNumber(plan.simulation.stormwaterLitersYr)} L/yr`,
      `- Estimated Carbon Uptake: ${plan.simulation.carbonKgYr.toFixed(1)} kg CO2/yr`,
      `- Effective Canopy Coverage: ${plan.simulation.canopyCoveragePct.toFixed(1)}%`,
      ``
    );
  }

  lines.push(
    `## Species Bill of Materials & Spacing`,
    `| Common Name | Scientific Name | Category | Match Status | Units | Spacing | Canopy Spread | Root-Safe |`,
    `| --- | --- | --- | --- | ---: | ---: | ---: | --- |`
  );

  for (const sp of plan.spacingGuidelines) {
    lines.push(
      `| ${sanitizeMarkdownCell(sp.commonName)} | *${sanitizeMarkdownCell(sp.scientificName)}* | ${sp.category} | ${sanitizeMarkdownCell(sp.verificationBadge)} | ${sp.units} | ${sp.spacingM.toFixed(1)} m | ${sp.canopySpreadM.toFixed(1)} m | ${sp.rootSafe ? 'Yes' : 'No (Ground only)'} |`
    );
  }

  lines.push(``, `## Structural & Safety Notes`);
  for (const note of plan.structuralNotes) lines.push(`- ${note}`);

  lines.push(``, `## Soil & Substrate Preparation`);
  for (const step of plan.soilPrepGuidelines) lines.push(`- ${step}`);

  lines.push(``, `## Week 1-4 Watering Schedule (Weather-Adjusted)`);
  for (const wk of plan.wateringSchedule) {
    lines.push(
      `### ${wk.week} — ${wk.focus}`,
      `- **Frequency:** ${wk.frequency}`,
      `- **Volume:** ${wk.volumeGuidance}`,
      `- **Forecast Adjustment:** ${wk.rainfallNote}`,
      ``
    );
  }

  lines.push(`## 30-Day Field Verification Checklist`);
  for (const item of plan.checklistItems) lines.push(`- [ ] ${item}`);

  lines.push(
    ``,
    `---`,
    `Generated by CanopyCool Urban Micro-Climate Simulator.`,
    `Attributions: Open-Meteo (CC BY 4.0), GBIF Occurrence API, OpenStreetMap / Nominatim, U.S. EPA Urban Heat Island Compendium, i-Tree / CITYgreen.`
  );

  return lines.join('\n');
}

export function formatSurvivalPlanText(plan: SurvivalPlanData): string {
  return formatSurvivalPlanMarkdown(plan)
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\| ---.*/g, '');
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'text/markdown'
): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
