export const SESSION_COOKIE_NAME = "cg_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24;

export interface SessionPayload {
  sub: string;
  role: string;
  exp: number;
}

export function getAuthConfig() {
  const isProd = process.env.NODE_ENV === "production";
  const email = (process.env.CARGOGUARD_AUTH_EMAIL || "operator@cargoguard.local").trim().toLowerCase();
  const hasCustomPassword = Boolean(process.env.CARGOGUARD_AUTH_PASSWORD);
  // Production never falls back to built-in credentials: if the env vars are
  // missing, login is disabled instead of using a publicly known password/secret.
  const password = process.env.CARGOGUARD_AUTH_PASSWORD || (isProd ? "" : "cargoguard-dev");
  const secret =
    process.env.CARGOGUARD_AUTH_SECRET ||
    (isProd ? "" : "cargoguard-dev-only-session-secret-not-for-production");
  const isConfigured = Boolean(password) && Boolean(secret);
  return { email, password, secret, hasCustomPassword, isConfigured };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(hash);
}

async function signHmac(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toBase64Url(new Uint8Array(sig));
}

export async function verifyCredentials(emailInput: string, passwordInput: string): Promise<boolean> {
  const cfg = getAuthConfig();
  if (!cfg.isConfigured) return false;
  const normalizedEmail = emailInput.trim().toLowerCase();
  const [aEmail, bEmail, aPass, bPass] = await Promise.all([
    sha256(normalizedEmail),
    sha256(cfg.email),
    sha256(passwordInput),
    sha256(cfg.password),
  ]);
  return constantTimeEqual(aEmail, bEmail) && constantTimeEqual(aPass, bPass);
}

export async function createSessionToken(email: string): Promise<string> {
  const cfg = getAuthConfig();
  if (!cfg.isConfigured) throw new Error("Authentication is not configured");
  const payload: SessionPayload = {
    sub: email.trim().toLowerCase(),
    role: "Fleet Operator",
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sigB64 = await signHmac(payloadB64, cfg.secret);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const cfg = getAuthConfig();
    if (!cfg.isConfigured) return null;
    const expectedSigB64 = await signHmac(payloadB64, cfg.secret);
    const sigOk = constantTimeEqual(
      new TextEncoder().encode(sigB64),
      new TextEncoder().encode(expectedSigB64)
    );
    if (!sigOk) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(decoded) as SessionPayload;
    if (!payload.sub || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
