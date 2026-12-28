import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertTriangle, Check, Layers, Pentagon, Trash2, X } from 'lucide-react';
import type { LatLngPoint, SimulationResult } from '../types';
import { formatCompactNumber, formatCoordinates } from '../utils/simulationEngine';

interface MapWorkspaceProps {
  center: LatLngPoint;
  zoom: number;
  viewTrigger: number;
  polygon: LatLngPoint[];
  onPolygonChange: (points: LatLngPoint[]) => void;
  areaM2: number;
  plantCapacity: number;
  maturityYear: number;
  onMaturityYearChange: (year: number) => void;
  simulation: SimulationResult | null;
  validationError?: string | null;
  onDismissValidationError?: () => void;
}

type BasemapMode = 'satellite' | 'street';

const ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const OSM_STREET_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

// Dynamic shading ramp: warm amber (#EA580C) at Year 1 -> cool sky/botanical teal (#0369A1 / #15803D) at Year 5
const THERMAL_COLORS: Record<number, { fill: string; stroke: string; opacity: number }> = {
  1: { fill: '#EA580C', stroke: '#C2410C', opacity: 0.34 },
  2: { fill: '#D97706', stroke: '#B45309', opacity: 0.34 },
  3: { fill: '#0284C7', stroke: '#0369A1', opacity: 0.36 },
  4: { fill: '#0369A1', stroke: '#075985', opacity: 0.40 },
  5: { fill: '#15803D', stroke: '#0369A1', opacity: 0.44 },
};

export const MapWorkspace: React.FC<MapWorkspaceProps> = ({
  center,
  zoom,
  viewTrigger,
  polygon,
  onPolygonChange,
  areaM2,
  plantCapacity,
  maturityYear,
  onMaturityYearChange,
  simulation,
  validationError,
  onDismissValidationError,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const polygonLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapMode>('satellite');
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftPoints, setDraftPoints] = useState<LatLngPoint[]>([]);
  const [cursorCoords, setCursorCoords] = useState<LatLngPoint>(center);
  const [showThermalOverlay, setShowThermalOverlay] = useState(true);

  const isDrawingRef = useRef(isDrawing);
  const draftPointsRef = useRef(draftPoints);
  isDrawingRef.current = isDrawing;
  draftPointsRef.current = draftPoints;

  const onPolygonChangeRef = useRef(onPolygonChange);
  onPolygonChangeRef.current = onPolygonChange;

  const finishDrawing = () => {
    const pts = draftPointsRef.current;
    if (pts.length >= 3) {
      onPolygonChangeRef.current(pts);
    }
    setDraftPoints([]);
    setIsDrawing(false);
  };

  const cancelDrawing = () => {
    setDraftPoints([]);
    setIsDrawing(false);
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      doubleClickZoom: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const satelliteLayer = L.tileLayer(ESRI_SATELLITE_URL, {
      maxZoom: 20,
      attribution: 'Tiles &copy; Esri World Imagery',
    }).addTo(map);

    tileLayerRef.current = satelliteLayer;
    polygonLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      const pt = { lat: e.latlng.lat, lng: e.latlng.lng };
      setCursorCoords(pt);

      if (isDrawingRef.current && draftLayerRef.current) {
        const pts = draftPointsRef.current;
        if (pts.length > 0) {
          draftLayerRef.current
            .getLayers()
            .filter((layer) => (layer as L.Layer & { options?: { id?: string } }).options?.id === 'rubber-band')
            .forEach((l) => draftLayerRef.current?.removeLayer(l));

          const last = pts[pts.length - 1];
          const preview = L.polyline(
            [
              [last.lat, last.lng],
              [pt.lat, pt.lng],
            ],
            {
              color: '#14532D',
              weight: 2,
              dashArray: '5, 5',
              opacity: 0.85,
              interactive: false,
            }
          ) as L.Polyline & { options: { id?: string } };
          preview.options.id = 'rubber-band';
          preview.addTo(draftLayerRef.current);
        }
      }
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!isDrawingRef.current) return;
      const nextPt = { lat: e.latlng.lat, lng: e.latlng.lng };
      const current = draftPointsRef.current;

      if (current.length >= 3) {
        const firstPx = map.latLngToContainerPoint([current[0].lat, current[0].lng]);
        const clickPx = map.latLngToContainerPoint([nextPt.lat, nextPt.lng]);
        if (firstPx.distanceTo(clickPx) <= 14) {
          onPolygonChangeRef.current(current);
          setDraftPoints([]);
          setIsDrawing(false);
          return;
        }
      }

      setDraftPoints((prev) => [...prev, nextPt]);
    });

    map.on('dblclick', () => {
      if (!isDrawingRef.current) return;
      const pts = draftPointsRef.current;
      if (pts.length >= 3) {
        onPolygonChangeRef.current(pts);
        setDraftPoints([]);
        setIsDrawing(false);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      polygonLayerRef.current = null;
      draftLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly map when preset or search triggers navigation
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], zoom, { animate: true, duration: 0.6 });
    setCursorCoords(center);
  }, [center.lat, center.lng, zoom, viewTrigger]);

  // Switch basemap tiles cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const layer =
      basemap === 'satellite'
        ? L.tileLayer(ESRI_SATELLITE_URL, {
            maxZoom: 20,
            attribution: 'Tiles &copy; Esri World Imagery',
          })
        : L.tileLayer(OSM_STREET_URL, {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap contributors',
          });

    layer.addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
  }, [basemap]);

  // Toggle crosshair cursor class while drawing
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    if (isDrawing) {
      container.classList.add('leaflet-drawing');
    } else {
      container.classList.remove('leaflet-drawing');
    }
  }, [isDrawing]);

  // Keyboard shortcuts for drawing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawingRef.current) {
        cancelDrawing();
      } else if (e.key === 'Enter' && isDrawingRef.current && draftPointsRef.current.length >= 3) {
        finishDrawing();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Render active draft vertices and outline
  useEffect(() => {
    const group = draftLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (draftPoints.length === 0) return;

    const latlngs = draftPoints.map((p) => [p.lat, p.lng] as [number, number]);

    if (draftPoints.length >= 3) {
      L.polygon(latlngs, {
        color: '#14532D',
        weight: 2,
        dashArray: '4, 4',
        fillColor: '#14532D',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(group);
    } else if (draftPoints.length >= 2) {
      L.polyline(latlngs, {
        color: '#14532D',
        weight: 2,
        dashArray: '4, 4',
        interactive: false,
      }).addTo(group);
    }

    draftPoints.forEach((pt, index) => {
      const isFirst = index === 0 && draftPoints.length >= 3;
      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: isFirst ? 7 : 5,
        color: '#FFFFFF',
        weight: 2,
        fillColor: isFirst ? '#0369A1' : '#14532D',
        fillOpacity: 1,
      });
      if (isFirst) {
        marker.bindTooltip('Click to close zone', { direction: 'top', offset: [0, -6] });
        marker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          finishDrawing();
        });
      }
      marker.addTo(group);
    });
  }, [draftPoints]);

  // Render finalized polygon + maturity-driven thermal cooling overlay
  useEffect(() => {
    const group = polygonLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (polygon.length < 3) return;

    const latlngs = polygon.map((p) => [p.lat, p.lng] as [number, number]);
    const ramp = THERMAL_COLORS[maturityYear] ?? THERMAL_COLORS[5];

    if (showThermalOverlay) {
      const haloColor = maturityYear <= 2 ? '#EA580C' : maturityYear >= 5 ? '#15803D' : '#0369A1';
      L.polygon(latlngs, {
        color: haloColor,
        weight: 6 + maturityYear * 3.5,
        opacity: 0.1 + maturityYear * 0.035,
        fill: false,
        lineJoin: 'round',
        interactive: false,
      }).addTo(group);

      L.polygon(latlngs, {
        color: ramp.stroke,
        weight: 2.5,
        fillColor: ramp.fill,
        fillOpacity: ramp.opacity,
      })
        .bindTooltip(
          simulation
            ? `Year ${maturityYear}: -${simulation.surfaceCoolingC.toFixed(1)} °C surface delta`
            : `Planting Zone (Year ${maturityYear})`,
          { sticky: true, direction: 'top' }
        )
        .addTo(group);
    } else {
      L.polygon(latlngs, {
        color: '#14532D',
        weight: 2.5,
        fillColor: '#14532D',
        fillOpacity: 0.16,
      }).addTo(group);
    }

    polygon.forEach((pt) => {
      L.circleMarker([pt.lat, pt.lng], {
        radius: 4,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: showThermalOverlay ? ramp.stroke : '#14532D',
        fillOpacity: 1,
        interactive: false,
      }).addTo(group);
    });
  }, [polygon, showThermalOverlay, maturityYear, simulation]);

  const handleToggleDraw = () => {
    if (isDrawing) {
      cancelDrawing();
    } else {
      setDraftPoints([]);
      setIsDrawing(true);
    }
  };

  const handleClearZone = () => {
    setDraftPoints([]);
    setIsDrawing(false);
    onPolygonChange([]);
  };

  const hasZone = polygon.length >= 3;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-200">
      <div ref={containerRef} className="h-full w-full" aria-label="Interactive GIS map canvas" />

      {/* Top-Left Floating Toolbar */}
      <div className="no-print absolute top-3 left-3 z-[400] flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={handleToggleDraw}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
            isDrawing
              ? 'bg-[#14532D] text-white'
              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Pentagon className="h-4 w-4" aria-hidden="true" />
          <span>{isDrawing ? 'Drawing...' : 'Draw Planting Zone'}</span>
        </button>

        <div className="h-5 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={handleClearZone}
          disabled={!hasZone && draftPoints.length === 0}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
            hasZone || draftPoints.length > 0
              ? 'text-slate-700 hover:bg-slate-100 hover:text-[#C2410C]'
              : 'cursor-not-allowed text-slate-400'
          }`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Clear Zone</span>
        </button>

        <div className="h-5 w-px bg-slate-200" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setBasemap((prev) => (prev === 'satellite' ? 'street' : 'satellite'))}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <Layers className="h-4 w-4" aria-hidden="true" />
          <span>{basemap === 'satellite' ? 'Satellite' : 'Street'}</span>
        </button>
      </div>

      {/* Top-Center Instruction Banner */}
      {validationError ? (
        <div
          role="alert"
          className="no-print absolute top-16 left-1/2 z-[400] flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 shadow-sm"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{validationError}</span>
          {onDismissValidationError && (
            <button
              type="button"
              onClick={onDismissValidationError}
              aria-label="Dismiss zone warning"
              className="ml-1 rounded p-0.5 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : isDrawing ? (
        <div className="no-print absolute top-16 left-1/2 z-[400] flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[#BBF7D0] bg-white px-3 py-1.5 text-xs text-slate-800 shadow-sm">
          <span className="font-medium">
            {draftPoints.length < 3
              ? `Click map to add vertices (${draftPoints.length}/3 min)`
              : `${draftPoints.length} vertices placed — click first point or Finish`}
          </span>
          {draftPoints.length >= 3 && (
            <button
              type="button"
              onClick={finishDrawing}
              className="inline-flex h-6 items-center gap-1 rounded bg-[#14532D] px-2 text-[11px] font-medium text-white hover:bg-[#166534]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Finish
            </button>
          )}
          <button
            type="button"
            onClick={cancelDrawing}
            className="inline-flex h-6 items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Cancel
          </button>
        </div>
      ) : !hasZone ? (
        <div className="no-print pointer-events-none absolute top-16 left-1/2 z-[400] max-w-[92%] -translate-x-1/2 rounded-lg border border-slate-200 bg-white/95 px-3.5 py-2 text-center text-xs font-medium text-slate-700 shadow-sm">
          Click &lsquo;Draw Planting Zone&rsquo; or select a Demo Preset above to begin simulation.
        </div>
      ) : null}

      {/* Bottom-Left Floating Telemetry Pill */}
      <div className="no-print absolute bottom-3 left-3 z-[400] flex max-w-[calc(100%-24px)] flex-wrap items-center gap-x-2.5 gap-y-1 rounded-md border border-slate-200 bg-white/95 px-2.5 py-1.5 font-mono text-[10px] text-slate-700 shadow-sm sm:max-w-none sm:gap-x-3 sm:px-3 sm:text-[11px] tabular-nums">
        <span>{formatCoordinates(cursorCoords.lat, cursorCoords.lng, 4)}</span>
        <span className="text-slate-300">|</span>
        <span>
          Area:{' '}
          <strong className="font-semibold text-slate-900">
            {hasZone ? `${formatCompactNumber(areaM2, 1)} m²` : '0.0 m²'}
          </strong>
        </span>
        <span className="text-slate-300">|</span>
        <span>
          Capacity:{' '}
          <strong className="font-semibold text-[#14532D]">
            {hasZone ? `${plantCapacity} units` : '—'}
          </strong>
        </span>
      </div>

      {/* Bottom-Right Thermal Overlay Control (positioned cleanly above telemetry pill on narrow viewports) */}
      <div className="no-print absolute right-3 bottom-16 z-[400] w-[210px] rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm sm:bottom-7 sm:w-[232px] sm:p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="thermal-overlay-toggle"
            className="cursor-pointer text-[11px] font-semibold text-slate-800"
          >
            Thermal Cooling Overlay
          </label>
          <button
            id="thermal-overlay-toggle"
            type="button"
            role="switch"
            aria-checked={showThermalOverlay}
            onClick={() => setShowThermalOverlay((prev) => !prev)}
            className={`relative inline-flex h-4.5 w-8 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              showThermalOverlay
                ? 'border-[#0369A1] bg-[#0369A1]'
                : 'border-slate-300 bg-slate-200'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                showThermalOverlay ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="mt-2.5">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-slate-600">Canopy Maturity</span>
            <span className="font-mono font-semibold text-[#14532D] tabular-nums">
              Year {maturityYear}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={maturityYear}
            aria-label="Canopy maturity year"
            onChange={(e) => onMaturityYearChange(Number(e.target.value))}
            className="canopy-slider w-full"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
            <span>Yr 1</span>
            <span>Yr 2</span>
            <span>Yr 3</span>
            <span>Yr 4</span>
            <span>Yr 5</span>
          </div>
        </div>

        {showThermalOverlay && (
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-[#EA580C]" />
              Yr 1 Heat
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-[#0369A1]" />
              Cooling
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-[#15803D]" />
              Yr 5 Shade
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
