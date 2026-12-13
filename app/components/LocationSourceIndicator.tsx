"use client";

import { Satellite, RadioTower, Clock, MapPinOff } from "lucide-react";
import { PositionMode } from "../types/telemetry";

interface LocationSourceIndicatorProps {
  mode: PositionMode;
  compact?: boolean;
}

export default function LocationSourceIndicator({
  mode,
  compact = false,
}: LocationSourceIndicatorProps) {
  const styles: Record<
    PositionMode,
    { label: string; detail: string; classes: string; icon: typeof Satellite }
  > = {
    GPS: {
      label: "GPS",
      detail: "NEO-6M Satellite Fix",
      classes: "bg-[#dcfce7] text-[#166534] border-[#bbf7d0]",
      icon: Satellite,
    },
    CELLULAR: {
      label: "4G Cellular",
      detail: "A7670C Cell Tower Region (Lower Precision)",
      classes: "bg-[#e0f2fe] text-[#075985] border-[#bae6fd]",
      icon: RadioTower,
    },
    STALE: {
      label: "Stale",
      detail: "Last Known Position",
      classes: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
      icon: Clock,
    },
    UNAVAILABLE: {
      label: "Unavailable",
      detail: "No Live Coordinates",
      classes: "bg-[#e6e5e0] text-[#5a5852] border-[#cfcdc4]",
      icon: MapPinOff,
    },
  };

  const current = styles[mode];
  const Icon = current.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium leading-none whitespace-nowrap ${
        compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${current.classes}`}
      title={current.detail}
    >
      <Icon className="w-3 h-3 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{current.label}</span>
    </span>
  );
}
