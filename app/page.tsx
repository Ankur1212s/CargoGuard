"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Menu,
  X,
  Volume2,
  VolumeX,
  Download,
  AlertTriangle,
  ListFilter,
  PanelRight,
  RefreshCw,
} from "lucide-react";
import {
  GeofenceConfig,
  MapStyleMode,
  NavView,
  RRU_REFERENCE_LAT,
  RRU_REFERENCE_LON,
  TelemetryReading,
  TimeRange,
  groupReadingsByVehicle,
  isFallbackCoordinate,
} from "./types/telemetry";
import AppNavRail from "./components/AppNavRail";
import VehicleSidebar from "./components/VehicleSidebar";
import VehicleInfoPanel from "./components/VehicleInfoPanel";
import FleetSummaryView from "./components/FleetSummaryView";
import AccountSettingsView from "./components/AccountSettingsView";

const FleetMap = dynamic(() => import("./components/FleetMap"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-[#f7f7f4] text-[#5a5852] text-[13px]">
      Loading fleet map workspace...
    </div>
  ),
});

export default function CargoGuardFleetWorkspace() {
  const router = useRouter();
  const [operatorEmail, setOperatorEmail] = useState<string | null>(null);
  const [readings, setReadings] = useState<TelemetryReading[]>([]);
  const [isOnline, setIsOnline] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>("Syncing");

  const [activeView, setActiveView] = useState<NavView>("overview");
  const [navCollapsed, setNavCollapsed] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [showInfoPanel, setShowInfoPanel] = useState(true);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.email) {
          setOperatorEmail(data.user.email);
        }
      })
      .catch(() => {});
  }, []);

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  useEffect(() => {
    const syncViewport = () => {
      if (window.innerWidth < 768) {
        setShowInfoPanel(false);
      }
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [mapStyle, setMapStyle] = useState<MapStyleMode>("street");
  const [showGeofence, setShowGeofence] = useState(true);
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState(250);
  const [showHistory, setShowHistory] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRange>("live");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isAudioMuted, setIsAudioMuted] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const readingsRef = useRef<TelemetryReading[]>([]);

  const playAlertTone = useCallback(() => {
    if (isAudioMuted || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // Ignore browser autoplay restrictions
    }
  }, [isAudioMuted]);

  const fetchTelemetry = useCallback(async () => {
    try {
      const res = await fetch("/api/readings", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} while polling /api/readings`);
      }
      const data = await res.json();
      const rows: TelemetryReading[] = Array.isArray(data.readings)
        ? data.readings
        : [];
      const prev = readingsRef.current;

      let nextRows = prev;
      if (rows.length > 0) {
        // Merge across warm serverless instances by reading id so route history & latest state stay continuous
        const byId = new Map<string, TelemetryReading>();
        for (const r of prev) byId.set(r.id, r);
        for (const r of rows) byId.set(r.id, r);
        nextRows = Array.from(byId.values())
          .sort((a, b) => Date.parse(a.timestamp || "") - Date.parse(b.timestamp || ""))
          .slice(-200);
        readingsRef.current = nextRows;
        setReadings(nextRows);
      }

      const newest = nextRows.length > 0 ? nextRows[nextRows.length - 1] : null;
      const newestAgeSec = newest?.timestamp
        ? Math.max(0, (Date.now() - Date.parse(newest.timestamp)) / 1000)
        : Number.POSITIVE_INFINITY;
      setIsOnline(Boolean(data.is_online) || (nextRows.length > 0 && newestAgeSec <= 75));

      setErrorMessage(null);
      setLastSyncLabel(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      if (data.latest?.alert || data.latest?.motion || data.latest?.door_open === true) {
        playAlertTone();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Unable to reach telemetry endpoint.");
      setIsOnline(false);
    } finally {
      setIsLoading(false);
    }
  }, [playAlertTone]);

  useEffect(() => {
    fetchTelemetry();
    const timer = setInterval(fetchTelemetry, 4000);
    return () => clearInterval(timer);
  }, [fetchTelemetry]);

  const vehicles = useMemo(() => groupReadingsByVehicle(readings), [readings]);

  useEffect(() => {
    if (vehicles.length > 0 && (!selectedUnitId || !vehicles.some((v) => v.unitId === selectedUnitId))) {
      setSelectedUnitId(vehicles[0].unitId);
    }
  }, [vehicles, selectedUnitId]);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.unitId === selectedUnitId) || vehicles[0] || null,
    [vehicles, selectedUnitId]
  );

  const totalAlerts = useMemo(
    () => readings.filter((r) => r.alert || r.motion || r.door_open === true).length,
    [readings]
  );

  const activeBreachVehicle = useMemo(
    () => vehicles.find((v) => v.isBreached) || null,
    [vehicles]
  );

  const historyReadings = useMemo(() => {
    if (!selectedVehicle) return [];
    const now = Date.now();
    const list = selectedVehicle.readings;

    if (timeRange === "live") {
      return list.slice(-40);
    }
    if (timeRange === "1h") {
      return list.filter((r) => now - Date.parse(r.timestamp) <= 3600 * 1000);
    }
    if (timeRange === "6h") {
      return list.filter((r) => now - Date.parse(r.timestamp) <= 6 * 3600 * 1000);
    }
    if (timeRange === "24h") {
      return list.filter((r) => now - Date.parse(r.timestamp) <= 24 * 3600 * 1000);
    }
    if (timeRange === "custom") {
      const startMs = customStart ? Date.parse(customStart) : 0;
      const endMs = customEnd ? Date.parse(customEnd) : now;
      return list.filter((r) => {
        const ts = Date.parse(r.timestamp);
        return (!startMs || ts >= startMs) && (!endMs || ts <= endMs);
      });
    }
    return list;
  }, [selectedVehicle, timeRange, customStart, customEnd]);

  const geofence: GeofenceConfig = useMemo(() => {
    const lat = selectedVehicle?.latest.lat;
    const lon = selectedVehicle?.latest.lon;
    const hasReal =
      lat !== null &&
      lat !== undefined &&
      lon !== null &&
      lon !== undefined &&
      !isFallbackCoordinate(lat, lon);

    return {
      enabled: showGeofence,
      centerLat: hasReal ? (lat as number) : RRU_REFERENCE_LAT,
      centerLon: hasReal ? (lon as number) : RRU_REFERENCE_LON,
      radiusMeters: geofenceRadiusMeters,
      label: hasReal ? "Active Unit Perimeter" : "RRU Reference Sector",
    };
  }, [selectedVehicle, showGeofence, geofenceRadiusMeters]);

  const handleExportCSV = () => {
    if (readings.length === 0) return;
    const headers = [
      "ID",
      "Timestamp",
      "Unit_ID",
      "Alert",
      "Motion",
      "Door_Open",
      "Temp_C",
      "Humidity_Pct",
      "Lat",
      "Lon",
      "Location_Source",
    ];
    const rows = readings.map((r) => [
      r.id,
      r.timestamp,
      r.unit_id,
      r.alert ? "true" : "false",
      r.motion ? "true" : "false",
      r.door_open === true ? "true" : r.door_open === false ? "false" : "",
      r.temp ?? "",
      r.hum ?? "",
      r.lat ?? "",
      r.lon ?? "",
      r.loc_source ?? "",
    ]);
    const csv =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `cargoguard_telemetry_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const viewLabels: Record<NavView, string> = {
    overview: "Fleet Overview",
    summary: "Fleet Summary",
    alerts: "Security Alerts",
    audit: "Audit Log",
    settings: "Account Settings",
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#f7f7f4] text-[#26251e]">
      {/* Desktop Left Navigation Rail */}
      <div className="hidden md:flex h-full">
        <AppNavRail
          activeView={activeView}
          onSelectView={setActiveView}
          collapsed={navCollapsed}
          onToggleCollapse={() => setNavCollapsed((v) => !v)}
          alertCount={totalAlerts}
          isOnline={isOnline}
          onRefresh={fetchTelemetry}
          operatorEmail={operatorEmail}
          onSignOut={handleSignOut}
        />
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[1200] md:hidden flex">
          <div className="relative z-10 h-full bg-[#fafaf7]">
            <AppNavRail
              activeView={activeView}
              onSelectView={(v) => {
                setActiveView(v);
                setMobileNavOpen(false);
              }}
              collapsed={false}
              onToggleCollapse={() => setMobileNavOpen(false)}
              alertCount={totalAlerts}
              isOnline={isOnline}
              onRefresh={fetchTelemetry}
              operatorEmail={operatorEmail}
              onSignOut={handleSignOut}
            />
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/30"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Compact Enterprise Header Strip */}
        <header className="h-14 bg-[#ffffff] border-b border-[#e6e5e0] px-3 sm:px-4 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-9 h-9 flex-shrink-0 rounded-[8px] border border-[#cfcdc4] flex items-center justify-center text-[#26251e]"
            >
              <Menu className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <span className="text-[12px] font-medium text-[#6b685e] hidden sm:inline">
              Fleet
            </span>
            <span className="text-[#6b685e] hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="text-[14px] sm:text-[15px] font-semibold text-[#26251e] truncate">
              {viewLabels[activeView]}
            </h1>
            <span className="hidden lg:inline-flex items-center gap-1.5 ml-2 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#fafaf7] border border-[#e6e5e0] text-[#5a5852] font-mono-data">
              Synced {lastSyncLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            {activeView === "overview" && (
              <>
                <button
                  type="button"
                  onClick={() => setMobileListOpen((v) => !v)}
                  className="lg:hidden inline-flex items-center gap-1.5 h-9 px-2.5 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] text-[12px] font-medium text-[#26251e] whitespace-nowrap"
                >
                  <ListFilter className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Units ({vehicles.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowInfoPanel((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] hover:bg-[#fafaf7] text-[12px] font-medium text-[#26251e] whitespace-nowrap"
                >
                  <PanelRight className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">{showInfoPanel ? "Hide Panel" : "Show Panel"}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsAudioMuted((m) => !m)}
              aria-label={isAudioMuted ? "Enable alert chime" : "Mute alert chime"}
              title={isAudioMuted ? "Unmute alert chime" : "Mute alert chime"}
              className="hidden sm:flex w-9 h-9 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] hover:bg-[#fafaf7] text-[#26251e] items-center justify-center"
            >
              {isAudioMuted ? (
                <VolumeX className="w-4 h-4 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#26251e]" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={fetchTelemetry}
              aria-label="Sync telemetry"
              title="Sync now"
              className="hidden sm:flex w-9 h-9 rounded-[8px] border border-[#cfcdc4] bg-[#ffffff] hover:bg-[#fafaf7] text-[#26251e] items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={readings.length === 0}
              aria-label="Export CSV"
              className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-3 sm:px-3.5 rounded-[8px] bg-[#d04200] hover:bg-[#b53900] text-[#ffffff] text-[13px] font-medium disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          </div>
        </header>

        {/* Clean High-Contrast Security Incident Banner (no strobe/glow) */}
        {activeBreachVehicle && (
          <div
            role="alert"
            className="bg-[#fef2f2] border-b border-[#fecaca] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#991b1b]"
          >
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {activeBreachVehicle.latest.door_open && activeBreachVehicle.latest.motion
                  ? "Cargo door open & motion detected on "
                  : activeBreachVehicle.latest.door_open
                  ? "Cargo door opened on "
                  : "Cargo tamper detected on "}
                <strong className="font-semibold">{activeBreachVehicle.unitId}</strong>
                {activeBreachVehicle.latest.door_open ? " (Door Switch GPIO 32)" : " (Alert active)"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedUnitId(activeBreachVehicle.unitId);
                setActiveView("overview");
                setShowInfoPanel(true);
              }}
              className="h-7 px-2.5 rounded-[6px] bg-[#991b1b] text-[#ffffff] text-[12px] font-medium"
            >
              Inspect Unit
            </button>
          </div>
        )}

        {/* Workspace View Switcher */}
        {activeView === "overview" ? (
          <main className="flex-1 flex min-h-0 relative">
            {/* Desktop Left Vehicle Sidebar (~21% / 300px) */}
            <div className="hidden lg:block w-[300px] flex-shrink-0 h-full min-h-0">
              <VehicleSidebar
                vehicles={vehicles}
                selectedUnitId={selectedVehicle?.unitId || null}
                onSelectVehicle={(id) => {
                  setSelectedUnitId(id);
                  setShowInfoPanel(true);
                }}
                isLoading={isLoading}
                errorMessage={errorMessage}
                onRetry={fetchTelemetry}
              />
            </div>

            {/* Tablet/Mobile Slide-Over Vehicle List */}
            {mobileListOpen && (
              <div className="fixed inset-0 z-[1100] lg:hidden flex">
                <div className="w-[320px] max-w-[85vw] h-full bg-[#ffffff] relative z-10 flex flex-col">
                  <div className="px-4 py-2 border-b border-[#e6e5e0] flex justify-end">
                    <button
                      type="button"
                      onClick={() => setMobileListOpen(false)}
                      aria-label="Close vehicle list"
                      className="w-8 h-8 rounded-[8px] border border-[#e6e5e0] flex items-center justify-center text-[#26251e]"
                    >
                      <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0">
                    <VehicleSidebar
                      vehicles={vehicles}
                      selectedUnitId={selectedVehicle?.unitId || null}
                      onSelectVehicle={(id) => {
                        setSelectedUnitId(id);
                        setMobileListOpen(false);
                        setShowInfoPanel(true);
                      }}
                      isLoading={isLoading}
                      errorMessage={errorMessage}
                      onRetry={fetchTelemetry}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss vehicle list"
                  onClick={() => setMobileListOpen(false)}
                  className="flex-1 bg-black/30"
                />
              </div>
            )}

            {/* Center Interactive Map (~54%+ width) */}
            <FleetMap
              vehicles={vehicles}
              selectedVehicle={selectedVehicle}
              onSelectVehicle={(id) => {
                setSelectedUnitId(id);
                setShowInfoPanel(true);
              }}
              historyReadings={historyReadings}
              mapStyle={mapStyle}
              onMapStyleChange={setMapStyle}
              showGeofence={showGeofence}
              onToggleGeofence={() => setShowGeofence((v) => !v)}
              geofence={geofence}
              onGeofenceRadiusChange={setGeofenceRadiusMeters}
              showHistory={showHistory}
              onToggleHistory={() => setShowHistory((v) => !v)}
              timeRange={timeRange}
              onTimeRangeChange={setTimeRange}
              customStart={customStart}
              customEnd={customEnd}
              onCustomRangeChange={(s, e) => {
                setCustomStart(s);
                setCustomEnd(e);
              }}
              showInfoPanel={showInfoPanel}
              onToggleInfoPanel={() => setShowInfoPanel((v) => !v)}
              onSelectViewDetails={() => setShowInfoPanel(true)}
            />

            {/* Right Contextual Vehicle Information Panel (~310px desktop, drawer on tablet/mobile) */}
            {showInfoPanel && (
              <>
                <div className="hidden md:block w-[300px] flex-shrink-0 h-full min-h-0">
                  <VehicleInfoPanel
                    vehicle={selectedVehicle}
                    geofence={geofence}
                    onClose={() => setShowInfoPanel(false)}
                  />
                </div>
                <div className="md:hidden fixed inset-x-0 bottom-0 z-[1050] max-h-[62vh] rounded-t-[12px] border-t border-[#cfcdc4] bg-[#ffffff] flex flex-col overflow-hidden">
                  <VehicleInfoPanel
                    vehicle={selectedVehicle}
                    geofence={geofence}
                    onClose={() => setShowInfoPanel(false)}
                  />
                </div>
              </>
            )}
          </main>
        ) : activeView === "settings" ? (
          <AccountSettingsView operatorEmail={operatorEmail} />
        ) : (
          <FleetSummaryView
            readings={readings}
            isOnline={isOnline}
            activeTab={activeView === "alerts" ? "alerts" : activeView === "audit" ? "audit" : "summary"}
            onTabChange={(tab) => setActiveView(tab)}
          />
        )}
      </div>
    </div>
  );
}
