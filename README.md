# CanopyCool — Urban Micro-Climate & Native Planting Simulator

![CanopyCool — Urban Micro-Climate & Native Planting Simulator](./docs/images/01-cover.png)

- **Live Demo:** [https://canopycool-three.vercel.app](https://canopycool-three.vercel.app)
- **GitHub Repository:** [https://github.com/Safin313-REBORN/CanopyCool](https://github.com/Safin313-REBORN/CanopyCool)
- **Demo Video (2:40, 1080p60):** [Watch / Download MP4 (GitHub Release)](https://github.com/Safin313-REBORN/CanopyCool/releases/download/v1.0.0-demo/canopycool-demo-final.mp4) · [Release Page & Captions](https://github.com/Safin313-REBORN/CanopyCool/releases/tag/v1.0.0-demo)
- **Pitch Deck (.pptx):** [View in Repo (`docs/CanopyCool-Pitch-Deck.pptx`)](./docs/CanopyCool-Pitch-Deck.pptx) · [Direct Download (GitHub Release)](https://github.com/Safin313-REBORN/CanopyCool/releases/download/v1.0.0-demo/CanopyCool-Pitch-Deck.pptx)

Built for **CrackleHacks 2026**, CanopyCool is a precision GIS & civic-tech observatory that lets urban planners, schools, and residents draw any planting zone, fetch live local weather and plant biodiversity records, and simulate 1–5 year cooling, stormwater, and carbon impact with zero fake data.

Follows [DESIGN_SPEC.md](./DESIGN_SPEC.md) strictly: daylight high-contrast palette, `Inter` + `JetBrains Mono` tabular numerals, `lucide-react` stroke icons only, zero landing-page clutter, and zero fabricated climate metrics.

---

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Run unit tests:

```bash
npm test
```

---

## Architecture Overview

```text
src/
├── components/
│   ├── TopBar.tsx              # Brand mark, Nominatim search, 3 Demo Presets, Export & Methodology
│   ├── MapWorkspace.tsx        # Leaflet map (Esri Satellite / OSM Street), polygon draw, thermal overlay
│   ├── ClimateStrip.tsx        # Live Open-Meteo current temp, humidity, wind, 7-day rain, peak temp
│   ├── ConstraintControls.tsx  # Space / Sun / Water segmented controls + structural safety notice
│   ├── ImpactDashboard.tsx     # EPA / i-Tree KPI cards & Recharts 1-5 year AreaChart
│   ├── SpeciesList.tsx         # GBIF-verified / Climate-Zone Match cards + 30-day plan CTA
│   ├── MethodologyModal.tsx    # Exact formulas, maturity curve & data-source attributions
│   └── SurvivalPlanModal.tsx   # Weather-calibrated Week 1-4 schedule, Print & Download .md/.txt
├── data/
│   ├── demoPresets.ts          # School Courtyard (~350 m²), Urban Rooftop (~120 m²), Street Median (~90 m²)
│   └── verifiedPlants.ts       # Curated botanical trait lookup table (canopy spread, root safety, sun/water)
├── services/
│   ├── openMeteo.ts            # Live weather & 7-day forecast fetcher (no API key)
│   ├── gbif.ts                 # Live regional Plantae occurrence verifier (±0.25° bbox, limit=100)
│   └── nominatim.ts            # OpenStreetMap geocoder
├── utils/
│   ├── simulationEngine.ts     # Pure @turf/area, @turf/centroid, EPA & i-Tree 1-5 yr math
│   └── survivalPlan.ts         # Dynamic precipitation-adjusted 30-day plan generator
└── types/index.ts              # Shared TypeScript interfaces
```

---

## Environmental Formulas

- **Geodesic Area & Capacity:** `@turf/area` (WGS84 m²) and `@turf/centroid`; usable planting area = `0.75 × areaM2`, unit capacity = `floor(usableArea / (π × r²))` (min 1 when area ≥ 2 m²).
- **Maturity Growth Factor `m(year)`:** `[0.25, 0.45, 0.65, 0.85, 1.0]` for Years 1–5.
- **Cooling Delta:**
  - `surfaceCoolingC = min(15.0, 11.0 × canopyCoverageRatio × m(year))`
  - `airCoolingC = min(3.5, 2.0 × canopyCoverageRatio × m(year))`
- **Stormwater Retained (L/yr):** `856` (tree), `250` (shrub), `150` (vine) × `plantCount × m(year)`.
- **Carbon Uptake (kg CO₂/yr):** `21` (tree), `6` (shrub), `3` (vine) × `plantCount × m(year)`.
- **Structural Safety Rule:** Selecting `Rooftop` or `Balcony` strictly excludes all species with `rootSafe: false`.
- **Honest Verification Badges:** Species observed inside the live GBIF `±0.25°` bounding box receive `GBIF Regional Match`. When fewer than 3 regional GBIF matches exist, remaining slots are filtered by the live Open-Meteo temperature band and explicitly labeled `Climate-Zone Match`.

---

## Presentation Slides & Visual Overview

| Overview | Architecture & Data Flow |
| --- | --- |
| ![Overview](./docs/images/02-overview.png) | ![Architecture](./docs/images/03-architecture.png) |

| Verified Live Simulations | Transparent Methodology |
| --- | --- |
| ![Live Simulations](./docs/images/04-live-simulations.png) | ![Methodology](./docs/images/05-methodology.png) |

![Build & Security Scorecard](./docs/images/06-scorecard.png)

---

## Data Sources & Attribution

- **Weather & 7-Day Forecast:** [Open-Meteo.com](https://open-meteo.com/) — licensed under **CC BY 4.0**.
- **Regional Plant Biodiversity:** [GBIF (Global Biodiversity Information Facility)](https://www.gbif.org/) Occurrence API.
- **Geocoding & Street Map Tiles:** [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors & Nominatim.
- **Satellite Imagery:** Esri World Imagery.
- **Cooling Benchmarks:** U.S. EPA *Urban Heat Island Compendium* (shaded surface drops of 11–25 °C; mature grove air cooling of 2–5 °C).
- **Stormwater & Carbon Benchmarks:** i-Tree Eco / CITYgreen urban forestry models.
- **Demo Video Music:** *"Inspiring Ambient Motivation"* by Soundrider/Dope ([Jamendo Track 1670558](https://www.jamendo.com/track/1670558)) — licensed under **CC BY 3.0**; UI/transition SFX from Pixabay (Pixabay Content License).
