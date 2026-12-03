// The roster, read from Mission Control.
//
// Mission Control (the projections app) is where people, teams, titles, start
// dates and last days are kept now. It publishes all of it — plus who gets
// the emails and when — as one document at /api/board-roster, next to the
// out-of-office feed this board already reads from the same app with the same
// key. This module fetches it and hands it to board.ts (applyRoster).
//
// Three rules, in order of importance:
//
//   1. THE BOARD NEVER GOES BLANK BECAUSE OF THIS. A failed read uses the last
//      document that was read (kept in memory, and in the blob store for a
//      cold start); with none at all, the built-in roster in board.ts.
//   2. NOTHING CHANGES UNTIL MISSION CONTROL SAYS SO. The document carries
//      `live`. Until an admin switches the board over there, it is false, and
//      the board uses its own roster, /roster and /email exactly as before.
//   3. ONE READ A MINUTE. Every page and endpoint calls syncRoster(); all but
//      one a minute get the copy in memory.
//
// Where it reads from: ROSTER_URL if set, otherwise the out-of-office feed's
// address (OOO_URL) with /api/ooo swapped for /api/board-roster. The key is
// OOO_KEY. ROSTER_FEED=off turns the whole thing off.

import { put, get } from "@vercel/blob";
import { blobAuth } from "./ooo";
import { applyRoster, type Channel, type McRoster } from "./board";

type FeedPerson = {
  name: string; also: string[]; title: "SR" | "AVP" | null; started: string | null; lastDay: string | null;
  as: "ae" | "manager" | "exempt" | "house"; colorsOff: boolean;
};
export type McFeed = {
  v: 1; live: boolean; at: string;
  teams: { team: string; channel: Channel; manager: string | null; people: FeedPerson[] }[];
  email: { daily: { to: string[]; hours: number[] }; weekly: { to: string[] } } | null;
};

export type McState = {
  /** Mission Control is in charge of the roster and the email settings. */
  live: boolean;
  /** Display name -> "SR" | "AVP". */
  titles: Record<string, string>;
  /** People whose last day has come: no row, money still counts. */
  departed: string[];
  /** Everyone with a last day on file, name -> YYYY-MM-DD — a replay of a past
   *  day asks "had they left by THEN", not "have they left by now". */
  lastDays: Record<string, string>;
  email: McFeed["email"];
  /** Why the built-in roster is in use, when it is — for the admin screens. */
  why?: string;
};

const OFF: McState = { live: false, titles: {}, departed: [], lastDays: {}, email: null };
const PATHNAME = "board/mc-roster.json";
const FRESH_MS = 60_000;

function feedUrl(): string {
  if ((process.env.ROSTER_FEED || "").toLowerCase() === "off") return "";
  if (process.env.ROSTER_URL) return process.env.ROSTER_URL;
  const ooo = process.env.OOO_URL || "";
  return /\/api\/ooo\b/.test(ooo) ? ooo.replace(/\/api\/ooo\b.*$/, "/api/board-roster") : "";
}

function valid(j: any): j is McFeed {
  return !!j && j.v === 1 && typeof j.live === "boolean" && Array.isArray(j.teams) &&
    j.teams.every((t: any) => t && typeof t.team === "string" && Array.isArray(t.people) && t.people.every((p: any) => p && typeof p.name === "string"));
}

let mem: { at: number; feed: McFeed | null; body: string } | null = null;
let coldTried = false;
let inflight: Promise<McFeed | null> | null = null;

async function lastGood(): Promise<McFeed | null> {
  const auth = blobAuth();
  if (!auth) return null;
  try {
    const res = await get(PATHNAME, { access: "private", useCache: false, ...auth });
    if (!res?.stream) return null;
    const j = JSON.parse(await new Response(res.stream as any).text());
    return valid(j) ? j : null;
  } catch {
    return null;
  }
}

async function keep(feed: McFeed): Promise<void> {
  const auth = blobAuth();
  if (!auth) return;
  try {
    await put(PATHNAME, JSON.stringify(feed), {
      access: "private", ...auth, contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 0,
    });
  } catch {
    /* the copy in memory still stands */
  }
}

async function read(url: string): Promise<McFeed | null> {
  // What the document says, leaving out the moment it was written — so "did
  // anything change" isn't answered yes on every read.
  const bodyOf = (f: McFeed) => JSON.stringify({ ...f, at: "" });
  try {
    const res = await fetch(url, {
      headers: process.env.OOO_KEY ? { "x-api-key": process.env.OOO_KEY } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`roster feed ${res.status}`);
    const j = await res.json();
    if (!valid(j)) throw new Error("roster feed unreadable");
    const body = bodyOf(j);
    if (!mem || mem.body !== body) await keep(j);
    mem = { at: Date.now(), feed: j, body };
    return j;
  } catch (e: any) {
    console.warn(`[roster] Mission Control not read (${e?.message || e}) — using the last roster read.`);
    if (mem?.feed) { mem.at = Date.now() - FRESH_MS + 15_000; return mem.feed; }   // try again in 15s
    if (!coldTried) {
      coldTried = true;
      const saved = await lastGood();
      if (saved) { mem = { at: Date.now() - FRESH_MS + 15_000, feed: saved, body: bodyOf(saved) }; return saved; }
    }
    mem = { at: Date.now() - FRESH_MS + 15_000, feed: null, body: "" };
    return null;
  }
}

function azToday(): string {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Phoenix" }));
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function toRoster(feed: McFeed): McRoster {
  return {
    teams: feed.teams.map((t) => ({
      team: t.team, channel: t.channel, manager: t.manager,
      people: t.people.map((p) => ({ name: p.name, also: p.also || [], as: p.as, started: p.started, colorsOff: !!p.colorsOff })),
    })),
  };
}

/** Read Mission Control's roster (at most once a minute) and put it to work.
 *  Call this before anything that reads the roster. Never throws. */
export async function syncRoster(): Promise<McState> {
  const url = feedUrl();
  if (!url) { applyRoster(null); return { ...OFF, why: "No Mission Control address is set (OOO_URL), or ROSTER_FEED is off." }; }
  let feed: McFeed | null;
  if (mem && Date.now() - mem.at < FRESH_MS) feed = mem.feed;
  else {
    inflight ??= read(url).finally(() => { inflight = null; });
    feed = await inflight;
  }
  if (!feed) { applyRoster(null); return { ...OFF, why: "Mission Control couldn't be reached and no earlier roster is on hand." }; }
  if (!feed.live) { applyRoster(null); return { ...OFF, why: "Mission Control hasn't been switched over yet." }; }
  applyRoster(toRoster(feed));
  const today = azToday();
  const titles: Record<string, string> = {};
  const departed: string[] = [];
  const lastDays: Record<string, string> = {};
  for (const t of feed.teams) for (const p of t.people) {
    if (p.title === "SR" || p.title === "AVP") titles[p.name] = p.title;
    if (p.lastDay) lastDays[p.name] = p.lastDay;
    if (p.lastDay && p.lastDay <= today) departed.push(p.name);
  }
  return { live: true, titles, departed, lastDays, email: feed.email };
}
