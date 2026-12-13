export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  getAuthConfig,
  verifySessionToken,
} from "../../../lib/auth";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const cfg = getAuthConfig();

  return NextResponse.json({
    authenticated: Boolean(session),
    user: session ? { email: session.sub, role: session.role } : null,
    localDevHint: !cfg.hasCustomPassword
      ? { email: cfg.email, password: cfg.password }
      : null,
  });
}
