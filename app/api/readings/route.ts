export const dynamic = "force-dynamic";
export const revalidate = 0;

import fs from "fs";
import os from "os";
import path from "path";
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

const TELEMETRY_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "cargoguard-data")
  : path.join(process.cwd(), ".data");
const TELEMETRY_FILE = path.join(TELEMETRY_DIR, "telemetry.json");
const ONLINE_WINDOW_SECONDS = 75;

declare global {
  var __telemetry_store: TelemetryReading[] | undefined;
}

function hydrateStore(): TelemetryReading[] {
  if (globalThis.__telemetry_store && globalThis.__telemetry_store.length > 0) {
    return globalThis.__telemetry_store;
  }
  try {
    if (fs.existsSync(TELEMETRY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TELEMETRY_FILE, "utf8"));
      if (Array.isArray(parsed)) {
        globalThis.__telemetry_store = parsed.slice(-500);
        return globalThis.__telemetry_store;
      }
    }
  } catch {
    // Fallback to empty store
  }
  globalThis.__telemetry_store = [];
  return globalThis.__telemetry_store;
}

function persistStore(items: TelemetryReading[]) {
  try {
    if (!fs.existsSync(TELEMETRY_DIR)) {
      fs.mkdirSync(TELEMETRY_DIR, { recursive: true });
    }
    fs.writeFileSync(TELEMETRY_FILE, JSON.stringify(items.slice(-500)), "utf8");
  } catch {
    // Ignore read-only filesystem errors
  }
}

const store = hydrateStore();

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
        data.door_open === true || data.door_open === "true" || data.door_open === 1 || data.door_open === "1"
          ? true
          : data.door_open === false || data.door_open === "false" || data.door_open === 0 || data.door_open === "0"
          ? false
          : null,
      loc_source: locSource,
    };

    store.push(reading);
    if (store.length > 500) {
      store.shift();
    }
    persistStore(store);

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

export async function GET() {
  const currentStore = store.length > 0 ? store : hydrateStore();
  const hasRealData = currentStore.length > 0;
  const latest = hasRealData ? currentStore[currentStore.length - 1] : null;

  let isOnline = false;
  if (hasRealData && latest && latest.timestamp) {
    const diffSeconds = (Date.now() - new Date(latest.timestamp).getTime()) / 1000;
    isOnline = diffSeconds < ONLINE_WINDOW_SECONDS;
  }

  return NextResponse.json(
    {
      is_online: isOnline,
      has_live_data: hasRealData,
      total_count: currentStore.length,
      latest,
      readings: currentStore.slice(-200),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}

export async function DELETE() {
  store.length = 0;
  persistStore([]);
  return NextResponse.json({ status: "cleared" });
}
