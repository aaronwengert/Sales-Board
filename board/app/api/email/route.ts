import { NextRequest, NextResponse } from "next/server";
import { readEmailCfg, writeEmailCfg, emailManaged, storeConfigured, addrs } from "@/lib/emailcfg";
import { pinToken, AUTH_COOKIE } from "@/lib/pin";

export const dynamic = "force-dynamic";

/*
 * GET  /api/email   -> { ok, configured, daily:{to,hours}, weekly:{to}, last?, by?, at? }
 * POST /api/email   -> same shape back, after writing
 *
 * Two callers, two credentials:
 *
 *   1. The board's own /email screen, which arrives with the PIN cookie. That
 *      is how it has always worked and nothing about it changes.
 *   2. Mission Control, server to server, with `x-api-key: <EMAIL_KEY>` — the
 *      same arrangement as /api/metrics, except this one can write, so it gets
 *      a key of its own rather than borrowing the read-only METRICS_KEY.
 *
 * This route is excluded from the PIN middleware (see middleware.ts) because a
 * server has no cookie and would be redirected to /unlock. That means the check
 * below is the ONLY thing protecting it, on GET as well as POST: the response
 * carries employee email addresses, so an unauthenticated GET would leak them.
 *
 * No CORS headers, deliberately. Mission Control calls this from its own server
 * so the key never reaches a browser; a key sitting in client-side JavaScript
 * would be readable by anyone with the page open.
 */

/** Constant-time compare, so the key can't be guessed one character at a time. */
function keyMatches(sent: string, expected: string): boolean {
  if (sent.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < sent.length; i++) diff |= sent.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

async function authorized(req: NextRequest): Promise<boolean> {
  const pin = process.env.BOARD_PIN;
  // Mirrors middleware.ts: with no PIN configured the board has no gate at all,
  // and this route must not become the single exception that locks itself out
  // of a fresh deploy.
  if (!pin) return true;

  const cookie = req.cookies.get(AUTH_COOKIE)?.value;
  if (cookie && cookie === (await pinToken(pin))) return true;

  // An unset EMAIL_KEY disables the key path rather than opening it. /email
  // keeps working on the cookie; only the cross-app caller is turned away.
  const expected = process.env.EMAIL_KEY || "";
  if (expected && keyMatches(req.headers.get("x-api-key") || "", expected)) return true;

  return false;
}

const DENIED = NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

export async function GET(req: NextRequest) {
  if (!(await authorized(req))) return DENIED;
  const cfg = await readEmailCfg();
  return NextResponse.json(
    { ok: true, configured: storeConfigured(), ...cfg },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  if (!(await authorized(req))) return DENIED;

  // Decided in Mission Control once it has been switched over (lib/mcroster.ts):
  // the board reads them from there, so a save here would change nothing.
  if (await emailManaged()) {
    return NextResponse.json(
      { ok: false, error: "These are set in Mission Control now: Admin → Email → Sales Board emails." },
      { status: 409 },
    );
  }

  if (!storeConfigured()) {
    return NextResponse.json(
      { ok: false, error: "No Blob store connected. Create one in Vercel and link it to this project." },
      { status: 503 },
    );
  }

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 }); }

  const daily = addrs(body?.daily?.to);
  const weekly = addrs(body?.weekly?.to);
  if ((body?.daily?.to?.length || 0) > 0 && daily.length === 0) {
    return NextResponse.json({ ok: false, error: "None of those look like email addresses" }, { status: 400 });
  }
  if (daily.length > 100 || weekly.length > 100) {
    return NextResponse.json({ ok: false, error: "Too many addresses" }, { status: 400 });
  }

  const hours = Array.isArray(body?.daily?.hours) ? body.daily.hours : [];
  if (!hours.every((h: any) => Number.isInteger(h) && h >= 0 && h <= 23)) {
    return NextResponse.json({ ok: false, error: "Bad hour" }, { status: 400 });
  }

  // `last` is the board's own record of what the mailer collected, not
  // something a caller gets to rewrite.
  const cur = await readEmailCfg();
  const next = {
    daily: { to: daily, hours },
    weekly: { to: weekly },
    last: cur.last,
    by: String(body?.by || "").slice(0, 60) || undefined,
    at: new Date().toISOString(),
  };
  if (!(await writeEmailCfg(next))) {
    return NextResponse.json({ ok: false, error: "Could not save" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, ...next });
}
