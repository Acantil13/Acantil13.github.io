// Line by Line: the line card (Andy, 7 Dec 2026).
// Click a line on the map (or in the Lines panel) and a card pops up with its stats and the
// upgrades you can buy for just that line:
//   + Train        the same as in the Lines panel
//   Express        this line's trains run LINE_UP_STEP faster a level
//   Bigger trains  this line's stops pay LINE_UP_STEP more a level
//   Paint it       a new colour for the line, just for looks, free
// Andy wanted the line upgrades weak ("like 1-3% so they aren't as good") at middling prices:
// a level costs about one station (an ordinary one, at today's price), and each level after that
// LINE_UP_GROWTH times the last. Tuned with tools/simulate.py, like everything else.
//
// index.html calls LineCard(game) once, handing over what the card needs from the game (see there).
// Each line's upgrades, colour and earnings are saved in st.lineUp, by line id.

const LINE_UP_STEP = 0.02, LINE_UP_MAX = 5, LINE_UP_GROWTH = 1.5;
const LINE_UPS = {
  fast: {name: "Express", desc: () => `${phone.matches ? "Runs" : "Trains on this line run"} ${pct(LINE_UP_STEP)} faster`, now: lv => `+${pct(LINE_UP_STEP*lv)} now`},
  big:  {name: "Bigger trains", desc: () => `${phone.matches ? "Pays" : "Stops on this line pay"} ${pct(LINE_UP_STEP)} more`, now: lv => `+${pct(LINE_UP_STEP*lv)} now`}
};
// The colours you can paint a line. None of them gold: gold means "for sale" on the map.
const PAINTS = ["#d7263d", "#f46036", "#8ac926", "#1b998b", "#2ec4b6", "#1982c4",
                "#26408b", "#6a4c93", "#ff70a6", "#8d5b4c", "#5c6770", "#16191d"];
const FLY_SECONDS = .8, FLASH_MS = 2600, CARD_TICK_MS = 1000;
// A click this close to a line (in pixels on screen, from its middle) counts as on it: the drawn
// line is 6 pixels wide, so this is just a little give either side.
const NEAR_PX = 6;
// But never this close to a station you can see: there you're after the station, not the line
// (Andy, 7 Dec 2026: the card kept popping up when they were buying the next station)
const STATION_CLEAR_PX = 18;
const phone = matchMedia("(max-width:760px)"); // the same width as style.css's phone layout
const DRAG_PX = 5; // a press that moves further than this is a drag of the map, not a click
const pct = x => `${Math.round(x*100)}%`;

function LineCard(game){
  const {map, LINES, $} = game;
  const st = () => game.st();

  // ---- what's saved for each line
  // Each line's earnings are counted from the day this came in (or a reset). A game started after
  // that counts them all.
  function since(){
    const s = st();
    if(!s.lineSince){ s.lineSince = Date.now(); s.lineAllTime = game.owned().size === 0; }
    return s.lineSince;
  }
  since(); // from now on, before any time away is paid out
  // Time away is only counted for each line if it started after the counting did
  const counting = from => from >= since();
  function data(ln){
    const s = st();
    if(!s.lineUp) s.lineUp = {};
    since();
    return s.lineUp[ln.id] || (s.lineUp[ln.id] = {fast: 0, big: 0, earned: 0});
  }
  const level = (ln, k) => { const d = st().lineUp && st().lineUp[ln.id]; return d ? d[k] || 0 : 0; };
  // Used by the game every frame and at every stop, so these only look things up
  const speedBoost = ln => 1 + LINE_UP_STEP*level(ln, "fast");
  const payBoost = ln => 1 + LINE_UP_STEP*level(ln, "big");
  const addEarned = (ln, v) => { data(ln).earned += v; };
  const upCost = (ln, k) => Math.ceil(game.stationPrice()*LINE_UP_GROWTH**level(ln, k));

  // ---- paint
  // Put a line's colour on everything drawn for it: its track, its trains and its dot in the panel
  function colour(ln){
    const d = st().lineUp && st().lineUp[ln.id];
    ln.col = d && d.paint || ln.col0;
    ln.segs.forEach(sg => sg && sg.setStyle({color: ln.col}));
    game.ownedTrackOf(ln).forEach(l => l.setStyle({color: ln.col}));
    game.trains().forEach(t => { if(t.ln === ln && t.m.setStyle) t.m.setStyle({fillColor: ln.col}); }); // boats keep their look (boats.js)
  }
  // After loading a game or a reset: every line back to its saved (or its own) colour. A reset is
  // a new game, so its lines' earnings start counting straight away (all time).
  const applyPaint = () => since() && LINES.forEach(ln => { if(ln.col !== ((st().lineUp && st().lineUp[ln.id] || {}).paint || ln.col0)) colour(ln); });

  // ---- stats
  const km = m => m >= 10000 ? `${Math.round(m/1000)} km` : `${(m/1000).toFixed(1)} km`;
  function stats(ln){
    const mine = ln.stops.filter(s => game.owned().has(s)).length;
    let yours = 0;
    ln.stops.forEach((s, i) => { if(i && game.owned().has(s) && game.owned().has(ln.stops[i-1])) yours += ln.c[i] - ln.c[i-1]; });
    return {mine, yours, length: ln.c[ln.c.length-1] - ln.c[0], sg: game.seg(ln.li), trains: st().lt[ln.li] || 0};
  }
  function earningText(ln){
    const rate = game.incomeRate(ln), all = game.incomeRate();
    if(rate <= 0) return "Nothing yet";
    const share = all > 0 ? Math.round(rate/all*100) : 0;
    return `${fmtRate(rate*60)} a minute (${share ? `${share}%` : "under 1%"} of ${phone.matches ? "all" : "your income"})`;
  }
  const fmtRate = n => n >= 10000 ? game.fmt(n) : Math.round(n).toLocaleString();
  function earnedLabel(){
    const s = st();
    if(!s.lineSince || s.lineAllTime) return "Earned all time";
    return `${phone.matches ? "Since" : "Earned since"} ${new Date(s.lineSince).toLocaleDateString(undefined, {day: "numeric", month: "short"})}`;
  }

  // ---- the card
  const box = document.createElement("div");
  box.className = "lcard";
  // The map moves to fit the card; at the top it keeps clear of the zoom buttons and map switch
  // (they share the top edge on a phone, Andy, 12 Dec 2026)
  const popup = L.popup({className: "lcardpop", autoPanPaddingTopLeft: [20, 64]}).setContent(box);
  // Smaller on a phone, where it hid most of the map (Andy, 14 Dec 2026): narrower here, shorter
  // words (see phone.matches), and tighter in style.css. It also keeps clear of the Find a station
  // box at the bottom there.
  const size = () => phone.matches ? {minWidth: 244, maxWidth: 244, autoPanPaddingBottomRight: [20, 96]}
    : {minWidth: 260, maxWidth: 300, autoPanPaddingBottomRight: [20, 20]};
  let shown = -1; // which line's card is open (its number), or -1

  function upRow(ln, k, info){
    const lv = level(ln, k), top = lv >= LINE_UP_MAX;
    return `<button class="lup" data-act="${k}" ${info.sg ? "" : "disabled"}><span><b>${LINE_UPS[k].name}</b>
      <small>${LINE_UPS[k].desc()} (level ${lv} of ${LINE_UP_MAX}${lv && !phone.matches ? `, ${LINE_UPS[k].now(lv)}` : ""})</small></span>
      <span class="cost" data-cost="${k}">${top ? "Max" : game.fmt(upCost(ln, k))}</span></button>`;
  }
  function render(){
    const ln = LINES[shown], info = stats(ln), d = st().lineUp && st().lineUp[ln.id];
    const room = info.sg ? info.sg.k - 1 : 0;
    const trainRow = !info.sg ? ""
      : info.trains < room
        ? `<button class="lup" data-act="train"><span><b>+ Train</b><small>${info.trains} of ${room} trains</small></span><span class="cost" data-cost="train">${game.fmt(game.trainCost())}</span></button>`
        : `<p class="lfull">${room === 1 ? "Its one train is" : `All ${room} trains are`} running: it's full until you own more of it.</p>`;
    box.innerHTML = `<h3><i style="background:${ln.col}"></i>${game.esc(ln.name)}</h3>
      <dl>
        <dt>Earns</dt><dd data-f="rate">${earningText(ln)}</dd>
        <dt>Stations</dt><dd>${info.mine} of ${ln.stops.length}${ln.done ? ` <span class="done">&#9733; Complete, +${game.bonusText}</span>` : ""}</dd>
        <dt>Trains</dt><dd>${info.sg ? `${info.trains} of ${room}` : "None yet"}</dd>
        <dt>Length</dt><dd>${km(info.yours)} of ${km(info.length)} is yours</dd>
        <dt data-f="earnedLabel">${earnedLabel()}</dt><dd data-f="earned">${game.fmt(d ? d.earned : 0)} coins</dd>
      </dl>
      ${info.sg ? "" : `<p class="lfull">Own two stations next to each other on it to run trains and upgrade it.</p>`}
      ${trainRow}${upRow(ln, "fast", info)}${upRow(ln, "big", info)}
      <div class="paint"><span>Paint it</span>${PAINTS.map(c => `<button data-paint="${c}" style="background:${c}" title="Paint it this colour"${ln.col === c ? ' aria-pressed="true"' : ""}></button>`).join("")}
        <button class="orig" data-paint="" title="Back to its own colour">Own colour</button></div>`;
    tick();
  }
  // Once a second while it's open: the numbers that change, and which buttons you can afford
  function tick(){
    if(shown < 0) return;
    const ln = LINES[shown], d = st().lineUp && st().lineUp[ln.id], coins = st().coins;
    box.querySelector('[data-f="rate"]').textContent = earningText(ln);
    box.querySelector('[data-f="earned"]').textContent = `${game.fmt(d ? d.earned : 0)} coins`;
    box.querySelectorAll("button[data-act]").forEach(b => {
      const k = b.dataset.act;
      const cost = k === "train" ? game.trainCost() : level(ln, k) >= LINE_UP_MAX ? Infinity : upCost(ln, k);
      const el = box.querySelector(`[data-cost="${k}"]`);
      if(el && cost !== Infinity) el.textContent = game.fmt(cost);
      b.disabled = !game.seg(ln.li) || coins < cost;
    });
  }
  setInterval(tick, CARD_TICK_MS);

  box.addEventListener("click", e => {
    // Keep the click to the card: it redraws itself below, and the map would then take a click on a
    // button that's no longer there for a click on the map, and close the card
    e.stopPropagation();
    const ln = LINES[shown]; if(!ln) return;
    const p = e.target.closest("[data-paint]");
    if(p){
      const d = data(ln);
      if(p.dataset.paint) d.paint = p.dataset.paint; else delete d.paint;
      colour(ln); game.save(); game.renderSide(); render();
      return;
    }
    const b = e.target.closest("button[data-act]"); if(!b || b.disabled) return;
    const k = b.dataset.act;
    if(k === "train"){ game.buyTrain(ln.li); render(); return; }
    const cost = upCost(ln, k);
    if(level(ln, k) >= LINE_UP_MAX || st().coins < cost) return;
    st().coins -= cost; data(ln)[k]++;
    game.say(`${LINE_UPS[k].name} on the ${ln.name}: level ${level(ln, k)}, ${LINE_UPS[k].now(level(ln, k))}.`);
    game.save(); game.renderSide(); render();
  });

  // A click on (or right by) a line opens its card, unless it was next to a station
  function clickLine(li, at){
    if(game.nearStation(at, STATION_CLEAR_PX)) return;
    open(li, at);
  }
  function close(){ map.closePopup(popup); }
  // Open line li's card at a spot on the map. The game then picks the line out in the Lines
  // panel too (lineShown), and lets it go when the card closes.
  function open(li, at){
    map.closePopup(popup); // another line's card first, so its closing doesn't undo this one
    shown = li; render();
    Object.assign(popup.options, size());
    popup.setLatLng(at).openOn(map);
  }
  popup.on("add", () => game.lineShown(shown));
  popup.on("remove", () => { shown = -1; game.lineShown(-1); });

  // A click anywhere outside the card closes it, on the map or in the panel (Andy, 7 Dec 2026:
  // not just the x). Dragging the map to look around isn't a click, so that leaves it open.
  // Escape closes it too. These listen before anything else on the page (the "true"), so a click
  // on another line closes this card first and then opens that one's.
  let downAt = null;
  document.addEventListener("pointerdown", e => {
    const el = popup.getElement();
    downAt = shown >= 0 && !(el && el.contains(e.target)) ? [e.clientX, e.clientY] : null;
  }, true);
  document.addEventListener("pointerup", e => {
    if(downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < DRAG_PX) close();
    downAt = null;
  }, true);
  document.addEventListener("keydown", e => { if(e.key === "Escape" && shown >= 0) close(); });

  // Lines are only a few pixels wide, so hitting one exactly is fiddly, and on a phone a finger
  // is wider than the line. A click on the map near a line you can see opens the nearest one's
  // card. (A click right on a line opens it straight away: see nameOnHover in index.html. The map
  // only hears clicks that missed everything else, so stations and the golden train come first.)
  map.on("click", e => {
    const at = map.latLngToLayerPoint(e.latlng);
    let best = null, bestPx = NEAR_PX;
    LINES.forEach(ln => ln.segs.forEach(sg => {
      if(!sg || !sg.options.opacity) return; // track you can't see yet
      const pts = sg.getLatLngs().map(p => map.latLngToLayerPoint(p));
      for(let i = 1; i < pts.length; i++){
        const px = L.LineUtil.pointToSegmentDistance(at, pts[i-1], pts[i]);
        if(px < bestPx){ bestPx = px; best = ln; }
      }
    }));
    if(best) clickLine(best.li, e.latlng);
  });

  // Clicking a line in the Lines panel flies the map to the part of it you can see, makes it
  // flash (Andy, 5 Dec 2026) and opens its card. Both wait until the map has finished flying.
  function showLine(li){
    const ln = LINES[li], seen = ln.stops.map((s, i) => game.visible(s) ? i : -1).filter(i => i >= 0);
    if(!seen.length) return;
    const shape = game.slice(ln, ln.c[seen[0]], ln.c[seen[seen.length-1]]);
    map.flyToBounds(L.latLngBounds(shape), {...game.VIEW, duration: FLY_SECONDS});
    // On the frame after that, once the flight's last step is done: a card opened before it was moved
    // along with the map, under the switch at the top
    setTimeout(() => requestAnimationFrame(() => {
      // On its own layer under the track (see the map layers in index.html), so it glows either side
      const flash = L.polyline(shape, {color: "#f2b705", weight: 14, interactive: false, className: "flash", renderer: game.flashDraw}).addTo(map);
      setTimeout(() => map.removeLayer(flash), FLASH_MS);
      open(li, shape[Math.floor(shape.length/2)]);
    }), FLY_SECONDS*1000);
  }

  // The card's numbers after something changed elsewhere (a station or train bought)
  const refresh = () => { if(shown >= 0) render(); };
  return {speedBoost, payBoost, addEarned, counting, applyPaint, clickLine, showLine, refresh, close,
    shown: () => shown};
}
