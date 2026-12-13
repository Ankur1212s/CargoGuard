"use client";

import { ShieldAlert, ShieldCheck, Radio, Clock } from "lucide-react";

interface VehicleStatusBadgeProps {
  variant: "secure" | "breach" | "online" | "offline" | "stale";
  label?: string;
  compact?: boolean;
}

export default function VehicleStatusBadge({
  variant,
  label,
  compact = false,
}: VehicleStatusBadgeProps) {
  const config = {
    secure: {
      bg: "bg-[#dcfce7] text-[#166534] border-[#bbf7d0]",
      icon: ShieldCheck,
      defaultLabel: "Secure",
    },
    online: {
      bg: "bg-[#dcfce7] text-[#166534] border-[#bbf7d0]",
      icon: Radio,
      defaultLabel: "Online",
    },
    breach: {
      bg: "bg-[#fee2e2] text-[#991b1b] border-[#fecaca]",
      icon: ShieldAlert,
      defaultLabel: "Tamper Alert",
    },
    stale: {
      bg: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
      icon: Clock,
      defaultLabel: "Stale",
    },
    offline: {
      bg: "bg-[#e6e5e0] text-[#5a5852] border-[#cfcdc4]",
      icon: Clock,
      defaultLabel: "Offline",
    },
  }[variant];

  const Icon = config.icon;
  const text = label || config.defaultLabel;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium leading-none whitespace-nowrap ${
        compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${config.bg}`}
    >
      <Icon className="w-3 h-3 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
