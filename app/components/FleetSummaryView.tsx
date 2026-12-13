"use client";

import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  TelemetryReading,
  classifyPositionMode,
  formatTimestampCompact,
} from "../types/telemetry";
import VehicleStatusBadge from "./VehicleStatusBadge";
import LocationSourceIndicator from "./LocationSourceIndicator";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

interface FleetSummaryViewProps {
  readings: TelemetryReading[];
  isOnline: boolean;
  activeTab: "summary" | "alerts" | "audit";
  onTabChange: (tab: "summary" | "alerts" | "audit") => void;
}

function formatLocalChartTime(ts?: string): string {
  if (!ts) return "--";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "--";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export default function FleetSummaryView({
  readings,
  isOnline,
  activeTab,
  onTabChange,
}: FleetSummaryViewProps) {
  const [auditFilter, setAuditFilter] = useState<"ALL" | "BREACH">("ALL");

  const stats = useMemo(() => {
    const validTemps = readings
      .map((r) => r.temp)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
    const validHums = readings
      .map((r) => r.hum)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));

    const avgTemp =
      validTemps.length > 0
        ? (validTemps.reduce((a, b) => a + b, 0) / validTemps.length).toFixed(1)
        : "Unavailable";
    const avgHum =
      validHums.length > 0
        ? (validHums.reduce((a, b) => a + b, 0) / validHums.length).toFixed(1)
        : "Unavailable";

    const breachCount = readings.filter(
      (r) => r.alert || r.motion || r.door_open === true
    ).length;
    const secureCount = Math.max(0, readings.length - breachCount);
    const gpsCount = readings.filter(
      (r) => (r.loc_source || "").toUpperCase() === "GPS"
    ).length;

    return { avgTemp, avgHum, breachCount, secureCount, gpsCount };
  }, [readings]);

  const recentSlice = useMemo(
    () =>
      [...readings]
        .sort((a, b) => Date.parse(a.timestamp || "") - Date.parse(b.timestamp || ""))
        .slice(-10),
    [readings]
  );
  const topRows = useMemo(
    () =>
      [...readings]
        .sort((a, b) => Date.parse(b.timestamp || "") - Date.parse(a.timestamp || ""))
        .slice(0, 4),
    [readings]
  );

  const tempChartData = useMemo(
    () => ({
      labels: recentSlice.map((r) => formatLocalChartTime(r.timestamp)),
      datasets: [
        {
          label: "Temp (°C)",
          data: recentSlice.map((r) => r.temp ?? 0),
          backgroundColor: "#0b6bcb",
          borderRadius: 2,
        },
      ],
    }),
    [recentSlice]
  );

  const humChartData = useMemo(
    () => ({
      labels: recentSlice.map((r) => formatLocalChartTime(r.timestamp)),
      datasets: [
        {
          label: "Humidity (%)",
          data: recentSlice.map((r) => r.hum ?? 0),
          backgroundColor: "#0b6bcb",
          borderRadius: 2,
        },
      ],
    }),
    [recentSlice]
  );

  const securityDoughnutData = useMemo(
    () => ({
      labels: ["Secure", "Tamper Alert"],
      datasets: [
        {
          data:
            readings.length > 0
              ? [stats.secureCount, stats.breachCount]
              : [1, 0],
          backgroundColor:
            readings.length > 0 ? ["#10b981", "#dc2626"] : ["#e6e5e0", "#e6e5e0"],
          borderWidth: 0,
          cutout: "66%",
        },
      ],
    }),
    [readings.length, stats.secureCount, stats.breachCount]
  );

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#6b685e", font: { size: 10 }, maxTicksLimit: 4 },
      },
      y: {
        grid: { color: "#efeee8" },
        ticks: { color: "#6b685e", font: { size: 10 } },
      },
    },
  };

  const filteredLog = useMemo(() => {
    const base =
      activeTab === "alerts" || auditFilter === "BREACH"
        ? readings.filter((r) => r.alert || r.motion || r.door_open === true)
        : readings;
    return [...base].reverse().slice(0, 50);
  }, [readings, activeTab, auditFilter]);

  return (
    <div className="flex-1 overflow-y-auto cg-scrollbar bg-[#f7f7f4]">
      <div className="max-w-[1240px] mx-auto px-6 py-6 space-y-6">
        {/* Top Section Header (Samsara Fleet Summary parity, single Live badge) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e6e5e0] pb-4">
          <div>
            <h1 className="text-[26px] font-normal tracking-[-0.02em] text-[#26251e]">
              {activeTab === "alerts"
                ? "Security Alerts"
                : activeTab === "audit"
                ? "Telemetry Audit Log"
                : "Fleet Summary"}
            </h1>
            <div className="mt-3 flex items-center gap-6 text-[14px]">
              {(
                [
                  { id: "summary", label: "Overview" },
                  { id: "alerts", label: "Security Alerts" },
                  { id: "audit", label: "Audit Log" },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`pb-2 border-b-2 font-medium transition-colors ${
                      active
                        ? "border-[#26251e] text-[#26251e]"
                        : "border-transparent text-[#6b685e] hover:text-[#26251e]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[6px] text-[12px] font-semibold ${
              isOnline
                ? "bg-[#dcfce7] text-[#166534] border border-[#bbf7d0]"
                : "bg-[#e6e5e0] text-[#5a5852] border border-[#cfcdc4]"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? "bg-[#16a34a]" : "bg-[#6b685e]"
              }`}
              aria-hidden="true"
            />
            {isOnline ? "Live" : "Standby"}
          </span>
        </div>

        {/* 3-Column Enterprise Summary Cards (matches Image 1: hero number + chart + compact table) */}
        {activeTab === "summary" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Ambient Temperature */}
            <div className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15px] font-semibold text-[#26251e]">
                  Ambient Temperature
                </h2>
                <button
                  type="button"
                  onClick={() => onTabChange("audit")}
                  className="text-[12px] text-[#5a5852] underline hover:text-[#26251e]"
                >
                  View Details
                </button>
              </div>
              <div className="text-center py-1.5">
                <div className="text-[12px] text-[#6b685e]">Avg Temperature</div>
                <div className="text-[28px] font-normal tracking-[-0.02em] text-[#26251e] font-mono-data">
                  {stats.avgTemp === "Unavailable" ? "Unavailable" : `${stats.avgTemp} °C`}
                </div>
              </div>
              <div className="h-32 mt-2">
                {recentSlice.length > 0 ? (
                  <Bar data={tempChartData} options={barOptions} />
                ) : (
                  <div className="h-full flex items-center justify-center text-[12px] text-[#6b685e] bg-[#fafaf7] rounded-[8px] border border-[#efeee8]">
                    No temperature readings yet
                  </div>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-[#efeee8]">
                <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b685e] pb-1.5">
                  <span>Recent Units</span>
                  <span>Temp</span>
                </div>
                <div className="divide-y divide-[#efeee8] text-[12px]">
                  {topRows.length === 0 ? (
                    <div className="py-2 text-[#6b685e]">Unavailable</div>
                  ) : (
                    topRows.map((row) => (
                      <div key={row.id} className="py-1.5 flex justify-between">
                        <span className="text-[#26251e] font-medium">{row.unit_id}</span>
                        <span className="font-mono-data text-[#5a5852]">
                          {row.temp !== null ? `${row.temp.toFixed(1)} °C` : "N/A"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Card 2: Cargo Humidity */}
            <div className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15px] font-semibold text-[#26251e]">
                  Cargo Humidity
                </h2>
                <button
                  type="button"
                  onClick={() => onTabChange("audit")}
                  className="text-[12px] text-[#5a5852] underline hover:text-[#26251e]"
                >
                  View Details
                </button>
              </div>
              <div className="text-center py-1.5">
                <div className="text-[12px] text-[#6b685e]">Avg Humidity</div>
                <div className="text-[28px] font-normal tracking-[-0.02em] text-[#26251e] font-mono-data">
                  {stats.avgHum === "Unavailable" ? "Unavailable" : `${stats.avgHum} %`}
                </div>
              </div>
              <div className="h-32 mt-2">
                {recentSlice.length > 0 ? (
                  <Bar data={humChartData} options={barOptions} />
                ) : (
                  <div className="h-full flex items-center justify-center text-[12px] text-[#6b685e] bg-[#fafaf7] rounded-[8px] border border-[#efeee8]">
                    No humidity readings yet
                  </div>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-[#efeee8]">
                <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b685e] pb-1.5">
                  <span>Recent Units</span>
                  <span>Humidity</span>
                </div>
                <div className="divide-y divide-[#efeee8] text-[12px]">
                  {topRows.length === 0 ? (
                    <div className="py-2 text-[#6b685e]">Unavailable</div>
                  ) : (
                    topRows.map((row) => (
                      <div key={row.id} className="py-1.5 flex justify-between">
                        <span className="text-[#26251e] font-medium">{row.unit_id}</span>
                        <span className="font-mono-data text-[#5a5852]">
                          {row.hum !== null ? `${row.hum.toFixed(0)} %` : "N/A"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Card 3: Security & Tamper Status */}
            <div className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[15px] font-semibold text-[#26251e]">
                  Security Violations
                </h2>
                <button
                  type="button"
                  onClick={() => onTabChange("alerts")}
                  className="text-[12px] text-[#5a5852] underline hover:text-[#26251e]"
                >
                  View Details
                </button>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <div className="relative w-28 h-28 flex-shrink-0">
                  <Doughnut
                    data={securityDoughnutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: true,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <div>
                    <div className="text-[12px] text-[#6b685e]">Tamper Alerts</div>
                    <div className="text-[28px] font-normal tracking-[-0.02em] text-[#26251e] font-mono-data leading-tight">
                      {stats.breachCount}
                    </div>
                  </div>
                  <div className="space-y-1 text-[12px]">
                    <div className="flex items-center gap-1.5 text-[#26251e]">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#10b981]" aria-hidden="true" />
                      <span>Secure ({stats.secureCount})</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#26251e]">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#dc2626]" aria-hidden="true" />
                      <span>Alerts ({stats.breachCount})</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-auto pt-3 border-t border-[#efeee8]">
                <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b685e] pb-1.5">
                  <span>Recent Telemetry</span>
                  <span>Source</span>
                </div>
                <div className="divide-y divide-[#efeee8] text-[12px]">
                  {topRows.length === 0 ? (
                    <div className="py-2 text-[#6b685e]">Unavailable</div>
                  ) : (
                    topRows.map((row) => (
                      <div key={row.id} className="py-1.5 flex justify-between items-center">
                        <span className="text-[#26251e] font-medium">{row.unit_id}</span>
                        <LocationSourceIndicator mode={classifyPositionMode(row)} compact />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabular Audit / Alert Table */}
        <div className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e6e5e0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#26251e]">
                {activeTab === "alerts" ? "Security & Tamper Events" : "Telemetry Audit Log"}
              </h2>
              <p className="text-[12px] text-[#6b685e]">
                Live buffer from <code className="font-mono-data">/api/readings</code>
              </p>
            </div>

            {activeTab !== "alerts" && (
              <div className="inline-flex rounded-[8px] border border-[#e6e5e0] bg-[#fafaf7] p-0.5">
                <button
                  type="button"
                  onClick={() => setAuditFilter("ALL")}
                  className={`h-8 px-3 rounded-[6px] text-[12px] font-medium ${
                    auditFilter === "ALL"
                      ? "bg-[#ffffff] text-[#26251e] border border-[#e6e5e0]"
                      : "text-[#5a5852]"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter("BREACH")}
                  className={`h-8 px-3 rounded-[6px] text-[12px] font-medium ${
                    auditFilter === "BREACH"
                      ? "bg-[#ffffff] text-[#26251e] border border-[#e6e5e0]"
                      : "text-[#5a5852]"
                  }`}
                >
                  Tamper Only
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#fafaf7] border-b border-[#e6e5e0] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b685e]">
                <tr>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Unit</th>
                  <th className="py-2.5 px-4">Security</th>
                  <th className="py-2.5 px-4">Door</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Coordinates</th>
                  <th className="py-2.5 px-4">Temp / Hum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efeee8]">
                {filteredLog.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-[#6b685e]">
                      No telemetry records match this view.
                    </td>
                  </tr>
                ) : (
                  filteredLog.map((r) => {
                    const mode = classifyPositionMode(r);
                    const isIncident = Boolean(r.alert || r.motion || r.door_open === true);
                    return (
                      <tr key={r.id} className="hover:bg-[#fafaf7]">
                        <td className="py-2.5 px-4 font-mono-data text-[12px] text-[#5a5852] whitespace-nowrap">
                          {formatTimestampCompact(r.timestamp)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#26251e]">
                          {r.unit_id}
                        </td>
                        <td className="py-2.5 px-4">
                          <VehicleStatusBadge
                            variant={isIncident ? "breach" : "secure"}
                            compact
                          />
                        </td>
                        <td className="py-2.5 px-4 font-mono-data text-[12px]">
                          {r.door_open === true ? (
                            <span className="text-[#991b1b] font-semibold">Open</span>
                          ) : r.door_open === false ? (
                            <span className="text-[#166534] font-medium">Closed</span>
                          ) : (
                            <span className="text-[#6b685e]">N/A</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <LocationSourceIndicator mode={mode} compact />
                        </td>
                        <td className="py-2.5 px-4 font-mono-data text-[12px] text-[#26251e]">
                          {r.lat !== null && r.lon !== null
                            ? `${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}`
                            : "Unavailable"}
                        </td>
                        <td className="py-2.5 px-4 font-mono-data text-[12px] text-[#5a5852]">
                          {r.temp !== null ? `${r.temp.toFixed(1)}°C` : "N/A"} /{" "}
                          {r.hum !== null ? `${r.hum.toFixed(0)}%` : "N/A"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
