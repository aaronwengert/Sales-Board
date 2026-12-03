import { NextResponse } from "next/server";
import { readRoster, writeRoster, storeConfigured, type Title } from "@/lib/titles";
import { rosterByTeam } from "@/lib/board";
import { syncRoster } from "@/lib/mcroster";
import { azToday } from "@/lib/ooo";

export const dynamic = "force-dynamic";

// This route sits behind the same PIN gate as the rest of the board (see
// middleware.ts), so anyone who can open /roster can post to it.

/** Every name that may legitimately hold a rank, across all three channels,
 *  mapped from a loose key to the roster's own spelling. Anything else is
 *  dropped: a name that is not on the roster can never draw a badge, so
 *  storing one would only leave a confusing entry behind. */
function allowedNames(only?: readonly ("wholesale" | "retail" | "correspondent")[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const ch of only ?? (["wholesale", "retail", "correspondent"] as const)) {
    for (const g of rosterByTeam(ch)) for (const n of g.aes) m.set(key(n), n);
  }
  return m;
}

/** Same normalisation as norm() in board.ts. */
function key(n: string) {
  return (n || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

function asTitle(v: any): Title | null {
  return v === "SR" || v === "AVP" ? v : null;
}

export async function GET() {
  const [doc, mc] = await Promise.all([readRoster(), syncRoster()]);
  return NextResponse.json({ ok: true, configured: storeConfigured(), managed: mc.live, ...doc });
}

export async function POST(req: Request) {
  if (!storeConfigured()) {
    return NextResponse.json(
      { ok: false, error: "No Blob store connected. Create one in Vercel and link it to this project." },
      { status: 503 },
    );
  }

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 }); }
  if (!body?.titles || typeof body.titles !== "object" || Array.isArray(body.titles)) {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  if (body.departed && (typeof body.departed !== "object" || Array.isArray(body.departed))) {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }
  const given = Object.entries(body.titles as Record<string, unknown>);
  if (given.length > 400) {
    return NextResponse.json({ ok: false, error: "Too many names" }, { status: 400 });
  }

  // Canonicalise to roster spelling and drop anything unrecognised, so the
  // stored document can only ever name people the board actually draws and
  // can only ever hold a rank the board knows how to render. A name sent
  // twice under different spellings keeps the first rank seen rather than
  // letting the later one win silently.
  // Once Mission Control is in charge of wholesale and correspondent
  // (lib/mcroster.ts), this screen only has Retail left to decide. What it
  // held for the other two is kept as it was, untouched, in case the board is
  // ever handed back.
  const mc = await syncRoster();
  const allowed = allowedNames(mc.live ? ["retail"] : undefined);
  const before = mc.live ? await readRoster() : null;
  const titles: Record<string, Title> = {};
  if (before) for (const [n, t] of Object.entries(before.titles)) if (!allowed.has(key(n))) titles[n] = t;
  for (const [rawName, rawTitle] of given) {
    const name = allowed.get(key(String(rawName || "")));
    const title = asTitle(rawTitle);
    if (!name || !title || titles[name]) continue;
    titles[name] = title;
  }

  // Departures go through the same roster gate as ranks: a name the board
  // does not draw cannot be marked as having left it.
  const started: Record<string, string> = {};
  if (before) for (const [n, d] of Object.entries(before.started || {})) if (!allowed.has(key(n))) started[n] = d;
  for (const [rawName, rawDate] of Object.entries((body.started || {}) as Record<string, unknown>)) {
    const name = String(rawName || "").trim();
    if (before && !allowed.has(key(name))) continue;   // not this screen's to set any more
    const d = String(rawDate || "").trim();
    // Only a real date means anything here, so anything else is dropped rather
    // than stored blank — an unparseable start date would silently read as
    // "no date on file" and switch tier shading straight back on.
    if (!name || started[name] !== undefined) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) started[name] = d;
  }

  const departed: Record<string, string> = {};
  if (before) for (const [n, d] of Object.entries(before.departed)) if (!allowed.has(key(n))) departed[n] = d;
  for (const [rawName, rawDate] of Object.entries((body.departed || {}) as Record<string, unknown>)) {
    const name = allowed.get(key(String(rawName || "")));
    if (!name || departed[name] !== undefined) continue;
    const d = String(rawDate || "");
    departed[name] = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : azToday();
  }

  const doc = {
    titles,
    departed,
    started,
    by: String(body?.by || "").slice(0, 60) || undefined,
    at: new Date().toISOString(),
  };
  if (!(await writeRoster(doc))) {
    return NextResponse.json({ ok: false, error: "Could not save" }, { status: 502 });
  }
  return NextResponse.json({ ok: true, ...doc });
}
