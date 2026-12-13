"use client";

import { useState } from "react";
import {
  Search,
  Map as MapIcon,
  Satellite,
  CircleDot,
  Route,
  Clock,
} from "lucide-react";
import { MapStyleMode, TimeRange } from "../types/telemetry";

interface MapToolbarProps {
  mapStyle: MapStyleMode;
  onMapStyleChange: (mode: MapStyleMode) => void;
  showGeofence: boolean;
  onToggleGeofence: () => void;
  geofenceRadiusMeters: number;
  onGeofenceRadiusChange: (radius: number) => void;
  showHistory: boolean;
  onToggleHistory: () => void;
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  customStart: string;
  customEnd: string;
  onCustomRangeChange: (start: string, end: string) => void;
  onLocationJump: (query: string) => void;
}

export default function MapToolbar({
  mapStyle,
  onMapStyleChange,
  showGeofence,
  onToggleGeofence,
  geofenceRadiusMeters,
  onGeofenceRadiusChange,
  showHistory,
  onToggleHistory,
  timeRange,
  onTimeRangeChange,
  customStart,
  customEnd,
  onCustomRangeChange,
  onLocationJump,
}: MapToolbarProps) {
  const [locationQuery, setLocationQuery] = useState("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (locationQuery.trim()) {
      onLocationJump(locationQuery.trim());
    }
  };

  return (
    <div className="bg-[#ffffff] border-b border-[#e6e5e0] px-3 py-1.5 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Coordinate Jump + Map / Satellite */}
        <div className="flex items-center gap-1.5">
          <form onSubmit={handleSearchSubmit} className="relative">
            <label htmlFor="map-location-search" className="sr-only">
              Search coordinates or location
            </label>
            <Search
              className="w-3.5 h-3.5 text-[#6b685e] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              id="map-location-search"
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Lat, lon or RRU"
              className="h-8 w-32 sm:w-36 pl-8 pr-2 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] text-[12px] text-[#26251e] placeholder:text-[#6b685e] focus:border-[#26251e] focus:outline-none"
            />
          </form>

          <div
            className="inline-flex rounded-[8px] border border-[#cfcdc4] bg-[#fafaf7] p-0.5"
            role="group"
            aria-label="Map layer"
          >
            <button
              type="button"
              onClick={() => onMapStyleChange("street")}
              aria-pressed={mapStyle === "street"}
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors ${
                mapStyle === "street"
                  ? "bg-[#ffffff] text-[#26251e] border border-[#e6e5e0]"
                  : "text-[#5a5852] hover:text-[#26251e]"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Map</span>
            </button>
            <button
              type="button"
              onClick={() => onMapStyleChange("satellite")}
              aria-pressed={mapStyle === "satellite"}
              className={`inline-flex items-center gap-1 h-7 px-2 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors ${
                mapStyle === "satellite"
                  ? "bg-[#ffffff] text-[#26251e] border border-[#e6e5e0]"
                  : "text-[#5a5852] hover:text-[#26251e]"
              }`}
            >
              <Satellite className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Satellite</span>
            </button>
          </div>
        </div>

        {/* Right: History Window + Geofence + Trail */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center h-8 px-2 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] gap-1">
            <Clock className="w-3.5 h-3.5 text-[#5a5852]" strokeWidth={1.75} aria-hidden="true" />
            <label htmlFor="history-window" className="sr-only">
              History window
            </label>
            <select
              id="history-window"
              value={timeRange}
              onChange={(e) => onTimeRangeChange(e.target.value as TimeRange)}
              className="bg-transparent text-[12px] font-medium text-[#26251e] focus:outline-none pr-1"
            >
              <option value="live">Live</option>
              <option value="1h">Last 1h</option>
              <option value="6h">Last 6h</option>
              <option value="24h">Last 24h</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleGeofence}
            aria-pressed={showGeofence}
            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap transition-colors ${
              showGeofence
                ? "bg-[#26251e] text-[#ffffff] border-[#26251e]"
                : "bg-[#ffffff] text-[#26251e] border-[#cfcdc4] hover:bg-[#fafaf7]"
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Geofence</span>
          </button>

          {showGeofence && (
            <select
              aria-label="Geofence radius"
              value={geofenceRadiusMeters}
              onChange={(e) => onGeofenceRadiusChange(Number(e.target.value))}
              className="h-8 px-1.5 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] text-[12px] font-medium text-[#26251e] font-mono-data"
            >
              <option value={100}>100m</option>
              <option value={250}>250m</option>
              <option value={500}>500m</option>
              <option value={1000}>1000m</option>
            </select>
          )}

          <button
            type="button"
            onClick={onToggleHistory}
            aria-pressed={showHistory}
            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] border text-[12px] font-medium whitespace-nowrap transition-colors ${
              showHistory
                ? "bg-[#26251e] text-[#ffffff] border-[#26251e]"
                : "bg-[#ffffff] text-[#26251e] border-[#cfcdc4] hover:bg-[#fafaf7]"
            }`}
          >
            <Route className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Trail</span>
          </button>
        </div>
      </div>

      {timeRange === "custom" && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#efeee8] text-[12px] text-[#5a5852]">
          <span className="font-medium text-[#26251e]">Custom window:</span>
          <label className="inline-flex items-center gap-1.5">
            <span>From</span>
            <input
              type="datetime-local"
              value={customStart}
              onChange={(e) => onCustomRangeChange(e.target.value, customEnd)}
              className="h-8 px-2 rounded-[6px] border border-[#cfcdc4] bg-[#ffffff] text-[#26251e] font-mono-data text-[12px]"
            />
          </label>
          <label className="inline-flex items-center gap-1.5">
            <span>To</span>
            <input
              type="datetime-local"
              value={customEnd}
              onChange={(e) => onCustomRangeChange(customStart, e.target.value)}
              className="h-8 px-2 rounded-[6px] border border-[#cfcdc4] bg-[#ffffff] text-[#26251e] font-mono-data text-[12px]"
            />
          </label>
        </div>
      )}
    </div>
  );
}
