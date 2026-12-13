"use client";

import {
  X,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Thermometer,
  Droplets,
  Wind,
  Radio,
  Satellite,
  Battery,
  Signal,
  MapPin,
} from "lucide-react";
import {
  GeofenceConfig,
  PositionMode,
  VehicleSummary,
  formatRelativeAge,
  formatTimestampCompact,
  haversineMeters,
  isFallbackCoordinate,
} from "../types/telemetry";
import VehicleStatusBadge from "./VehicleStatusBadge";
import LocationSourceIndicator from "./LocationSourceIndicator";

interface VehicleInfoPanelProps {
  vehicle: VehicleSummary | null;
  geofence: GeofenceConfig;
  onClose?: () => void;
}

function InfoRow({
  label,
  value,
  mono = false,
  tone = "default",
}: {
  label: string;
  value: string;
  mono?: boolean;
  tone?: "default" | "muted" | "danger" | "success";
}) {
  const toneClass =
    tone === "danger"
      ? "text-[#991b1b] font-semibold"
      : tone === "success"
      ? "text-[#166534] font-semibold"
      : tone === "muted"
      ? "text-[#6b685e]"
      : "text-[#26251e] font-medium";

  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-[13px]">
      <span className="text-[#5a5852] flex-shrink-0">{label}</span>
      <span
        className={`text-right break-all ${mono ? "font-mono-data text-[12px]" : ""} ${toneClass}`}
      >
        {value}
      </span>
    </div>
  );
}

export default function VehicleInfoPanel({
  vehicle,
  geofence,
  onClose,
}: VehicleInfoPanelProps) {
  if (!vehicle) {
    return (
      <aside
        aria-label="Vehicle information"
        className="bg-[#ffffff] border-l border-[#e6e5e0] p-5 flex flex-col justify-center items-center text-center h-full"
      >
        <MapPin className="w-6 h-6 text-[#6b685e] mb-2" strokeWidth={1.75} aria-hidden="true" />
        <h2 className="text-[15px] font-semibold text-[#26251e]">
          No vehicle selected
        </h2>
        <p className="text-[13px] text-[#5a5852] mt-1">
          Select a unit from the vehicle list to inspect identity, positioning, security, and sensor health.
        </p>
      </aside>
    );
  }

  const { latest, isOnline, isBreached, positionMode } = vehicle;
  const recentAlerts = vehicle.readings
    .filter((r) => r.alert || r.motion || r.door_open === true)
    .slice(-4)
    .reverse();

  const hasCoords =
    latest.lat !== null &&
    latest.lon !== null &&
    !(isFallbackCoordinate(latest.lat, latest.lon) && positionMode === "UNAVAILABLE");

  const geofenceDistance =
    geofence.enabled && hasCoords && latest.lat !== null && latest.lon !== null
      ? haversineMeters(
          latest.lat,
          latest.lon,
          geofence.centerLat,
          geofence.centerLon
        )
      : null;

  const isInsideGeofence =
    geofenceDistance !== null ? geofenceDistance <= geofence.radiusMeters : null;

  const positionNotice: Record<PositionMode, string> = {
    GPS: "Verified NEO-6M satellite fix. Measured accuracy (HDOP) unavailable from current firmware payload.",
    CELLULAR:
      "Derived from A7670C cellular tower triangulation. Represents a regional sector (~750m), not pinpoint GPS.",
    STALE: `Last known position is ${formatRelativeAge(latest.timestamp)}. Live telemetry stream is offline.`,
    UNAVAILABLE:
      "Live coordinates unavailable. RRU standby coordinates are not treated as an active vehicle position.",
  };

  return (
    <aside
      aria-label="Vehicle details"
      className="bg-[#ffffff] border-l border-[#e6e5e0] flex flex-col h-full min-h-0"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#e6e5e0] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e]">
            Vehicle Details
          </div>
          <h2 className="text-[16px] font-semibold text-[#26251e] truncate">
            {vehicle.unitId}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <VehicleStatusBadge variant={isOnline ? "online" : "offline"} compact />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close vehicle details"
              className="w-8 h-8 rounded-[8px] border border-[#e6e5e0] text-[#5a5852] hover:bg-[#fafaf7] flex items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Sections A–E */}
      <div className="flex-1 overflow-y-auto cg-scrollbar divide-y divide-[#efeee8]">
        {/* A. VEHICLE IDENTITY */}
        <section className="p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e] mb-2">
            A. Vehicle Identity
          </h3>
          <InfoRow label="Vehicle Name" value={vehicle.unitId} />
          <InfoRow label="Vehicle ID" value={vehicle.unitId} mono />
          <InfoRow
            label="Connection"
            value={isOnline ? "Online (4G stream active)" : "Offline (>45s timeout)"}
            tone={isOnline ? "success" : "muted"}
          />
          <InfoRow
            label="Last Telemetry"
            value={formatTimestampCompact(latest.timestamp)}
            mono
          />
        </section>

        {/* B. LOCATION */}
        <section className="p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e]">
              B. Location
            </h3>
            <LocationSourceIndicator mode={positionMode} compact />
          </div>

          <InfoRow
            label="Coordinates"
            value={
              hasCoords && latest.lat !== null && latest.lon !== null
                ? `${latest.lat.toFixed(6)}, ${latest.lon.toFixed(6)}`
                : "Unavailable"
            }
            mono
            tone={hasCoords ? "default" : "muted"}
          />
          <InfoRow
            label="Position Age"
            value={formatRelativeAge(latest.timestamp)}
            mono
          />
          <InfoRow label="Measured Accuracy" value="Unavailable" tone="muted" />
          {geofence.enabled && (
            <InfoRow
              label="Geofence"
              value={
                isInsideGeofence === null
                  ? "Unavailable"
                  : isInsideGeofence
                  ? `Inside (${Math.round(geofenceDistance!)}m)`
                  : `Outside (${Math.round(geofenceDistance!)}m)`
              }
              mono
            />
          )}

          <p className="mt-2.5 text-[12px] text-[#5a5852] bg-[#fafaf7] border border-[#efeee8] rounded-[8px] p-2.5 leading-relaxed">
            {positionNotice[positionMode]}
          </p>

          {hasCoords && latest.lat !== null && latest.lon !== null && (
            <a
              href={`https://maps.google.com/?q=${latest.lat},${latest.lon}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 w-full h-9 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] hover:bg-[#fafaf7] text-[#26251e] text-[12px] font-medium inline-flex items-center justify-center gap-1.5"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </a>
          )}
        </section>

        {/* C. CARGO SECURITY */}
        <section className="p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e]">
              C. Cargo Security
            </h3>
            <VehicleStatusBadge variant={isBreached ? "breach" : "secure"} compact />
          </div>

          <InfoRow
            label="Overall State"
            value={isBreached ? "Security Alert" : "Secure"}
            tone={isBreached ? "danger" : "success"}
          />
          <InfoRow
            label="Door Switch (GPIO 32)"
            value={
              latest.door_open === true
                ? "Open"
                : latest.door_open === false
                ? "Closed"
                : "Unavailable"
            }
            tone={
              latest.door_open === true
                ? "danger"
                : latest.door_open === false
                ? "success"
                : "muted"
            }
          />
          {latest.motion && (
            <InfoRow
              label="Motion Sensor"
              value="Triggered"
              tone="danger"
            />
          )}

          <div className="mt-2.5 pt-2 border-t border-[#efeee8]">
            <div className="text-[12px] font-medium text-[#26251e] mb-1.5">
              Recent Security Events
            </div>
            {recentAlerts.length === 0 ? (
              <div className="text-[12px] text-[#6b685e]">
                No intrusion events in buffer.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {recentAlerts.map((evt) => (
                  <li
                    key={evt.id}
                    className="flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded-[6px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      {evt.door_open && evt.motion
                        ? "Door Open & PIR"
                        : evt.door_open
                        ? "Door Opened"
                        : "PIR Tamper"}
                    </span>
                    <span className="font-mono-data text-[11px]">
                      {formatRelativeAge(evt.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* D. ENVIRONMENT */}
        <section className="p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e] mb-2">
            D. Environment
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[8px] border border-[#e6e5e0] bg-[#fafaf7] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#5a5852]">
                <Thermometer className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                <span>Temperature</span>
              </div>
              <div className="mt-1 text-[16px] font-semibold text-[#26251e] font-mono-data">
                {latest.temp !== null ? `${latest.temp.toFixed(1)} °C` : "Unavailable"}
              </div>
            </div>
            <div className="rounded-[8px] border border-[#e6e5e0] bg-[#fafaf7] p-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-[#5a5852]">
                <Droplets className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                <span>Humidity</span>
              </div>
              <div className="mt-1 text-[16px] font-semibold text-[#26251e] font-mono-data">
                {latest.hum !== null ? `${latest.hum.toFixed(0)} %` : "Unavailable"}
              </div>
            </div>
          </div>
          {latest.gas !== null && latest.gas > 0 ? (
            <div className="mt-2">
              <InfoRow label="Air / Gas Sensor" value={`${latest.gas} PPM`} mono />
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between text-[12px] text-[#6b685e]">
              <span className="inline-flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Gas Sensor
              </span>
              <span>Unavailable</span>
            </div>
          )}
        </section>

        {/* E. DEVICE HEALTH */}
        <section className="p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e] mb-2">
            E. Device Health
          </h3>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[13px] py-1">
              <span className="inline-flex items-center gap-1.5 text-[#5a5852]">
                <Radio className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                4G Connectivity
              </span>
              <span
                className={
                  isOnline
                    ? "text-[#166534] font-semibold"
                    : "text-[#6b685e] font-medium"
                }
              >
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[13px] py-1">
              <span className="inline-flex items-center gap-1.5 text-[#5a5852]">
                <Satellite className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                GPS Module
              </span>
              <span className="text-[#26251e] font-medium">
                {positionMode === "GPS"
                  ? "Locked"
                  : positionMode === "CELLULAR"
                  ? "No Fix (Cellular Fallback)"
                  : "Unavailable"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[13px] py-1">
              <span className="inline-flex items-center gap-1.5 text-[#5a5852]">
                <Battery className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                Battery Voltage
              </span>
              <span className="font-mono-data text-[12px] text-[#6b685e]">
                {latest.battery_mv !== null && latest.battery_mv !== undefined
                  ? `${(latest.battery_mv / 1000).toFixed(2)} V`
                  : "Unavailable"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[13px] py-1">
              <span className="inline-flex items-center gap-1.5 text-[#5a5852]">
                <Signal className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                Signal Strength
              </span>
              <span className="font-mono-data text-[12px] text-[#6b685e]">
                {latest.signal_rssi !== null && latest.signal_rssi !== undefined
                  ? `CSQ ${latest.signal_rssi}`
                  : "Unavailable"}
              </span>
            </div>
          </div>
          {!isBreached && (
            <div className="mt-2 pt-2 border-t border-[#efeee8] flex items-center gap-1.5 text-[12px] text-[#166534]">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Telemetry integrity checks active</span>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
