import L from "leaflet";
import {
  PositionMode,
  TelemetryReading,
  formatRelativeAge,
} from "../types/telemetry";

interface VehicleMarkerIconOptions {
  isAlert: boolean;
  isOnline: boolean;
  positionMode: PositionMode;
  headingDeg?: number | null;
  selected: boolean;
}

export function createVehicleMarkerIcon({
  isAlert,
  isOnline,
  positionMode,
  headingDeg,
  selected,
}: VehicleMarkerIconOptions): L.DivIcon {
  const fillColor = isAlert
    ? "#dc2626"
    : positionMode === "GPS" && isOnline
    ? "#16a34a"
    : positionMode === "CELLULAR"
    ? "#0284c7"
    : "#d97706";

  const haloColor = selected ? "rgba(38, 37, 30, 0.22)" : "rgba(38, 37, 30, 0.08)";
  const hasHeading = typeof headingDeg === "number" && Number.isFinite(headingDeg);

  // Clean Samsara-style circular marker with subtle direction chevron only when heading exists
  const svg = hasHeading
    ? `<svg width="34" height="34" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="17" cy="17" r="15" fill="${haloColor}" />
        <circle cx="17" cy="17" r="10.5" fill="${fillColor}" stroke="#ffffff" stroke-width="2.2" />
        <g transform="rotate(${headingDeg}, 17, 17)">
          <path d="M17 10.5 L21 19 L17 17 L13 19 Z" fill="#ffffff" />
        </g>
      </svg>`
    : `<svg width="34" height="34" viewBox="0 0 34 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="17" cy="17" r="15" fill="${haloColor}" />
        <circle cx="17" cy="17" r="10" fill="${fillColor}" stroke="#ffffff" stroke-width="2.2" />
        <circle cx="17" cy="17" r="3.2" fill="#ffffff" />
      </svg>`;

  return L.divIcon({
    className: "cg-vehicle-marker",
    html: svg,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -14],
  });
}

export function createVehiclePopupNode(
  reading: TelemetryReading,
  positionMode: PositionMode,
  isOnline: boolean,
  onViewDetails: () => void
): HTMLElement {
  const root = document.createElement("div");
  root.style.padding = "12px 14px";
  root.style.fontFamily = "var(--font-sans), system-ui, sans-serif";
  root.style.color = "#26251e";

  const isBreached = Boolean(reading.alert || reading.door_open === true);

  // Header
  const header = document.createElement("div");
  header.style.display = "flex";
  header.style.alignItems = "center";
  header.style.justifyContent = "space-between";
  header.style.gap = "8px";
  header.style.paddingBottom = "8px";
  header.style.borderBottom = "1px solid #efeee8";

  const title = document.createElement("div");
  title.style.fontWeight = "600";
  title.style.fontSize = "13px";
  title.textContent = reading.unit_id || "CARGOGUARD-01";

  const badge = document.createElement("span");
  badge.style.fontSize = "11px";
  badge.style.fontWeight = "600";
  badge.style.padding = "2px 8px";
  badge.style.borderRadius = "9999px";
  if (isBreached) {
    badge.style.background = "#fee2e2";
    badge.style.color = "#991b1b";
    badge.textContent = "Tamper Alert";
  } else if (isOnline) {
    badge.style.background = "#dcfce7";
    badge.style.color = "#166534";
    badge.textContent = "Secure";
  } else {
    badge.style.background = "#e6e5e0";
    badge.style.color = "#5a5852";
    badge.textContent = "Offline";
  }

  header.appendChild(title);
  header.appendChild(badge);
  root.appendChild(header);

  // Key-value rows (strictly using textContent for XSS safety)
  const rows = document.createElement("div");
  rows.style.marginTop = "8px";
  rows.style.display = "grid";
  rows.style.rowGap = "5px";
  rows.style.fontSize = "12px";

  const addRow = (label: string, value: string, mono = false) => {
    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.justifyContent = "space-between";
    row.style.gap = "12px";

    const l = document.createElement("span");
    l.style.color = "#6b685e";
    l.textContent = label;

    const v = document.createElement("span");
    v.style.color = "#26251e";
    v.style.fontWeight = "500";
    if (mono) {
      v.style.fontFamily = "var(--font-mono), monospace";
    }
    v.textContent = value;

    row.appendChild(l);
    row.appendChild(v);
    rows.appendChild(row);
  };

  const coordText =
    reading.lat !== null && reading.lon !== null
      ? `${reading.lat.toFixed(5)}, ${reading.lon.toFixed(5)}`
      : "Unavailable";

  const sourceLabel =
    positionMode === "GPS"
      ? "GPS"
      : positionMode === "CELLULAR"
      ? "Cellular (4G-LBS)"
      : positionMode === "STALE"
      ? "Stale (Last Known)"
      : "Unavailable";

  addRow("Coordinates", coordText, true);
  addRow("Source", sourceLabel);
  if (typeof reading.speed_kmh === "number") {
    addRow("Speed", `${reading.speed_kmh.toFixed(1)} km/h`, true);
  }
  if (typeof reading.heading_deg === "number") {
    addRow("Heading", `${Math.round(reading.heading_deg)}°`, true);
  }
  addRow("Updated", formatRelativeAge(reading.timestamp), true);

  root.appendChild(rows);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "View Details";
  btn.style.marginTop = "10px";
  btn.style.width = "100%";
  btn.style.height = "32px";
  btn.style.borderRadius = "8px";
  btn.style.border = "1px solid #cfcdc4";
  btn.style.background = "#fafaf7";
  btn.style.color = "#26251e";
  btn.style.fontSize = "12px";
  btn.style.fontWeight = "500";
  btn.style.cursor = "pointer";
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onViewDetails();
  });

  root.appendChild(btn);
  return root;
}
