import { NextRequest, NextResponse } from "next/server";
import { builtinRoster } from "@/lib/board";
import { readRoster } from "@/lib/titles";
import { readEmailCfg } from "@/lib/emailcfg";

// What this board uses today, handed to Mission Control once so it can take
// over as the roster of record without anything being retyped: the built-in
// teams and lists from board.ts, the titles and departures from /roster, and
// the email settings from /email.
//
// Same key as /api/metrics (METRICS_KEY) — Mission Control already holds it.
// Read-only, and always the BUILT-IN lists, whatever roster is in use.
export const dynamic = "force-dynamic";

function keyMatches(sent: string, expected: string): boolean {
  if (sent.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < sent.length; i++) diff |= sent.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export async function GET(req: NextRequest) {
  const expected = process.env.METRICS_KEY || "";
  if (!expected) return NextResponse.json({ ok: false, error: "not-configured" }, { status: 503 });
  if (!keyMatches(req.headers.get("x-api-key") || "", expected)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const [doc, email] = await Promise.all([readRoster(), readEmailCfg({ own: true })]);
  const built = builtinRoster();
  return NextResponse.json({
    ok: true,
    ...built,
    // A start date set on /roster beats the one in code, as it does on the board.
    started: { ...built.started, ...(doc.started || {}) },
    titles: doc.titles,
    departed: doc.departed,
    email: { daily: { to: email.daily.to, hours: email.daily.hours }, weekly: { to: email.weekly.to } },
  }, { headers: { "cache-control": "no-store" } });
}
