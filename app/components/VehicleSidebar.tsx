"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, ArrowUpDown, RefreshCw, Truck } from "lucide-react";
import {
  VehicleFilterStatus,
  VehicleSortKey,
  VehicleSummary,
} from "../types/telemetry";
import VehicleListItem from "./VehicleListItem";

interface VehicleSidebarProps {
  vehicles: VehicleSummary[];
  selectedUnitId: string | null;
  onSelectVehicle: (unitId: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  className?: string;
}

export default function VehicleSidebar({
  vehicles,
  selectedUnitId,
  onSelectVehicle,
  isLoading,
  errorMessage,
  onRetry,
  className = "",
}: VehicleSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<VehicleFilterStatus>("ALL");
  const [sortBy, setSortBy] = useState<VehicleSortKey>("recent");
  const [showFilters, setShowFilters] = useState(true);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (statusFilter === "ONLINE" && !v.isOnline) return false;
      if (statusFilter === "OFFLINE" && v.isOnline) return false;
      if (statusFilter === "ALERT" && !v.isBreached && v.alertCount === 0) return false;
      if (q) {
        const hay = `${v.unitId} ${v.latest.loc_source || ""} ${v.latest.lat ?? ""} ${v.latest.lon ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "unit") return a.unitId.localeCompare(b.unitId);
      if (sortBy === "alert") {
        if (a.isBreached !== b.isBreached) return a.isBreached ? -1 : 1;
        return b.alertCount - a.alertCount;
      }
      return Date.parse(b.latest.timestamp || "") - Date.parse(a.latest.timestamp || "");
    });
  }, [vehicles, searchQuery, statusFilter, sortBy]);

  const filterOptions: { id: VehicleFilterStatus; label: string }[] = [
    { id: "ALL", label: "All" },
    { id: "ONLINE", label: "Online" },
    { id: "OFFLINE", label: "Offline" },
    { id: "ALERT", label: "Alerts" },
  ];

  return (
    <aside
      aria-label="Vehicles"
      className={`flex flex-col bg-[#ffffff] border-r border-[#e6e5e0] h-full min-h-0 ${className}`}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-[#e6e5e0] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#26251e] tracking-[-0.01em]">
              Vehicles
            </h2>
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e6e5e0] text-[#26251e] font-mono-data">
              {vehicles.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            aria-label="Toggle vehicle filters"
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-[12px] font-medium transition-colors ${
              showFilters
                ? "bg-[#fafaf7] border-[#cfcdc4] text-[#26251e]"
                : "bg-[#ffffff] border-[#e6e5e0] text-[#5a5852] hover:bg-[#fafaf7]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Filter</span>
          </button>
        </div>

        {/* Search Input (40px touch height, 8px radius) */}
        <div className="relative">
          <label htmlFor="vehicle-search" className="sr-only">
            Search vehicles
          </label>
          <Search
            className="w-4 h-4 text-[#6b685e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            id="vehicle-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${vehicles.length || 0} units...`}
            className="w-full h-10 pl-9 pr-3 rounded-[8px] bg-[#ffffff] border border-[#cfcdc4] text-[14px] text-[#26251e] placeholder:text-[#6b685e] focus:border-[#26251e] focus:outline-none"
          />
        </div>

        {/* Status Filters & Sort */}
        {showFilters && (
          <div className="space-y-2.5 pt-0.5">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status filters">
              {filterOptions.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    aria-pressed={active}
                    className={`h-7 px-2.5 rounded-[6px] text-[12px] font-medium border transition-colors ${
                      active
                        ? "bg-[#26251e] text-[#ffffff] border-[#26251e]"
                        : "bg-[#ffffff] text-[#5a5852] border-[#e6e5e0] hover:border-[#cfcdc4] hover:text-[#26251e]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[12px] text-[#5a5852]">
              <label htmlFor="vehicle-sort" className="inline-flex items-center gap-1.5 font-medium">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
                <span>Sort</span>
              </label>
              <select
                id="vehicle-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as VehicleSortKey)}
                className="h-7 px-2 rounded-[6px] border border-[#e6e5e0] bg-[#ffffff] text-[12px] text-[#26251e] font-medium"
              >
                <option value="recent">Last updated</option>
                <option value="unit">Unit ID (A–Z)</option>
                <option value="alert">Security alerts first</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Scrollable List Body */}
      <div className="flex-1 overflow-y-auto cg-scrollbar min-h-0">
        {isLoading && vehicles.length === 0 ? (
          <div className="p-4 space-y-3" role="status" aria-label="Loading vehicles">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="p-3 rounded-[8px] border border-[#efeee8] bg-[#fafaf7] animate-pulse space-y-2"
              >
                <div className="h-4 w-28 bg-[#e6e5e0] rounded" />
                <div className="h-3 w-44 bg-[#efeee8] rounded" />
                <div className="h-3 w-36 bg-[#efeee8] rounded" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="p-5 m-4 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] space-y-2.5">
            <div className="text-[13px] font-semibold text-[#991b1b]">
              Telemetry stream unavailable
            </div>
            <p className="text-[12px] text-[#7f1d1d] leading-relaxed">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[#26251e] text-[#ffffff] text-[12px] font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Retry sync</span>
            </button>
          </div>
        ) : vehicles.length === 0 ? (
          <div className="p-6 text-center space-y-2.5">
            <div className="w-10 h-10 mx-auto rounded-full bg-[#fafaf7] border border-[#e6e5e0] flex items-center justify-center text-[#5a5852]">
              <Truck className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="text-[14px] font-semibold text-[#26251e]">
              Waiting for device telemetry
            </div>
            <p className="text-[12px] text-[#5a5852] leading-relaxed">
              No readings have arrived at <code className="font-mono-data">/api/readings</code> yet.
              Once CARGOGUARD-01 transmits over 4G LTE, the unit appears here.
            </p>
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="p-6 text-center space-y-2">
            <div className="text-[13px] font-semibold text-[#26251e]">
              No matching vehicles
            </div>
            <p className="text-[12px] text-[#5a5852]">
              No units match &ldquo;{searchQuery || statusFilter}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              className="inline-flex items-center h-8 px-3 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] text-[12px] font-medium text-[#26251e] hover:bg-[#fafaf7]"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div>
            {filteredVehicles.map((vehicle) => (
              <VehicleListItem
                key={vehicle.unitId}
                vehicle={vehicle}
                selected={vehicle.unitId === selectedUnitId}
                onSelect={onSelectVehicle}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
