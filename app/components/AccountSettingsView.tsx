"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, CheckCircle2, AlertCircle, User, RefreshCw } from "lucide-react";
import { formatTimestampCompact } from "../types/telemetry";

interface AccountSettingsViewProps {
  operatorEmail: string | null;
}

export default function AccountSettingsView({
  operatorEmail,
}: AccountSettingsViewProps) {
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const [alertPhone, setAlertPhone] = useState("");
  const [savedPhone, setSavedPhone] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [updatedBy, setUpdatedBy] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const normalizePhone = (raw: string) => raw.trim().replace(/[\s\-().]/g, "");

  const validatePhone = (raw: string): string | null => {
    const cleaned = normalizePhone(raw);
    if (!cleaned) return "SMS alert phone number is required.";
    if (!cleaned.startsWith("+")) {
      return "Include the country code starting with + (e.g., +91XXXXXXXXXX).";
    }
    if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
      return "Enter a valid phone number with 8 to 15 digits after +.";
    }
    return null;
  };

  const fetchSettings = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} while loading settings`);
      }
      const data = await res.json();
      setAlertPhone(data.alertPhone || "");
      setSavedPhone(data.alertPhone || null);
      setUpdatedAt(data.updatedAt || null);
      setUpdatedBy(data.updatedBy || null);
    } catch (err: any) {
      setLoadError(err?.message || "Unable to load account settings.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handlePhoneChange = (value: string) => {
    setAlertPhone(value);
    setServerError(null);
    setSaveSuccess(null);
    if (touched || fieldError) {
      setFieldError(validatePhone(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setServerError(null);
    setSaveSuccess(null);

    const err = validatePhone(alertPhone);
    setFieldError(err);
    if (err) {
      phoneInputRef.current?.focus();
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertPhone: normalizePhone(alertPhone) }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.field === "alertPhone") {
          setFieldError(data.message || "Invalid phone number.");
          phoneInputRef.current?.focus();
        } else {
          setServerError(data.message || "Unable to save settings.");
        }
        return;
      }

      setAlertPhone(data.alertPhone);
      setSavedPhone(data.alertPhone);
      setUpdatedAt(data.updatedAt);
      setUpdatedBy(data.updatedBy);
      setSaveSuccess(
        `Saved ${data.alertPhone}. Your ESP32 will sync this number on its next 4G upload.`
      );
    } catch {
      setServerError("Network error while saving settings. Please retry.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto cg-scrollbar bg-[#f7f7f4]">
      <div className="max-w-[760px] mx-auto px-6 py-6 space-y-6">
        <div className="border-b border-[#e6e5e0] pb-4">
          <h1 className="text-[26px] font-normal tracking-[-0.02em] text-[#26251e]">
            Account Settings
          </h1>
          <p className="text-[14px] text-[#5a5852] mt-1">
            Manage your operator profile and the SMS alert destination synced to CargoGuard hardware.
          </p>
        </div>

        {/* Operator Profile Card */}
        <section className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[#26251e]">
            <User className="w-4 h-4 text-[#5a5852]" strokeWidth={1.75} aria-hidden="true" />
            <h2>Operator Account</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[13px]">
            <div className="rounded-[8px] border border-[#efeee8] bg-[#fafaf7] px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b685e]">
                Signed-in Email
              </div>
              <div className="mt-1 font-mono-data text-[#26251e]">
                {operatorEmail || "operator@cargoguard.local"}
              </div>
            </div>
            <div className="rounded-[8px] border border-[#efeee8] bg-[#fafaf7] px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b685e]">
                Role
              </div>
              <div className="mt-1 text-[#26251e] font-medium">Fleet Operator</div>
            </div>
          </div>
        </section>

        {/* SMS Alert Phone Number Card */}
        <section className="bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#efeee8]">
            <div>
              <div className="flex items-center gap-2 text-[15px] font-semibold text-[#26251e]">
                <Phone className="w-4 h-4 text-[#5a5852]" strokeWidth={1.75} aria-hidden="true" />
                <h2>SMS Intrusion & Door Alert Number</h2>
              </div>
              <p className="text-[13px] text-[#5a5852] mt-1">
                All PIR tamper and door-open SMS alerts from CARGOGUARD-01 will be dispatched only to this number.
              </p>
            </div>
            {savedPhone ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#166534] border border-[#bbf7d0] text-[11px] font-semibold font-mono-data whitespace-nowrap">
                Active: {savedPhone}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#fef3c7] text-[#92400e] border border-[#fde68a] text-[11px] font-semibold whitespace-nowrap">
                Not configured
              </span>
            )}
          </div>

          {isLoading ? (
            <div className="py-6 text-[13px] text-[#5a5852]" role="status">
              Loading current alert settings...
            </div>
          ) : loadError ? (
            <div className="mt-4 p-4 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-[13px] space-y-2.5">
              <div className="font-semibold">Unable to load settings</div>
              <div>{loadError}</div>
              <button
                type="button"
                onClick={fetchSettings}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[#26251e] text-[#ffffff] text-[12px] font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="p-3 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-[13px] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              {saveSuccess && (
                <div
                  role="status"
                  className="p-3 rounded-[8px] bg-[#dcfce7] border border-[#bbf7d0] text-[#166534] text-[13px] flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="alert-phone-input"
                  className="block text-[13px] font-medium text-[#26251e]"
                >
                  Alert Recipient Mobile Number (E.164 format)
                </label>
                <input
                  ref={phoneInputRef}
                  id="alert-phone-input"
                  name="alertPhone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={alertPhone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  onBlur={() => {
                    setTouched(true);
                    setFieldError(validatePhone(alertPhone));
                  }}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? "alert-phone-error" : "alert-phone-hint"}
                  placeholder="+91XXXXXXXXXX"
                  className={`w-full sm:max-w-sm h-11 px-3.5 rounded-[8px] bg-[#ffffff] border text-[14px] font-mono-data text-[#26251e] placeholder:text-[#6b685e] focus:outline-none ${
                    fieldError
                      ? "border-[#cf2d56] focus:border-[#cf2d56]"
                      : "border-[#cfcdc4] focus:border-[#26251e]"
                  }`}
                />
                {fieldError ? (
                  <p
                    id="alert-phone-error"
                    role="alert"
                    className="text-[12px] text-[#991b1b] font-medium"
                  >
                    {fieldError}
                  </p>
                ) : (
                  <p id="alert-phone-hint" className="text-[12px] text-[#6b685e]">
                    Include the leading + country code (for example, +91 followed by 10 digits).
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-11 px-5 rounded-[8px] bg-[#d04200] hover:bg-[#b53900] text-[#ffffff] text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSaving ? "Saving..." : "Save Phone Number"}
                </button>

                {updatedAt && (
                  <span className="text-[12px] text-[#6b685e] font-mono-data">
                    Last updated {formatTimestampCompact(updatedAt)}
                    {updatedBy ? ` by ${updatedBy}` : ""}
                  </span>
                )}
              </div>

              <div role="status" aria-live="polite" className="sr-only">
                {isSaving ? "Saving SMS alert phone number..." : ""}
              </div>

              <div className="mt-4 p-3 rounded-[8px] bg-[#fafaf7] border border-[#efeee8] text-[12px] text-[#5a5852] leading-relaxed">
                On its next 4G telemetry upload (~9 seconds), the ESP32 reads{" "}
                <code className="font-mono-data text-[#26251e]">alert_phone</code> from{" "}
                <code className="font-mono-data text-[#26251e]">POST /api/readings</code> and stores it in non-volatile memory (NVS), so you do not need to edit or reflash firmware when changing numbers.
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
