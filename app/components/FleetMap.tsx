"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  Layers,
  Info,
  Crosshair,
  Maximize2,
  Minimize2,
  MapPinOff,
} from "lucide-react";
import {
  GeofenceConfig,
  MapStyleMode,
  PositionMode,
  RRU_REFERENCE_LAT,
  RRU_REFERENCE_LON,
  TelemetryReading,
  TimeRange,
  VehicleSummary,
} from "../types/telemetry";
import MapToolbar from "./MapToolbar";
import { createVehicleMarkerIcon, createVehiclePopupNode } from "./VehicleMarker";
import GeofenceLayer from "./GeofenceLayer";
import LocationHistoryLayer from "./LocationHistoryLayer";

interface FleetMapProps {
  vehicles: VehicleSummary[];
  selectedVehicle: VehicleSummary | null;
  onSelectVehicle: (unitId: string) => void;
  historyReadings: TelemetryReading[];
  mapStyle: MapStyleMode;
  onMapStyleChange: (mode: MapStyleMode) => void;
  showGeofence: boolean;
  onToggleGeofence: () => void;
  geofence: GeofenceConfig;
  onGeofenceRadiusChange: (radius: number) => void;
  showHistory: boolean;
  onToggleHistory: () => void;
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  customStart: string;
  customEnd: string;
  onCustomRangeChange: (start: string, end: string) => void;
  showInfoPanel: boolean;
  onToggleInfoPanel: () => void;
  onSelectViewDetails: () => void;
}

const STREET_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export default function FleetMap({
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  historyReadings,
  mapStyle,
  onMapStyleChange,
  showGeofence,
  onToggleGeofence,
  geofence,
  onGeofenceRadiusChange,
  showHistory,
  onToggleHistory,
  timeRange,
  onTimeRangeChange,
  customStart,
  customEnd,
  onCustomRangeChange,
  showInfoPanel,
  onToggleInfoPanel,
  onSelectViewDetails,
}: FleetMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const cellularZoneRef = useRef<L.Circle | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [jumpError, setJumpError] = useState<string | null>(null);
  const hasCenteredInitialRef = useRef(false);

  const latest = selectedVehicle?.latest || null;
  const positionMode: PositionMode = selectedVehicle?.positionMode || "UNAVAILABLE";
  const hasDisplayablePosition =
    positionMode !== "UNAVAILABLE" &&
    latest !== null &&
    latest.lat !== null &&
    latest.lon !== null;

  const targetLat = hasDisplayablePosition
    ? (latest!.lat as number)
    : RRU_REFERENCE_LAT;
  const targetLon = hasDisplayablePosition
    ? (latest!.lon as number)
    : RRU_REFERENCE_LON;

  // Initialize Leaflet Map once (never recreated on telemetry ticks)
  useEffect(() => {
    if (!containerRef.current || mapInstance) return;

    const map = L.map(containerRef.current, {
      center: [targetLat, targetLon],
      zoom: hasDisplayablePosition ? 15 : 14,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    setMapInstance(map);

    return () => {
      map.remove();
      setMapInstance(null);
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      cellularZoneRef.current = null;
      hasCenteredInitialRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap tile layer cleanly when Map / Satellite toggles
  useEffect(() => {
    if (!mapInstance) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    const url = mapStyle === "satellite" ? SATELLITE_TILE_URL : STREET_TILE_URL;
    const attribution =
      mapStyle === "satellite" ? "Esri World Imagery" : "Esri Street Map";

    tileLayerRef.current = L.tileLayer(url, {
      attribution,
      maxZoom: 19,
    }).addTo(mapInstance);
  }, [mapInstance, mapStyle]);

  // Render all active fleet markers + selected vehicle highlight & cellular region
  useEffect(() => {
    if (!mapInstance || !markersLayerRef.current) return;

    const group = markersLayerRef.current;
    group.clearLayers();

    vehicles.forEach((v) => {
      if (
        v.positionMode === "UNAVAILABLE" ||
        v.latest.lat === null ||
        v.latest.lon === null
      ) {
        return;
      }
      const isSelected = selectedVehicle?.unitId === v.unitId;
      const icon = createVehicleMarkerIcon({
        isAlert: v.isBreached,
        isOnline: v.isOnline,
        positionMode: v.positionMode,
        headingDeg: v.latest.heading_deg,
        selected: isSelected,
      });

      const popupNode = createVehiclePopupNode(
        v.latest,
        v.positionMode,
        v.isOnline,
        () => {
          onSelectVehicle(v.unitId);
          onSelectViewDetails();
        }
      );

      const marker = L.marker([v.latest.lat, v.latest.lon], {
        icon,
        zIndexOffset: isSelected ? 500 : 0,
      })
        .bindPopup(popupNode, { maxWidth: 280 })
        .on("click", () => onSelectVehicle(v.unitId));

      marker.addTo(group);
    });

    // Show approximate cellular region circle ONLY when selected unit is Cellular
    if (
      hasDisplayablePosition &&
      latest &&
      positionMode === "CELLULAR"
    ) {
      const lat = latest.lat as number;
      const lon = latest.lon as number;
      if (!cellularZoneRef.current) {
        cellularZoneRef.current = L.circle([lat, lon], {
          radius: 750,
          color: "#0284c7",
          fillColor: "#0284c7",
          fillOpacity: 0.08,
          weight: 1.5,
          dashArray: "6, 6",
        }).addTo(mapInstance);
      } else {
        cellularZoneRef.current.setLatLng([lat, lon]);
      }
    } else if (cellularZoneRef.current) {
      cellularZoneRef.current.remove();
      cellularZoneRef.current = null;
    }

    if (!hasCenteredInitialRef.current && hasDisplayablePosition && latest) {
      const displayable = vehicles.filter(
        (v) =>
          v.positionMode !== "UNAVAILABLE" &&
          v.latest.lat !== null &&
          v.latest.lon !== null
      );
      if (displayable.length > 1) {
        const bounds = L.latLngBounds(
          displayable.map((v) => [v.latest.lat as number, v.latest.lon as number])
        );
        mapInstance.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
      } else {
        mapInstance.setView(
          [latest.lat as number, latest.lon as number],
          positionMode === "CELLULAR" ? 14 : 15
        );
      }
      hasCenteredInitialRef.current = true;
    }
  }, [
    mapInstance,
    vehicles,
    selectedVehicle?.unitId,
    hasDisplayablePosition,
    latest,
    positionMode,
    onSelectVehicle,
    onSelectViewDetails,
  ]);

  // Resize Leaflet when info panel or fullscreen toggles
  useEffect(() => {
    if (!mapInstance) return;
    const id = setTimeout(() => {
      mapInstance.invalidateSize();
    }, 150);
    return () => clearTimeout(id);
  }, [mapInstance, showInfoPanel, isFullscreen]);

  const handleCenterVehicle = () => {
    if (!mapInstance || !hasDisplayablePosition || !latest) return;
    mapInstance.flyTo([latest.lat as number, latest.lon as number], 16, {
      duration: 0.7,
    });
  };

  const handleToggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const handleLocationJump = (query: string) => {
    if (!mapInstance) return;
    setJumpError(null);
    const cleaned = query.trim().toLowerCase();
    if (cleaned === "rru" || cleaned === "lavad" || cleaned === "dahegam") {
      mapInstance.flyTo([RRU_REFERENCE_LAT, RRU_REFERENCE_LON], 15, {
        duration: 0.7,
      });
      return;
    }
    const parts = query.split(",").map((p) => Number(p.trim()));
    if (
      parts.length === 2 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1]) &&
      Math.abs(parts[0]) <= 90 &&
      Math.abs(parts[1]) <= 180
    ) {
      mapInstance.flyTo([parts[0], parts[1]], 15, { duration: 0.7 });
      return;
    }
    setJumpError("Enter coordinates as 'lat, lon' or 'RRU'");
  };

  return (
    <section
      ref={wrapperRef}
      aria-label="Interactive fleet map"
      className="flex flex-col flex-1 min-w-0 min-h-[420px] bg-[#f7f7f4] relative"
    >
      <MapToolbar
        mapStyle={mapStyle}
        onMapStyleChange={onMapStyleChange}
        showGeofence={showGeofence}
        onToggleGeofence={onToggleGeofence}
        geofenceRadiusMeters={geofence.radiusMeters}
        onGeofenceRadiusChange={onGeofenceRadiusChange}
        showHistory={showHistory}
        onToggleHistory={onToggleHistory}
        timeRange={timeRange}
        onTimeRangeChange={onTimeRangeChange}
        customStart={customStart}
        customEnd={customEnd}
        onCustomRangeChange={onCustomRangeChange}
        onLocationJump={handleLocationJump}
      />

      {jumpError && (
        <div
          role="status"
          className="px-3 py-1.5 bg-[#fef3c7] border-b border-[#fde68a] text-[#92400e] text-[12px] flex items-center justify-between"
        >
          <span>{jumpError}</span>
          <button
            type="button"
            onClick={() => setJumpError(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="relative flex-1 min-h-0">
        <div ref={containerRef} className="w-full h-full min-h-[380px]" />

        <GeofenceLayer
          map={mapInstance}
          geofence={geofence}
          selected={showGeofence}
        />

        <LocationHistoryLayer
          map={mapInstance}
          readings={historyReadings}
          visible={showHistory}
          isAlert={Boolean(selectedVehicle?.isBreached)}
        />

        {/* Samsara-style Top-Right Stacked Utility Controls */}
        <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() =>
              onMapStyleChange(mapStyle === "street" ? "satellite" : "street")
            }
            aria-label={
              mapStyle === "street"
                ? "Switch to satellite imagery"
                : "Switch to street map"
            }
            title={mapStyle === "street" ? "Satellite layer" : "Street layer"}
            className="w-9 h-9 rounded-[8px] bg-[#ffffff] border border-[#cfcdc4] text-[#26251e] hover:bg-[#fafaf7] flex items-center justify-center"
          >
            <Layers className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleInfoPanel}
            aria-pressed={showInfoPanel}
            aria-label={showInfoPanel ? "Hide vehicle info panel" : "Show vehicle info panel"}
            title={showInfoPanel ? "Hide details" : "Show details"}
            className={`w-9 h-9 rounded-[8px] border flex items-center justify-center ${
              showInfoPanel
                ? "bg-[#26251e] text-[#ffffff] border-[#26251e]"
                : "bg-[#ffffff] text-[#26251e] border-[#cfcdc4] hover:bg-[#fafaf7]"
            }`}
          >
            <Info className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleCenterVehicle}
            disabled={!hasDisplayablePosition}
            aria-label="Center map on selected vehicle"
            title="Center on vehicle"
            className="w-9 h-9 rounded-[8px] bg-[#ffffff] border border-[#cfcdc4] text-[#26251e] hover:bg-[#fafaf7] flex items-center justify-center disabled:opacity-50"
          >
            <Crosshair className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen map"}
            title="Toggle fullscreen"
            className="w-9 h-9 rounded-[8px] bg-[#ffffff] border border-[#cfcdc4] text-[#26251e] hover:bg-[#fafaf7] flex items-center justify-center"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Maximize2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Honest Unavailable Position Notice (no invented live marker placed) */}
        {!hasDisplayablePosition && (
          <div className="absolute bottom-4 left-4 z-[500] max-w-sm bg-[#ffffff] border border-[#cfcdc4] rounded-[12px] px-3.5 py-2.5 flex items-start gap-2.5">
            <MapPinOff
              className="w-4 h-4 text-[#6b685e] mt-0.5 flex-shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-[12px] leading-snug">
              <div className="font-semibold text-[#26251e]">
                Live vehicle location unavailable
              </div>
              <div className="text-[#5a5852] mt-0.5">
                {selectedVehicle
                  ? "No verified GPS or 4G-LBS fix received yet. Fallback coordinates are not plotted as a live vehicle."
                  : "Waiting for unit telemetry from /api/readings."}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
