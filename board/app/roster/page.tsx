import { readRoster, storeConfigured } from "@/lib/titles";
import { authMode, azToday } from "@/lib/ooo";
import { rosterByTeam, TEAM_MANAGERS, STARTED_IN_CODE } from "@/lib/board";
import { syncRoster } from "@/lib/mcroster";
import { RosterEditor } from "./RosterEditor";
import { ROSTER_CSS } from "@/lib/rostercss";

export const dynamic = "force-dynamic";

/** Every roster the board draws, in the order the screen should show them.
 *
 *  All three channels, not just wholesale: a save replaces the whole document,
 *  so a screen that listed only wholesale would silently wipe a retail name
 *  the next time anyone pressed Save.
 *
 *  Sales managers are left out. They carry a book but no longer take a row on
 *  the board, so giving one a rank would save a name that never renders — a
 *  setting that appears to do nothing is worse than one that isn't offered.
 */
function rosterGroups(channels: readonly ("wholesale" | "retail" | "correspondent")[] = ["wholesale", "retail", "correspondent"]) {
  const managers = new Set(Object.values(TEAM_MANAGERS).map((m) => m.toLowerCase()));
  return channels
    .flatMap((ch) => rosterByTeam(ch))
    .map((g) => ({ team: g.team, aes: g.aes.filter((n) => !managers.has(n.toLowerCase())) }))
    .filter((g) => g.aes.length);
}

// Sits behind the same PIN gate as the board (middleware.ts).
export default async function Page() {
  // Once Mission Control is in charge of wholesale and correspondent, only
  // Retail is left for this screen (lib/mcroster.ts).
  const mc = await syncRoster();
  const doc = await readRoster();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: ROSTER_CSS }} />
      {mc.live && <ManagedNote text="Wholesale and Correspondent are managed in Mission Control now — Admin → People → Sales Board roster. Titles, start dates and last days set there show on the board within a couple of minutes. This screen is for Retail only." />}
      <RosterEditor
        initial={doc.titles}
        initialDeparted={doc.departed}
        initialStarted={doc.started}
        startedInCode={STARTED_IN_CODE}
        today={azToday()}
        groups={rosterGroups(mc.live ? ["retail"] : undefined)}
        configured={storeConfigured()}
        tokenVar={authMode()}
        savedBy={doc.by}
        savedAt={doc.at}
      />
    </>
  );
}

function ManagedNote({ text }: { text: string }) {
  return (
    <p style={{ maxWidth: 760, margin: "18px auto 0", padding: "12px 16px", border: "1px solid #e3d3ad", borderRadius: 10, background: "#f6efe0", color: "#3b3632", font: "400 14px/1.5 'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
      {text}
    </p>
  );
}
