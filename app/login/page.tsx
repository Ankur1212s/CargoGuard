"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Truck, Eye, EyeOff, AlertCircle, Lock } from "lucide-react";

interface DevHint {
  email: string;
  password: string;
}

export default function LoginPage() {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [devHint, setDevHint] = useState<DevHint | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.authenticated) {
          router.replace("/");
          return;
        }
        if (data.localDevHint) {
          setDevHint(data.localDevHint);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const validateEmail = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return "Email address is required.";
    if (!trimmed.includes("@") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return "Enter a valid email address including @ and a domain.";
    }
    return null;
  };

  const validatePassword = (value: string): string | null => {
    if (!value) return "Password is required.";
    if (value.length < 6) return "Password must be at least 6 characters.";
    return null;
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setServerError(null);
    if (emailTouched || emailError) {
      setEmailError(validateEmail(value));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setServerError(null);
    if (passwordTouched || passwordError) {
      setPasswordError(validatePassword(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailTouched(true);
    setPasswordTouched(true);
    setServerError(null);

    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    setEmailError(eErr);
    setPasswordError(pErr);

    if (eErr) {
      emailRef.current?.focus();
      return;
    }
    if (pErr) {
      passwordRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.field === "email") {
          setEmailError(data.message || "Enter a valid email address.");
          emailRef.current?.focus();
        } else if (data.field === "password") {
          setPasswordError(data.message || "Enter a valid password.");
          passwordRef.current?.focus();
        } else {
          setServerError(data.message || "Invalid operator email or password.");
        }
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setServerError("Network error while contacting authentication service. Retry in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f7f4] text-[#26251e] flex flex-col justify-between px-4 py-8">
      {/* Top minimal brand strip */}
      <header className="max-w-[420px] w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[8px] bg-[#26251e] text-[#ffffff] flex items-center justify-center relative">
            <Truck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span
              className="w-2 h-2 rounded-full bg-[#f54e00] absolute -top-0.5 -right-0.5 border border-[#f7f7f4]"
              aria-hidden="true"
            />
          </div>
          <div>
            <div className="text-[14px] font-semibold text-[#26251e] leading-tight">
              CargoGuard
            </div>
            <div className="text-[11px] text-[#6b685e] leading-tight">
              Fleet Operations
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ffffff] border border-[#e6e5e0] text-[11px] font-medium text-[#5a5852]">
          <Lock className="w-3 h-3 text-[#6b685e]" strokeWidth={1.75} aria-hidden="true" />
          Operator Portal
        </span>
      </header>

      {/* Centered Login Card */}
      <section className="max-w-[420px] w-full mx-auto my-8 bg-[#ffffff] border border-[#e6e5e0] rounded-[12px] p-6 sm:p-8">
        <div className="space-y-1.5 pb-6 border-b border-[#efeee8]">
          <h1 className="text-[26px] font-normal tracking-[-0.02em] leading-[1.2] text-[#26251e]">
            Sign in to CargoGuard
          </h1>
          <p className="text-[14px] text-[#5a5852] leading-relaxed">
            Access live vehicle tracking, cargo tamper alerts, and telemetry logs.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-[13px] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="operator-email"
              className="block text-[13px] font-medium text-[#26251e]"
            >
              Operator Email
            </label>
            <input
              ref={emailRef}
              id="operator-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onBlur={() => {
                setEmailTouched(true);
                setEmailError(validateEmail(email));
              }}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "operator-email-error" : "operator-email-hint"}
              placeholder="operator@cargoguard.local"
              className={`w-full h-11 px-3.5 rounded-[8px] bg-[#ffffff] border text-[14px] text-[#26251e] placeholder:text-[#6b685e] focus:outline-none ${
                emailError
                  ? "border-[#cf2d56] focus:border-[#cf2d56]"
                  : "border-[#cfcdc4] focus:border-[#26251e]"
              }`}
            />
            {emailError ? (
              <p
                id="operator-email-error"
                role="alert"
                className="text-[12px] text-[#991b1b] font-medium"
              >
                {emailError}
              </p>
            ) : (
              <p id="operator-email-hint" className="text-[12px] text-[#6b685e]">
                Use your assigned fleet operator email.
              </p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="operator-password"
              className="block text-[13px] font-medium text-[#26251e]"
            >
              Password
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id="operator-password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => handlePasswordChange(e.target.value)}
                onBlur={() => {
                  setPasswordTouched(true);
                  setPasswordError(validatePassword(password));
                }}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? "operator-password-error" : undefined}
                placeholder="Enter password"
                className={`w-full h-11 pl-3.5 pr-11 rounded-[8px] bg-[#ffffff] border text-[14px] text-[#26251e] placeholder:text-[#6b685e] focus:outline-none ${
                  passwordError
                    ? "border-[#cf2d56] focus:border-[#cf2d56]"
                    : "border-[#cfcdc4] focus:border-[#26251e]"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] text-[#5a5852] hover:text-[#26251e] hover:bg-[#fafaf7] flex items-center justify-center"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
            {passwordError && (
              <p
                id="operator-password-error"
                role="alert"
                className="text-[12px] text-[#991b1b] font-medium"
              >
                {passwordError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-[8px] bg-[#d04200] hover:bg-[#b53900] text-[#ffffff] text-[14px] font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>

          <div role="status" aria-live="polite" className="sr-only">
            {isSubmitting ? "Signing in to CargoGuard..." : ""}
          </div>
        </form>

        {/* Local Dev Credentials Notice (hidden automatically when CARGOGUARD_AUTH_PASSWORD is set) */}
        {devHint && (
          <div className="mt-6 pt-5 border-t border-[#efeee8]">
            <div className="rounded-[8px] bg-[#fafaf7] border border-[#e6e5e0] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6b685e]">
                  Local Operator Access
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(devHint.email);
                    setPassword(devHint.password);
                    setEmailError(null);
                    setPasswordError(null);
                    setServerError(null);
                  }}
                  className="text-[12px] font-medium text-[#26251e] underline hover:text-[#d04200]"
                >
                  Fill credentials
                </button>
              </div>
              <div className="text-[12px] text-[#5a5852] font-mono-data space-y-0.5">
                <div>Email: {devHint.email}</div>
                <div>Pass: {devHint.password}</div>
              </div>
            </div>
          </div>
        )}
      </section>

      <footer className="max-w-[420px] w-full mx-auto flex items-center justify-between text-[12px] text-[#6b685e]">
        <span>CargoGuard Telemetry Workspace</span>
        <span className="font-mono-data">POST /api/readings open for nodes</span>
      </footer>
    </main>
  );
}
