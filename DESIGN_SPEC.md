# CanopyCool — Official UI/UX Design Specification (`DESIGN_SPEC.md`)

## 1. Visual Identity & Aesthetic Direction
* **Design Philosophy:** Precision GIS & Civic-Tech Observatory. Clean, authoritative, high-information-density, and calm.
* **Entry Experience:** Open **directly into the working interactive application** (no generic marketing landing page or oversized hero banner blocking the tool).
* **Strict Anti-Vibe-Code Rules (DO NOT VIOLATE):**
  * **NO** neon colors, glowing borders, purple/cyan AI gradients, or dark-mode cyber aesthetics.
  * **NO** emojis in navigation, headings, buttons, or KPI cards (use crisp `lucide-react` 16px–18px stroke icons only).
  * **NO** heavy blurred drop shadows (`shadow-2xl`) or glassmorphism blobs. Use crisp `1px solid` borders and subtle elevation (`shadow-xs` / `shadow-sm`).
  * **NO** placeholder or hardcoded fake climate numbers. Every metric must display a loading skeleton until live Open-Meteo/GBIF data resolves.

---

## 2. Design System Tokens

### Color Palette (High-Contrast Daylight Mode)
* **App Canvas:** `#F8FAFC` (Slate 50)
* **Surface / Cards:** `#FFFFFF` (Pure White)
* **Subtle Surface (Inputs / Segmented Controls):** `#F1F5F9` (Slate 100)
* **Borders:** `#E2E8F0` (Slate 200) — primary divider; `#CBD5E1` (Slate 300) — hover/active border
* **Text Primary:** `#0F172A` (Slate 900) — headings, primary numbers
* **Text Secondary:** `#475569` (Slate 600) — labels, descriptions
* **Text Muted:** `#64748B` (Slate 500) — units, citations, timestamps
* **Brand Primary (Botanical Forest):** `#14532D` (Green 900) — primary buttons, active states; Hover: `#166534`
* **Brand Subtle Tint:** `#F0FDF4` (Green 50) with `#BBF7D0` border — verified native badges
* **Semantic Thermal / Heat Accent:** `#C2410C` (Orange 700) — urban heat island / peak temp alerts
* **Semantic Cooling / Stormwater Accent:** `#0369A1` (Sky 700) — cooling delta & stormwater retention

### Typography
* **UI & Headings:** `Inter`, system-ui, sans-serif.
  * App Title: `15px`, `font-semibold`, `tracking-tight`
  * Section Headers: `12px`, `font-semibold`, `uppercase`, `tracking-wider`, `#475569`
  * Body / Labels: `13px`–`14px`, `font-normal`
* **Data, Coordinates & Metrics:** `JetBrains Mono` (or `IBM Plex Mono`), monospace, with `font-variant-numeric: tabular-nums` enforced on all KPIs, temperatures, areas (m²), and chart axes so numbers never jitter when sliders move.

### Spacing & Radius
* **Base Grid:** `4px` increments. Card padding: `16px` (`p-4`). Section gap: `16px` (`gap-4`).
* **Border Radius:** `8px` (`rounded-lg`) for cards and modals; `6px` (`rounded-md`) for buttons, inputs, and segmented controls; `4px` (`rounded`) for status badges.

---

## 3. Layout Architecture (Desktop-First Split Command Center)

* **Viewport:** `100vh` locked layout on desktop (`lg:h-screen lg:overflow-hidden`); stacks vertically on mobile (`< 1024px`) with a `55vh` map on top.
* **Top Navigation Bar (`height: 56px`, `bg-white`, `border-b border-slate-200`):**
  * **Left:** Minimal geometric leaf/grid SVG mark + `CanopyCool` wordmark + subtle version/scope badge (`Urban Micro-Climate Simulator`).
  * **Center:** Location Search Bar (Nominatim/OpenStreetMap geocoder input, `320px` wide) + **3 Instant Demo Preset Pills** (`School Courtyard`, `Urban Rooftop`, `Street Median`) so judges can trigger a full simulation in one click.
  * **Right:** Ghost button `[BookOpen icon] Methodology & Citations` (opens the transparency modal) + Primary button `[Download icon] Export Plan`.

* **Main Workspace (2-Column Split below Top Bar):**
  * **Left Pane (`60%` width) — Interactive GIS Map Canvas:**
    * Full-bleed Leaflet map with Esri World Imagery (Satellite) as default and OpenStreetMap (Street) toggle.
    * **Top-Left Floating Toolbar (`bg-white border border-slate-200 rounded-lg shadow-sm`):**
      * `[Pentagon icon] Draw Planting Zone` (primary active toggle)
      * `[Trash2 icon] Clear Zone`
      * `[Layers icon] Satellite / Street`
    * **Bottom-Left Floating Telemetry Pill (`bg-white/95 border border-slate-200 rounded-md px-3 py-1.5 font-mono text-xs`):**
      * Displays live `Lat / Lng`, `Drawn Area: XXX.X m²`, and `Estimated Plant Capacity: N units`.
    * **Bottom-Right Thermal Overlay Control:**
      * Compact card with a toggle (`Thermal Cooling Overlay`) and a 1–5 Year Maturity Slider (`Year 1` to `Year 5`) that adjusts the polygon's cooling visual tint on the map in real time.

  * **Right Pane (`40%` width, `min-w-[420px]`, `bg-slate-50`, `border-l border-slate-200`, independently scrollable):**
    * Contains 4 cleanly separated white cards (`bg-white border border-slate-200 rounded-lg p-4`):
      1. Live Site Climate Strip (`Open-Meteo`)
      2. Site Constraints (Segmented Controls)
      3. Verified Impact Simulation (KPIs + Recharts AreaChart)
      4. Climate-Matched Native Species (GBIF Verified / Climate-Zone Match)

---

## 4. Modal Specifications

### A. Methodology & Citations Modal ("How It's Calculated")
* Cooling Model: U.S. EPA Urban Heat Island Compendium (shaded surface reduction 11–25°C; mature grove air cooling 2–5°C).
* Stormwater Model: i-Tree / CITYgreen benchmark (~856 L / 226 gal per mature urban tree annually).
* Live Weather: Open-Meteo API (CC BY 4.0).
* Biodiversity Verification: GBIF Occurrence API.
* Geocoding & Map Data: OpenStreetMap / Nominatim.

### B. 30-Day Survival Plan Modal
* Printable (`window.print()` CSS support) and downloadable as `.md` or `.txt`.
* Lists spacing guidelines, soil prep, and a Week 1–4 watering schedule dynamically adjusted using the live Open-Meteo 7-day precipitation forecast.

---

## 5. UI States & Micro-Interactions
* **Empty State:** Top-center instruction banner on map; dimmed KPI cards with `—` dashes on right panel.
* **Loading State:** Neutral slate `animate-pulse` skeletons (`bg-slate-200`).
* **Error State:** Non-intrusive inline amber alert banner with `Retry` button—never crash the map or blank the screen.
