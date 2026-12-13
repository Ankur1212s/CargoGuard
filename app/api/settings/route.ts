export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../../lib/auth";
import {
  clearAlertSettings,
  getAlertSettings,
  isValidE164Phone,
  normalizePhoneNumber,
  saveAlertSettings,
} from "../../lib/settings";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { status: "error", message: "Authentication required." },
      { status: 401 }
    );
  }

  return NextResponse.json(getAlertSettings());
}

async function handleUpdate(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { status: "error", message: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const rawPhone = typeof body.alertPhone === "string" ? body.alertPhone : "";
    const normalized = normalizePhoneNumber(rawPhone);

    if (!normalized) {
      return NextResponse.json(
        { status: "error", field: "alertPhone", message: "Phone number is required." },
        { status: 400 }
      );
    }

    if (!normalized.startsWith("+")) {
      return NextResponse.json(
        {
          status: "error",
          field: "alertPhone",
          message: "Include the country code starting with + (for example, +91XXXXXXXXXX).",
        },
        { status: 400 }
      );
    }

    if (!isValidE164Phone(normalized)) {
      return NextResponse.json(
        {
          status: "error",
          field: "alertPhone",
          message: "Enter a valid E.164 phone number (8 to 15 digits after +).",
        },
        { status: 400 }
      );
    }

    const updated = saveAlertSettings(normalized, session.sub);
    return NextResponse.json({
      status: "ok",
      ...updated,
    });
  } catch {
    return NextResponse.json(
      { status: "error", message: "Unable to parse settings payload." },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  return handleUpdate(req);
}

export async function POST(req: NextRequest) {
  return handleUpdate(req);
}

export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { status: "error", message: "Authentication required." },
      { status: 401 }
    );
  }

  const cleared = clearAlertSettings();
  return NextResponse.json({ status: "ok", ...cleared });
}
