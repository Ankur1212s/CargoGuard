"use client";

import {
  Map,
  BarChart3,
  ShieldAlert,
  FileText,
  Truck,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  LogOut,
  Settings,
} from "lucide-react";
import { NavView } from "../types/telemetry";

interface AppNavRailProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  alertCount: number;
  isOnline: boolean;
  onRefresh: () => void;
  operatorEmail?: string | null;
  onSignOut?: () => void;
}

export default function AppNavRail({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  alertCount,
  isOnline,
  onRefresh,
  operatorEmail,
  onSignOut,
}: AppNavRailProps) {
  const navItems: {
    id: NavView;
    label: string;
    icon: typeof Map;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: Map },
    { id: "summary", label: "Fleet Summary", icon: BarChart3 },
    {
      id: "alerts",
      label: "Security Alerts",
      icon: ShieldAlert,
      badge: alertCount > 0 ? alertCount : undefined,
    },
    { id: "audit", label: "Audit Log", icon: FileText },
    { id: "settings", label: "Account Settings", icon: Settings },
  ];

  return (
    <nav
      aria-label="Primary fleet navigation"
      className={`bg-[#fafaf7] border-r border-[#e6e5e0] flex flex-col justify-between flex-shrink-0 transition-[width] duration-150 ${
        collapsed ? "w-16" : "w-52"
      }`}
    >
      <div>
        {/* Brand Header */}
        <div className="h-14 px-3.5 border-b border-[#e6e5e0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#26251e] text-[#ffffff] flex items-center justify-center flex-shrink-0 relative">
              <Truck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span
                className="w-2 h-2 rounded-full bg-[#f54e00] absolute -top-0.5 -right-0.5 border border-[#fafaf7]"
                aria-hidden="true"
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#26251e] leading-tight truncate">
                  CargoGuard
                </div>
                <div className="text-[11px] text-[#6b685e] leading-tight">
                  Fleet Operations
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh telemetry"
              title="Refresh telemetry"
              className="w-7 h-7 rounded-[6px] text-[#5a5852] hover:bg-[#e6e5e0]/60 flex items-center justify-center"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className="p-2 space-y-1">
          {!collapsed && (
            <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6b685e]">
              Fleet
            </div>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={`w-full h-10 px-2.5 rounded-[8px] flex items-center justify-between text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-[#e6e5e0]/80 text-[#26251e]"
                    : "text-[#5a5852] hover:bg-[#efeee8] hover:text-[#26251e]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#fee2e2] text-[#991b1b] text-[11px] font-semibold font-mono-data">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Status, Operator Sign-Out & Collapse Control */}
      <div className="p-2.5 border-t border-[#e6e5e0] space-y-2">
        {!collapsed && (
          <div className="px-2.5 py-2 rounded-[8px] bg-[#ffffff] border border-[#e6e5e0] flex items-center justify-between text-[12px]">
            <span className="text-[#5a5852]">4G Stream</span>
            <span
              className={`inline-flex items-center gap-1.5 font-medium ${
                isOnline ? "text-[#166534]" : "text-[#6b685e]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline ? "bg-[#16a34a]" : "bg-[#a09c92]"
                }`}
                aria-hidden="true"
              />
              {isOnline ? "Live" : "Standby"}
            </span>
          </div>
        )}

        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title={collapsed ? "Sign out" : operatorEmail || "Sign out"}
            className="w-full h-9 px-2.5 rounded-[8px] border border-[#e6e5e0] bg-[#ffffff] hover:bg-[#fef2f2] hover:border-[#fecaca] text-[#5a5852] hover:text-[#991b1b] flex items-center justify-center gap-2 text-[12px] font-medium transition-colors"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {!collapsed && <span className="truncate">Sign out</span>}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand navigation rail" : "Collapse navigation rail"}
          className="w-full h-9 px-2.5 rounded-[8px] border border-[#e6e5e0] bg-[#ffffff] hover:bg-[#f3f2ec] text-[#5a5852] hover:text-[#26251e] flex items-center justify-center gap-2 text-[12px] font-medium"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </nav>
  );
}
