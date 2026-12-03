import { google } from "googleapis";
import Papa from "papaparse";
import { readEntries, namesOn, azToday as oooToday, storeConfigured } from "./ooo";
import { readRoster } from "./titles";
import { syncRoster } from "./mcroster";
import { computeBoard, roster as rosterNames, BOARDS, type BoardData, type Channel } from "./board";

const POWERBI = process.env.POWERBI_FOLDER_ID || "1kNFwyV5Jn-JNtlKdXph2KoWFwwX_A5yk";
const CALLS = process.env.CALL_REPORTS_FOLDER_ID || "16al-d-n0hlYV_X84pj74ChMR-b-b5nYJ";
const TICKETS = process.env.TICKETS_FOLDER_ID || "1BUT5Qxv4LNX-tGSJ5JTgfYB-baQbKep2";

// Out-of-office roster.
//
// Primary source is a plain Google Sheet that managers edit directly — no new
// app, no new login, and it reuses the same service account the board already
// uses for Drive. Share the sheet with GOOGLE_SERVICE_ACCOUNT_EMAIL (viewer is
// enough) and set OOO_SHEET_ID to the id in its URL.
//
// Sheet layout — one row per absence, header row required:
//
//     Name              | Start      | End        | Note
//     Bryce Welker      | 2026-08-17 | 2026-08-21 | vacation
//     Mari Woods        | 2026-08-18 |            | appointment
//
// End blank means a single day. Dates may be YYYY-MM-DD or M/D/YYYY. Rows are
// evaluated against the Arizona business day, so a range covers whole days.
//
// OOO_URL is the projections app: set it to https://<projections host>/api/ooo
// and OOO_KEY to the same value as that deployment's OOO_KEY. It serves
// { date, ooo: [names] } for the day the board asks for.
//
// All three sources are merged, not ranked — see fetchOOO below. Each is
// independent, so leaving one unset simply drops it from the union.
// ROSTER_URL is the projections app again: set it to
// https://<projections host>/api/roster and ROSTER_KEY to the same value as
// that deployment's. It serves { added: [{ name, team, started }] } — the AEs
// sales managers have put on their own teams there.
//
// Additive only, by design, and the fallback is the point: if this is unset,
// down, slow or wrong, the board falls back to the roster in board.ts and the
// only thing lost is the newest hires. It can never remove an AE, because
// removing one does not just drop a row — it subtracts that person's whole
// book from the team and company totals.
const ROSTER_URL = process.env.ROSTER_URL || "";
const ROSTER_KEY = process.env.ROSTER_KEY || "";

const OOO_SHEET_ID = process.env.OOO_SHEET_ID || "";
const OOO_URL = process.env.OOO_URL || "";
const OOO_KEY = process.env.OOO_KEY || "";

function hasCreds() { return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY); }
function client() {
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/drive.readonly"],
  });
  return google.drive({ version: "v3", auth });
}

type DFile = { id: string; name: string; modifiedTime: string; size?: number };

/** Every CSV in a folder, newest first, paging until `max` or exhaustion.
 *  The live board only ever wants the newest file and so asks for 25; a week
 *  replay has to reach back through five days of half-hourly snapshots, which
 *  is several hundred. */
export async function listAllCsvs(folderId: string, max = 1200): Promise<DFile[]> {
  const d = client();
  const out: DFile[] = [];
  let pageToken: string | undefined;
  do {
    const res: any = await d.files.list({
      q: `'${folderId}' in parents and trashed = false and (mimeType = 'text/csv' or name contains '.csv')`,
      fields: "nextPageToken, files(id,name,modifiedTime,size)",
      orderBy: "modifiedTime desc",
      pageSize: 1000,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    for (const f of res.data.files || []) {
      out.push({ id: f.id, name: f.name, modifiedTime: f.modifiedTime || "", size: Number(f.size) || 0 });
      if (out.length >= max) return out;
    }
    pageToken = res.data.nextPageToken || undefined;
  } while (pageToken);
  return out;
}

export { download as driveDownload, azDateStr as azDayOf, fetchOOO as oooOn };

/** Every CSV in a folder written on one Arizona day (YYYY-MM-DD), newest first.
 *  Arizona has no daylight saving, so its day is always 07:00Z to 07:00Z. Asking
 *  Drive for just that window keeps a replay of a day in September as cheap as
 *  one from yesterday — no paging back through months of half-hourly files. */
export async function listCsvsOn(folderId: string, day: string): Promise<DFile[]> {
  const [y, m, d] = day.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, 7)).toISOString();
  const end = new Date(Date.UTC(y, m - 1, d + 1, 7)).toISOString();
  const out: DFile[] = [];
  let pageToken: string | undefined;
  do {
    const res: any = await client().files.list({
      q: `'${folderId}' in parents and trashed = false and (mimeType = 'text/csv' or name contains '.csv')`
        + ` and modifiedTime >= '${start}' and modifiedTime < '${end}'`,
      fields: "nextPageToken, files(id,name,modifiedTime,size)",
      orderBy: "modifiedTime desc",
      pageSize: 200,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    for (const f of res.data.files || []) out.push({ id: f.id, name: f.name, modifiedTime: f.modifiedTime || "", size: Number(f.size) || 0 });
    pageToken = res.data.nextPageToken || undefined;
  } while (pageToken && out.length < 1000);
  return out;
}
export const FOLDERS = { prod: POWERBI, calls: CALLS, tickets: TICKETS };
export function driveReady() { return hasCreds(); }

async function listCsvs(folderId: string): Promise<DFile[]> {
  const d = client();
  const res: any = await d.files.list({
    q: `'${folderId}' in parents and trashed = false and (mimeType = 'text/csv' or name contains '.csv')`,
    fields: "files(id,name,modifiedTime,size)",
    orderBy: "modifiedTime desc",
    pageSize: 25,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  return (res.data.files || []).map((f: any) => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime || "", size: Number(f.size) || 0 }));
}
async function download(id: string): Promise<string> {
  const d = client();
  const res: any = await d.files.get({ fileId: id, alt: "media", supportsAllDrives: true }, { responseType: "text" });
  return typeof res.data === "string" ? res.data : String(res.data);
}

function azTimeLabel(iso: string): string {
  try {
    const t = new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" });
    return t + " MST";
  } catch { return "—"; }
}
/** Does a tickets CSV carry anything beyond its header row? */
function hasRows(csv: string): boolean {
  let seenHeader = false;
  for (const line of csv.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (!seenHeader) { seenHeader = true; continue; }
    return true;
  }
  return false;
}

function azDateStr(iso: string): string {
  return new Date(new Date(iso).toLocaleString("en-US", { timeZone: "America/Phoenix" })).toDateString();
}
function azTodayStr(): string {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Phoenix" })).toDateString();
}

/** Today's Arizona date as YYYY-MM-DD — the business day both sources agree on. */
function azTodayISO(): string {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Phoenix" }));
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
/** Accepts 2026-08-17 or 8/17/2026; returns YYYYMMDD as a number, or 0. */
function dayKey(v: string): number {
  const t = (v || "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return +m[1] * 10000 + +m[2] * 100 + +m[3];
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return +m[3] * 10000 + +m[1] * 100 + +m[2];
  return 0;
}

/** Read the OOO sheet and return whoever is out on the given Arizona day. */
async function oooFromSheet(todayKey: number): Promise<string[]> {
  const d = client();
  // Exporting as CSV works with the read-only Drive scope the board already has,
  // so no extra API needs enabling.
  const res: any = await d.files.export({ fileId: OOO_SHEET_ID, mimeType: "text/csv" }, { responseType: "text" });
  const csv = typeof res.data === "string" ? res.data : String(res.data);
  const parsed = Papa.parse<Record<string, string>>(csv.trim(), {
    header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase(),
  });
  const out: string[] = [];
  for (const r of parsed.data) {
    const name = (r["name"] || r["ae"] || "").trim();
    if (!name) continue;
    const start = dayKey(r["start"] || r["date"] || "");
    if (!start) continue;
    const end = dayKey(r["end"] || "") || start;   // blank end = single day
    if (todayKey >= start && todayKey <= end) out.push(name);
  }
  return out;
}

/**
 * Optional second source: an endpoint returning
 *   { "date": "2026-08-17", "ooo": ["Bryce Welker", "Mari Woods"] }
 */
async function oooFromUrl(today: string): Promise<string[]> {
  const url = OOO_URL + (OOO_URL.includes("?") ? "&" : "?") + "date=" + today;
  const res = await fetch(url, {
    headers: OOO_KEY ? { "x-api-key": OOO_KEY } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) {
    /*
     * Say something before giving up.
     *
     * This used to return an empty list on any non-OK response, which is the
     * right BEHAVIOUR — one broken source must never blank the board — but it
     * made a misconfiguration indistinguishable from a quiet day. A key that
     * does not match the projections app returns 401 here, and the board
     * showed exactly what it shows when nobody is out: nothing. There was no
     * way to tell the two apart from outside, so a wrong key could sit there
     * for months.
     *
     * The status is enough to diagnose it: 401 is a key mismatch, 503 is the
     * far end not configured, a timeout is the far end down. Nothing secret
     * is logged.
     */
    console.warn(
      `[ooo] projections feed returned ${res.status} ${res.statusText} — ` +
        `no names taken from it. 401 means OOO_KEY here does not match the ` +
        `one on the projections deployment.`
    );
    return [];
  }
  const j: any = await res.json();
  if (j?.date && j.date !== today) return [];      // never apply a stale list
  return Array.isArray(j?.ooo) ? j.ooo.filter((n: any) => typeof n === "string") : [];
}

/**
 * AEs added in Mission Control: { added: [{ name, team, started? }] }.
 *
 * Returns [] on any failure, which is the right behaviour — the board keeps
 * the roster it has — but says so first, for the same reason the OOO feed
 * does: a wrong key returns 401 and would otherwise be indistinguishable from
 * "no one has been added", and could sit undetected for months.
 */
async function addedFromUrl(): Promise<Array<{ name: string; team: string; started?: string }>> {
  try {
    const res = await fetch(ROSTER_URL, {
      headers: ROSTER_KEY ? { "x-api-key": ROSTER_KEY } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      console.warn(
        `[roster] projections feed returned ${res.status} ${res.statusText} — ` +
          `nobody added from it, board.ts roster used as-is. 401 means ` +
          `ROSTER_KEY here does not match the projections deployment.`
      );
      return [];
    }
    const j: any = await res.json();
    const list = Array.isArray(j?.added) ? j.added : [];
    // Shape-check here so computeBoard receives something it can trust; it
    // still validates team and spelling itself.
    return list
      .filter((a: any) => a && typeof a.name === "string" && typeof a.team === "string")
      .map((a: any) => ({
        name: a.name,
        team: a.team,
        started: typeof a.started === "string" ? a.started : undefined,
      }))
      .slice(0, 200);
  } catch (err) {
    console.warn(`[roster] projections feed unreachable (${err}) — board.ts roster used as-is.`);
    return [];
  }
}

/** Whoever the /ooo screen's own store says is out today. */
async function oooFromStore(day: string = oooToday()): Promise<string[]> {
  return namesOn(await readEntries(), day);
}

/**
 * Who is out today, from every source that is configured.
 *
 * A UNION, not a priority order. These are three genuinely different entry
 * points — the /ooo screen where a manager books someone's week of vacation,
 * a Google Sheet for whoever would rather use a spreadsheet, and the
 * projections app where an AE marks a single day from their phone — and a
 * name from any of them is equally true. Ranking them meant the Blob store,
 * once connected, silently discarded the other two, so an absence entered
 * anywhere else simply never reached the board.
 *
 * Each source is isolated with allSettled: one failing or timing out never
 * suppresses the others, and every source failing leaves "nobody is out",
 * which is the safe default the board already assumed.
 */
async function fetchOOO(day?: string): Promise<string[]> {
  // A replayed past day (lib/rollup.ts replayBoard) asks about that day; the live board, today.
  const today = day || azTodayISO();
  const jobs: Promise<string[]>[] = [];
  if (storeConfigured()) jobs.push(oooFromStore(today));
  if (OOO_SHEET_ID) jobs.push(oooFromSheet(Number(today.replace(/-/g, ""))));
  if (OOO_URL) jobs.push(oooFromUrl(today));
  if (jobs.length === 0) return [];

  const settled = await Promise.allSettled(jobs);

  // Dedupe case-insensitively, keeping the first spelling seen. The same
  // person marked out in two places must not appear twice, and downstream
  // matching (computeBoard, the digest) is case-insensitive anyway.
  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const raw of r.value) {
      const name = String(raw ?? "").trim();
      if (!name) continue;
      const k = name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(name);
    }
  }
  return out;
}

function emptyBoard(channel: Channel): BoardData {
  const cfg = BOARDS[channel];
  return {
    rows: [], today: {}, mtd: {}, tix: {}, tixTotal: 0, dashAEs: [], roles: {}, noTierAEs: [], newAEs: [], unmatchedAEs: [], titleAEs: {}, housePipeByTeam: {}, exemptAEs: [], stage: {}, teamManagers: {}, oooAEs: [], callsPending: true, tixPending: true,
    kpi: { pipeline: 0, pipeLocked: 0, pipeUnlocked: 0, lockedPct: 0, pipeSoft: 0, pipeStale: 0, pipeStaleN: 0, funded: 0, fundedUnits: 0, goalElig: 0, ctc: 0, ctcUnits: 0, fundedCtc: 0, docCheckToday: 0, uwToday: 0, subsToday: 0 },
    updatedLabel: "—",
    callsUpdatedLabel: "—",
    title: cfg.title, goal: cfg.goal, channel,
  };
}

/** The entries of a /roster map that belong to somebody on the Retail board. */
function retailOnly<T>(m: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [n, v] of Object.entries(m || {})) if (rosterNames.chanFor(n) === "retail") out[n] = v;
  return out;
}

export async function getBoard(channel: Channel = "wholesale"): Promise<BoardData> {
  const EMPTY = emptyBoard(channel);
  if (!hasCreds()) return { ...EMPTY, error: "no-credentials" };
  try {
    // Mission Control's roster first (lib/mcroster.ts): everything below reads
    // the roster, and this is what decides which one. Never throws.
    const mc = await syncRoster();
    const [prodFiles, callFiles, ticketFiles, ooo, roster, added] = await Promise.all([
      listCsvs(POWERBI), listCsvs(CALLS), listCsvs(TICKETS), fetchOOO(), readRoster(),
      ROSTER_URL ? addedFromUrl() : Promise.resolve([]),
    ]);
    // Newest production CSV that actually contains the Sales Board header.
    let prodCsv = "", prodFile: DFile | null = null;
    for (const f of prodFiles) {
      const text = await download(f.id);
      if (text.includes("Lender Account Executive Name")) { prodCsv = text; prodFile = f; break; }
    }
    if (!prodFile) return { ...EMPTY, error: "no-production" };

    // Newest "Users Summary" call report. Match is separator-tolerant so it
    // catches both "Users Summary_….csv" (space) and "users_summary_….csv"
    // (underscore) — the export's filename format changed 2026-07-23.
    const callFile = callFiles.find((f) => /users[^a-z0-9]*summary/i.test(f.name)) || null;
    let callsCsv: string | null = null, callsIsToday = false;
    if (callFile) {
      callsCsv = await download(callFile.id);
      callsIsToday = azDateStr(callFile.modifiedTime) === azTodayStr();
    }
    const callsLabel = callFile ? azTimeLabel(callFile.modifiedTime) : "—";

    // Newest tickets CSV that actually parses as text (skips the occasional
    // image accidentally saved with a .csv name). Header has "User Name".
    //
    // The ticket export counts its "today" in UTC while the business — and
    // every other feed here — runs on Arizona days. At 00:00 UTC, which is
    // 5pm in Phoenix, its day rolls over and it starts publishing a
    // header-only file: the day's tickets are not reset, they are simply no
    // longer being reported. Taking the newest file at face value therefore
    // wipes the ticket column every afternoon at five.
    //
    // So: among the files written TODAY in Arizona, prefer the newest one that
    // actually carries rows. The feed is cumulative within a day, so that file
    // is the day's running total and the right number to keep showing until
    // the next real one lands. Deliberately scoped to today — an empty morning
    // must read as zero tickets so far, never as yesterday's total.
    let ticketsCsv: string | null = null, tixIsToday = false;
    const today = azTodayStr();
    for (const f of ticketFiles) {
      const text = await download(f.id);
      if (!text.includes("User Name")) continue;
      const isToday = azDateStr(f.modifiedTime) === today;
      if (ticketsCsv === null) { ticketsCsv = text; tixIsToday = isToday; }  // newest readable, whatever it holds
      if (!isToday) break;                                                   // older than today: stop looking
      if (hasRows(text)) { ticketsCsv = text; tixIsToday = true; break; }    // today's newest file with data
    }

    return computeBoard(prodCsv, callsCsv, callsIsToday, azTimeLabel(prodFile.modifiedTime), callsLabel, channel, ticketsCsv, tixIsToday, ooo, mc.live
      // Titles, last days and start dates come from Mission Control once it is
      // in charge — for the boards it manages. Retail's are still /roster's.
      ? { titles: { ...retailOnly(roster.titles), ...mc.titles }, departed: [...Object.keys(retailOnly(roster.departed)), ...mc.departed], started: retailOnly(roster.started), added }
      : { titles: roster.titles, departed: Object.keys(roster.departed), started: roster.started, added });
  } catch (e: any) {
    return { ...EMPTY, error: e?.message || String(e) };
  }
}
