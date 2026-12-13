"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { GeofenceConfig } from "../types/telemetry";

interface GeofenceLayerProps {
  map: L.Map | null;
  geofence: GeofenceConfig;
  selected: boolean;
}

export default function GeofenceLayer({
  map,
  geofence,
  selected,
}: GeofenceLayerProps) {
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!map) return;

    if (!geofence.enabled) {
      if (circleRef.current) {
        circleRef.current.remove();
        circleRef.current = null;
      }
      return;
    }

    const style: L.CircleMarkerOptions = {
      color: selected ? "#26251e" : "#5a5852",
      fillColor: "#26251e",
      fillOpacity: selected ? 0.06 : 0.03,
      weight: selected ? 2 : 1.5,
      dashArray: "5, 5",
    };

    if (!circleRef.current) {
      circleRef.current = L.circle([geofence.centerLat, geofence.centerLon], {
        radius: geofence.radiusMeters,
        ...style,
      }).addTo(map);
    } else {
      circleRef.current.setLatLng([geofence.centerLat, geofence.centerLon]);
      circleRef.current.setRadius(geofence.radiusMeters);
      circleRef.current.setStyle(style);
    }
  }, [map, geofence, selected]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.remove();
        circleRef.current = null;
      }
    };
  }, []);

  return null;
}
