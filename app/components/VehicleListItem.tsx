"use client";

import { MapPin, ShieldAlert, Thermometer, Droplets } from "lucide-react";
import {
  VehicleSummary,
  formatRelativeAge,
  isFallbackCoordinate,
} from "../types/telemetry";
import VehicleStatusBadge from "./VehicleStatusBadge";
import LocationSourceIndicator from "./LocationSourceIndicator";

interface VehicleListItemProps {
  vehicle: VehicleSummary;
  selected: boolean;
  onSelect: (unitId: string) => void;
}

export default function VehicleListItem({
  vehicle,
  selected,
  onSelect,
}: VehicleListItemProps) {
  const { latest, isOnline, isBreached, positionMode } = vehicle;
  const hasRealCoords =
    latest.lat !== null &&
    latest.lon !== null &&
    !isFallbackCoordinate(latest.lat, latest.lon);

  const coordinateLabel =
    positionMode === "UNAVAILABLE"
      ? "Live coordinates unavailable"
      : hasRealCoords && latest.lat !== null && latest.lon !== null
      ? `${latest.lat.toFixed(4)}° N, ${latest.lon.toFixed(4)}° E`
      : "RRU Standby Reference";

  return (
    <button
      type="button"
      onClick={() => onSelect(vehicle.unitId)}
      aria-pressed={selected}
      className={`w-full text-left px-4 py-3.5 border-b border-[#efeee8] transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#26251e] ${
        selected
          ? "bg-[#f3f2ec] border-l-2 border-l-[#26251e]"
          : "bg-[#ffffff] hover:bg-[#fafaf7]"
      }`}
    >
      {/* Row 1: Unit ID + Right-aligned status pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              isBreached
                ? "bg-[#cf2d56]"
                : isOnline
                ? "bg-[#1f8a65]"
                : "bg-[#a09c92]"
            }`}
            aria-hidden="true"
          />
          <span className="text-[14px] font-semibold text-[#26251e] truncate">
            {vehicle.unitId}
          </span>
        </div>
        {isBreached ? (
          <VehicleStatusBadge variant="breach" compact />
        ) : isOnline ? (
          <VehicleStatusBadge variant="online" label="Live" compact />
        ) : (
          <VehicleStatusBadge variant="offline" compact />
        )}
      </div>

      {/* Row 2: Location summary & Positioning mode */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] text-[#5a5852] min-w-0">
          <MapPin
            className="w-3.5 h-3.5 text-[#6b685e] flex-shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="font-mono-data truncate">{coordinateLabel}</span>
        </div>
        <LocationSourceIndicator mode={positionMode} compact />
      </div>

      {/* Row 3: Compact environmental + timestamp metadata */}
      <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-[#6b685e]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1 font-mono-data">
            <Thermometer className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            {latest.temp !== null ? `${latest.temp.toFixed(1)}°C` : "N/A"}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-data">
            <Droplets className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            {latest.hum !== null ? `${latest.hum.toFixed(0)}%` : "N/A"}
          </span>
          {latest.motion && (
            <span className="inline-flex items-center gap-1 text-[#991b1b] font-medium">
              <ShieldAlert className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              PIR
            </span>
          )}
          {latest.door_open === true && (
            <span className="inline-flex items-center gap-1 text-[#991b1b] font-medium">
              <ShieldAlert className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              Door Open
            </span>
          )}
        </div>
        <span className="font-mono-data text-[11px] whitespace-nowrap">
          {formatRelativeAge(latest.timestamp)}
        </span>
      </div>
    </button>
  );
}
