import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { pinToken, AUTH_COOKIE } from "@/lib/pin";

// Protect every board route. If a matching unlock cookie is present the request
// passes through; otherwise the visitor is sent to /unlock. The gate is a no-op
// unless BOARD_PIN is set in the environment, so a fresh deploy is never locked
// out before the PIN is configured.
//
// /api/report and /api/digest are excluded here because they run their own
// check — the PIN cookie OR a REPORT_KEY query parameter. A scheduled job has
// no cookie, so redirecting it to /unlock would break automation; those two
// routes reject unauthorized callers themselves rather than deferring to this.
// /api/metrics is excluded for the same reason: Mission Control calls it server
// to server with the METRICS_KEY header, and the route rejects anyone without it.
// /api/email is excluded for the same reason: Mission Control edits the mail
// settings through it with the EMAIL_KEY header. That route checks the PIN
// cookie OR that key on BOTH verbs — its GET returns recipient addresses, so
// it must never be reachable unauthenticated. The /email PAGE stays gated here.
// /api/mc-export likewise: Mission Control reads it, server to server, with the
// METRICS_KEY header, to bring this board's roster in (app/api/mc-export).
export const config = {
  matcher: ["/((?!api/unlock|api/report|api/digest|api/metrics|api/mc-export|api/email|unlock|_next/static|_next/image|favicon.ico|logo.png).*)"],
};

export async function middleware(req: NextRequest) {
  const pin = process.env.BOARD_PIN;
  if (!pin) return NextResponse.next(); // gate disabled when no PIN is configured

  const cookie = req.cookies.get(AUTH_COOKIE)?.value;
  const expected = await pinToken(pin);
  if (cookie === expected) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/unlock";
  url.search = "";
  url.searchParams.set("from", req.nextUrl.pathname);
  return NextResponse.redirect(url);
}
