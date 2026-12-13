export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextRequest, NextResponse } from "next/server";
import { getAlertSettings } from "../../lib/settings";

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

declare global {
  var __telemetry_store: TelemetryReading[] | undefined;
}

if (!globalThis.__telemetry_store) {
  globalThis.__telemetry_store = [];
}

const store = globalThis.__telemetry_store;

function parseOptionalNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();

    const lat = parseOptionalNumber(data.lat);
    const lon = parseOptionalNumber(data.lon);
    const rawSource = typeof data.source === "string"
      ? data.source.trim().toUpperCase()
      : typeof data.loc_source === "string"
      ? data.loc_source.trim().toUpperCase()
      : "";

    let locSource = rawSource || "UNAVAILABLE";
    if (!rawSource) {
      if (lat !== null && lon !== null && (lat !== 0 || lon !== 0)) {
        locSource = "GPS";
      } else {
        locSource = "UNAVAILABLE";
      }
    }

    const reading: TelemetryReading = {
      id: "tlm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      timestamp:
        typeof data.timestamp === "string" && !Number.isNaN(Date.parse(data.timestamp))
          ? data.timestamp
          : new Date().toISOString(),
      unit_id: String(data.unit_id || "CARGOGUARD-01"),
      dist: parseOptionalNumber(data.dist),
      temp: parseOptionalNumber(data.temp),
      hum: parseOptionalNumber(data.hum),
      gas: parseOptionalNumber(data.gas),
      lat: lat !== null && lat !== 0 ? lat : null,
      lon: lon !== null && lon !== 0 ? lon : null,
      alert: Boolean(
        data.alert === true ||
          data.alert === "true" ||
          data.alert === 1 ||
          data.alert === "1"
      ),
      motion: Boolean(
        data.motion === true ||
          data.motion === "true" ||
          data.motion === 1 ||
          data.motion === "1"
      ),
      // Only record optional hardware telemetry if actually sent by the device
      battery_mv: parseOptionalNumber(data.battery_mv),
      signal_rssi: parseOptionalNumber(data.signal_rssi),
      speed_kmh: parseOptionalNumber(data.speed_kmh),
      heading_deg: parseOptionalNumber(data.heading_deg),
      door_open:
        typeof data.door_open === "boolean" ? data.door_open : null,
      loc_source: locSource,
    };

    store.push(reading);
    if (store.length > 500) {
      store.shift();
    }

    const settings = getAlertSettings();

    return NextResponse.json({
      status: "success",
      timestamp: reading.timestamp,
      id: reading.id,
      alert_phone: settings.alertPhone,
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: "error", message: error?.message || "Invalid payload" },
      { status: 400 }
    );
  }
}

export async function GET(req: NextRequest) {
  const hasRealData = store.length > 0;
  const latest = hasRealData ? store[store.length - 1] : null;

  let isOnline = false;
  if (hasRealData && latest && latest.timestamp) {
    const diffSeconds = (Date.now() - new Date(latest.timestamp).getTime()) / 1000;
    isOnline = diffSeconds < 45;
  }

  return NextResponse.json({
    is_online: isOnline,
    has_live_data: hasRealData,
    total_count: store.length,
    latest,
    readings: store.slice(-200),
  });
}

export async function DELETE() {
  store.length = 0;
  return NextResponse.json({ status: "cleared" });
}
