export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextResponse } from "next/server";

export async function GET() {
  const store = globalThis.__telemetry_store || [];
  const alerts = store.filter((r) => r.alert || r.motion || r.door_open === true);

  return NextResponse.json({
    total_alerts: alerts.length,
    alerts: alerts.slice(-50).reverse(),
  });
}
