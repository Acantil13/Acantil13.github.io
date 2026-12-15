// Line by Line: the "Buy along the line" upgrade (Andy, 8 Dec 2026: buying one station at a time
// gets slow on a big map). With it, buying a station next to yours carries on down the line, away
// from your stations, buying the ones after it too: up to 2 at level 1, then 4, 6, 8 and 10 (Andy's
// pick), as far as your coins go. Stations bought together are 2% cheaper a level (up to 10% off).
// Europe brought 3 more levels (Andy's pick, 11 Dec 2026): 12, 14 and 16 a click, up to 16% off.
// The run stops at the end of the line, at a station you already own, and before a junction where
// the track splits: that's where you choose which way to go next. It also stops before a station on
// a line you haven't found yet, so finding a line stays your own click. Where two lines share the
// same track for a while (every station on both, the track not splitting), the run carries on
// along them (Andy, 15 Dec 2026). Those stations still cost junction prices.
// A line that skips a station on the shared stretch (an express, say) makes the track look split
// there (three or more neighbouring stations), so the run stops at it.
// It's priced so its first 5 levels come in over the whole of Great Britain (about 100 to 1,700
// stations in tools/simulate.py); levels 6 to 8 have prices of their own (7.5M, 13.5M and 24.3M, see UPS
// in index.html), since stations past Great Britain cost less, so they spread over Europe.
// Once you have a level, a picker on the left of the map chooses how many a click buys, from 1 up
// to the level's limit (Andy, 8 Dec 2026: so it's optional). Mouse wheel, its arrows or the arrow
// keys. Saved in st.bulkPick; empty means "as many as the upgrade allows", so it follows a new level.
//
// index.html calls BulkBuy(game) once; clickStation then asks it for the run to buy (bulk.run), and
// renderSide shows or updates the picker (bulk.refresh).

const BULK_PER_LEVEL = 2;  // stations a click: 2 x level (just the one at level 0)
const BULK_STEP = 0.02;    // 2% off a level, on every station in a run of two or more

function BulkBuy(game){
  const {LINES, linesOf, adj, $} = game;
  const limit = () => Math.max(1, BULK_PER_LEVEL*game.level());
  const chosen = () => Math.min(limit(), game.pick() || limit()); // how many a click buys now
  const discount = n => n > 1 ? BULK_STEP*game.level() : 0; // a run of n stations

  // The stations after id along line li, heading away from your stations, up to how many you picked
  function onwards(id, li){
    const ln = LINES[li], k = ln.stops.indexOf(id), owned = game.owned();
    const dir = owned.has(ln.stops[k-1]) ? 1 : owned.has(ln.stops[k+1]) ? -1 : 0;
    const out = [id];
    if(!dir) return out;
    const found = l => LINES[l].stops.some(s => owned.has(s));
    const stopBefore = s => adj[s].size > 2 || !linesOf[s].every(found); // the track splits, or a new line
    for(let j = k+dir; out.length < chosen() && j >= 0 && j < ln.stops.length; j += dir){
      const s = ln.stops[j];
      if(owned.has(s) || out.includes(s) || stopBefore(s) || !game.open(s)) break; // yours, a loop, a junction, or over a border (nations.js)
      out.push(s);
    }
    return out;
  }

  // What one click on station id buys: {stops, cost, off, li}. stops starts with id and is as long
  // as you've picked (the picker) and your coins go (just [id] if you can't afford two), cost is the total
  // after the discount (off), li the line it went along. Each station is priced as it would be
  // bought one at a time (the price grows with every station you own).
  function run(id){
    const owned = game.owned();
    // the line with the longest run, of the ones that bring id next to one of yours
    // (your first two stations are bought one at a time)
    let best = [id], li = -1;
    if(chosen() > 1 && owned.size >= 2) linesOf[id].forEach(l => { const r = onwards(id, l); if(r.length > best.length){ best = r; li = l; } });
    const each = best.map((s, i) => game.stationCost(s, owned.size + i));
    // the longest start of the run you can pay for
    let n = best.length;
    const total = m => Math.ceil(each.slice(0, m).reduce((a, b) => a + b, 0)*(1 - discount(m)));
    while(n > 1 && total(n) > game.coins()) n--;
    return {stops: best.slice(0, n), cost: total(n), off: discount(n), li};
  }

  // ---- The picker: how many stations a click buys
  const box = document.createElement("div");
  box.className = "bulkpick";
  box.hidden = true;
  box.tabIndex = 0;
  box.title = "How many stations a click buys (Buy along the line). Scroll to change.";
  box.setAttribute("role", "spinbutton");
  box.setAttribute("aria-label", "Stations bought a click");
  box.innerHTML = `<button data-d="1" tabindex="-1" aria-label="One more">&#9650;</button><b></b><small>a click</small>`
    + `<button data-d="-1" tabindex="-1" aria-label="One fewer">&#9660;</button>`;
  $("map").parentElement.appendChild(box);
  const [more, fewer] = box.querySelectorAll("button");

  // Pick n stations a click (kept between 1 and the limit). The top one is saved as "the most", so
  // it goes up by itself with the next level.
  function set(n){
    n = Math.max(1, Math.min(limit(), n));
    game.setPick(n === limit() ? null : n);
    refresh();
  }
  box.addEventListener("click", e => { const b = e.target.closest("button"); if(b) set(chosen() + +b.dataset.d); });
  // The mouse wheel: one step per notch (about 100 px of scrolling), counted by distance, so a
  // touchpad's many small scrolls or one big fast scroll move it the right amount too
  const NOTCH_PX = 100, LINE_PX = 33; // some browsers count scrolling in lines, not pixels
  let scrolled = 0, lastWheel = 0;
  box.addEventListener("wheel", e => {
    e.preventDefault();
    if(e.timeStamp - lastWheel > 300) scrolled = 0; // a fresh scroll starts from nothing
    lastWheel = e.timeStamp;
    scrolled += e.deltaY*(e.deltaMode === 1 ? LINE_PX : 1);
    const steps = Math.round(scrolled/NOTCH_PX);
    if(steps){ scrolled -= steps*NOTCH_PX; set(chosen() - steps); } // scrolling up adds
  }, {passive:false});
  box.addEventListener("keydown", e => {
    const d = {ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1}[e.key];
    if(d){ e.preventDefault(); set(chosen() + d); }
  });

  // Show the picker once you have a level, with the number as it is now
  function refresh(){
    box.hidden = game.level() < 1;
    if(box.hidden) return;
    const n = chosen();
    box.querySelector("b").textContent = n;
    box.setAttribute("aria-valuenow", n);
    box.setAttribute("aria-valuemin", 1);
    box.setAttribute("aria-valuemax", limit());
    more.disabled = n >= limit();
    fewer.disabled = n <= 1;
  }

  return {run, refresh};
}
