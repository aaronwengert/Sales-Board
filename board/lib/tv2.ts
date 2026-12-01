// TV rotation mode 2 — "split roster".
//
// Two screens only, each showing the ENTIRE roster at once by splitting it into
// two side-by-side columns (ranks 1..n/2 on the left, the remainder on the right):
//
//   S1  TODAY + ACTIVITY & PIPELINE   ranked by total pipeline size (desc)
//   S2  FUNDED PRODUCTION + ON DECK   ranked by funded + CTC+ total (desc)
//
// Because S1 is sorted by pipeline, the pipeline tier colors fall in strict
// bands down the page: dark green (>=$15M), light green (>=$10M), amber
// (>=$7.5M), then red — the whole desk's pipeline health readable at a glance.
//
// The KPI band only shows the two tiles that match the two column groups below,
// and the tile accent colors match the group header bars, so the top of the
// screen and the bottom of the screen always agree.
//
// This is additive. The standard full-width board is untouched and remains the
// default; nothing here runs unless the URL asks for it.
//
// URL options:
//   ?tv=2                 rotate both screens, 30s each
//   ?tv=2&sec=20          override dwell time (seconds)
//   ?tv=2&screen=s1       pin a single screen, no rotation (s1|s2)
//   ?tv=2&hours=0         ignore the viewing-hours schedule and rotate 24/7
//
// Viewing hours: rotation runs Mon-Fri 7:00am-7:00pm Arizona and holds on the
// first screen outside that, including all weekend. The data still refreshes on
// its own five-minute cycle, so Monday morning opens on current numbers.
//
// On screen there is also a dwell-time control (15s / 30s / 45s / 1m / 2m and
// Pause) that fades in on any mouse move, tap, or key press and fades back out
// after four seconds. The choice is remembered per device, so it survives the
// board's own five-minute reload. Left/right arrow keys page manually.

export const TV2_CSS = `
.tv2hide{display:none!important}
#tv2host{position:fixed;inset:0;background:var(--bg);overflow:hidden;z-index:50}
#tv2board{width:1920px;height:1080px;transform-origin:top left;position:absolute;top:0;left:0;
  display:flex;flex-direction:column;padding:12px 28px 12px;box-sizing:border-box;font-family:inherit}
.tv2track{position:absolute;top:0;left:0;right:0;height:4px;background:#dde4ec;z-index:4}
.tv2prog{position:absolute;top:0;left:0;height:4px;background:#2f6f43;width:0;z-index:5}

/* ---- header ---- */
.tv2hdr{display:flex;align-items:center;gap:20px;flex:0 0 auto}
.tv2id{display:flex;align-items:center;gap:13px;background:#fff;border:1px solid var(--line);
  border-radius:14px;padding:7px 18px 7px 12px;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.tv2logo{height:44px;width:auto;display:block}
.tv2brand .t1{font-size:25px;font-weight:800;letter-spacing:-.4px;color:var(--ink);line-height:1.05}
.tv2brand .t2{font-size:16px;font-weight:600;color:#2f6f43;margin-top:2px}
.tv2days{display:flex;align-items:center;gap:11px;padding-left:20px;border-left:2px solid var(--line)}
.tv2days .n{font-size:34px;font-weight:800;color:#2f6f43;line-height:1}
.tv2days .dt{font-size:14.5px;font-weight:600;color:var(--ink)}
.tv2days .ds{font-size:12.5px;font-weight:500;color:var(--muted);margin-top:1px}
.tv2dl{display:flex;align-items:center;gap:20px;padding-left:22px;border-left:2px solid var(--line)}
.tv2dl .d{line-height:1.1}
.tv2dl .k{font-size:11px;font-weight:700;letter-spacing:.7px;color:var(--muted)}
.tv2dl .v{font-size:21px;font-weight:800;letter-spacing:-.3px;margin-top:2px}
.tv2dl .s{font-size:11.5px;font-weight:500;color:var(--muted);margin-top:1px}
.tv2dl .cd .v{color:#2a5bbf}
.tv2dl .rs .v{color:#c2740e}
.tv2dl .cl .v{color:#7a4b52}
.tv2dl .v.now{color:#fff;padding:1px 10px;border-radius:8px}
.tv2dl .cd .v.now{background:#2a5bbf}
.tv2dl .rs .v.now{background:#c2740e}
.tv2dl .cl .v.now{background:#7a4b52}
.tv2sec{margin-left:auto;text-align:right}
.tv2sec .s1{font-size:20px;font-weight:800;letter-spacing:.6px;color:var(--ink)}
.tv2sec .s2{font-size:11.5px;font-weight:600;color:var(--muted);margin-top:2px;letter-spacing:.5px}
.tv2dots{display:flex;gap:7px;justify-content:flex-end;margin-top:5px}
.tv2dots i{width:30px;height:4px;border-radius:3px;background:#d7dee8}
.tv2dots i.on{background:#2f6f43}
.tv2sleep{font-size:11.5px;font-weight:600;color:#96a0af;letter-spacing:.3px;white-space:nowrap}

/* ---- KPI band: exactly two tiles, one per section below ---- */
.tv2band{display:flex;gap:20px;margin-top:9px;flex:0 0 auto}
/* The aging band runs taller: its left card carries a timeline rather than a
   number and four stats, and squeezing that into 127px made every element in
   it a little too small to read across a room. The cost is about two pixels
   of row height on that screen only. */
.tv2band.tall .card{height:144px}
.tv2band .card{flex:1;height:127px;border-radius:14px;padding:9px 22px 8px;box-sizing:border-box;position:relative;overflow:hidden}
.tv2band .krow{display:flex;align-items:center;justify-content:space-between}
.tv2band .k-amber .pill{background:#fdf0d8;color:#8a6d0a;box-shadow:inset 0 0 0 1px #f0dcae}
.tv2band .k-green .pill.ahead,.tv2band .k-green .pill.behind{}
.tv2band .kl{font-size:13.5px;font-weight:700;letter-spacing:1px;color:var(--muted)}
.tv2band .kb{font-size:33px;font-weight:800;letter-spacing:-1px;line-height:1.02;margin-top:1px;white-space:nowrap}
.tv2band .kn{font-size:15px;font-weight:700;color:var(--muted);margin-top:6px}
/* Aging timeline. Today sits at the right and time runs backwards to the left,
   which is the direction a pipeline actually ages. The three segments are
   equal width because the axis is time, not money — the dollars are printed
   above each one rather than encoded in its length, so a tiny 60+ bucket
   cannot hide in a sliver. */
.tl{margin-top:7px}
.tlrow,.tlax{display:flex;gap:4px}
.tlseg{flex:1 1 0;min-width:0;text-align:right;padding-right:2px}
.tlk{display:block;font-size:10px;font-weight:700;letter-spacing:.7px;color:var(--muted)}
.tlv{display:block;font-size:20px;font-weight:800;letter-spacing:-.4px;line-height:1.12}
.tlv em{font-style:normal;font-size:11.5px;font-weight:600;color:#8b95a6;
  letter-spacing:0;margin-left:6px;white-space:nowrap}
.tlu{display:block;font-size:11.5px;font-weight:600;color:#8b95a6;line-height:1.2}
/* How much of the bucket the borrower has actually committed to. It falls off
   a cliff with age — the share locked is the clearest read on whether an idle
   file is stalled or gone. */
.tlk2{display:block;margin-top:1px;font-size:11.5px;font-weight:600;color:#8b95a6}
.tlk2 b{font-weight:800;color:#6b7684}
.tlbar{display:flex;gap:4px;margin-top:5px}
.tlbar i{flex:1 1 0;height:11px;border-radius:3px}
/* The gaps between segments are the 30- and 60-day marks: a tick drawn on top
   of a joined bar reads as a defect, a gap reads as a boundary. */
/* Pipeline from this bucket forward to today: the 60+ group's total is the
   whole book, and each step right drops the bucket behind it. It is the
   running answer to "what is still live if I write this lot off". */
.tlt{display:block;margin-top:2px;font-size:12.5px;font-weight:700;color:#6b7684;letter-spacing:-.1px}
.tlt b{font-weight:800;color:var(--ink)}
.tlax{margin-top:4px}
.tlax span{flex:1 1 0;min-width:0;text-align:right;padding-right:2px;
  font-size:10px;font-weight:700;letter-spacing:.5px;color:#9aa4b2}
.tv2band .sub{font-size:16px;font-weight:600;color:#8b95a6;letter-spacing:0}
/* every tile has the same anatomy: label row, big number, bar, three stats */
.tv2split{display:flex;margin-top:7px}
.tv2split .h{flex:1 1 0}
.tv2split .h.r{text-align:right}
.tv2split .h .k{font-size:11px;font-weight:700;letter-spacing:.7px;color:var(--muted)}
.tv2split .h .v{font-size:19px;font-weight:700;line-height:1.15;margin-top:1px}
.tv2bar{height:6px;border-radius:4px;background:#e6ebf2;margin-top:7px;position:relative;overflow:hidden}
.tv2bar i{display:block;height:100%;border-radius:4px}
.tv2bar .mk{position:absolute;top:-2px;width:3px;height:11px;background:#334;border-radius:2px}

/* ---- the two roster columns ---- */
/* One white panel per column, hairline rules between rows, and group identity
   carried by a colored underline under the group name rather than a filled bar.
   The pipeline tier keeps its filled chip — it is the one place on the screen
   where color is doing real work. */
.tv2grid{flex:1 1 auto;margin-top:10px;min-height:0;display:flex;gap:24px}
.tv2col{flex:1 1 0;min-width:0;background:#fff;border:1px solid var(--line);border-radius:12px;padding:6px 15px 8px}
table.tv2t{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
table.tv2t th{font-size:10.5px;font-weight:600;letter-spacing:.4px;color:var(--muted);text-align:right;padding:9px 6px 6px}
table.tv2t th.l{text-align:left;padding-left:4px}
table.tv2t th.gh{font-size:12px;font-weight:600;letter-spacing:1.2px;text-align:left;padding:2px 6px 7px;color:#5c6a7a}
table.tv2t th.gh span{display:block;padding-bottom:6px;border-bottom:3px solid currentColor}
table.tv2t th.gh0 span{color:#7a63c4}
table.tv2t th.gh1 span{color:#3f6cc9}
table.tv2t th.gh2 span{color:#2f9558}
table.tv2t th.gh3 span{color:#d9942c}
table.tv2t th.gh4 span{color:#b03a2e}
table.tv2t td{text-align:right;padding:0 6px;font-variant-numeric:tabular-nums;
  font-size:17.5px;font-weight:400;border-bottom:1px solid #f1f4f8}
table.tv2t tr:last-child td{border-bottom:none}
table.tv2t td.l{text-align:left;padding-left:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
table.tv2t td.sp,table.tv2t th.sp{padding:0;border-bottom:none}
.tv2row{height:var(--tv2rh,34px)}
table.tv2t th.rk{text-align:right;padding-right:13px}
table.tv2t td.rk{text-align:right;padding-right:13px;font-size:13px;color:#bcc5d1}
.tv2name{font-size:17.5px;font-weight:400;color:var(--ink)}
.tv2v{font-size:17.5px;font-weight:400;color:var(--ink)}
.tv2v.z{color:#ccd4de}
.tv2v.b60{color:#b03a2e}
.tv2hit{color:#127a3c;font-weight:700}
.tv2dash{color:#ccd4de}
/* Name badges. NEW is deliberately quiet: it exists to explain why a number
   carries no tier colour, so it must not compete with the number it is
   explaining. The rank badges borrow the same geometry so the two read as one
   system, and are coloured rather than shaded because a rank is a standing
   fact about the person, not something to act on — and because two greens a
   shade apart are indistinguishable at ten pixels. A rep holds at most one
   rank, so these never appear together. */
.tv2new,.tv2rank{display:inline-block;margin-left:7px;padding:1px 6px;border-radius:5px;
  font-size:10px;font-weight:700;letter-spacing:.7px;vertical-align:2px;color:#fff}
.tv2new{background:#5f7794}
.tv2rank.sr{background:#2f6f43}
.tv2rank.avp{background:#4b2fa8}
/* Out of office. The label lives in the first TODAY cell and is allowed to
   overflow across the four empty ones beside it. A colspan would be the obvious
   way to do this, but under table-layout:fixed the browser gives a spanning cell
   a single column's width and shunts the rest of the row sideways. */
table.tv2t td.tv2ooo{position:relative;overflow:visible}
table.tv2t td.tv2ooo span{position:absolute;top:50%;transform:translate(-50%,-50%);
  padding:3px 15px;border-radius:8px;background:#eef1f6;color:#7d8798;
  font-size:12.5px;font-weight:600;letter-spacing:.9px;white-space:nowrap}
.tv2row.out .tv2name{color:#98a2b1}
/* Permanently not held to the daily goals — a single hairline drawn through the
   TODAY group, the ledger convention for a line that does not apply. It has to
   read as a deliberate mark, which four dashes never did: dashes look like data
   that failed to arrive, and this is data that was never meant to be there. */
table.tv2t td.tv2na{background:linear-gradient(#d8dfe9,#d8dfe9) center/100% 1.5px no-repeat}
/* Better still, when we know it: print the role itself. Set as quiet grey caps
   so it reads as a caption on the row rather than as another value competing
   with the numbers on either side. Same overflow trick as OUT OF OFFICE. */
table.tv2t td.tv2role{position:relative;overflow:visible}
table.tv2t td.tv2role span{position:absolute;top:50%;transform:translate(-50%,-50%);
  color:#9aa4b2;font-size:11.5px;font-weight:600;letter-spacing:1.1px;
  text-transform:uppercase;white-space:nowrap}
.tv2chk{display:inline-flex;align-items:center;justify-content:center;
  width:29px;height:29px;border-radius:50%;font-size:18px;font-weight:700;line-height:1;
  background:#c7ecd5;color:#0b5c2c;box-shadow:inset 0 0 0 1.5px #9bdcb4}
/* Clean sweep of all four daily categories: a star rather than a check, so it
   reads as a different thing and not just a different shade, plus a gold rail
   and wash across the whole row so it carries to the back of the floor. */
.tv2chk.gold{background:#f2c33d;color:#5c4405;font-size:17px;box-shadow:inset 0 0 0 1.5px #d0a021}
.tv2row.sweep td{background:#fdf3d4}
.tv2row.sweep td.rk{box-shadow:inset 4px 0 0 #e0ab24;border-top-left-radius:7px;border-bottom-left-radius:7px}
.tv2row.sweep td:last-child{border-top-right-radius:7px;border-bottom-right-radius:7px}
.tv2row.sweep .tv2name{font-weight:700;color:#6d5205}
.tv2row.sweep .tv2v{color:#4a3a10}
.tv2chk.empty{display:none}
.tv2pk{padding:2px 10px;border-radius:8px;display:inline-block;font-weight:500;font-size:17.5px}
.tv2pk.t1{background:#127a3c;color:#fff}
.tv2pk.t2{background:#dcf3e4;color:#116b36}
.tv2pk.t3{background:#fbf2c9;color:#836607}
.tv2pk.t4{background:#fbdedb;color:#9c352f}
.tv2circle{display:inline-block;padding:2px 12px;border-radius:18px;background:#127a3c;color:#fff;font-weight:500;font-size:17.5px}
.tv2frow{display:inline-flex;align-items:center;gap:8px;justify-content:flex-end}
.tv2g5{width:48px;height:7px;border-radius:5px;background:#e6ebf2;overflow:hidden;flex:0 0 auto}
.tv2g5 i{display:block;height:100%}
.tv2g5p{font-size:11.5px;font-weight:500;color:var(--muted);width:28px;text-align:right}
.tv2lgd{display:flex;gap:20px;justify-content:flex-end;margin-top:5px;flex:0 0 auto;
  font-size:11.5px;font-weight:500;color:var(--muted)}
.tv2lgd i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px;vertical-align:middle}

/* ---- phone view (<=900px): tabs, scroll, no auto-advance ----
   A separate layout rather than a squeezed one. The TV board is 1920px wide and
   scaling it to a phone renders it at about a fifth size, which is unreadable —
   so below this width none of that markup is built at all. */
#tv2m{max-width:520px;margin:0 auto;padding:10px 10px 28px;color:var(--ink)}
.m2hdr{display:flex;align-items:center;gap:9px;background:#fff;border:1px solid var(--line);
  border-radius:12px;padding:8px 10px;margin-bottom:8px}
.m2logo{height:26px;width:36px;object-fit:contain;flex:0 0 auto;display:block;mix-blend-mode:multiply;font-size:0}
.m2t1{font-size:14px;font-weight:800;letter-spacing:-.2px;line-height:1.15}
.m2t2{font-size:10.5px;color:var(--muted);margin-top:1px}
/* The tabs stay put, so you can change section from anywhere in the list. */
.m2tabs{display:flex;gap:5px;margin-bottom:9px;position:sticky;top:0;z-index:3;
  padding:8px 0;background:var(--page)}
/* The rows scroll under the tab bar, so it needs an opaque body and a short
   fade beneath it — otherwise a half-row shows through the gap. */
.m2tabs::after{content:"";position:absolute;left:0;right:0;top:100%;height:12px;
  background:linear-gradient(var(--page),rgba(233,237,243,0));pointer-events:none}
.m2tabs button{flex:1 1 0;font:700 9.5px/1 inherit;letter-spacing:.4px;color:#7d8798;
  background:#fff;border:1px solid var(--line);border-radius:9px;padding:9px 0;cursor:pointer}
.m2tabs button.on{background:var(--ac);border-color:var(--ac);color:#fff}
.m2tile{background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 11px 10px;
  margin-bottom:9px;position:relative;overflow:hidden}
.m2tile::before{content:"";position:absolute;top:0;left:0;right:0;height:3px;background:var(--ac)}
.m2tl{font-size:9.5px;font-weight:700;letter-spacing:.9px;color:var(--muted)}
.m2tb{font-size:27px;font-weight:800;letter-spacing:-.8px;line-height:1.05;margin-top:2px;color:var(--ac)}
.m2bar{height:5px;border-radius:4px;background:#e6ebf2;margin-top:7px;overflow:hidden}
.m2bar i{display:block;height:100%;background:var(--ac);border-radius:4px}
.m2ts{font-size:10.5px;color:var(--muted);margin-top:6px}
.m2sec{display:flex;align-items:baseline;justify-content:space-between;padding:2px 2px 5px}
.m2sn{font-size:11px;font-weight:700;letter-spacing:1.1px;color:var(--ac);white-space:nowrap;flex:0 0 auto;
  border-bottom:2.5px solid var(--ac);padding-bottom:4px}
.m2sx{font-size:9px;white-space:nowrap;font-weight:600;letter-spacing:.5px;color:#a3adbb;text-align:right;padding-left:10px}
.m2red{color:#b03a2e;font-weight:700}
.m2hd{display:flex;align-items:center;padding:6px 8px 4px;font-size:8.5px;font-weight:700;
  letter-spacing:.5px;color:#98a2b1}
.m2hd i{flex:0 0 20px}
.m2hd b{flex:1 1 auto}
.m2hd u{text-decoration:none;text-align:right}
.m2hd.today u{flex:0 0 38px}
.m2hd.pipe u:nth-of-type(1){flex:0 0 38px;padding-right:14px}
.m2hd.pipe u:nth-of-type(2){flex:0 0 78px;padding-right:10px}
.m2hd.pipe u:nth-of-type(3){flex:0 0 62px}
.m2hd.funded u:nth-of-type(1){flex:0 0 34px;padding-right:10px}
.m2hd.funded u:nth-of-type(2){flex:0 0 91px;padding-right:12px}
.m2hd.funded u:nth-of-type(3){flex:0 0 52px}
.m2hd.deck u:nth-of-type(1){flex:0 0 34px;padding-right:10px}
.m2hd.deck u:nth-of-type(2){flex:0 0 66px;padding-right:12px}
.m2hd.deck u:nth-of-type(3){flex:0 0 62px}
.m2list{background:#fff;border:1px solid var(--line);border-radius:12px;padding:2px 8px}
.m2r{display:flex;align-items:center;height:38px;border-bottom:1px solid #f1f4f8;
  font-variant-numeric:tabular-nums}
.m2r:last-child{border-bottom:none}
.m2r i{flex:0 0 20px;font-style:normal;font-size:10.5px;color:#bcc5d1;text-align:right;padding-right:7px}
.m2r b{flex:1 1 auto;min-width:0;font-size:13px;font-weight:400;white-space:nowrap;overflow:hidden;
  padding-right:5px;display:flex;align-items:center}
.m2nm{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m2new,.m2rank{flex:0 0 auto;margin-left:5px;padding:1px 5px;border-radius:4px;font-size:8.5px;
  font-weight:700;letter-spacing:.6px;color:#fff}
.m2new{background:#5f7794}
.m2rank.sr{background:#2f6f43}
.m2rank.avp{background:#4b2fa8}
.m2r u{text-decoration:none;flex:0 0 38px;text-align:right;font-size:13.5px;font-weight:400}
.m2r u.g{color:var(--green-ink);font-weight:700}
.m2r u.w30{flex:0 0 34px;padding-right:10px}
.m2r u.w40{flex:0 0 38px;padding-right:14px}
.m2r u.w52{flex:0 0 52px}
.m2r u.w62{flex:0 0 62px}
.m2r u.w62.m2ctc{flex:0 0 66px;padding-right:12px}
.m2r u.m2tot{font-weight:600}
.m2z{color:#ccd4de}
.m2r s{flex:0 0 28px;text-decoration:none;text-align:right;font-size:0}
.m2r s.on::before,.m2r s.gold::before{display:inline-flex;align-items:center;justify-content:center;
  width:21px;height:21px;border-radius:50%;font-size:13px;font-weight:700}
.m2r s.on::before{content:"✓";background:#c7ecd5;color:#0b5c2c;box-shadow:inset 0 0 0 1.2px #9bdcb4}
.m2r s.gold::before{content:"★";background:#f2c33d;color:#5c4405;font-size:12px;box-shadow:inset 0 0 0 1.2px #d0a021}
.m2r.out b{color:#98a2b1}
.m2wide{flex:1 1 auto;text-align:center;font-style:normal;font-size:9.5px;font-weight:700;
  letter-spacing:.9px;color:var(--muted);background:#eef1f6;border-radius:7px;padding:3px 0;margin-right:2px}
.m2wide.m2role{background:transparent;color:#9aa4b2;font-weight:600}
.m2pk{flex:0 0 68px;margin-right:10px;text-align:center;font-size:13px;font-weight:500;padding:2px 0;border-radius:7px}
.m2pk.m2plain{background:transparent;color:var(--ink);font-weight:400}
.m2pk.t1{background:#127a3c;color:#fff}
.m2pk.t2{background:#dcf3e4;color:#116b36}
.m2pk.t3{background:#fbf2c9;color:#836607}
.m2pk.t4{background:#fbdedb;color:#9c352f}
.m2f{flex:0 0 90px;display:flex;align-items:center;gap:5px;justify-content:flex-end;padding-right:12px}
/* The funded figure never needs the full 62px the other money columns do —
   "$2.35M" is the widest it gets — so the slack goes to the name beside it. */
.m2f u.w62{flex:0 0 56px}
.m2g5{width:18px;height:5px;border-radius:4px;background:#e6ebf2;overflow:hidden;flex:0 0 auto}
.m2g5 i{display:block;height:100%}
.m2foot{font-size:10px;color:var(--muted);text-align:center;padding:11px 0 0}

/* ---- dwell-time control (fades in on mouse move / tap) ---- */
.tv2ctl{position:fixed;right:18px;bottom:16px;z-index:60;display:flex;align-items:center;gap:7px;
  background:rgba(255,255,255,.96);border:1px solid var(--line);border-radius:11px;padding:7px 9px;
  box-shadow:0 2px 10px rgba(16,24,40,.12);opacity:0;pointer-events:none;transition:opacity .25s}
.tv2ctl.show{opacity:1;pointer-events:auto}
.tv2ctl .lb{font-size:11px;font-weight:700;letter-spacing:.6px;color:var(--muted);margin-right:2px}
.tv2ctl button{font:700 14px/1 inherit;color:#44506180;color:#455061;background:#f2f5f9;border:1px solid #e2e8f0;
  border-radius:8px;padding:7px 11px;cursor:pointer}
.tv2ctl button:hover{background:#e8eef6}
.tv2ctl button.on{background:#2f6f43;border-color:#2f6f43;color:#fff}
`;

export const TV2 = `
(function(){
  var Q = new URLSearchParams(location.search);
  if(Q.get('tv')!=='2') return;
  var B = window.__BOARD__ || {};
  var D = (B.rows||[]).slice();
  if(!D.length) return;
  var TODAY=B.today||{}, MTD=B.mtd||{}, K=B.kpi||{}, TIX=B.tix||{};
  var CALLS_PENDING=!!B.callsPending, TIX_PENDING=(B.tixPending===false?false:true);
  var CALLS_GOAL=75, TALK_GOAL=90, SUB_GOAL=1, TIX_GOAL=3;
  var GOAL=B.goal||100e6, PIPE_GOAL=300e6;
  var DASH={}, EXEMPT={}, OOO={}, ROLE=B.roles||{}, NOTIER={};
  // Rows the pipeline tier shading would misrepresent — see noTier() in board.ts.
  (B.noTierAEs||[]).forEach(function(n){NOTIER[n]=1;});
  var NEWAE={}; (B.newAEs||[]).forEach(function(n){NEWAE[n]=1;});
  function newTag(n){ return NEWAE[n] ? '<span class="tv2new">NEW</span>' : ''; }
  // Ranks, set on /roster: at most one per person. The rank is drawn first
  // because it is the permanent fact and NEW the temporary one, so a rep who
  // has both reads "senior, and new here" rather than the other way round.
  var TITLE=B.titleAEs||{};
  function rankTag(n){
    var t=TITLE[n];
    return t ? '<span class="tv2rank '+(t==='AVP'?'avp':'sr')+'">'+t+'</span>' : '';
  }
  (B.dashAEs||[]).forEach(function(n){DASH[n]=1;});
  (B.exemptAEs||[]).forEach(function(n){EXEMPT[n]=1;});
  // Marked out of office today: no daily-goal expectation, and the TODAY cells
  // say so plainly instead of showing a row of zeros that reads as a bad day.
  (B.oooAEs||[]).forEach(function(n){OOO[n]=1;EXEMPT[n]=1;});
  // Sales managers carry a book but are not ranked against one. They were
  // already excluded from the daily-goal math (GOAL_DASH), so the only thing
  // their row added was a line of dashes between the people being measured.
  // ROSTER is the list that gets rows; D stays whole, and every dollar figure
  // on this screen is read from the board-wide totals (K) or summed over D, so
  // nothing a manager funded or has in pipeline leaves the board with the row.
  var ROSTER = D.filter(function(r){ return ROLE[r[0]] !== 'Sales Manager'; });
  if(!ROSTER.length) ROSTER = D;
  var DWELL=(parseInt(Q.get('sec')||'30',10)||30)*1000;
  var PIN=(Q.get('screen')||'').toLowerCase();
  // A phone is not a small television. Below this width the rotating board
  // becomes a tabbed, scrollable view: one section at a time, chosen by the
  // person holding it, and nothing moves on its own while they are reading.
  //
  // 900px rather than the 768px the classic board uses for its own mobile
  // switch: a phone held sideways is 844 wide, and scaling a 1920px board into
  // that is just as unreadable as scaling it into 390.
  var PHONE = !!(window.matchMedia && matchMedia('(max-width:900px)').matches);

  function mM(v){ if(!v) return '$0'; return '$'+(v/1e6).toFixed(2)+'M'; }
  function mK(v){ if(!v) return '$0'; return v>=1e6 ? '$'+(v/1e6).toFixed(2)+'M' : '$'+Math.round(v/1000)+'K'; }
  function mixAG(p){ var a=[224,138,23],g=[26,158,78],c=a.map(function(x,i){return Math.round(x+(g[i]-x)*(p/100));}); return 'rgb('+c[0]+','+c[1]+','+c[2]+')'; }
  // Both roster columns sit in half the screen width, so the long team names
  // are shortened here rather than being truncated with an ellipsis.
  var TEAMSHORT={'The Rainmakers':'Rainmakers','Cash Flow Commanders':'CF Commanders','Cash Flow Cowboys':'CF Cowboys','CTC Crusaders':'CTC','Bone Crushers':'Bone Crush'};
  function teamShort(tm){
    var base=(tm||'').replace(/\\s*·.*$/,'').trim(), tail=(tm||'').slice(base.length);
    return (TEAMSHORT[base]||base)+tail;
  }

  var fh=document.getElementById('fithost'); if(fh) fh.classList.add('tv2hide');
  var mr=document.getElementById('mroot'); if(mr) mr.classList.add('tv2hide');

  var board=null, prog=null;
  if(!PHONE){
    var host=document.createElement('div'); host.id='tv2host';
    host.innerHTML='<i class="tv2track"></i><i class="tv2prog" id="tv2prog"></i><div id="tv2board"></div>';
    document.body.appendChild(host);
    board=document.getElementById('tv2board'); prog=document.getElementById('tv2prog');
  }

  // Two independent sort orders — each screen is ranked by the thing it shows.
  var BY_PIPE = ROSTER.slice().sort(function(a,b){ return (b[2]-a[2]) || (b[7]-a[7]); });
  var BY_TOTAL= ROSTER.slice().sort(function(a,b){ return (b[7]-a[7]) || (b[4]-a[4]); });
  var SPLIT = Math.ceil(ROSTER.length/2);   // 40 AEs -> 20 left, 20 right

  // ---- header facts (mirrors the desktop header) ----
  // Market holidays: no loan funds on these days, so each one is removed from
  // the funding-day count. Now a name map rather than a bare set, so the header
  // can also say WHY a day is missing instead of silently dropping it.
  var HOLIDAYS={'2026-01-01':"New Year's Day",'2026-01-19':'MLK Day','2026-02-16':"Presidents' Day",'2026-05-25':'Memorial Day','2026-06-19':'Juneteenth','2026-07-03':'Independence Day','2026-09-07':'Labor Day','2026-10-12':'Columbus Day','2026-11-11':'Veterans Day','2026-11-26':'Thanksgiving','2026-12-24':'Christmas Eve','2026-12-25':'Christmas Day','2027-01-01':"New Year's Day",'2027-01-18':'MLK Day','2027-02-15':"Presidents' Day",'2027-05-31':'Memorial Day','2027-06-18':'Juneteenth','2027-07-05':'Independence Day','2027-09-06':'Labor Day','2027-10-11':'Columbus Day','2027-11-11':'Veterans Day','2027-11-25':'Thanksgiving','2027-12-24':'Christmas Day','2027-12-31':"New Year's Day"};
  var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function fdays(s,e){var n=0,d=new Date(s);while(d<=e){var w=d.getDay();if(w>=1&&w<=5&&!(ymd(d) in HOLIDAYS))n++;d.setDate(d.getDate()+1);}return n;}
  var now=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Phoenix'}));
  var y=now.getFullYear(), m=now.getMonth();
  var first=new Date(y,m,1), last=new Date(y,m+1,0), today=new Date(y,m,now.getDate());
  var pastWire=(now.getHours()+now.getMinutes()/60)>=15;
  // Days left counts from tomorrow once the wire cutoff has passed. Counted
  // directly rather than as total-elapsed+1: that arithmetic added today back
  // unconditionally, so on a weekend or a market holiday — a day that is not
  // fundable and was never in 'elapsed' — it reported one day too many. Both
  // boards now derive this the same way, from the same holiday map.
  var rStart=pastWire?new Date(y,m,now.getDate()+1):today;
  var total=fdays(first,last), elapsed=fdays(first,today);
  var remaining=fdays(rStart,last);
  if(remaining<0) remaining=0;

  // ---- viewing hours ----
  // Nobody is on the floor at 2am on a Sunday, so the board stops rotating
  // outside Mon-Fri 7:00am-7:00pm Arizona and holds on the first screen. The
  // five-minute data reload keeps running, so whatever is on screen Monday
  // morning is current, and a new deploy still lands overnight.
  var HOURS_ON = Q.get('hours') !== '0';        // ?hours=0 rotates around the clock
  var VIEW_START = 7, VIEW_END = 19;            // 7:00am to 7:00pm, Arizona
  function azNow(){ return new Date(new Date().toLocaleString('en-US',{timeZone:'America/Phoenix'})); }
  function withinViewingHours(){
    var d=azNow(), day=d.getDay(), h=d.getHours()+d.getMinutes()/60;
    return day>=1 && day<=5 && h>=VIEW_START && h<VIEW_END;
  }
  var DAYNAME=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  function resumeLabel(){
    var d=azNow(), h=d.getHours()+d.getMinutes()/60;
    for(var i=0;i<8;i++){
      var c=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);
      var day=c.getDay();
      if(day<1||day>5) continue;                       // weekends never open
      if(i===0 && h>=VIEW_END) continue;               // today is already over
      var when = i===0 ? 'today' : i===1 ? 'tomorrow' : DAYNAME[day];
      return 'resumes '+when+' 7:00 AM';
    }
    return '';
  }

  // ---- CD / rescission deadlines (same table and rules as the desktop board) ----
  var DEADLINES={
    '2026-07': { cd:'2026-07-23', resc:'2026-07-27' },
    '2026-08': { cd:'2026-08-22', resc:'2026-08-26' },
    '2026-09': { cd:'2026-09-22', resc:'2026-09-25' },
    '2026-10': { cd:'2026-10-23', resc:'2026-10-27' },
    '2026-11': { cd:'2026-11-20', resc:'2026-11-24' },
    '2026-12': { cd:'2026-12-22', resc:'2026-12-26' }
  };
  var _dl=DEADLINES[y+'-'+String(m+1).padStart(2,'0')]||{};
  function dlDate(s){ var p=s.split('-'); return new Date(+p[0],+p[1]-1,+p[2]); }
  function dlDays(s){ return Math.round((dlDate(s)-today)/86400000); }
  function dlChip(lbl,cls,s){
    if(!s) return '';
    var n=dlDays(s); if(n<0) return '';                       // drops off once it passes
    var when = n===0 ? 'today' : n===1 ? 'tomorrow' : 'in '+n+' days';
    var d=dlDate(s), txt=MONTHS[d.getMonth()].slice(0,3)+' '+d.getDate();
    return '<div class="d '+cls+'"><div class="k">'+lbl+'</div>'
      +'<div class="v tnum'+(n===0?' now':'')+'">'+(n===0?'TODAY':txt)+'</div>'
      +'<div class="s">'+(n===0?txt:when)+'</div></div>';
  }
  // Next market holiday inside the reporting month, if it has not passed. Same
  // chip anatomy as the deadlines, but the sub-line names the day rather than
  // counting down to it — "why is the office shut" beats "in 14 days".
  // Office closures that are NOT market holidays: the floor is shut but loans
  // can still fund, so these are shown on the board and deliberately kept OUT
  // of HOLIDAYS. fdays() reads HOLIDAYS alone, so the funding-day count, the
  // days-remaining figure and the pace maths are all unchanged by anything
  // added here.
  var CLOSED_DAYS={'2026-11-27':'Thanksgiving Holiday'};
  function closedName(k){ return CLOSED_DAYS[k] || HOLIDAYS[k]; }
  function isClosed(k){ return (k in CLOSED_DAYS) || (k in HOLIDAYS); }
  // The earliest closed day left in the month, plus every closed day running
  // straight on from it. A two-day shutdown is one chip reading the whole span
  // rather than a chip for the 26th that only mentions the 27th once the 26th
  // has gone.
  function holNext(){
    var best=null, pre=y+'-'+String(m+1).padStart(2,'0'), k;
    for(k in HOLIDAYS){    if(k.slice(0,7)===pre && dlDays(k)>=0 && (!best||k<best)) best=k; }
    for(k in CLOSED_DAYS){ if(k.slice(0,7)===pre && dlDays(k)>=0 && (!best||k<best)) best=k; }
    if(!best) return null;
    var end=best, d=dlDate(best);
    for(var i=0;i<14;i++){
      d.setDate(d.getDate()+1);
      var nk=ymd(d);
      if(!isClosed(nk)) break;
      end=nk;
    }
    return {start:best, end:end};
  }
  function holChip(run){
    var n=dlDays(run.start), a=dlDate(run.start), b=dlDate(run.end);
    function lbl(d){ return MONTHS[d.getMonth()].slice(0,3)+' '+d.getDate(); }
    var one=run.start===run.end;
    var txt = one ? lbl(a)
      : (a.getMonth()===b.getMonth() ? lbl(a)+'-'+b.getDate() : lbl(a)+' - '+lbl(b));
    // Highlighted while the shutdown is actually on, which for a span means any
    // day from the first to the last — not only the morning it starts.
    var live = n<=0 && dlDays(run.end)>=0;
    return '<div class="d cl"><div class="k">CLOSED</div>'
      +'<div class="v tnum'+(live?' now':'')+'">'+((one&&n===0)?'TODAY':txt)+'</div>'
      +'<div class="s">'+closedName(run.end)+'</div></div>';
  }
  // Chips run in date order, so whatever lands first in the month reads first.
  // Fixed positions would have put a Labor Day on the 7th to the right of a CD
  // deadline on the 22nd.
  var chips=[];
  if(_dl.cd)   chips.push({d:_dl.cd,   h:dlChip('CD DEADLINE','cd',_dl.cd)});
  if(_dl.resc) chips.push({d:_dl.resc, h:dlChip('RESCISSION','rs',_dl.resc)});
  var _hol=holNext();
  if(_hol)     chips.push({d:_hol.start, h:holChip(_hol)});
  chips = chips.filter(function(c){ return c.h; }).sort(function(a,b){ return a.d<b.d?-1:(a.d>b.d?1:0); });
  var dlBlock = chips.length
    ? '<div class="tv2dl">'+chips.map(function(c){ return c.h; }).join('')+'</div>' : '';

  // ---- goal math (same rules as the desktop board) ----
  var metCount=0, goalDenom=0, subsToday=0;
  D.forEach(function(r){
    var n=r[0], td=TODAY[n]||[0,0,0], tixN=TIX[n]||0;
    var isDash=!!DASH[n]||!!OOO[n], isEx=!!EXEMPT[n];
    if(!isDash) subsToday+=td[2];
    var met=(!isDash)&&((!CALLS_PENDING&&td[0]>=CALLS_GOAL)||(!CALLS_PENDING&&td[1]>=TALK_GOAL)||td[2]>=SUB_GOAL||(!TIX_PENDING&&tixN>=TIX_GOAL));
    if(!isDash&&!isEx){ goalDenom++; if(met) metCount++; }
  });
  var goalPct=Math.round(metCount/(goalDenom||1)*100);
  var pipeActual=(K.pipeline||0)-(K.pipeSoft||0);
  var fundedPct=(K.goalElig||0)/GOAL*100, pacePct=total?elapsed/total*100:0;
  var mtdTotal=D.reduce(function(a,r){return a+(MTD[r[0]]||0);},0);

  // ---- KPI tiles ----
  // Only the two tiles that match the two column groups below are shown, and
  // every tile is built from the same four parts so the band reads as one row:
  //   label + pill  /  one big number  /  progress bar  /  three small stats.
  function tile(cls, label, pill, big, bigColor, barPct, barColor, markPct, stats){
    var h='<div class="card '+cls+'"><div class="krow"><span class="kl">'+label+'</span>'+(pill||'')+'</div>'
      +'<div class="kb tnum" style="color:'+bigColor+'">'+big+'</div>'
      +'<div class="tv2bar"><i style="width:'+Math.max(0,Math.min(100,barPct)).toFixed(1)+'%;background:'+barColor+'"></i>'
      +(markPct==null?'':'<span class="mk" style="left:'+Math.max(0,Math.min(100,markPct)).toFixed(1)+'%"></span>')+'</div>'
      +'<div class="tv2split">';
    stats.forEach(function(s,i){
      h+='<div class="h'+(i===stats.length-1?' r':'')+'"><div class="k">'+s[0]+'</div>'
        +'<div class="v tnum" style="color:'+bigColor+'">'+s[1]+'</div></div>';
    });
    return h+'</div></div>';
  }
  function tileGoal(){
    return tile('k-violet', 'TODAY&rsquo;S GOAL',
      '<span class="pill subs">'+subsToday+' sub'+(subsToday===1?'':'s')+' today</span>',
      goalPct+'%', '#4b2fa8', goalPct, '#6b4fbb', null,
      [['AES HIT', metCount+' / '+goalDenom],
       ['SUBS TODAY', String(subsToday)],
       ['TIX TODAY', TIX_PENDING?'&ndash;':String(B.tixTotal||0)],
       ['STILL TO GO', Math.max(0,goalDenom-metCount)+' AES']]);
  }
  function tilePipe(){
    var pct=pipeActual/PIPE_GOAL*100;
    return tile('k-blue', 'SALES TEAM PIPELINE',
      '<span class="pill mtd">'+mtdTotal+' MTD subs</span>',
      mM(pipeActual)+(K.pipeSoft?' <span class="sub">+ '+mM(K.pipeSoft)+' soft</span>':''), '#1f4fa8',
      pct, '#2a5bbf', null,
      [['LOCKED', mM(K.pipeLocked||0)],
       ['NOT LOCKED', mM(K.pipeUnlocked||0)],
       ['AVG PER AE', mK(pipeActual/(D.length||1))],
       ['OF $300M GOAL', pct.toFixed(1)+'%']]);
  }
  function tileFunded(){
    var behind=fundedPct<pacePct;
    return tile('k-green', 'FUNDED PRODUCTION',
      '<span class="pill '+(behind?'behind':'ahead')+'">'+(behind?'BEHIND PACE':'ON PACE')+'</span>',
      mM(K.funded||0)+' <span class="sub">&middot; '+(K.fundedUnits||0)+' units</span>', '#146c37',
      fundedPct, '#1a9e4e', pacePct,
      [['AVG FUNDED', mK((K.funded||0)/(K.fundedUnits||1))],
       ['OF $'+Math.round(GOAL/1e6)+'M GOAL', fundedPct.toFixed(1)+'%'],
       ['FUNDING DAY', elapsed+' of '+total],
       ['DAYS LEFT', String(remaining)]]);
  }
  // Aging totals, summed over the roster actually drawn below rather than over
  // the whole board, so the columns under these tiles add up to the numbers on
  // them. The other tiles read board-wide totals, which is right for them and
  // wrong here: the first thing anyone does with an aging number is check it.
  function ageTotals(){
    var t={pipe:0,i30:0,i60:0,hit:0,worst:0,n0:0,n30:0,n60:0,k0:0,k30:0,k60:0};
    ROSTER.forEach(function(r){
      var b30=r[10]||0, b60=r[11]||0, idle=b30+b60;
      t.pipe += r[2]||0; t.i30 += b30; t.i60 += b60;
      t.n0 += r[12]||0; t.n30 += r[13]||0; t.n60 += r[14]||0;
      t.k0 += r[15]||0; t.k30 += r[16]||0; t.k60 += r[17]||0;
      if(idle>0) t.hit++;
      if(r[2]) t.worst = Math.max(t.worst, idle/r[2]*100);
    });
    t.idle = t.i30 + t.i60;
    t.fresh = t.pipe - t.idle;              // under 30 days, the healthy part
    t.loans = t.n0 + t.n30 + t.n60;
    t.pct  = t.pipe ? t.idle/t.pipe*100 : 0;
    return t;
  }

  // The pipeline tile on the aging screen answers the question that screen is
  // for: how big is the book, and how much of it has stopped moving. 30D+ is
  // everything idle thirty days or more; 60D+ is the part of that which is
  // past sixty, so it is counted inside 30D+ rather than alongside it.
  function tilePipeAge(){
    var t=ageTotals();
    // The third argument is the pipeline from this bucket forward to today,
    // so the 60+ group carries the whole book and each step right sheds the
    // bucket behind it. 234.83 - 20.46 = 214.37 - 21.72 = 192.65.
    function seg(k, amt, n, total, totalN, lock, cls){
      var lp = amt ? Math.round(lock/amt*100) : 0;
      return '<div class="tlseg"><span class="tlk">'+k+'</span>'
        +'<span class="tlv" style="color:'+cls+'">'+mM(amt)+'<em>'+n+' unit'+(n===1?'':'s')+'</em></span>'
        +'<span class="tlt">TOTAL <b>'+mM(total)+'</b> &middot; '+totalN+' unit'+(totalN===1?'':'s')+'</span>'
        +'<span class="tlk2">LOCKED <b>'+mM(lock)+'</b> &middot; '+lp+'%</span></div>';
    }
    return '<div class="card k-blue"><div class="krow"><span class="kl">SALES TEAM PIPELINE</span>'
      +'<span class="pill mtd">'+t.loans+' loans</span></div>'
      +'<div class="tl">'
      +'<div class="tlrow">'
        + seg('60+ DAYS',         t.i60,   t.n60, t.pipe,         t.loans,            t.k60, '#b03a2e')
        + seg('30&ndash;60 DAYS', t.i30,   t.n30, t.pipe - t.i60, t.loans - t.n60,    t.k30, '#b06a00')
        + seg('UNDER 30 DAYS',    t.fresh, t.n0,  t.fresh,        t.n0,               t.k0,  '#146c37')
      +'</div>'
      +'<div class="tlbar"><i style="background:#b03a2e"></i><i style="background:#d9942c"></i><i style="background:#1a9e4e"></i></div>'
      +'<div class="tlax"><span>60 DAYS</span><span>30 DAYS</span><span>TODAY</span></div>'
      +'</div></div>';
  }

  function tileIdle(){
    var t=ageTotals();
    return tile('k-amber', 'NO STATUS CHANGE IN 30 DAYS',
      '<span class="pill mtd">'+(ROSTER.length-t.hit)+' AEs clear</span>',
      mM(t.idle), '#b06a00', t.pct, '#d9942c', null,
      [['30&ndash;59 DAYS', mM(t.i30)],
       ['60+ DAYS', mM(t.i60)],
       ['OF PIPELINE', t.pct.toFixed(1)+'%'],
       ['WORST BOOK', Math.round(t.worst)+'%']]);
  }

  function tileDeck(){
    // Headline is CTC+ itself — the loans actually sitting on the runway.
    // The bar runs against the same $100M goal as FUNDED PRODUCTION beside it,
    // so the two tiles are on one scale and each bar matches its own number.
    var ctc=K.ctc||0, combo=K.fundedCtc||0;
    return tile('k-amber', 'ON DECK',
      '<span class="pill mtd">'+((K.fundedUnits||0)+(K.ctcUnits||0))+' units total</span>',
      mM(ctc)+' <span class="sub">&middot; '+(K.ctcUnits||0)+' units</span>', '#b06a00',
      ctc/GOAL*100, '#e0a017', null,
      [['AVG CTC+', mK(ctc/(K.ctcUnits||1))],
       ['FUNDED + CTC+', mM(combo)],
       ['OF $'+Math.round(GOAL/1e6)+'M GOAL', (combo/GOAL*100).toFixed(1)+'%'],
       ['STILL NEEDED', mM(Math.max(0,GOAL-combo))]]);
  }

  // ---- roster columns ----
  // S1 — TODAY + ACTIVITY & PIPELINE, ranked by pipeline size.
  function colS1(rows, startRank){
    var h='<table class="tv2t"><colgroup>'
      +'<col style="width:36px"><col style="width:238px"><col style="width:9px">'
      +'<col style="width:54px"><col style="width:52px"><col style="width:36px"><col style="width:40px"><col style="width:46px"><col style="width:9px">'
      +'<col style="width:42px"><col style="width:136px"><col style="width:96px"><col style="width:94px"></colgroup>';
    h+='<tr><th class="l" colspan="2"></th><th class="sp"></th><th class="gh gh0" colspan="5"><span>TODAY</span></th><th class="sp"></th><th class="gh gh1" colspan="4"><span>ACTIVITY &amp; PIPELINE</span></th></tr>';
    h+='<tr><th class="rk">RANK</th><th class="l">ACCOUNT EXECUTIVE</th><th class="sp"></th><th>CALLS</th><th>TALK</th><th>TIX</th><th>SUB</th><th>GOAL</th><th class="sp"></th>'
      +'<th>MTD</th><th>PIPELINE</th><th>UNLOCKED</th><th>60D+</th></tr>';
    rows.forEach(function(r,i){
      var rank=startRank+i;
      var n=r[0],pipe=r[2],pipeUn=r[9]||0,b60=r[11]||0;
      var td=TODAY[n]||[0,0,0], tixN=TIX[n]||0;
      var isOoo=!!OOO[n];
      var isPerm=!!DASH[n]&&!isOoo;   // permanently exempt, as opposed to out today
      var isDash=!!DASH[n]||isOoo;
      var cHit=!isDash&&!CALLS_PENDING&&td[0]>=CALLS_GOAL, tHit=!isDash&&!CALLS_PENDING&&td[1]>=TALK_GOAL;
      var sHit=!isDash&&td[2]>=SUB_GOAL, xHit=!isDash&&!TIX_PENDING&&tixN>=TIX_GOAL;
      var met=cHit||tHit||sHit||xHit;
      var all4=cHit&&tHit&&sHit&&xHit;   // clean sweep of the four daily categories
      var dash='<span class="tv2dash">&ndash;</span>';
      var pk=pipe>=15e6?'t1':pipe>=10e6?'t2':pipe>=7.5e6?'t3':'t4';
      var tierOff=!!NOTIER[n];
      var todayCells = isOoo
        ? '<td class="tv2ooo"><span>OUT OF OFFICE</span></td><td></td><td></td><td></td><td></td>'
        : (isPerm && ROLE[n])
        ? '<td class="tv2role"><span>'+ROLE[n]+'</span></td><td></td><td></td><td></td><td></td>'
        : isPerm
        ? '<td class="tv2na"></td><td class="tv2na"></td><td class="tv2na"></td><td class="tv2na"></td><td class="tv2na"></td>'
        : '<td><span class="tv2v'+(cHit?' tv2hit':'')+'">'+((isDash||CALLS_PENDING)?dash:td[0])+'</span></td>'
          +'<td><span class="tv2v'+(tHit?' tv2hit':'')+'">'+((isDash||CALLS_PENDING)?dash:Math.round(td[1]))+'</span></td>'
          +'<td><span class="tv2v'+(xHit?' tv2hit':'')+'">'+((isDash||TIX_PENDING)?dash:tixN)+'</span></td>'
          +'<td><span class="tv2v'+(sHit?' tv2hit':'')+'">'+(isDash?dash:td[2])+'</span></td>'
          +'<td>'+(isDash?dash:'<span class="tv2chk'+(all4?' gold':'')+(met?'':' empty')+'">'+(all4?'&#9733;':'&#10003;')+'</span>')+'</td>';
      h+='<tr class="tv2row'+(all4?' sweep':'')+(isOoo?' out':'')+'">'
        +'<td class="rk">'+rank+'</td><td class="l"><span class="tv2name">'+n+'</span>'+rankTag(n)+newTag(n)+'</td><td class="sp"></td>'
        + todayCells + '<td class="sp"></td>'
        +'<td><span class="tv2v">'+(MTD[n]||0)+'</span></td>'
        +'<td>'+(tierOff?'<span class="tv2v">'+mM(pipe)+'</span>':'<span class="tv2pk '+pk+'">'+mM(pipe)+'</span>')+'</td>'
        +'<td><span class="tv2v'+(pipeUn?'':' z')+'">'+mM(pipeUn)+'</span></td>'
        +'<td><span class="tv2v'+(b60?' b60':' z')+'">'+mM(b60)+'</span></td></tr>';
    });
    return h+'</table>';
  }

  // S2 — FUNDED PRODUCTION + ON DECK, ranked by funded + CTC+ total.
  function colS2(rows, startRank){
    var h='<table class="tv2t"><colgroup>'
      +'<col style="width:36px"><col style="width:240px"><col style="width:9px">'
      +'<col style="width:54px"><col style="width:200px"><col style="width:96px"><col style="width:9px">'
      +'<col style="width:54px"><col style="width:100px"><col style="width:88px"></colgroup>';
    h+='<tr><th class="l" colspan="2"></th><th class="sp"></th><th class="gh gh2" colspan="3"><span>FUNDED PRODUCTION</span></th><th class="sp"></th><th class="gh gh3" colspan="3"><span>ON DECK</span></th></tr>';
    h+='<tr><th class="rk">RANK</th><th class="l">ACCOUNT EXECUTIVE</th><th class="sp"></th><th>UNITS</th><th>FUNDED / $3M</th><th>AVG</th><th class="sp"></th>'
      +'<th>UNITS</th><th>CTC+</th><th>TOTAL</th></tr>';
    rows.forEach(function(r,i){
      var rank=startRank+i;
      var n=r[0],u=r[3],f=r[4],avg=r[5],ctc=r[6],tot=r[7],ctcU=r[8];
      var fp=Math.min(100,Math.round(f/3e6*100));
      var fcell = f>=3e6 ? '<span class="tv2circle">'+mM(f)+'</span>'
        : '<span class="tv2frow"><span class="tv2v">'+mM(f)+'</span><span class="tv2g5"><i style="width:'+fp+'%;background:'+mixAG(fp)+'"></i></span><span class="tv2g5p">'+fp+'%</span></span>';
      h+='<tr class="tv2row">'
        +'<td class="rk">'+rank+'</td><td class="l"><span class="tv2name">'+n+'</span>'+rankTag(n)+newTag(n)+'</td><td class="sp"></td>'
        +'<td><span class="tv2v">'+u+'</span></td>'
        +'<td>'+fcell+'</td>'
        +'<td><span class="tv2v">'+mK(avg)+'</span></td><td class="sp"></td>'
        +'<td><span class="tv2v'+(ctcU?'':' z')+'">'+ctcU+'</span></td>'
        +'<td><span class="tv2v'+(ctc?'':' z')+'">'+mM(ctc)+'</span></td>'
        +'<td><span class="tv2v" style="color:#0f3d24">'+mM(tot)+'</span></td></tr>';
    });
    return h+'</table>';
  }

  // S3 — what has stopped moving. Deliberately shows both bands: the 60+ group
  // is the problem, the 30-59 group is next month's problem, and hiding the
  // second one means only ever seeing this too late.
  function colS3(rows, startRank){
    var h='<table class="tv2t"><colgroup>'
      +'<col style="width:36px"><col style="width:258px"><col style="width:9px">'
      +'<col style="width:120px"><col style="width:110px"><col style="width:9px">'
      +'<col style="width:120px"><col style="width:120px"><col style="width:106px"></colgroup>';
    h+='<tr><th class="l" colspan="2"></th><th class="sp"></th><th class="gh gh1" colspan="2"><span>PIPELINE</span></th><th class="sp"></th><th class="gh gh4" colspan="3"><span>NO STATUS CHANGE</span></th></tr>';
    // Cumulative, not bands: 30D+ contains 60D+. A third column holding their
    // sum was only ever arithmetic the reader can do, and it made people ask
    // which of the three was the real number.
    h+='<tr><th class="rk">RANK</th><th class="l">ACCOUNT EXECUTIVE</th><th class="sp"></th><th>PIPELINE</th><th>UNLOCKED</th><th class="sp"></th>'
      +'<th>30D+</th><th>60D+</th><th>30D+ %</th></tr>';
    rows.forEach(function(r,i){
      var rank=startRank+i;
      var n=r[0], pipe=r[2], pipeUn=r[9]||0, b60=r[11]||0;
      // 30D+ is everything idle thirty days or more, the 60D+ files included.
      var idle=(r[10]||0)+b60, pct = pipe ? Math.round(idle/pipe*100) : 0;
      // A quarter of a book frozen reads as a problem; a tenth reads as normal.
      var pcls = idle===0 ? ' z' : (pct>=25 ? ' b60' : '');
      h+='<tr class="tv2row">'
        +'<td class="rk">'+rank+'</td><td class="l"><span class="tv2name">'+n+'</span>'+rankTag(n)+newTag(n)+'</td><td class="sp"></td>'
        +'<td><span class="tv2v'+(pipe?'':' z')+'">'+mM(pipe)+'</span></td>'
        +'<td><span class="tv2v'+(pipeUn?'':' z')+'">'+mM(pipeUn)+'</span></td><td class="sp"></td>'
        +'<td><span class="tv2v'+(idle?'':' z')+'">'+mM(idle)+'</span></td>'
        +'<td><span class="tv2v'+(b60?' b60':' z')+'">'+mM(b60)+'</span></td>'
        +'<td><span class="tv2v'+pcls+'">'+(idle?pct+'%':'&ndash;')+'</span></td></tr>';
    });
    return h+'</table>';
  }

  var TIERLBL=[['#127a3c','$15M+'],['#dcf3e4','$10M+'],['#fbf2c9','$7.5M+'],['#fbdedb','under $7.5M']];
  var LEGEND='<div class="tv2lgd">'+TIERLBL.map(function(t){
    return '<span><i style="background:'+t[0]+(t[0]==='#127a3c'?'':';box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)')+'"></i>'+t[1]+'</span>';
  }).join('')+'</div>';

  var SCREENS=[
    {id:'s1', name:'TODAY &amp; PIPELINE',   sub:'RANKED BY PIPELINE SIZE',        data:BY_PIPE,  band:function(){return tileGoal()+tilePipe();},   col:colS1, legend:true},
    {id:'s2', name:'FUNDED &amp; ON DECK',   sub:'RANKED BY FUNDED + CTC+ TOTAL',  data:BY_TOTAL, band:function(){return tileFunded()+tileDeck();}, col:colS2},
    // solo: built, but kept out of the rotation. Aging moves on a weekly
    // cadence and does not earn a turn every thirty seconds between two
    // screens that change hourly. It is a screen you go and look at.
    {id:'s3', name:'AGING',                 sub:'RANKED BY PIPELINE SIZE',        data:BY_PIPE,  band:function(){return tilePipeAge()+tileIdle();},col:colS3, solo:true, bandCls:'tall'}
  ];
  if(PIN){ var f=SCREENS.filter(function(s){return s.id===PIN;}); if(f.length) SCREENS=f; }
  else   { SCREENS=SCREENS.filter(function(s){return !s.solo;}); }

  function draw(idx){
    var s=SCREENS[idx];
    var L=s.data.slice(0,SPLIT), R=s.data.slice(SPLIT);
    var asleep = HOURS_ON && !awake();
    var dots = asleep
      ? '<div class="tv2sleep">Rotation paused &middot; '+resumeLabel()+'</div>'
      : SCREENS.map(function(_,j){return '<i class="'+(j===idx?'on':'')+'"></i>';}).join('');
    var hdr='<div class="tv2hdr">'
      +'<div class="tv2id"><img class="tv2logo" src="/logo.png" alt="Oaktree Funding Corp">'
      +'<div class="tv2brand"><div class="t1">'+(B.title||'Sales Production')+'</div><div class="t2">'+MONTHS[m]+' '+y+'</div></div></div>'
      +'<div class="tv2days"><span class="n tnum">'+remaining+'</span><div><div class="dt">funding days left</div>'
      +'<div class="ds">of '+total+' in '+MONTHS[m]+(pastWire?' &middot; wire cut':'')+' &middot; upd '+(B.updatedLabel||'—')+' &middot; calls '+(B.callsUpdatedLabel||'—')+'</div></div></div>'
      + dlBlock
      +'<div class="tv2sec"><div class="s1">'+s.name+'</div>'
      +'<div class="s2">'+s.sub+' &middot; '+ROSTER.length+' AES</div>'
      +'<div class="tv2dots">'+dots+'</div></div></div>';
    board.innerHTML = hdr
      + '<div class="tv2band'+(s.bandCls?' '+s.bandCls:'')+'">'+s.band()+'</div>'
      + '<div class="tv2grid"><div class="tv2col">'+s.col(L,1)+'</div><div class="tv2col">'+s.col(R,SPLIT+1)+'</div></div>'
      + (s.legend ? LEGEND : '');

    // Centre each OUT OF OFFICE label across the five TODAY cells. Measured
    // rather than computed: the browser does not always hand out exactly the
    // widths the colgroup asks for, so arithmetic on the declared numbers ends
    // up a few pixels off.
    [].forEach.call(board.querySelectorAll('td.tv2ooo, td.tv2role'), function(td){
      var cells=td.parentNode.cells, sp=td.querySelector('span');
      if(!sp || cells.length<8) return;
      var l=cells[3].getBoundingClientRect().left, r=cells[7].getBoundingClientRect().right;
      sp.style.left=((l+r)/2 - td.getBoundingClientRect().left)+'px';
    });

    // size rows to exactly fill the space left under the tiles
    var grid=board.querySelector('.tv2grid'), colEl=grid.querySelector('.tv2col'), tb=colEl.querySelector('table.tv2t');
    var hdrH=tb.rows[0].offsetHeight+tb.rows[1].offsetHeight;
    // the column panel's own padding and border eat into the space the rows get
    var cs=getComputedStyle(colEl);
    var chrome=parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)+parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth);
    var nRows=Math.max(L.length,R.length);
    if(nRows>0){
      var rh=Math.floor((grid.clientHeight-hdrH-chrome-2)/nRows);
      board.style.setProperty('--tv2rh', Math.max(20,Math.min(52,rh))+'px');
    }
    if(SCREENS.length>1 && !paused && awake()){
      prog.style.transition='none'; prog.style.width='0';
      void prog.offsetWidth;
      prog.style.transition='width '+(DWELL/1000)+'s linear'; prog.style.width='100%';
    } else {
      prog.style.transition='none'; prog.style.width='0';
    }
    fit();
  }

  function fit(){
    if(!board) return;
    var sx=window.innerWidth/1920, sy=window.innerHeight/1080, s=Math.min(sx,sy);
    board.style.transform='scale('+s+')';
    board.style.left=Math.max(0,(window.innerWidth-1920*s)/2)+'px';
    board.style.top=Math.max(0,(window.innerHeight-1080*s)/2)+'px';
  }
  window.addEventListener('resize',fit);

  // ---- rotation timer + on-screen dwell control ----
  // The dwell can be set three ways, in priority order: ?sec= in the URL, a
  // button on screen, or the 30s default. A button press is remembered in
  // localStorage so the TV keeps the choice across the 5-minute page reloads.
  var STORE='tv2.dwell';
  if(!Q.get('sec')){
    try{ var sv=parseInt(localStorage.getItem(STORE)||'',10); if(sv>0) DWELL=sv*1000; }catch(e){}
  }
  var idx=0, timer=null, paused=false, forced=false;
  // awake = inside viewing hours, or someone pressed a speed button just now
  function awake(){ return !HOURS_ON || forced || withinViewingHours(); }

  function schedule(){
    if(timer){ clearTimeout(timer); timer=null; }
    if(paused || SCREENS.length<2 || !awake()) return;
    timer=setTimeout(function(){ go(idx+1); }, DWELL);
  }

  // Checks once a minute so the board starts itself at 7:00am without waiting
  // for anyone to touch it, and stops itself at 7:00pm.
  if(!PHONE) setInterval(function(){
    var on=awake();
    if(on && !timer && !paused) draw(idx), schedule();
    else if(!on && timer) { clearTimeout(timer); timer=null; draw(idx); }
  }, 60000);
  function go(i){
    idx=((i%SCREENS.length)+SCREENS.length)%SCREENS.length;
    draw(idx);
    schedule();
  }

  // ---- phone view: tabs, scroll, no auto-advance ----------------------------
  // One section at a time, and the person holding the phone chooses which. The
  // TV rotates because nobody is standing at it; a phone is being read, and a
  // view that changes itself every twenty seconds changes mid-sentence.
  function drawPhone(){
    var TABS=[
      {k:'today',  lab:'TODAY',    name:'TODAY',                 rank:'BY PIPELINE SIZE',       ac:'#7a63c4', data:BY_PIPE,  head:['CALLS','TALK','TIX','SUB','']},
      {k:'pipe',   lab:'PIPELINE', name:'ACTIVITY &amp; PIPELINE', rank:'BY PIPELINE SIZE',     ac:'#3f6cc9', data:BY_PIPE,  head:['MTD','PIPELINE','UNLOCKED']},
      {k:'funded', lab:'FUNDED',   name:'FUNDED PRODUCTION',     rank:'BY FUNDED + CTC+',      ac:'#2f9558', data:BY_TOTAL, head:['UNITS','FUNDED / $3M','AVG']},
      {k:'deck',   lab:'ON DECK',  name:'ON DECK',               rank:'BY FUNDED + CTC+',      ac:'#d9942c', data:BY_TOTAL, head:['UNITS','CTC+','TOTAL']}
    ];
    var MSTORE='tv2.mtab';
    var active=TABS[0].k;
    try{ var sv=localStorage.getItem(MSTORE); if(sv&&TABS.some(function(t){return t.k===sv;})) active=sv; }catch(e){}

    var wrap=document.createElement('div'); wrap.id='tv2m';
    document.body.appendChild(wrap);

    function tileFor(t){
      var lab,big,sub,pct;
      if(t.k==='today'){
        lab="TODAY&rsquo;S GOAL"; big=goalPct+'%'; pct=goalPct;
        sub=metCount+' of '+goalDenom+' hit &middot; '+subsToday+' sub'+(subsToday===1?'':'s')
          +' &middot; '+(TIX_PENDING?'&ndash;':(B.tixTotal||0))+' tix';
      } else if(t.k==='pipe'){
        lab='SALES TEAM PIPELINE'; big=mM(pipeActual); pct=pipeActual/PIPE_GOAL*100;
        sub=mM(K.pipeUnlocked||0)+' not locked &middot; '+mtdTotal+' MTD subs';
      } else if(t.k==='funded'){
        lab='FUNDED'; big=mM(K.funded||0); pct=(K.funded||0)/GOAL*100;
        sub=pct.toFixed(1)+'% of $'+Math.round(GOAL/1e6)+'M &middot; '+(K.fundedUnits||0)+' units';
      } else {
        lab='ON DECK'; big=mM(K.ctc||0); pct=(K.ctc||0)/GOAL*100;
        sub='funded + CTC+ '+mM(K.fundedCtc||0)+' &middot; '+(K.ctcUnits||0)+' units';
      }
      return '<div class="m2tile" style="--ac:'+t.ac+'"><div class="m2tl">'+lab+'</div>'
        +'<div class="m2tb">'+big+'</div>'
        +'<div class="m2bar"><i style="width:'+Math.max(0,Math.min(100,pct))+'%"></i></div>'
        +'<div class="m2ts">'+sub+'</div></div>';
    }

    function rowFor(t,r,rank){
      var n=r[0], cells;
      if(t.k==='today'){
        var td=TODAY[n]||[0,0,0], tixN=TIX[n]||0;
        var isOoo=!!OOO[n], isDash=!!DASH[n]||isOoo;
        if(isOoo) cells='<em class="m2wide">OUT OF OFFICE</em>';
        else if(isDash) cells='<em class="m2wide m2role">'+((ROLE[n]||'not scored').toUpperCase())+'</em>';
        else {
          var cH=!CALLS_PENDING&&td[0]>=CALLS_GOAL, tH=!CALLS_PENDING&&td[1]>=TALK_GOAL;
          var sH=td[2]>=SUB_GOAL, xH=!TIX_PENDING&&tixN>=TIX_GOAL;
          var met=cH||tH||sH||xH, all4=cH&&tH&&sH&&xH;
          var d='<span class="m2z">&ndash;</span>';
          cells='<u class="'+(cH?'g':'')+'">'+(CALLS_PENDING?d:td[0])+'</u>'
            +'<u class="'+(tH?'g':'')+'">'+(CALLS_PENDING?d:Math.round(td[1]))+'</u>'
            +'<u class="'+(xH?'g':'')+'">'+(TIX_PENDING?d:tixN)+'</u>'
            +'<u class="'+(sH?'g':'')+'">'+td[2]+'</u>'
            +'<s class="'+(all4?'gold':met?'on':'off')+'"></s>';
        }
      } else if(t.k==='pipe'){
        var pipe=r[2], un=r[9]||0;
        var pk=pipe>=15e6?'t1':pipe>=10e6?'t2':pipe>=7.5e6?'t3':'t4';
        cells='<u class="w40">'+(MTD[n]||0)+'</u>'
          +(NOTIER[n] ? '<span class="m2pk m2plain">'+mM(pipe)+'</span>'
                      : '<span class="m2pk '+pk+'">'+mM(pipe)+'</span>')
          +'<u class="w62'+(un?'':' m2z')+'">'+mM(un)+'</u>';
      } else if(t.k==='funded'){
        var f=r[4], fp=Math.min(100,Math.round(f/3e6*100));
        cells='<u class="w30">'+r[3]+'</u>'
          +'<span class="m2f"><u class="w62">'+mM(f)+'</u><span class="m2g5"><i style="width:'+fp+'%;background:'+mixAG(fp)+'"></i></span></span>'
          +'<u class="w52">'+mK(r[5])+'</u>';
      } else {
        cells='<u class="w30">'+r[8]+'</u>'
          +'<u class="w62 m2ctc'+(r[6]?'':' m2z')+'">'+mM(r[6])+'</u>'
          +'<u class="w62 m2tot">'+mM(r[7])+'</u>';
      }
      // 60D+ gets no column here. A phone row cannot carry a fifth number without
      // truncating the name, so the team total moves up to the section line and
      // the per-AE detail stays on the TV and the desktop board.
      return '<div class="m2r'+(OOO[n]?' out':'')+'"><i>'+rank+'</i>'
        +'<b><span class="m2nm">'+n+'</span>'+(TITLE[n]?'<span class="m2rank '+(TITLE[n]==='AVP'?'avp':'sr')+'">'+TITLE[n]+'</span>':'')+(NEWAE[n]?'<span class="m2new">NEW</span>':'')+'</b>'+cells+'</div>';
    }

    function paint(){
      var t=null;
      for(var i=0;i<TABS.length;i++) if(TABS[i].k===active) t=TABS[i];
      var hdr='<div class="m2hdr"><img class="m2logo" src="/logo.png" alt="Oaktree Funding Corp">'
        +'<div><div class="m2t1">'+(B.title||'Sales Production')+'</div>'
        +'<div class="m2t2">'+MONTHS[m]+' '+y+' &middot; '+remaining+' of '+total+' funding days left</div></div></div>';
      var tabs='<div class="m2tabs">'+TABS.map(function(x){
        return '<button data-k="'+x.k+'" class="'+(x.k===active?'on':'')+'" style="--ac:'+x.ac+'">'+x.lab+'</button>';
      }).join('')+'</div>';
      var note=t.rank;
      if(t.k==='pipe'){
        var aged60=D.reduce(function(a,r){return a+(r[11]||0);},0);
        if(aged60) note='BY PIPELINE &middot; <b class="m2red">'+mM(aged60)+'</b> 60D+';
      }
      var head='<div class="m2sec" style="--ac:'+t.ac+'"><span class="m2sn">'+t.name+'</span>'
        +'<span class="m2sx">'+note+'</span></div>'
        +'<div class="m2hd '+t.k+'"><i></i><b></b>'+t.head.map(function(h){return '<u>'+h+'</u>';}).join('')+'</div>';
      var list='<div class="m2list '+t.k+'">'+t.data.map(function(r,j){return rowFor(t,r,j+1);}).join('')+'</div>';
      var foot='<div class="m2foot">'+ROSTER.length+' AEs &middot; updated '+(B.updatedLabel||'—')
        +' &middot; calls '+(B.callsUpdatedLabel||'—')+'</div>';
      wrap.innerHTML=hdr+tabs+tileFor(t)+head+list+foot;
    }

    wrap.addEventListener('click', function(e){
      var b=e.target.closest ? e.target.closest('button[data-k]') : null;
      if(!b) return;
      active=b.getAttribute('data-k');
      try{ localStorage.setItem(MSTORE, active); }catch(e2){}
      paint();
      // Switching sections should start you at the top of the new list, not
      // wherever you happened to be in the old one.
      window.scrollTo(0,0);
    });
    paint();
  }

  // Everything below drives the television: the dwell control, the rotation
  // timer and the arrow keys. None of it applies to a phone.
  if(!PHONE){
    var CHOICES=[15,30,45,60,120];
    var ctl=document.createElement('div');
    ctl.className='tv2ctl';
    ctl.innerHTML='<span class="lb">ROTATE EVERY</span>'
      + CHOICES.map(function(v){ return '<button data-sec="'+v+'">'+(v<60?v+'s':(v/60)+'m')+'</button>'; }).join('')
      + '<button data-act="pause">Pause</button>';
    document.body.appendChild(ctl);

    function paintCtl(){
      var secs=Math.round(DWELL/1000);
      [].forEach.call(ctl.querySelectorAll('button'), function(b){
        if(b.dataset.act==='pause'){ b.classList.toggle('on', paused); b.textContent = paused ? 'Resume' : 'Pause'; }
        else b.classList.toggle('on', !paused && +b.dataset.sec===secs);
      });
    }
    ctl.addEventListener('click', function(e){
      var b=e.target.closest('button'); if(!b) return;
      e.stopPropagation();
      if(b.dataset.act==='pause'){ paused=!paused; }
      else {
        DWELL=(+b.dataset.sec)*1000; paused=false; forced=true;   // manual override until the next reload
        try{ localStorage.setItem(STORE, b.dataset.sec); }catch(e2){}
      }
      paintCtl();
      if(paused){ if(timer){clearTimeout(timer);timer=null;} prog.style.transition='none'; prog.style.width='0'; }
      else draw(idx), schedule();
      bump();
    });

    // The control hides itself so the TV shows a clean board; any mouse movement,
    // tap, or key press brings it back for a few seconds.
    var hideT=null, over=false;
    function bump(){
      ctl.classList.add('show');
      if(hideT) clearTimeout(hideT);
      if(over) return;                       // never fade while you are on it
      hideT=setTimeout(function(){ if(!over) ctl.classList.remove('show'); }, 8000);
    }
    ctl.addEventListener('mouseenter', function(){ over=true; if(hideT) clearTimeout(hideT); });
    ctl.addEventListener('mouseleave', function(){ over=false; bump(); });
    ['mousemove','touchstart','keydown'].forEach(function(ev){ document.addEventListener(ev, bump, {passive:true}); });

    // Manual paging, for anyone standing at the screen.
    document.addEventListener('keydown', function(e){
      if(e.key==='ArrowRight'||e.key===' ') go(idx+1);
      else if(e.key==='ArrowLeft') go(idx-1);
    });

    paintCtl();
    draw(0);
    schedule();
  } else {
    drawPhone();
  }
})();
`;
