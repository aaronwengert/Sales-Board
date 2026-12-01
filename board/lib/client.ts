export const CLIENT = `
(function(){
  var B = window.__BOARD__ || {};
  var D = (B.rows||[]).slice();
  var TODAY = B.today||{}, MTD_SUBS = B.mtd||{}, K = B.kpi||{};
  var CALLS_PENDING = !!B.callsPending;
  var CALLS_GOAL=75, TALK_GOAL=90, SUB_GOAL=1, TIX_GOAL=3, GOAL=B.goal||100e6;
  var GOAL_LBL='$'+Math.round(GOAL/1e6)+'M';
  var BROKERS_PENDING=true, YTD_BROKERS={};
  var TIX_TODAY = B.tix || {};                    // daily ticket count per AE (from tickets feed)
  var TIX_TOTAL = B.tixTotal||0;                  // team-wide total tickets today (this channel)
  var TIX_PENDING = B.tixPending===false ? false : true;
  // Daily-goal exemptions: DASH rows show dashes in the TODAY group and are
  // excluded from the goal %; EXEMPT rows keep live TODAY data but are also
  // excluded from the goal % (numerator and denominator).
  // PERM is the permanent exemption — captured before the OOO names are folded
  // into DASH below, because the two must not look the same on screen. An
  // absence is about today; this is about the role, every day of the year.
  var DASH={}, EXEMPT={}, OOO={}, PERM={}, ROLE=B.roles||{}, NOTIER={};
  (B.noTierAEs||[]).forEach(function(n){NOTIER[n]=1;});
  var NEWAE={}; (B.newAEs||[]).forEach(function(n){NEWAE[n]=1;});
  var TITLE=B.titleAEs||{};
  (B.dashAEs||[]).forEach(function(n){DASH[n]=1;PERM[n]=1;});
  (B.exemptAEs||[]).forEach(function(n){EXEMPT[n]=1;});
  // Out of office today: no daily-goal expectation, and the TODAY group says so
  // rather than showing zeros. Same source and rules as the rotating view.
  (B.oooAEs||[]).forEach(function(n){OOO[n]=1;DASH[n]=1;EXEMPT[n]=1;});
  // Daily goal is met by: 1+ sub, 3+ tix, 75+ calls, or 90+ min talk.
  // Per reporting month deadlines, keyed "YYYY-MM"; dates as 'YYYY-MM-DD'.
  // CD Deadline comes before Rescission; each drops off once its date passes (AZ).
  var DEADLINES={
    '2026-07': { cd:'2026-07-23', resc:'2026-07-27' },
    '2026-08': { cd:'2026-08-22', resc:'2026-08-26' },
    '2026-09': { cd:'2026-09-22', resc:'2026-09-25' },
    '2026-10': { cd:'2026-10-23', resc:'2026-10-27' },
    '2026-11': { cd:'2026-11-20', resc:'2026-11-24' },
    '2026-12': { cd:'2026-12-22', resc:'2026-12-26' }
  };
  function $(id){return document.getElementById(id);}
  function mM(v){ if(!v) return '$0'; return '$'+(v/1e6).toFixed(2)+'M'; }
  function mK(v){ if(!v) return '$0'; return v>=1e6 ? '$'+(v/1e6).toFixed(2)+'M' : '$'+Math.round(v/1000)+'K'; }
  function mixAG(p){ var a=[224,138,23],g=[26,158,78],c=a.map(function(x,i){return Math.round(x+(g[i]-x)*(p/100));}); return 'rgb('+c[0]+','+c[1]+','+c[2]+')'; }
  // Team accent colors (distinct hues) — kept for future per-team styling.
  var TEAMCOLORS={
    'The Rainmakers':'#2a78d6','Cash Flow Commanders':'#1baf7a','Cash Flow Cowboys':'#eb6834',
    'CTC Crusaders':'#4a3aa7','Lien Kings':'#eda100','Bone Crushers':'#e34948',
    'Retail':'#e87ba4','Correspondent':'#008300'
  };
  function teamColor(tm){ var base=(tm||'').replace(/\\s*·.*$/,'').trim(); return TEAMCOLORS[base]||'#c3ccd9'; }

  if(!D.length){
    $('titlemonth').textContent = '';
    document.querySelector('.goals').innerHTML = '<div class="banner">'+(B.error==='no-credentials'?'Waiting on credentials — add the service account env vars in Vercel and redeploy.':'Waiting for the first Sales Board file to appear in Drive.')+'</div>';
  }

  // ---- KPI tiles ----
  // Option D: big number is the hard (actual) pipeline; soft rides alongside.
  var PIPE_GOAL = 300e6;
  var pipeActual = (K.pipeline||0) - (K.pipeSoft||0);
  $('pipebig').innerHTML = mM(pipeActual) + (K.pipeSoft ? ' <span class="softadd">+ '+mM(K.pipeSoft)+' soft</span>' : '');
  if($('pipebar')) $('pipebar').style.width = Math.min(100, pipeActual/PIPE_GOAL*100).toFixed(1)+'%';
  var pipePct = (pipeActual/PIPE_GOAL*100).toFixed(1);
  var lp = Math.round(K.lockedPct||0);
  $('lockv').innerHTML = mM(K.pipeLocked||0)+' <span>&middot; '+lp+'%</span>';
  $('unlockv').innerHTML = mM(K.pipeUnlocked||0)+' <span>&middot; '+(100-lp)+'%</span>';
  if($('pipenote')){ $('pipenote').style.display=''; $('pipenote').innerHTML=pipePct+'% of $300M pipeline goal'+(K.pipeSoft?' &middot; soft = open/registered &le;30 days':''); }
  $('fundbig').innerHTML = mM(K.funded||0)+' <span>&middot; '+(K.fundedUnits||0)+'</span>';
  $('ctcv').innerHTML = mM(K.ctc||0)+' <span>&middot; '+(K.ctcUnits||0)+'</span>';
  $('fctcv').textContent = mM(K.fundedCtc||0);
  $('clocktime').textContent = B.updatedLabel || '—';
  $('callclocktime').textContent = B.callsUpdatedLabel || '—';
  if($('boardtitle')) $('boardtitle').textContent = B.title || 'Sales Production';

  // ---- table ----
  D.sort(function(a,b){return b[7]-a[7];});
  var sp='<td class="sp"></td>';
  var h='<colgroup>'
   +'<col style="width:380px"><col style="width:8px">'
   +'<col style="width:76px"><col style="width:76px"><col style="width:72px"><col style="width:76px"><col style="width:76px"><col style="width:8px">'
   +'<col style="width:76px"><col style="width:96px"><col style="width:116px"><col style="width:74px"><col style="width:74px"><col style="width:8px">'
   +'<col style="width:76px"><col style="width:158px"><col style="width:106px"><col style="width:8px">'
   +'<col style="width:76px"><col style="width:148px"><col style="width:148px"></colgroup>';
  var metCount=0, subsToday=0, goalDenom=0;
  h+='<tr><th class="l"></th>'+sp
   +'<th class="grouphdr gh0" colspan="5">TODAY</th>'+sp
   +'<th class="grouphdr gh1" colspan="5">ACTIVITY &amp; PIPELINE</th>'+sp
   +'<th class="grouphdr gh2" colspan="3">FUNDED PRODUCTION</th>'+sp
   +'<th class="grouphdr gh3" colspan="3">ON DECK</th></tr>';
  h+='<tr><th class="l">AE</th>'+sp
   +'<th>OUT CALLS</th><th>TALK MIN</th><th>TIX</th><th>SUBS</th><th>GOAL</th>'+sp
   +'<th>MTD SUBS</th><th>PIPELINE</th><th>UNLOCKED</th><th>30-59D</th><th>60D+</th>'+sp
   +'<th>UNITS</th><th>FUNDED / $3M</th><th>AVG FUNDED</th>'+sp
   +'<th>UNITS</th><th>CTC+</th><th>TOTAL</th></tr>';
  D.forEach(function(r,i){
    var n=r[0],tm=r[1],pipe=r[2],u=r[3],f=r[4],avg=r[5],ctc=r[6],tot=r[7],ctcU=r[8],pipeUn=r[9]||0,b30=r[10]||0,b60=r[11]||0;
    var unPct=pipe>0?Math.round(pipeUn/pipe*100):0;
    var fp=Math.min(100,Math.round(f/3e6*100));
    var fcell = f>=3e6 ? '<div class="circle">'+mM(f)+'</div>'
      : '<span class="frow"><span class="mval">'+mM(f)+'</span><span class="g5bar"><i style="width:'+fp+'%;background:'+mixAG(fp)+'"></i></span><span class="g5pct">'+fp+'%</span></span>';
    // No tier chip for rows the shading would misrepresent (see noTier in board.ts).
    var pk = NOTIER[n] ? '' : (pipe>=15e6?' pk pk-t1':pipe>=10e6?' pk pk-t2':pipe>=7.5e6?' pk pk-t3':' pk pk-t4');
    var td=TODAY[n]||[0,0,0];
    var calls=td[0], talk=td[1], sub=td[2], tixN=TIX_TODAY[n]||0;
    var isDash=!!DASH[n], isEx=!!EXEMPT[n], counted=!isDash&&!isEx;
    if(!isDash) subsToday+=sub;
    var cHit=!isDash&&!CALLS_PENDING&&calls>=CALLS_GOAL, tHit=!isDash&&!CALLS_PENDING&&talk>=TALK_GOAL, sHit=!isDash&&sub>=SUB_GOAL, xHit=!isDash&&!TIX_PENDING&&tixN>=TIX_GOAL;
    var met=cHit||tHit||sHit||xHit;
    if(counted){ goalDenom++; if(met) metCount++; }
    var dashTxt='<span class="pend">&ndash;</span>';
    var callsTxt=(isDash||CALLS_PENDING)?dashTxt:'<span class="tsub'+(cHit?' hit':'')+'">'+calls+'</span>';
    var talkTxt =(isDash||CALLS_PENDING)?dashTxt:'<span class="tsub'+(tHit?' hit':'')+'">'+Math.round(talk)+'</span>';
    var tixTxt  =(isDash||TIX_PENDING)?dashTxt:'<span class="tsub'+(xHit?' hit':'')+'">'+tixN+'</span>';
    var subTxt  =isDash?dashTxt:'<span class="tsub'+(sHit?' hit':'')+'">'+sub+'</span>';
    var goalTxt =isDash?dashTxt:(met?'<span class="chk">&#10003;</span>':'<span class="chk empty">&#10003;</span>');
    var todayTxt = OOO[n]
      ? '<td class="oooc"><span class="ooo" style="left:188px">OUT OF OFFICE</span></td><td></td><td></td><td></td><td></td>'
      : (PERM[n] && ROLE[n])
      ? '<td class="rolec"><span class="role" style="left:188px">'+ROLE[n]+'</span></td><td></td><td></td><td></td><td></td>'
      : PERM[n]
      ? '<td class="nac"></td><td class="nac"></td><td class="nac"></td><td class="nac"></td><td class="nac"></td>'
      : '<td>'+callsTxt+'</td>'
        +'<td>'+talkTxt+'</td>'
        +'<td>'+tixTxt+'</td>'
        +'<td>'+subTxt+'</td>'
        +'<td>'+goalTxt+'</td>';
    h+='<tr'+(i%2?' class="altrow"':'')+'>'
     +'<td class="l"><span class="aename'+(OOO[n]?' out':'')+'">'+n+'</span>'
     +(TITLE[n]?'<span class="ranktag '+(TITLE[n]==='AVP'?'avp':'sr')+'">'+TITLE[n]+'</span>':'')
     +(NEWAE[n]?'<span class="newtag">NEW</span>':'')
     +'<span class="aeteam">'+tm+'</span></td>'+sp
     + todayTxt + sp
     +'<td><span class="mval">'+(MTD_SUBS[n]||0)+'</span></td>'
     +'<td><span class="mval'+pk+'">'+mM(pipe)+'</span></td>'
     +'<td><span class="mval'+(pipeUn?'':' z')+'">'+mM(pipeUn)+(pipeUn?' <span class="unpct">&middot; '+unPct+'%</span>':'')+'</span></td>'
     +'<td><span class="mval'+(b30?' b30':' z')+'">'+mM(b30)+'</span></td>'
     +'<td><span class="mval'+(b60?' b60':' z')+'">'+mM(b60)+'</span></td>'+sp
     +'<td><span class="mval">'+u+'</span></td>'
     +'<td>'+fcell+'</td>'
     +'<td><span class="mval">'+mK(avg)+'</span></td>'+sp
     +'<td><span class="mval'+(ctcU?'':' z')+'">'+ctcU+'</span></td>'
     +'<td><span class="mval'+(ctc?'':' z')+'">'+mM(ctc)+'</span></td>'
     +'<td><span class="tot">'+mM(tot)+'</span></td>'
     +'</tr>';
  });
  var tbl=$('tbl'); if(tbl) tbl.innerHTML=h;

  var denom=goalDenom||1;
  var pct=Math.round(metCount/denom*100);
  $('goalpct').textContent=pct+'%';
  $('goalbar').style.width=pct+'%';
  $('goalsub').innerHTML=metCount+' of '+goalDenom+' hit &mdash; a sub, '+(TIX_PENDING?'':(TIX_GOAL+'+ tix, '))+CALLS_GOAL+'+ calls, or '+TALK_GOAL+'+ min talk'+(CALLS_PENDING?' <span style="color:var(--amber-ink)">&middot; calls pending</span>':'');
  $('subpill').textContent=subsToday+' sub'+(subsToday===1?'':'s')+' today';
  if($('tixpill')){ if(TIX_PENDING){ $('tixpill').style.display='none'; } else { $('tixpill').style.display=''; $('tixpill').textContent=TIX_TOTAL+' tix today'; } }
  var mtdTotal=D.reduce(function(a,r){return a+(MTD_SUBS[r[0]]||0);},0);
  $('mtdpill').textContent=mtdTotal+' MTD subs';

  // ---- funding-day + pace (Arizona time) ----
  // Market holidays: no loan funds on these days, so each one is removed from
  // the funding-day count. Now a name map rather than a bare set, so the header
  // can also say WHY a day is missing instead of silently dropping it.
  var HOLIDAYS={'2026-01-01':"New Year's Day",'2026-01-19':'MLK Day','2026-02-16':"Presidents' Day",'2026-05-25':'Memorial Day','2026-06-19':'Juneteenth','2026-07-03':'Independence Day','2026-09-07':'Labor Day','2026-10-12':'Columbus Day','2026-11-11':'Veterans Day','2026-11-26':'Thanksgiving','2026-12-24':'Christmas Eve','2026-12-25':'Christmas Day','2027-01-01':"New Year's Day",'2027-01-18':'MLK Day','2027-02-15':"Presidents' Day",'2027-05-31':'Memorial Day','2027-06-18':'Juneteenth','2027-07-05':'Independence Day','2027-09-06':'Labor Day','2027-10-11':'Columbus Day','2027-11-11':'Veterans Day','2027-11-25':'Thanksgiving','2027-12-24':'Christmas Day','2027-12-31':"New Year's Day"};
  var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
  function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function fundingDays(s,e){var n=0,d=new Date(s);while(d<=e){var dow=d.getDay();if(dow>=1&&dow<=5&&!(ymd(d) in HOLIDAYS))n++;d.setDate(d.getDate()+1);}return n;}
  var now=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Phoenix'}));
  var y=now.getFullYear(), m=now.getMonth();
  var first=new Date(y,m,1), last=new Date(y,m+1,0), today=new Date(y,m,now.getDate());
  // wire cutoff: today stops counting as a fundable day after 3:00 PM AZ
  var WIRE_CUTOFF_HR=15;
  var pastWire=(now.getHours()+now.getMinutes()/60)>=WIRE_CUTOFF_HR;
  var rStart=pastWire?new Date(y,m,now.getDate()+1):today;
  var total=fundingDays(first,last), elapsed=fundingDays(first,today), remaining=fundingDays(rStart,last);
  var pacePct=total?elapsed/total*100:0, paceTarget=GOAL*(total?elapsed/total:0);
  var fundedPct=(K.goalElig||0)/GOAL*100;
  $('titlemonth').textContent=MONTHS[m]+' '+y;
  $('fdleft').textContent=remaining;
  $('fdsub').textContent='of '+total+' in '+MONTHS[m]+(pastWire?' · wire cut':'');
  var ymKey=y+'-'+String(m+1).padStart(2,'0');
  function fmtDL(s){ var p=s.split('-'); return MONTHS[+p[1]-1].slice(0,3)+' '+(+p[2]); }
  function dlLive(s){ var p=s.split('-'); return new Date(+p[0],+p[1]-1,+p[2]) >= today; } // today or later
  var _dl=DEADLINES[ymKey]||{};
  function dlToday(s){ var p=s.split('-'); return new Date(+p[0],+p[1]-1,+p[2]).getTime()===today.getTime(); }
  function dlBadge(lbl,cls,s){ var t=dlToday(s); return '<span class="dl-lbl">'+lbl+'</span> <span class="'+cls+(t?' dl-today':'')+'">'+(t?'Today':fmtDL(s))+'</span>'; }
  // All three entries, kept in date order so the earliest reads first.
  var dlEntries=[];
  if(_dl.cd   && dlLive(_dl.cd))   dlEntries.push({d:_dl.cd,   h:dlBadge('CD','dl-cd',_dl.cd)});
  if(_dl.resc && dlLive(_dl.resc)) dlEntries.push({d:_dl.resc, h:dlBadge('Rescission','dl-resc',_dl.resc)});
  // Office closures that are NOT market holidays: the floor is shut but loans
  // can still fund, so these display only and are kept out of HOLIDAYS, which
  // is what fundingDays() counts against. Pace and the funding-day figures are
  // untouched by anything added here.
  var CLOSED_DAYS={'2026-11-27':'Thanksgiving Holiday'};
  // Closed days in this month, named, shown as a span so a two-day shutdown
  // reads as one entry.
  (function(){
    var pre=y+'-'+String(m+1).padStart(2,'0'), best=null, k;
    function isClosed(key){ return (key in CLOSED_DAYS) || (key in HOLIDAYS); }
    for(k in HOLIDAYS){    if(k.slice(0,7)===pre && dlLive(k) && (!best||k<best)) best=k; }
    for(k in CLOSED_DAYS){ if(k.slice(0,7)===pre && dlLive(k) && (!best||k<best)) best=k; }
    if(!best) return;
    var end=best, p=best.split('-'), d=new Date(+p[0],+p[1]-1,+p[2]);
    for(var i=0;i<14;i++){
      d.setDate(d.getDate()+1);
      var nk=ymd(d);
      if(!isClosed(nk)) break;
      end=nk;
    }
    var one=best===end;
    var txt=one ? fmtDL(best) : fmtDL(best)+'-'+(+end.split('-')[2]);
    dlEntries.push({d:best, h:'<span class="dl-lbl">Closed</span> <span class="dl-closed'
      +(dlToday(best)?' dl-today':'')+'">'+((one&&dlToday(best))?'Today':txt)
      +'</span> <span class="dl-holname">'+(CLOSED_DAYS[end]||HOLIDAYS[end])+'</span>'});
  })();
  dlEntries.sort(function(a,b){ return a.d<b.d?-1:(a.d>b.d?1:0); });
  var dlParts=dlEntries.map(function(e){ return e.h; });
  var dlLine = dlParts.length ? '<span class="dl-head">Deadlines:</span> '+dlParts.join('&nbsp;&nbsp;') : '';
  if(dlLine && $('deadlines')){ $('deadlines').innerHTML=dlLine; $('deadlines').style.display=''; }
  $('pacefill').style.width=Math.min(100,fundedPct).toFixed(1)+'%';
  $('pacemk').style.left=pacePct.toFixed(1)+'%';
  $('fundnote').innerHTML=mM(K.goalElig||0)+' goal-eligible &middot; '+fundedPct.toFixed(1)+'% of '+GOAL_LBL+' &middot; pace ~$'+(paceTarget/1e6).toFixed(2)+'M (funding day '+elapsed+' of '+total+')';
  var behind=fundedPct<pacePct, pp=$('pacepill');
  pp.textContent=behind?'BEHIND PACE':'ON PACE';
  pp.className='pill '+(behind?'behind':'ahead');

  // ---- mobile stacked view (shown < 768px via CSS media query) ----
  (function(){
    var mr = $('mroot'); if(!mr) return;
    if(!D.length){
      mr.innerHTML = '<div class="mhdr"><div class="t1">'+(B.title||'Sales Production')+'</div></div>'
        +'<div class="banner">'+(B.error==='no-credentials'?'Waiting on credentials — add the service account env vars in Vercel and redeploy.':'Waiting for the first Sales Board file to appear in Drive.')+'</div>';
      return;
    }
    var lp2 = Math.round(K.lockedPct||0);
    var dlM = dlLine ? '<div class="mdl">'+dlLine+'</div>' : '';
    var hdr = '<div class="mhdr"><div class="t1">'+(B.title||'Sales Production')+'</div>'
      +'<div class="t2">'+MONTHS[m]+' '+y+'</div>'
      +'<div class="mdays"><span class="n tnum">'+remaining+'</span><div><div class="dt">funding days left</div>'
      +'<div class="ds">of '+total+' &middot; upd '+(B.updatedLabel||'—')+' &middot; calls '+(B.callsUpdatedLabel||'—')+'</div></div></div>'+dlM+'</div>';
    var tiles = '<div class="kpi">'
      +'<div class="tile tv"><div class="lab">TODAY&rsquo;S GOAL</div><div class="big tnum">'+pct+'%</div><div class="pbar"><i style="width:'+pct+'%"></i></div><div class="sub">'+metCount+' of '+goalDenom+' hit'+(CALLS_PENDING?' &middot; calls pending':'')+'</div></div>'
      +'<div class="tile tp"><div class="lab">PIPELINE</div><div class="big tnum">'+mM((K.pipeline||0)-(K.pipeSoft||0))+'</div><div class="sub">'+(K.pipeSoft?'+ '+mM(K.pipeSoft)+' soft &middot; ':'')+mM(K.pipeLocked||0)+' locked<br>'+mtdTotal+' MTD subs</div></div>'
      +'<div class="tile tf"><div class="lab">FUNDED</div><div class="big tnum">'+mM(K.funded||0)+' <span>&middot; '+(K.fundedUnits||0)+'</span></div><div class="pbar"><i style="width:'+Math.min(100,fundedPct).toFixed(1)+'%"></i></div><div class="sub">'+fundedPct.toFixed(1)+'% of '+GOAL_LBL+' &middot; '+(behind?'behind pace':'on pace')+'</div></div>'
      +'<div class="tile to"><div class="lab">ON DECK</div><div class="big tnum">'+mM(K.ctc||0)+' <span>&middot; '+(K.ctcUnits||0)+'</span></div><div class="odtot"><span class="odk">FUNDED &amp; CTC+</span><span class="odv">'+mM(K.fundedCtc||0)+'</span></div></div>'
      +'</div>';
    var cards = '';
    D.forEach(function(r,i){
      var n=r[0],tm=r[1],pipe=r[2],u=r[3],f=r[4],avg=r[5],ctc=r[6],tot=r[7],ctcU=r[8];
      var fp=Math.min(100,Math.round(f/3e6*100));
      var td=TODAY[n]||[0,0,0];
      var isDash=!!DASH[n];
      var cHit=!isDash&&!CALLS_PENDING&&td[0]>=CALLS_GOAL, tHit=!isDash&&!CALLS_PENDING&&td[1]>=TALK_GOAL, sHit=!isDash&&td[2]>=SUB_GOAL, xHit=!isDash&&!TIX_PENDING&&(TIX_TODAY[n]||0)>=TIX_GOAL;
      var met=cHit||tHit||sHit||xHit;
      cards+='<div class="mc"><div class="mc-h"><div class="rk">'+(i+1)+'</div>'
        +'<div class="mc-nm"><div class="nm">'+n+'</div><div class="tm">'+tm+'</div></div>'
        +'<div class="mc-tot"><div class="tl">TOTAL</div><div class="tv">'+mM(tot)+'</div></div></div>'
        +'<div class="mc-g">'
        +'<div class="st sg"><div class="k">FUNDED</div><div class="v">'+mM(f)+'</div><div class="u">'+u+' unit'+(u===1?'':'s')+'</div><div class="bar"><i style="width:'+fp+'%"></i></div></div>'
        +'<div class="st sb"><div class="k">PIPELINE</div><div class="v">'+mM(pipe)+'</div><div class="u">&nbsp;</div></div>'
        +'<div class="st sa"><div class="k">CTC+</div><div class="v">'+mM(ctc)+'</div><div class="u">'+ctcU+' unit'+(ctcU===1?'':'s')+'</div></div>'
        +'</div>'
        +'<div class="mc-f"><span class="chip">MTD subs &middot; '+(MTD_SUBS[n]||0)+'</span>'
        +'<span class="chip">Tix &middot; '+((isDash||TIX_PENDING)?'&ndash;':(xHit?'<b class="hit">'+(TIX_TODAY[n]||0)+'</b>':(TIX_TODAY[n]||0)))+'</span>'
        +'<span class="chip'+(OOO[n]?' out':'')+'">'+(
            OOO[n] ? 'Out of office'
          : (PERM[n]&&ROLE[n]) ? ROLE[n]
          : isDash ? 'Not scored'
          : (met?'<b class="hit">&#10003; hit today</b>':'&#9675; not yet today'))+'</span>'
        +'<span class="chip">Avg '+mK(avg)+'</span></div></div>';
    });
    mr.innerHTML = hdr + tiles + '<div class="seclabel">AE PRODUCTION &middot; '+D.length+' REPS</div>' + cards;
  })();

  // ---- scale-to-fit: shrink the fixed 1936px board to any narrower screen ----
  var BOARD_W = 1936;
  function fitBoard(){
    var host = $('fithost'); var wrap = document.querySelector('.wrap');
    if(!host || !wrap || !host.clientWidth) return;   // hidden on mobile → skip
    wrap.style.transform = 'none';                 // reset to measure natural height
    var avail = host.clientWidth;
    var scale = Math.min(1, avail / BOARD_W);
    wrap.style.transformOrigin = 'top left';
    wrap.style.transform = 'scale(' + scale + ')';
    wrap.style.marginLeft = Math.max(0, (avail - BOARD_W * scale) / 2) + 'px';
    host.style.height = (wrap.offsetHeight * scale) + 'px';
  }
  window.addEventListener('resize', fitBoard);
  window.addEventListener('load', fitBoard);
  fitBoard();

  // Refresh every 5 minutes. On a TV that is free — nobody is mid-anything. On a
  // phone a reload throws away your scroll position while you are reading, so
  // there we wait until the page is in the background and refresh then; you come
  // back to current numbers instead of losing your place.
  (function(){
    function due(){
      if(window.innerWidth<=900 && !document.hidden){ setTimeout(due, 20000); return; }
      location.reload();
    }
    setTimeout(due, 300000);
  })();
})();
`;
