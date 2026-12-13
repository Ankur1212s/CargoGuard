import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifyCredentials,
} from "../../../lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email) {
      return NextResponse.json(
        { status: "error", field: "email", message: "Email address is required." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { status: "error", field: "email", message: "Enter a valid email address." },
        { status: 400 }
      );
    }
    if (!password) {
      return NextResponse.json(
        { status: "error", field: "password", message: "Password is required." },
        { status: 400 }
      );
    }

    const valid = await verifyCredentials(email, password);
    if (!valid) {
      return NextResponse.json(
        { status: "error", message: "Invalid operator email or password." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(email);
    const res = NextResponse.json({
      status: "ok",
      user: { email: email.toLowerCase(), role: "Fleet Operator" },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return res;
  } catch {
    return NextResponse.json(
      { status: "error", message: "Unable to process sign-in request." },
      { status: 400 }
    );
  }
}
