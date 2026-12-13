export interface TelemetryReading {
  id: string;
  timestamp: string;
  unit_id: string;
  dist: number | null;
  temp: number | null;
  hum: number | null;
  gas: number | null;
  lat: number | null;
  lon: number | null;
  alert: boolean;
  motion?: boolean;
  battery_mv?: number | null;
  signal_rssi?: number | null;
  speed_kmh?: number | null;
  heading_deg?: number | null;
  door_open?: boolean | null;
  loc_source?: string;
}

export type PositionMode = "GPS" | "CELLULAR" | "STALE" | "UNAVAILABLE";

export type TimeRange = "live" | "1h" | "6h" | "24h" | "custom";

export type MapStyleMode = "street" | "satellite";

export type NavView = "overview" | "summary" | "alerts" | "audit" | "settings";

export type VehicleFilterStatus = "ALL" | "ONLINE" | "OFFLINE" | "ALERT";

export type VehicleSortKey = "recent" | "unit" | "alert";

export interface GeofenceConfig {
  enabled: boolean;
  centerLat: number;
  centerLon: number;
  radiusMeters: number;
  label: string;
}

export interface VehicleSummary {
  unitId: string;
  latest: TelemetryReading;
  isOnline: boolean;
  isBreached: boolean;
  positionMode: PositionMode;
  ageSeconds: number;
  alertCount: number;
  readingCount: number;
  readings: TelemetryReading[];
}

export const RRU_REFERENCE_LAT = 23.154455;
export const RRU_REFERENCE_LON = 72.885000;

export function isFallbackCoordinate(lat?: number | null, lon?: number | null): boolean {
  if (lat === null || lat === undefined || lon === null || lon === undefined) return true;
  if (lat === 0 && lon === 0) return true;
  return (
    Math.abs(lat - RRU_REFERENCE_LAT) < 0.00005 &&
    Math.abs(lon - RRU_REFERENCE_LON) < 0.00005
  );
}

export function getReadingAgeSeconds(timestamp?: string): number {
  if (!timestamp) return Number.POSITIVE_INFINITY;
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((Date.now() - parsed) / 1000));
}

export function classifyPositionMode(reading: TelemetryReading | null): PositionMode {
  if (!reading) return "UNAVAILABLE";
  const src = (reading.loc_source || "").toUpperCase();
  const hasCoords =
    reading.lat !== null &&
    reading.lat !== undefined &&
    reading.lon !== null &&
    reading.lon !== undefined &&
    (reading.lat !== 0 || reading.lon !== 0);

  if (!hasCoords) return "UNAVAILABLE";

  const ageSec = getReadingAgeSeconds(reading.timestamp);

  // If coordinates are only the hardcoded RRU standby fallback and source is not GPS/4G-LBS
  if (
    isFallbackCoordinate(reading.lat, reading.lon) &&
    src !== "GPS" &&
    src !== "4G-LBS"
  ) {
    return "UNAVAILABLE";
  }

  if (ageSec > 75) return "STALE";

  if (src === "GPS") return "GPS";
  if (src === "4G-LBS" || src === "CELLULAR" || src === "CELLULAR-LBS" || src === "CELL_TOWER") {
    return "CELLULAR";
  }
  return "UNAVAILABLE";
}

export function formatRelativeAge(timestamp?: string): string {
  const ageSec = getReadingAgeSeconds(timestamp);
  if (!Number.isFinite(ageSec)) return "Unknown";
  if (ageSec < 5) return "Just now";
  if (ageSec < 60) return `${ageSec}s ago`;
  const mins = Math.floor(ageSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function formatTimestampCompact(timestamp?: string): string {
  if (!timestamp) return "Unavailable";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "Unavailable";
  return d.toLocaleString("en-IN", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function groupReadingsByVehicle(readings: TelemetryReading[]): VehicleSummary[] {
  const map = new Map<string, TelemetryReading[]>();
  for (const r of readings) {
    const id = (r.unit_id || "CARGOGUARD-01").trim() || "CARGOGUARD-01";
    const list = map.get(id) || [];
    list.push(r);
    map.set(id, list);
  }

  const summaries: VehicleSummary[] = [];
  map.forEach((list, unitId) => {
    const sorted = [...list].sort(
      (a, b) => Date.parse(a.timestamp || "") - Date.parse(b.timestamp || "")
    );
    const latest = sorted[sorted.length - 1];
    const ageSeconds = getReadingAgeSeconds(latest.timestamp);
    const isOnline = ageSeconds <= 75;
    const isBreached = Boolean(latest.alert || latest.motion || latest.door_open === true);
    const alertCount = sorted.filter(
      (item) => item.alert || item.motion || item.door_open === true
    ).length;
    summaries.push({
      unitId,
      latest,
      isOnline,
      isBreached,
      positionMode: classifyPositionMode(latest),
      ageSeconds,
      alertCount,
      readingCount: sorted.length,
      readings: sorted,
    });
  });

  return summaries;
}
