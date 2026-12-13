import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface AlertSettings {
  alertPhone: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "cargoguard-data")
  : path.join(process.cwd(), ".data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

declare global {
  var __cargoguard_settings: AlertSettings | undefined;
}

export function normalizePhoneNumber(raw: string): string {
  return raw.trim().replace(/[\s\-().]/g, "");
}

export function isValidE164Phone(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

function getDefaultSettings(): AlertSettings {
  const envRaw = process.env.CARGOGUARD_DEFAULT_ALERT_PHONE;
  if (envRaw) {
    const normalized = normalizePhoneNumber(envRaw);
    if (isValidE164Phone(normalized)) {
      return {
        alertPhone: normalized,
        updatedAt: new Date().toISOString(),
        updatedBy: "environment",
      };
    }
  }
  return {
    alertPhone: null,
    updatedAt: null,
    updatedBy: null,
  };
}

export function getAlertSettings(): AlertSettings {
  if (globalThis.__cargoguard_settings) {
    return globalThis.__cargoguard_settings;
  }

  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")) as Partial<AlertSettings>;
      if (parsed.alertPhone === null) {
        const empty: AlertSettings = {
          alertPhone: null,
          updatedAt: parsed.updatedAt ?? null,
          updatedBy: parsed.updatedBy ?? null,
        };
        globalThis.__cargoguard_settings = empty;
        return empty;
      }
      if (typeof parsed.alertPhone === "string" && isValidE164Phone(parsed.alertPhone)) {
        const loaded: AlertSettings = {
          alertPhone: parsed.alertPhone,
          updatedAt: parsed.updatedAt ?? null,
          updatedBy: parsed.updatedBy ?? null,
        };
        globalThis.__cargoguard_settings = loaded;
        return loaded;
      }
    }
  } catch {
    // Fall back to unconfigured defaults if disk read fails
  }

  const defaults = getDefaultSettings();
  globalThis.__cargoguard_settings = defaults;
  return defaults;
}

export function saveAlertSettings(alertPhone: string, updatedBy: string | null): AlertSettings {
  const normalized = normalizePhoneNumber(alertPhone);
  const next: AlertSettings = {
    alertPhone: normalized,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  globalThis.__cargoguard_settings = next;

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Serverless/read-only filesystems still retain globalThis.__cargoguard_settings
  }

  return next;
}

export function clearAlertSettings(): AlertSettings {
  const empty: AlertSettings = {
    alertPhone: null,
    updatedAt: null,
    updatedBy: null,
  };
  globalThis.__cargoguard_settings = empty;
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      fs.unlinkSync(SETTINGS_FILE);
    }
  } catch {
    // Ignore cleanup errors
  }
  return empty;
}
