/* ── Resus desk: the arrest rules, replayed from the record every time. Pure: rzNext(events, now, ctx). Source of the numbers: RCUK 2025 Adult ALS; all awaiting CSO signature. ── */
var RZ_RULE = { cycle:120, ready:105, adrOpen:180, adrLate:300, sameArrest:1200, sustained:1200 };
var RZ_SH = r => r === "vf" || r === "aed_shock";
var RZ_NS = r => r === "pea" || r === "asystole" || r === "aed_noshock";
function rzActive(events){
  const v = new Set(events.filter(e => e.k === "void").map(e => e.ref)), a = {};
  events.filter(e => e.k === "amend").forEach(e => a[e.ref] = Object.assign(a[e.ref] || {}, e.set));
  const t0 = Math.min(...events.filter(e => e.k === "arrest").map(e => e.t)) + 0.001;   /* unknown time = before arrival: count it, after the arrest starts */
  return events.filter(e => e.k !== "void" && e.k !== "amend" && !v.has(e.id))
    .map((e, i) => Object.assign({}, e, a[e.id], {i})).sort((x, y) => (x.t ?? x.tn ?? t0) - (y.t ?? y.tn ?? t0) || x.i - y.i);
}
function rzNext(events, now, ctx = {}){
  const S = {phase:"living", arrestAt:null, roscAt:null, anchor:null, rhythm:null, pulseAsked:false, shockReady:false, shocks:0, row:0,
    adr:0, adrAt:null, adrUnknown:false, amio:0, access:null, ivFails:0, airway:"none", trace:null, noMonitor:false, causes:{}, padsAP:false, sinceCheck:false, hands:null, pauses:[]};
  for(const e of rzActive(events)) switch(e.k){
    case "arrest":
      if(S.phase === "stopped" || S.phase === "rosc" && e.t - S.roscAt < RZ_RULE.sameArrest){ S.rearrest = true; }
      else { const keep = {access:S.access, ivFails:S.ivFails, airway:S.airway, trace:S.trace, noMonitor:S.noMonitor, padsAP:S.padsAP};
        Object.assign(S, {asyAt:null, cprAt:null, swapAt:null, who:null, shockAt:null, firstShock:null, firstAdr:null, amioAt:null, lid:false, pauses:[], arrestAt:e.t, shocks:0, adr:0, adrAt:null, adrUnknown:false, amio:0, causes:{}, rearrest:false}, keep); }
      Object.assign(S, {phase:"arrest", lostAt:e.t, asyAt:null, stopAt:null, hands:null, rhythm:null, sinceCheck:false, shockReady:false, pulseAsked:false, row:0, anchor:e.t, roscAt:null}); break;
    case "cpr": if(S.phase === "arrest"){ S.anchor = Math.max(S.anchor ?? 0, e.t); S.cprAt = S.cprAt ?? e.t; S.swapAt = Math.max(S.swapAt ?? 0, e.t); if(e.v) S.who = e.v; } break;
    case "nomonitor": S.noMonitor = true; break;
    case "monitor": S.noMonitor = false; break;
    case "rhythm": S.noMonitor = false; S.sinceCheck = true; if(e.v === "asystole"){ if(S.rhythm !== "asystole") S.asyAt = e.t; } else S.asyAt = null; S.rhythm = e.v; S.checkAt = e.t; S.anchor = e.t; S.shockReady = RZ_SH(e.v); S.pulseAsked = e.v === "organised"; if(RZ_NS(e.v)) S.row = 0; break;
    case "pulse": if(e.v){ S.pulseFelt = e.t; } else if(S.rhythm === "organised" || S.pulseAsked){ S.rhythm = "pea"; S.pulseAsked = false; S.row = 0; } break;
    case "shock": S.shocks++; S.shockAt = e.t; S.firstShock = S.firstShock ?? e.t; S.row++; S.shockReady = false; S.anchor = e.t; if(!S.rhythm){ S.rhythm = "aed_shock"; S.sinceCheck = true; } break;
    case "adrenaline": S.adr++; S.firstAdr = S.firstAdr ?? e.t; if(e.t == null) S.adrUnknown = true; else { S.adrAt = e.t; S.adrUnknown = false; } break;   /* arrest dose only; other adrenaline is k:"drug" */
    case "amiodarone": S.amio++; if(e.lid) S.lid = true; S.amioAt = e.t; break;
    case "swap": S.swapAt = e.t; S.who = e.v; break;
    case "watch": S.stopAt = e.t; break;
    case "access": e.ok ? S.access = e.v : S.ivFails++; break;
    case "airway": S.airway = e.v; S.trace = e.trace ?? null; break;
    case "pads_ap": S.padsAP = true; break;
    case "cause": S.causes[e.v] = e.s; break;
    case "off": S.hands = e.t; break;
    case "on": if(S.hands != null){ S.pauses.push(e.t - S.hands); S.hands = null; } break;
    case "rosc": Object.assign(S, {phase:"rosc", roscAt:e.t, row:0, shockReady:false, pulseAsked:false}); break;
    case "stop": S.phase = "stopped"; S.stopAt = e.t; break;
    case "death": S.phase = "dead"; S.deathAt = e.t; break;
    case "left": S.left = e; break;
  }
  const L = [], add = (id, say) => L.push({id, say});
  if(S.phase === "arrest"){
    const el = now - S.anchor, sinceAdr = S.adrAt == null ? null : now - S.adrAt, trauma = !!ctx.trauma;
    S.cycleLeft = Math.max(0, RZ_RULE.cycle - el);
    if(S.airway === "ett" && S.trace === "no") add("tube", "Tube not confirmed. Take it out and use the bag and mask");
    if(S.shockReady) add("shock", "Shock now. Everyone clear");
    if(S.pulseAsked) add("pulse", "Organised rhythm. Feel for a pulse");
    if(S.noMonitor){ if(el >= RZ_RULE.cycle) add("swap", "2 minutes done. Swap compressor. Look for signs of life"); add("getdefib", "Keep compressing. Get the defibrillator"); }
    else if(!S.sinceCheck) add("check", "Attach pads. Check rhythm");
    else if(!S.shockReady && !S.pulseAsked && el >= RZ_RULE.cycle) add("check", "Stop. Check rhythm and swap compressor");
    else if(!S.shockReady && !S.pulseAsked && el >= RZ_RULE.ready) add("ready", "Get ready. Charge, next compressor in place");
    if(trauma && ["bleeding","hypoxia","tension","tamponade"].some(c => !S.causes[c])) add("trauma", "Injury: treat bleeding, airway, chest first");
    /* drugs */
    const known = S.sinceCheck, ns = RZ_NS(S.rhythm);
    let ad = null;
    if(S.adrUnknown) ad = "Last adrenaline time not known. Leader decides";
    else if(S.adr) { if(known && sinceAdr >= RZ_RULE.adrOpen) ad = sinceAdr > RZ_RULE.adrLate ? "Adrenaline 1 mg. Last dose over 5 minutes ago" : "Adrenaline 1 mg. 3 to 5 minutes since last dose"; }
    else if(known && ns) ad = "Adrenaline 1 mg now";
    else if(known && RZ_SH(S.rhythm) && S.shocks >= 3) ad = "Adrenaline 1 mg now, after the third shock";
    const line = !S.access ? "access" : null, am = known && RZ_SH(S.rhythm) && ((S.amio === 0 && S.shocks >= 3) ? 300 : (S.amio === 1 && S.shocks >= 5) ? 150 : 0);
    if((ad || am) && line) add("access", S.ivFails >= 2 ? "Two IV tries failed. Go to bone (IO)" : "Get IV access");
    if(ad) add("adrenaline", ad);
    if(am) add("amiodarone", S.lid ? "Lidocaine 50 mg" : `Amiodarone ${am} mg`);
    if(S.row >= 3 && RZ_SH(S.rhythm) && !S.padsAP) add("pads", "Still in VF after 3 shocks. Move pads to front and back");
    if(!S.access && !L.some(x => x.id === "access") && !(ad || am)) add("access", "Get IV access");
    if(!trauma) add("cause", "Look for a cause");
    add("cpr", "Keep compressing");
  } else if(S.phase === "rosc"){
    const m = now - S.roscAt;
    if(m >= RZ_RULE.sustained && !((S.pulseFelt ?? -1) >= S.roscAt + RZ_RULE.sustained)) add("pulse20", "20 minutes since circulation returned. Is the pulse still there?");
    add("care", "After-arrest care");
  } else if(S.phase === "stopped") add("observe", "Watch for 5 minutes, then confirm death");
  else if(S.phase === "living") add("abcde", "Assess A to E");
  return {S, next:L[0], also:L.slice(1).filter(x => x.id !== "cpr").slice(0, 2), all:L.map(x => x.id)};
}

