"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import {
  TelemetryReading,
  formatTimestampCompact,
  isFallbackCoordinate,
} from "../types/telemetry";

interface LocationHistoryLayerProps {
  map: L.Map | null;
  readings: TelemetryReading[];
  visible: boolean;
  isAlert: boolean;
}

export default function LocationHistoryLayer({
  map,
  readings,
  visible,
  isAlert,
}: LocationHistoryLayerProps) {
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!map) return;

    if (!layerGroupRef.current) {
      layerGroupRef.current = L.layerGroup().addTo(map);
    }

    const group = layerGroupRef.current;
    group.clearLayers();

    if (!visible) return;

    // Only plot actual valid coordinates (never fabricate routes or plot fallback zeros)
    const validPoints = readings.filter(
      (r) =>
        r.lat !== null &&
        r.lon !== null &&
        (r.lat !== 0 || r.lon !== 0) &&
        !(isFallbackCoordinate(r.lat, r.lon) && (r.loc_source || "").toUpperCase() !== "GPS")
    );

    if (validPoints.length === 0) return;

    if (validPoints.length >= 2) {
      const latlngs = validPoints.map(
        (r) => [r.lat as number, r.lon as number] as [number, number]
      );
      L.polyline(latlngs, {
        color: isAlert ? "#dc2626" : "#0284c7",
        weight: 3,
        opacity: 0.85,
      }).addTo(group);
    }

    // Plot historical breadcrumb waypoints with timestamp tooltips (exclude latest marker position)
    validPoints.slice(0, -1).forEach((point) => {
      const marker = L.circleMarker([point.lat as number, point.lon as number], {
        radius: 4,
        color: "#ffffff",
        weight: 1.5,
        fillColor: point.alert || point.door_open === true ? "#dc2626" : "#5a5852",
        fillOpacity: 0.9,
      });

      const tooltipEl = document.createElement("div");
      tooltipEl.style.fontFamily = "var(--font-mono), monospace";
      tooltipEl.style.fontSize = "11px";
      tooltipEl.textContent = `${formatTimestampCompact(point.timestamp)} (${(point.loc_source || "UNKNOWN").toUpperCase()})`;
      marker.bindTooltip(tooltipEl, { direction: "top" });
      marker.addTo(group);
    });
  }, [map, readings, visible, isAlert]);

  useEffect(() => {
    return () => {
      if (layerGroupRef.current) {
        layerGroupRef.current.remove();
        layerGroupRef.current = null;
      }
    };
  }, []);

  return null;
}
