import { NextResponse } from "next/server";
import { syncSelectedGoogleCalendarEvents } from "@/app/googleCalendar/googleCalendarServer";

const SYNC_CODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true" ? "DEMO-TASKS" : "YAS-TEST-001";

export async function POST() {
  try {
    const result = await syncSelectedGoogleCalendarEvents(SYNC_CODE);
    const ok = result.completed > 0 || result.errors === 0;
    return NextResponse.json({ ok, ...result }, { status: ok ? 200 : 502 });
  } catch {
    console.error("Failed to sync Google Calendar events");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
