import Papa from "papaparse";

// ─────────────────────────────────────────────────────────────
//  Roster — wholesale teams (count toward the $100M goal) plus the
//  retail/correspondent desks and former AEs.
// ─────────────────────────────────────────────────────────────
export type Channel = "wholesale" | "retail" | "correspondent";

// Per-channel board configuration. Same tiles/logic; only the label and the
// monthly funded goal (drives the pace tile) differ.
export const BOARDS: Record<Channel, { title: string; goal: number }> = {
  wholesale:     { title: "Wholesale Sales Production",     goal: 100e6 },
  retail:        { title: "Retail Sales Production",        goal:  20e6 },
  correspondent: { title: "Correspondent Sales Production", goal:  50e6 },
};

// Roster of record. The Rainmakers were dissolved 2026-09-16 and their eleven
// redistributed; Reese Rogers went to HOUSE and Brian Sherrill left the company.
const TEAMS: Record<string, { channel: Channel; aes: string[] }> = {
  "Cash Flow Commanders": { channel: "wholesale", aes: ["Matthew Cefalo","John Oliveri","Paul Goodwin","Robert Morton","Zia Hasso","Michael Blaschuk","Dalton Phillips","William Boucher","Kyle Archibald","Israel Lee","Michael Baek"] },
  "Cash Flow Cowboys": { channel: "wholesale", aes: ["John Giordano","Francisco Cueto","Keir Buettner","Kyle Bilby","Kyle Holmes","Paul Gallegos","Reginald Peterson","Tyler Bilby","Djimon Colbert","Joseph Marino","Emilio Lemus","David Moc"] },
  "CTC Crusaders": { channel: "wholesale", aes: ["Adam Martin","Andrew Nwaoko","Bryce Welker","Caleb Sherrill","Ryan Matyniak","Benjamin Martin","Logan Kincade","Mari Woods","Jackson Miles"] },
  "Lien Kings": { channel: "wholesale", aes: ["Eric Ferguson","Alfredo Sanchez","Christopher Nish","Cody Aadland","Dylan Bray","John Carnino","Myles Taylor","Waleed Smith","Gregory Ward","Jacob Andrew","Kyle Shanahan","Max Essley"] },
  "Bone Crushers": { channel: "wholesale", aes: ["Da'Shann Austin","Johnny Salmons","Owen Wakeman","Sonny Haskins"] },
  "Retail": { channel: "retail", aes: ["Garrett Bowlby","Tom Wright","Kenneth Kohnhorst","Robert Bosolet","Kenneth Bowlby","Eric Bowlby","Carlos Hidalgo"] },
  "Correspondent": { channel: "correspondent", aes: ["Danielle King","Hugh Sinclair","Tracy Collins"] },
};
// Who runs each team. Declared, not inferred: a manager with no production
// rows never appears in the export, and Mike Ernst is not on the roster at all,
// so reading this off the data would silently leave teams unattributed.
export const TEAM_MANAGERS: Record<string, string> = {
  "Lien Kings": "Eric Ferguson",
  "Cash Flow Cowboys": "John Giordano",
  "Cash Flow Commanders": "Matthew Cefalo",
  "CTC Crusaders": "Adam Martin",
  "Bone Crushers": "Mike Ernst",
};

// Former AEs still count: their wholesale-channel funded loans count toward the
// goal, and they show on the board (tagged "· former") any month they funded.
// Their old team no longer exists, and pinning them to a surviving one would
// credit that team with funded dollars it never sold. They group under Former.
// Reese Rogers, Jeff Laux and Adam Paniagua are house accounts (below) whose
// team no longer exists, so they are listed here too. Without an entry here
// counts() rejects them — chanFor() needs a team and they have none — and
// every dollar still on their files is dropped from the board instead of
// staying in the totals, which is the exact opposite of what a house account
// is for. Being in HOUSE still keeps them off the board as a row; this only
// restores the money.
const FORMER_TEAM: Record<string, string> = {
  "aj laux": "Former", "amari aiu": "Former",
  "reese rogers": "Former", "jeff laux": "Former", "adam paniagua": "Former",
};

// Scheduled removals: each AE drops off the board on/after this Arizona date —
// no longer seeded, counted, or shown. Set for reps leaving on a known date so
// the removal happens automatically without a redeploy.
const RETIRE: Record<string, string> = {
  "aj laux": "2026-08-01",
  "jeremy rohrer": "2026-08-01",
  "william boucher": "2026-10-01",
  "john carnino": "2026-10-07",
};

// House account: reps who are off the desk but whose loans are still in the
// system. They get no row on the board — no rank, no daily goal, no calls —
// but every dollar already on their files keeps counting in the team tiles, so
// removing a rep never silently deletes production from the month. There is no
// visible "House" row; the money simply stays in the totals up top.
//
// IMPORTANT: a house account must still be reachable by teamFor() — either by
// staying in its TEAMS array or, if that team is gone, through FORMER_TEAM
// above. counts() asks chanFor(), chanFor() asks teamFor(), and a name with no
// team is dropped from every total rather than housed.
//
// Departures entered on /roster are merged with this list at request time (see
// `departed` in computeBoard's options), so letting someone go does not need a
// commit — and a just-terminated employee's name never has to be written into
// this repo.
const HOUSE = new Set(["reese rogers", "jeff laux", "adam paniagua", "logan kincade"]);
function isHouse(ae: string) { return HOUSE.has(norm(ae)); }

// Daily-goal exemptions (wholesale):
// GOAL_DASH — kept on the board when they have production, but the TODAY
//   columns render as dashes and they are excluded from the goal % (numerator
//   and denominator). They are NOT seeded, so with no data they don't appear.
// GOAL_EXEMPT — TODAY data stays live on their row, but they are excluded
//   from the goal % math the same way.
const GOAL_DASH = new Set(["eric ferguson","adam martin","matthew cefalo","john giordano"]);
const GOAL_EXEMPT = new Set<string>([]);

// Why a GOAL_DASH row is exempt, in the person's own words rather than the
// board's. The TODAY group prints this instead of the daily numbers, which
// turns an unexplained gap into a fact about the role. A name left out of this
// map still renders correctly — it falls back to a plain rule through the
// group — so adding someone to GOAL_DASH never requires touching this.
const ROLES: Record<string, string> = {
  "eric ferguson": "Sales Manager",
  "adam martin": "Sales Manager",
  "matthew cefalo": "Sales Manager",
  "john giordano": "Sales Manager",
};

// Pipeline tier shading (dark green / light green / amber / red) is a judgement
// about pipeline health, and it is only a fair one where the pipeline has had
// time to build. These rows print the number plainly instead. A team three weeks
// old would otherwise show as a solid column of red that says nothing except
// "they started recently", which is not a performance signal and reads like one.
const NO_TIER_TEAMS = new Set(["lien kings"]);
const NO_TIER_AES = new Set(["keir buettner", "jacob andrew",
  "dalton phillips", "jackson miles", "william boucher"]);
// Transfers in from the dissolved Rainmakers. They inherit the Lien Kings'
// unshaded pipeline, because a team-wide book still reads as one book, but they
// are not new to the company and must not carry the NEW tag.
const NOT_NEW = new Set(["gregory ward", "kyle shanahan"]);

/** How long someone counts as new, in days. */
const NEW_DAYS = 180;

/** When each AE joined the board, as an Arizona YYYY-MM-DD.
 *
 *  This is the mechanism now: NEW appears the day a name is added here and
 *  takes itself off 180 days later, at which point the pipeline tier shading
 *  switches on by itself. Nobody has to remember to retire the badge, which
 *  is why the hand-kept list below it had people on it who started in spring.
 */
const STARTED: Record<string, string> = {
  "david moc": "2026-11-01",
  "max essley": "2026-10-01",
  "emilio lemus": "2026-10-01",
  "kyle archibald": "2026-10-01",
  "israel lee": "2026-10-01",
  "michael baek": "2026-10-01",
};

/** Days elapsed since an Arizona date, or null when no date is on file. */
function daysSinceAZ(d: string | undefined): number | null {
  if (!d) return null;
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return null;
  const az = azNow();
  const start = Date.UTC(y, m - 1, day);
  const today = Date.UTC(az.getFullYear(), az.getMonth(), az.getDate());
  return Math.floor((today - start) / 86400000);
}

function isNewAE(ae: string): boolean {
  // A row that already prints a role across its TODAY group never also carries
  // NEW. Eric Ferguson is on the new team and a Sales Manager both; the role is
  // the more useful of the two labels and two labels on one row is one too many.
  if (ROLES[norm(ae)]) return false;
  if (NOT_NEW.has(norm(ae))) return false;
  // A start date, where one is on file, is the whole answer — including a
  // definite "no" once the 180 days are up.
  const since = daysSinceAZ(STARTED[norm(ae)]);
  if (since !== null) return since < NEW_DAYS;
  // No date yet: fall back to the hand-kept lists. These should empty out as
  // start dates are filled in, and this branch can then go.
  return NO_TIER_AES.has(norm(ae)) || NO_TIER_TEAMS.has(norm(teamFor(ae)));
}
// Two overlapping reasons to drop the tier chip, and only one of them is worth
// saying out loud. "New" explains an unshaded number; a sales manager's row is
// already explained by the role printed across its TODAY group.
function noTier(ae: string): boolean {
  return isNewAE(ae) || ROLES[norm(ae)] === "Sales Manager";
}

// Daily stage counters for the email dials: loans that ENTERED a stage today,
// identified by Loan Status Date landing on the current Arizona day. Verified
// against a full day's export (Tue 9/15): 13 into doc check, 12 into
// underwriting, 18 subs — all sensible against a 30/day target. Condition
// Review is deliberately NOT underwriting here; it ran 48 that day and would
// swamp the dial.
const DOCCHECK_ST = new Set(["document check", "document check failed"]);
const UW_ST = new Set(["in underwriting", "final underwriting"]);

// Regular ("hard") pipeline, all channels. Loan On-hold was added to the
// Meridian Link export on 7/30/2026 and counts here like any other live file:
// it hits the team pipeline tile and the AE pipeline column, and it ages into
// the 30D+/60D+ idle bands the same way.
const PIPE = new Set(["approved","condition review","in underwriting","final underwriting","loan on-hold","loan on hold"]);
// Wholesale-only additions to the regular (hard) pipeline: doc-check stage
// plus Processing.
const HARD_EXTRA = new Set(["document check","document check failed","processing"]);
// "Soft" pipeline (wholesale): early-funnel loans count only while fresh —
// their Loan Status Date must be within the last 30 days (rolling, AZ).
const SOFT_PIPE = new Set(["loan open","registered"]);
// Statuses that still count toward the team pipeline tile but NOT toward an
// individual AE's pipeline column: early-funnel files (Loan Open, Registered)
// and pre-underwriting Processing.
const AE_PIPE_EXCLUDE = new Set(["loan open","registered","processing"]);
// Aging rules (wholesale hard pipeline): no movement for 30–59 days → counted
// but flagged STALE; no movement for 60+ days → removed from the pipeline
// (and from the stale number) entirely.
const CTC = new Set(["clear to close","docs out","docs back","docs ordered"]);
// "Loan Sold" counts as funded production by its Funded Date month, same as
// the other post-funding statuses.
const FUND = new Set(["funded","loan shipped","in purchase review","in final purchase review","ready for sale","loan sold"]);

function norm(s: string) { return (s || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim(); }
// Identity aliases: fold two spellings of the same person onto one canonical
// key so their production, calls, and tickets combine on a single row.
// The export spells him both ways; the roster spelling wins.
const ALIAS: Record<string, string> = {
  "alfredo sanchez ii": "alfredo sanchez",
  "israel lee ii": "israel lee",
};
function nkey(s: string) { const n = norm(s); return ALIAS[n] || n; }
const NAME2TEAM: Record<string, string> = {};
const NAME2DISPLAY: Record<string, string> = {};
const TEAM2CH: Record<string, Channel> = {};
/** Rebuild the three lookups from TEAMS and ALIAS. Run once at load, and again
 *  whenever the roster is replaced (applyRoster below). */
function reindex() {
  for (const m of [NAME2TEAM, NAME2DISPLAY, TEAM2CH] as Record<string, unknown>[]) for (const k of Object.keys(m)) delete m[k];
  for (const [t, d] of Object.entries(TEAMS)) { TEAM2CH[t] = d.channel; for (const a of d.aes) { NAME2TEAM[norm(a)] = t; NAME2DISPLAY[norm(a)] = a; } }
  // Every alias resolves to the same team and spelling as its canonical name.
  for (const [variant, canonical] of Object.entries(ALIAS)) {
    if (NAME2TEAM[canonical]) NAME2TEAM[variant] = NAME2TEAM[canonical];
    if (NAME2DISPLAY[canonical]) NAME2DISPLAY[variant] = NAME2DISPLAY[canonical];
  }
}
reindex();

// ─────────────────────────────────────────────────────────────
//  The roster can come from Mission Control (lib/mcroster.ts).
//
//  Everything above is the BUILT-IN roster: what the board used before
//  Mission Control became the source, and what it falls back to if it has
//  never managed to read Mission Control's. applyRoster() swaps the wholesale
//  and correspondent halves of it for what Mission Control publishes, in
//  place, so every function in this file keeps reading the same names.
//
//  Left alone on purpose: the Retail team (not managed there yet), FORMER_TEAM
//  and RETIRE (people whose team is gone, and removals already in the past).
//
//  ON CHANGING THE MODULE'S OWN ROSTER. computeBoard's `added` option (below)
//  deliberately does not touch these maps, because what it carries is one
//  request's input. This is different in kind: it is THE roster, the same for
//  every request, replaced whole and in one synchronous step — so there is no
//  half-applied state for another request to see, and nothing of one request's
//  that could leak into the next. The safety that `added` gets from being
//  additive, this gets from three other things: the document says `live` only
//  after an admin has brought this board's own roster in and switched over;
//  a read that fails keeps the last roster read (lib/mcroster.ts); and one
//  click in Mission Control hands the board back to the lists above.
// ─────────────────────────────────────────────────────────────
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const BUILTIN = {
  TEAMS: clone(TEAMS), TEAM_MANAGERS: { ...TEAM_MANAGERS }, HOUSE: [...HOUSE], GOAL_DASH: [...GOAL_DASH],
  GOAL_EXEMPT: [...GOAL_EXEMPT], ROLES: { ...ROLES }, NO_TIER_TEAMS: [...NO_TIER_TEAMS], NO_TIER_AES: [...NO_TIER_AES],
  NOT_NEW: [...NOT_NEW], STARTED: { ...STARTED }, ALIAS: { ...ALIAS },
};
function refill<T>(target: Record<string, T>, from: Record<string, T>) {
  for (const k of Object.keys(target)) delete target[k];
  Object.assign(target, clone(from));
}
function reset(target: Set<string>, from: Iterable<string>) { target.clear(); for (const v of from) target.add(v); }

/** The built-in roster, exactly as written above — what Mission Control
 *  brings in once (app/api/mc-export). Never affected by applyRoster. */
export function builtinRoster() {
  return {
    teams: clone(BUILTIN.TEAMS), managers: { ...BUILTIN.TEAM_MANAGERS }, house: [...BUILTIN.HOUSE], dash: [...BUILTIN.GOAL_DASH],
    exempt: [...BUILTIN.GOAL_EXEMPT], noTierTeams: [...BUILTIN.NO_TIER_TEAMS], noTierAes: [...BUILTIN.NO_TIER_AES],
    notNew: [...BUILTIN.NOT_NEW], started: { ...BUILTIN.STARTED }, alias: { ...BUILTIN.ALIAS }, retire: { ...RETIRE },
  };
}

export type McRoster = {
  teams: {
    team: string; channel: Channel; manager: string | null;
    people: { name: string; also: string[]; as: "ae" | "manager" | "exempt" | "house"; started: string | null; colorsOff: boolean }[];
  }[];
};

let appliedSig = "builtin";
/** Use Mission Control's roster (or, with null, go back to the built-in one).
 *  Cheap to call on every request: it does nothing when nothing changed. */
export function applyRoster(mc: McRoster | null) {
  const sig = mc ? JSON.stringify(mc) : "builtin";
  if (sig === appliedSig) return;
  if (mc) mc = clone(mc);
  refill(TEAMS, BUILTIN.TEAMS); refill(TEAM_MANAGERS, BUILTIN.TEAM_MANAGERS); refill(ROLES, BUILTIN.ROLES);
  refill(STARTED, BUILTIN.STARTED); refill(ALIAS, BUILTIN.ALIAS);
  reset(HOUSE, BUILTIN.HOUSE); reset(GOAL_DASH, BUILTIN.GOAL_DASH); reset(GOAL_EXEMPT, BUILTIN.GOAL_EXEMPT);
  reset(NO_TIER_TEAMS, BUILTIN.NO_TIER_TEAMS); reset(NO_TIER_AES, BUILTIN.NO_TIER_AES); reset(NOT_NEW, BUILTIN.NOT_NEW);
  if (mc) {
    // Mission Control owns these two boards outright.
    const owned = new Set<Channel>(["wholesale", "correspondent"]);
    for (const [t, d] of Object.entries(TEAMS)) if (owned.has(d.channel)) { delete TEAMS[t]; delete TEAM_MANAGERS[t]; }
    const named = new Set<string>();
    // The start date, or failing that "pipeline colors off", is the whole of
    // what makes a row NEW now — both arrive per person.
    for (const k of Object.keys(STARTED)) delete STARTED[k];
    for (const k of Object.keys(ROLES)) delete ROLES[k];
    GOAL_DASH.clear(); GOAL_EXEMPT.clear(); NO_TIER_TEAMS.clear(); NO_TIER_AES.clear(); NOT_NEW.clear();
    // Same order as before wherever a team or a name already had a place —
    // rows with nothing on them yet are drawn in roster order, and a board
    // that reshuffles itself the day it changes source looks broken.
    const teamAt = (n: string) => { const i = Object.keys(BUILTIN.TEAMS).indexOf(n); return i < 0 ? 1e6 : i; };
    const feedTeams = mc.teams.filter((t) => owned.has(t.channel) && t.team).sort((a, b) => teamAt(a.team) - teamAt(b.team));
    const kept = Object.entries(TEAMS);
    for (const k of Object.keys(TEAMS)) delete TEAMS[k];
    const place = (n: string) => { const all = [...new Set([...Object.keys(BUILTIN.TEAMS), ...feedTeams.map((t) => t.team)])]; return all.indexOf(n); };
    const slots: [number, string, { channel: Channel; aes: string[] }][] = kept.map(([n, d]) => [place(n), n, d]);
    for (const t of feedTeams) {
      const was = (BUILTIN.TEAMS[t.team]?.aes || []).map(norm);
      const at = (n: string) => { const i = was.indexOf(norm(n)); return i < 0 ? 1e6 : i; };
      t.people = t.people.map((p, i) => ({ p, i })).sort((a, b) => at(a.p.name) - at(b.p.name) || a.i - b.i).map((x) => x.p);
      slots.push([place(t.team), t.team, { channel: t.channel, aes: t.people.map((p) => p.name) }]);
    }
    for (const [, n, d] of slots.sort((a, b) => a[0] - b[0])) TEAMS[n] = d;
    for (const t of feedTeams) {
      if (t.manager) TEAM_MANAGERS[t.team] = t.manager;
      for (const p of t.people) {
        const k = norm(p.name);
        named.add(k);
        if (p.as === "house") HOUSE.add(k);
        if (p.as === "manager") { GOAL_DASH.add(k); ROLES[k] = "Sales Manager"; }
        if (p.as === "exempt") GOAL_EXEMPT.add(k);
        if (p.started) STARTED[k] = p.started;
        if (p.colorsOff) NO_TIER_AES.add(k);
        for (const a of p.also || []) { const v = norm(a); if (v && v !== k) ALIAS[v] = k; }
      }
    }
    // A built-in house name Mission Control now lists is Mission Control's to
    // decide; one it doesn't list (a team long gone) stays housed.
    for (const k of BUILTIN.HOUSE) if (named.has(k)) {
      const p = mc.teams.flatMap((t) => t.people).find((x) => norm(x.name) === k);
      if (p && p.as !== "house") HOUSE.delete(k);
    }
  }
  // Lists that are handed to the page keep the order they always had.
  const inOrder = (set: Set<string>, was: string[]) => { const cur = [...set]; reset(set, [...was.filter((k) => cur.includes(k)), ...cur.filter((k) => !was.includes(k))]); };
  inOrder(GOAL_DASH, BUILTIN.GOAL_DASH); inOrder(GOAL_EXEMPT, BUILTIN.GOAL_EXEMPT);
  reindex();
  appliedSig = sig;
}

function teamFor(ae: string) { return NAME2TEAM[norm(ae)] || ""; }
// Canonical display spelling: the production export sometimes drops punctuation
// (e.g. "DaShann Austin" vs the roster's "Da'Shann Austin") or uses a name
// variant (e.g. "Alfredo Sanchez" vs "Alfredo Sanchez II"). Resolving through
// nkey() to the roster spelling keeps such a rep from splitting into two rows.
function canon(ae: string) { return NAME2DISPLAY[nkey(ae)] || ae; }
function isFormer(ae: string) { return norm(ae) in FORMER_TEAM; }
function chanFor(ae: string): Channel | "" { const t = teamFor(ae); return t ? TEAM2CH[t] : ""; }
// An AE belongs on a given channel's board if their team is that channel.
// Former AEs are a wholesale-only concept (their wholesale funded loans still
// count toward the $100M goal).
// True once an AE's scheduled-removal date has arrived (America/Phoenix).
function retired(ae: string): boolean {
  const d = RETIRE[norm(ae)];
  if (!d) return false;
  const [y, m, day] = d.split("-").map(Number);
  const az = azNow();
  const ty = az.getFullYear(), tm = az.getMonth() + 1, td = az.getDate();
  if (ty !== y) return ty > y;
  if (tm !== m) return tm > m;
  return td >= day;
}
function counts(ae: string, channel: Channel) {
  if (retired(ae)) return false;
  if (chanFor(ae) === channel) return true;
  if (channel === "wholesale" && isFormer(ae)) return true;
  return false;
}

/** Selectable roster for a channel, grouped by team — used by the /ooo screen.
 *  Retired reps and House-account names are left out, since neither can be
 *  meaningfully marked out of office. */
export function rosterByTeam(channel: Channel = "wholesale"): { team: string; aes: string[] }[] {
  const out: { team: string; aes: string[] }[] = [];
  for (const [team, d] of Object.entries(TEAMS)) {
    if (d.channel !== channel) continue;
    const aes = d.aes.filter((n) => !retired(n) && !isHouse(n)).sort((a, b) => a.localeCompare(b));
    if (aes.length) out.push({ team, aes });
  }
  return out;
}

// Shared roster/name helpers for the reporting engine (lib/report.ts).
export const roster = { norm, nkey, canon, teamFor, chanFor, counts, retired, isFormer, isHouse, mdy, TEAMS };
/** Start dates that live in this file, keyed by norm(). The /roster screen
 *  shows these when its own store has no override, so the field always
 *  displays the date actually in force rather than looking blank for someone
 *  who plainly has one. */
export const STARTED_IN_CODE: Record<string, string> = { ...STARTED };

function money(s: string) { const n = parseFloat((s || "").replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; }
function mdy(s: string): { m: number; d: number; y: number } | null {
  const m = (s || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? { m: +m[1], d: +m[2], y: +m[3] } : null;
}
function toMin(s: string) { const p = (s || "00:00:00").split(":"); return p.length === 3 ? +p[0] * 60 + +p[1] + +p[2] / 60 : 0; }

// Arizona "now" (America/Phoenix, MST year-round).
function azNow(): Date { return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Phoenix" })); }
function azDateOf(iso: string): { m: number; d: number; y: number } {
  const dt = new Date(new Date(iso).toLocaleString("en-US", { timeZone: "America/Phoenix" }));
  return { m: dt.getMonth() + 1, d: dt.getDate(), y: dt.getFullYear() };
}

export type BoardData = {
  /** …, b30, b60, then loan counts u0/u30/u60 (under 30 days, 30–59, 60+),
   *  then rate-locked dollars k0/k30/k60 for those same three buckets. */
  rows: [string, string, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number][];
  today: Record<string, [number, number, number]>;
  mtd: Record<string, number>;
  tix: Record<string, number>;
  tixTotal: number;
  dashAEs: string[];
  roles: Record<string, string>;
  /** Rows whose pipeline number prints without tier shading. */
  noTierAEs: string[];
  /** Rows new enough that their numbers carry a NEW tag. */
  newAEs: string[];
  /** AE names in the production export that match no team — a typo in a name
   *  added by a manager, or a hire nobody has added. Their loans are counting
   *  toward no AE and no team. Biggest first, capped at 20. Normally empty. */
  unmatchedAEs: Array<{ name: string; loans: number; amount: number }>;
  /** Pipeline belonging to housed reps, by the team they were on. Has no row
   *  of its own anywhere; the daily email folds it back into that team's total
   *  and labels it unassigned. */
  housePipeByTeam: Record<string, number>;
  /** Rows whose AE holds a rank above plain AE, from the /roster screen:
   *  display name -> "SR" | "AVP". Purely a label: it changes no goal, no
   *  shading, and no total. */
  titleAEs: Record<string, string>;
  exemptAEs: string[];
  /** Per AE: [entered doc check today, entered underwriting today]. */
  stage: Record<string, [number, number]>;
  teamManagers: Record<string, string>;
  /** AEs marked out of office for the current Arizona business day. Sourced
   *  from the projections app; empty when that feed is absent. */
  oooAEs: string[];
  callsPending: boolean;
  tixPending: boolean;
  kpi: {
    pipeline: number; pipeLocked: number; pipeUnlocked: number; lockedPct: number; pipeSoft: number; pipeStale: number; pipeStaleN: number;
    funded: number; fundedUnits: number; goalElig: number;
    ctc: number; ctcUnits: number; fundedCtc: number;
    /** Loans that entered these stages today, and subs opened today. */
    docCheckToday: number; uwToday: number; subsToday: number;
  };
  updatedLabel: string;
  callsUpdatedLabel: string;
  title: string;
  goal: number;
  channel: Channel;
  error?: string;
};

function extractProd(csv: string): Record<string, string>[] {
  const lines = csv.split(/\r?\n/);
  const hi = lines.findIndex((l) => l.includes("Lender Account Executive Name"));
  if (hi < 0) return [];
  const rest = lines.slice(hi + 1).filter((l, i) => !(i === 0 && /^[\s",|-]*-{3,}/.test(l)) && l.trim() !== "");
  const table = [lines[hi], ...rest].join("\n");
  const parsed = Papa.parse<Record<string, string>>(table, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  return parsed.data;
}

export function computeBoard(prodCsv: string, callsCsv: string | null, callsIsToday: boolean, updatedLabel: string, callsUpdatedLabel: string, channel: Channel = "wholesale", ticketsCsv: string | null = null, tixIsToday: boolean = false, oooNames: string[] = [], opts: {
  /** Replay the board as of a past Arizona day instead of right now.
   *
   *  Every "today" in here — stage entries, subs opened, the reporting month,
   *  the idle-aging bands — is derived from one clock read. Overriding that
   *  clock and handing in the snapshot files from that day reproduces exactly
   *  what the board showed that evening, which is what week-to-date is built
   *  from. Left unset, this is the live board and nothing changes. */
  asOf?: Date;
  /** AE titles from the /roster screen's store: display name -> "SR" | "AVP".
   *  Spelling is matched loosely (case and punctuation are ignored) and a name
   *  that is not on the roster is dropped, so a stale entry can never invent a
   *  row. Each AE holds at most one rank. */
  titles?: Record<string, string>;
  /** AEs added in Mission Control, where sales managers build their own teams.
   *
   *  ADDITIVE ONLY, and that is the whole safety story. This can put someone on
   *  the board but it can never take anyone off: the names in TEAMS above are
   *  the floor. A roster feed that is down, misconfigured or returns nonsense
   *  therefore costs the most recent hires and nothing else — it cannot quietly
   *  delete an AE, which would not merely drop a row but subtract their whole
   *  book from the team and company totals (see counts()).
   *
   *  An entry whose team is not already in TEAMS is ignored: teams are
   *  structural — they carry a channel and a goal — and stay in code. A name
   *  already on the roster is ignored too, so code always wins over the feed.
   *  `started` is an Arizona YYYY-MM-DD and drives the NEW badge exactly as the
   *  STARTED map does, including taking itself off after 180 days. */
  added?: Array<{ name: string; team: string; started?: string }>;
  /** Start dates set on the /roster screen: display name -> Arizona
   *  YYYY-MM-DD. Takes precedence over the STARTED map in this file, so a date
   *  entered on the screen corrects a wrong one in code without a deploy. The
   *  NEW badge and the unshaded pipeline both run 180 days from it and retire
   *  themselves, exactly as they do for a date written here. */
  started?: Record<string, string>;
  /** AEs marked as having left, from the /roster screen's store. Treated
   *  exactly like a declared house account: no row, but every dollar on their
   *  files keeps counting. Matched loosely and ignored unless the name is on
   *  the roster. */
  departed?: string[];
} = {}): BoardData {
  const cfg = BOARDS[channel];
  const rd = extractProd(prodCsv);
  const az = opts.asOf || azNow();
  // Declared house accounts plus whoever /roster says has left. One set, so
  // the rest of this function cannot tell — or care — which half a name came
  // from.
  const HOUSED = new Set<string>([...HOUSE]);
  for (const n of opts.departed || []) { const k = norm(n); if (k) HOUSED.add(k); }
  const housed = (ae: string) => HOUSED.has(norm(ae));

  // Mission Control's additions, resolved once into request-scoped maps.
  //
  // Deliberately NOT merged into NAME2TEAM / NAME2DISPLAY. Those are built once
  // at module load, and a warm serverless instance serves many requests from
  // one module — mutating them here would leak one request's roster into the
  // next, which on this code path means leaking it into the company totals.
  const ADD_TEAM = new Map<string, string>();
  const ADD_DISPLAY = new Map<string, string>();
  const ADD_STARTED = new Map<string, string>();
  for (const a of opts.added || []) {
    const disp = String(a?.name || "").trim();
    const team = String(a?.team || "").trim();
    const k = disp ? nkey(disp) : "";
    if (!k) continue;
    if (NAME2TEAM[k]) continue;              // already in code; code wins
    if (!(team in TEAMS)) continue;          // unknown team: teams stay in code
    ADD_TEAM.set(k, team);
    ADD_DISPLAY.set(k, disp);
    const d = typeof a?.started === "string" ? a.started.trim() : "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) ADD_STARTED.set(k, d);
  }

  // Start dates from the /roster store, normalised once.
  const STORE_STARTED = new Map<string, string>();
  for (const [n, d] of Object.entries(opts.started || {})) {
    const k = nkey(String(n || "").trim());
    const v = String(d || "").trim();
    if (k && /^\d{4}-\d{2}-\d{2}$/.test(v)) STORE_STARTED.set(k, v);
  }

  // Roster lookups that see both the code roster and this request's additions.
  // Everything below uses these rather than the module-level originals.
  const teamOf = (ae: string): string => NAME2TEAM[norm(ae)] || ADD_TEAM.get(nkey(ae)) || "";
  const dispOf = (ae: string): string => NAME2DISPLAY[nkey(ae)] || ADD_DISPLAY.get(nkey(ae)) || ae;
  const chanOf = (ae: string): Channel | "" => { const t = teamOf(ae); return t ? TEAM2CH[t] : ""; };
  const countsOf = (ae: string, ch: Channel): boolean => {
    if (retired(ae)) return false;
    if (chanOf(ae) === ch) return true;
    if (ch === "wholesale" && isFormer(ae)) return true;
    return false;
  };
  /** When someone started, from whichever source has it: the /roster screen
   *  first, then Mission Control's feed, then the STARTED map in this file. */
  const startedOf = (ae: string): string | undefined => {
    const k = nkey(ae);
    return STORE_STARTED.get(k) || ADD_STARTED.get(k) || STARTED[norm(ae)];
  };
  /** NEW badge, honouring a date from any of those three sources. */
  const newOf = (ae: string): boolean => {
    if (ROLES[norm(ae)] || NOT_NEW.has(norm(ae))) return false;
    const since = daysSinceAZ(startedOf(ae));
    if (since !== null) return since < NEW_DAYS;
    // No date anywhere: the hand-kept lists still answer, as isNewAE explains.
    return NO_TIER_AES.has(norm(ae)) || NO_TIER_TEAMS.has(norm(teamOf(ae)));
  };
  const noTierOf = (ae: string): boolean => newOf(ae) || ROLES[norm(ae)] === "Sales Manager";

  /** AE names in the production file that belong to nobody: no team in code and
   *  none from the feed. Normally empty. A name here is either a new hire
   *  nobody has added or a spelling that does not match the export, and either
   *  way their loans are counting toward no AE and no team — which otherwise
   *  looks like a slow month rather than a problem. */
  const orphan: Record<string, { name: string; loans: number; amount: number }> = {};

  // Titles, normalised once so the per-row lookup below is a plain map read.
  const TITLE_BY_KEY = new Map<string, string>();
  for (const [n, t] of Object.entries(opts.titles || {})) {
    const k = norm(n);
    if (k && (t === "SR" || t === "AVP")) TITLE_BY_KEY.set(k, t);
  }
  const todayM = az.getMonth() + 1, todayD = az.getDate(), todayY = az.getFullYear();

  // Reporting month = the CURRENT calendar month in Arizona, always.
  //
  // This used to be derived from the latest Funded Date present in the file,
  // which held the prior month over until the first loan of the new month
  // funded. That broke on 8/1/2026: the header and the funding-day counter
  // (both computed client-side from today's date) had rolled to August while
  // the funded/subs figures were still July's, so the board read
  // "August 2026 — $119.15M funded" on a month with zero fundings. The board
  // now rolls to $0 at midnight on the 1st and fills in as loans fund, which
  // is the honest reading.
  const ly = todayY, lm = todayM;

  // u0/u30/u60: loan COUNTS per aging bucket, alongside the dollars in
  // b30/b60. The aging view needs "how many files" as well as "how much", and
  // a count cannot be inferred from a sum.
  // k0/k30/k60: RATE-LOCKED dollars per aging bucket, the counterpart to the
  // u* counts. Locked tells you a borrower is committed, so the mix of locked
  // money inside an idle bucket is the difference between a stalled file worth
  // chasing and one that has quietly gone away.
  type Agg = { pipe: number; pipeUn: number; b30: number; b60: number; u0: number; u30: number; u60: number; k0: number; k30: number; k60: number; ctc: number; ctcU: number; fund: number; units: number; goalElig: number; total: number };
  const ae: Record<string, Agg> = {};
  const mtd: Record<string, number> = {};
  const today: Record<string, [number, number, number]> = {};
  const A = (n: string) => (ae[n] ||= { pipe: 0, pipeUn: 0, b30: 0, b60: 0, u0: 0, u30: 0, u60: 0, k0: 0, k30: 0, k60: 0, ctc: 0, ctcU: 0, fund: 0, units: 0, goalElig: 0, total: 0 });
  const HOUSE_AGG: Agg = { pipe: 0, pipeUn: 0, b30: 0, b60: 0, u0: 0, u30: 0, u60: 0, k0: 0, k30: 0, k60: 0, ctc: 0, ctcU: 0, fund: 0, units: 0, goalElig: 0, total: 0 };
  // A housed rep's pipeline, kept against the team they were on. The board's
  // own tiles read the global counters and never needed this, but the daily
  // email builds each team's pipeline by summing that team's rows — and a
  // housed rep has no row. Without this the morning after a departure a team's
  // number simply falls, with nothing on the card to say why. The book has not
  // gone anywhere; it is sitting on that team's desks waiting to be reassigned.
  const housePipeByTeam: Record<string, number> = {};

  let pipeAll = 0, pipeLocked = 0, pipeSoft = 0, pipeStale = 0, pipeStaleN = 0, ctcAll = 0, ctcUnits = 0, fundAll = 0, fundUnits = 0, eligAll = 0;
  let docCheckToday = 0, uwToday = 0;
  // [doc check, underwriting] entered today, per AE.
  const stage: Record<string, [number, number]> = {};
  const bump = (who: string, idx: 0 | 1) => {
    const disp = dispOf(who);
    if (!teamOf(disp)) return;            // not on the roster: dial only
    (stage[disp] = stage[disp] || [0, 0])[idx] += 1;
  };
  // Aging boundaries (rolling, Arizona). 30 days: soft-pipeline freshness
  // gate and the start of the idle bands; 60 days: the 30–59d / 60+d split.
  const softCut = new Date(az); softCut.setDate(softCut.getDate() - 30);
  const softCutKey = softCut.getFullYear() * 10000 + (softCut.getMonth() + 1) * 100 + softCut.getDate();
  const cut60 = new Date(az); cut60.setDate(cut60.getDate() - 60);
  const cut60Key = cut60.getFullYear() * 10000 + (cut60.getMonth() + 1) * 100 + cut60.getDate();

  for (const r of rd) {
    const name = dispOf((r["Lender Account Executive Name"] || "").trim());
    if (!name || !(r["Loan Number"] || "").trim()) continue;
    const wh = countsOf(name, channel);
    const st = (r["Loan Status"] || "").trim().toLowerCase();
    const ch = (r["Loan Channel"] || "").trim().toLowerCase();
    const amt = money(r["Total Loan Amount"]);
    const fd = mdy(r["Funded Date"]);
    const locked = (r["Rate Locked Date"] || "").trim() !== "";
    const od = mdy(r["Opened Date"]);
    // Belongs to nobody: not in TEAMS, not added by Mission Control, not a
    // former AE. Recorded across every channel, because a name with no team at
    // all is wrong on any board. Should always be empty.
    if (!teamOf(name) && !isFormer(name)) {
      const o = (orphan[norm(name)] ||= { name, loans: 0, amount: 0 });
      o.loans += 1; o.amount += amt;
    }
    // Channel gate: correspondent-channel loans don't count on a non-correspondent
    // board — not in the pipeline, not in On Deck, not in funded, not in subs.
    // Retail-channel loans by a wholesale AE DO count (they keep that
    // production); only correspondent is carved out.
    const chOk = channel === "correspondent" || ch !== "correspondent";

    // Wholesale pipeline = hard statuses (core underwriting + doc-check +
    // Processing, any age), plus soft pipeline (Loan Open / Registered whose
    // status date is within the last 30 days). Hard loans idle 30+ days are
    // flagged stale but stay in the pipeline. Retail & correspondent keep
    // their simpler rule: core statuses + ungated Registered.
    const sd = mdy(r["Loan Status Date"]);
    const sdKey = sd ? sd.y * 10000 + sd.m * 100 + sd.d : 0;
    const hard = PIPE.has(st) || (channel === "wholesale" && HARD_EXTRA.has(st));
    const isStale = channel === "wholesale" && hard && sdKey > 0 && sdKey <= softCutKey; // 30+ days idle
    const soft = channel === "wholesale" && SOFT_PIPE.has(st) && sdKey >= softCutKey;
    const inPipe = hard
      || soft
      || (channel !== "wholesale" && st === "registered");
    // Per-AE pipeline is stricter than the team pipeline: the early-funnel and
    // pre-underwriting statuses (Loan Open, Registered, Processing) are held to
    // be too soft to credit against an individual AE, so their rows show only
    // files that have reached underwriting or doc check. The team tile keeps
    // counting them, so the AE column deliberately does NOT sum to the tile.
    const inPipeAE = inPipe && !AE_PIPE_EXCLUDE.has(st);

    if (chOk && sd && sd.m === todayM && sd.d === todayD && sd.y === todayY) {
      // Team-wide counters for the dials, and the same events attributed to the
      // AE who owns the file so a row can show its own stage movement. The two
      // always agree: every increment below also increments the dial above.
      if (DOCCHECK_ST.has(st)) { docCheckToday += 1; bump(name, 0); }
      if (UW_ST.has(st)) { uwToday += 1; bump(name, 1); }
    }

    if (wh && chOk) {
      // House reps accumulate into a throwaway bucket: the team-level counters
      // in these branches still fire, but nothing lands in `ae`, so no row.
      const isHoused = housed(name);
      const a = isHoused ? HOUSE_AGG : A(name);
      if (inPipe) {
        pipeAll += amt;
        if (locked) pipeLocked += amt;
        if (soft) pipeSoft += amt;
        if (isStale) { pipeStale += amt; pipeStaleN += 1; }
      }
      if (inPipeAE) {
        a.pipe += amt;
        if (isHoused) { const t = teamOf(name); if (t) housePipeByTeam[t] = (housePipeByTeam[t] || 0) + amt; }
        if (!locked) a.pipeUn += amt;
        // Idle bands for hard-pipeline loans: 30–59 days / 60+ days since the
        // last status change. Every loan reaching here is hard pipeline — the
        // soft statuses are excluded from the AE column — so the three buckets
        // partition it exactly, and a loan with no usable status date counts
        // as fresh rather than being dropped.
        if (isStale) {
          if (sdKey <= cut60Key) { a.b60 += amt; a.u60 += 1; if (locked) a.k60 += amt; }
          else { a.b30 += amt; a.u30 += 1; if (locked) a.k30 += amt; }
        } else { a.u0 += 1; if (locked) a.k0 += amt; }
      }
      // A loan counted anywhere in the pipeline never also counts as CTC or
      // funded — gate on inPipe (the team rule), not the stricter AE rule, so
      // dropping a status from the AE column can't leak it into On Deck.
      if (!inPipe && CTC.has(st)) { a.ctc += amt; a.ctcU += 1; ctcAll += amt; ctcUnits += 1; }
      else if (!inPipe && FUND.has(st) && fd && fd.m === lm && fd.y === ly) {
        // Funded production for the reporting month.
        a.fund += amt; a.units += 1; fundAll += amt; fundUnits += 1;
        a.goalElig += amt; eligAll += amt;
      }
      // Subs = loans OPENED in the reporting month (Opened Date).
      if (od && od.m === lm && od.y === ly && !housed(name)) {
        mtd[name] = (mtd[name] || 0) + 1;
        if (od.m === todayM && od.d === todayD && od.y === todayY) {
          today[name] = today[name] || [0, 0, 0];
          today[name][2] += 1;
        }
      }
    }
  }

  // Seed every rostered AE on this channel so brand-new reps (e.g. a new team)
  // show on the board — with their calls, tickets, and subs — even before they
  // have any funded production. (Runs before the calls/tickets fill below.)
  for (const [, d] of Object.entries(TEAMS)) {
    if (d.channel === channel) for (const nm of d.aes) if (!retired(nm) && !housed(nm) && !GOAL_DASH.has(norm(nm))) A(nm);
  }
  // …and the same for anyone Mission Control added, so a manager's new hire has
  // a row from the moment they are entered rather than from their first loan.
  for (const [k, team] of ADD_TEAM) {
    const nm = ADD_DISPLAY.get(k) || k;
    if (TEAM2CH[team] === channel && !retired(nm) && !housed(nm) && !GOAL_DASH.has(norm(nm))) A(nm);
  }

  // Call activity → outbound calls + talk minutes per board AE.
  if (callsCsv) {
    const parsed = Papa.parse<Record<string, string>>(callsCsv.trim(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
    const byNorm: Record<string, [number, number]> = {};
    for (const r of parsed.data) {
      const n = nkey(r["User"] || "");
      if (!n) continue;
      // Talk minutes = inbound + outbound (intra-PBX/internal excluded).
      //
      // ACCUMULATED, not assigned. The call report can carry a person more
      // than once — a desk extension and a second entry for a mobile, often
      // shouted in capitals with no extension — and both normalise to the same
      // name. Assigning here meant the last row seen won, so a rep with 30
      // outbound calls on their desk line and a stray 0-call mobile entry
      // below it read as 0 on the board and in the email: no calls, no talk
      // time, no status, with their real activity silently discarded. The
      // tickets loop a few lines down has always summed; this one did not.
      const prev = byNorm[n] || [0, 0];
      byNorm[n] = [
        prev[0] + (parseInt(r["Outbound Calls"] || "0", 10) || 0),
        prev[1] + toMin(r["Outbound Call Duration"]) + toMin(r["Inbound Call Duration"]),
      ];
    }
    for (const name of Object.keys(ae)) {
      const c = byNorm[nkey(name)];
      if (c) { today[name] = today[name] || [0, 0, 0]; today[name][0] = c[0]; today[name][1] = Math.round(c[1]); }
    }
  }

  // Tickets → count of tickets per board AE (one row per ticket). The tickets
  // file resets each day, so tallying every row in the newest file gives the
  // running same-day count (grows through the day, back to 0 the next day).
  const tix: Record<string, number> = {};
  let tixTotal = 0;
  if (ticketsCsv) {
    const parsed = Papa.parse<Record<string, string>>(ticketsCsv.trim(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
    const byNorm: Record<string, number> = {};
    for (const r of parsed.data) {
      const u = nkey(r["User Name"] || "");
      if (u) byNorm[u] = (byNorm[u] || 0) + 1;
    }
    for (const name of Object.keys(ae)) {
      const c = byNorm[nkey(name)];
      if (c) tix[name] = c;
    }
    // Team-wide total: every ticket logged today by a rep on this channel
    // (excludes non-roster/system names like "Win Team").
    for (const nm in byNorm) {
      if (retired(nm) || housed(nm)) continue;
      const t = NAME2TEAM[nm] || ADD_TEAM.get(nkey(nm)) || "";
      if ((t && TEAM2CH[t] === channel) || (channel === "wholesale" && nm in FORMER_TEAM)) tixTotal += byNorm[nm];
    }
  }

  // Board rows: every active rostered AE on this channel (seeded above) shows,
  // even with zero production. Former AEs appear only the month they funded.
  const rows: BoardData["rows"] = [];
  for (const [name, a] of Object.entries(ae)) {
    if (isFormer(name) && a.units === 0) continue;
    const teamName = isFormer(name) ? `${FORMER_TEAM[norm(name)]} · former` : teamOf(name);
    const avg = a.units ? a.fund / a.units : 0;
    const total = a.fund + a.ctc;
    rows.push([name, teamName, a.pipe, a.units, a.fund, Math.round(avg), a.ctc, total, a.ctcU, a.pipeUn, a.b30, a.b60, a.u0, a.u30, a.u60, a.k0, a.k30, a.k60]);
  }
  rows.sort((x, y) => y[7] - x[7]);

  // Out-of-office names arrive from another system, so they are resolved
  // through the same normalization the production export goes through. Anyone
  // who doesn't match a rostered AE on this channel is simply ignored.
  const oooAEs: string[] = [];
  {
    const seen = new Set<string>();
    for (const raw of oooNames) {
      const disp = dispOf(String(raw || "").trim());
      if (!disp) continue;
      const k = nkey(disp);
      if (seen.has(k)) continue;
      if (!(disp in ae)) continue;          // not on this board — ignore
      seen.add(k);
      oooAEs.push(disp);
    }
  }

  const pipeUnlocked = pipeAll - pipeLocked;
  return {
    rows,
    today,
    mtd,
    tix,
    tixTotal,
    dashAEs: [...GOAL_DASH].map((k) => NAME2DISPLAY[k] || k),
    roles: Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [NAME2DISPLAY[k] || k, v])),
    noTierAEs: rows.map((r) => r[0]).filter(noTierOf),
    newAEs: rows.map((r) => r[0]).filter(newOf),
    unmatchedAEs: Object.values(orphan).sort((a, b) => b.amount - a.amount).slice(0, 20),
    housePipeByTeam,
    titleAEs: Object.fromEntries(
      rows.map((r) => r[0])
        .map((n) => [n, TITLE_BY_KEY.get(norm(n))])
        .filter((e): e is [string, string] => Boolean(e[1])),
    ),
    exemptAEs: [...GOAL_EXEMPT].map((k) => NAME2DISPLAY[k] || k),
    stage,
    teamManagers: TEAM_MANAGERS,
    oooAEs,
    callsPending: !callsIsToday,
    tixPending: !(ticketsCsv && tixIsToday),
    kpi: {
      pipeline: pipeAll, pipeLocked, pipeUnlocked, lockedPct: pipeAll ? pipeLocked / pipeAll * 100 : 0, pipeSoft, pipeStale, pipeStaleN,
      funded: fundAll, fundedUnits: fundUnits, goalElig: eligAll,
      ctc: ctcAll, ctcUnits, fundedCtc: fundAll + ctcAll,
      docCheckToday, uwToday,
      subsToday: Object.values(today).reduce((a, t) => a + (t[2] || 0), 0),
    },
    updatedLabel,
    callsUpdatedLabel,
    title: cfg.title,
    goal: cfg.goal,
    channel,
  };
}
