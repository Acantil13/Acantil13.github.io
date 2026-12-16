// Line by Line: parcels (Andy, 16 Dec 2026; one of the mini games, see fun.js).
// Every PARCEL_EVERY minutes a parcel turns up at one of your stations, addressed to another of
// yours a few stops away. They keep coming while the game is closed, up to PARCEL_MAX waiting at
// once, so there's usually something to send when you look in. Tap a parcel on the map (or press
// Send on the parcels button's list) and it rides along your own track to its station, changing
// lines at junctions by itself. It pays when it gets there: a minute or two of earnings, more for a
// longer trip. Nothing is lost by leaving them: they wait as long as you like. Parcels start once
// you own PARCEL_FROM stations.
//
// Saved in st.parcels: {list: [{from, to, stops, sent}], next: when the next one turns up (ms)}.

const PARCEL_FROM = 6, PARCEL_MAX = 3, PARCEL_EVERY = 60;   // minutes between parcels
const PARCEL_STOPS = [3, 12];                               // how many stops away they go
const PARCEL_MINUTES = 1, PARCEL_MINUTES_PER_STOP = 0.1, PARCEL_MINUTES_MAX = 2; // what a delivery pays
// Rewards trimmed so the game's pace stays about the same (Andy, 16 Dec 2026; see CLAUDE.md, Mini games).
const PARCEL_SPEED_SHARE = 2;                               // twice as fast as your trains, so a trip takes seconds
const SHOW_ZOOM = 12;                                       // how close the map goes to show you a parcel

function Parcels(game, fun){
  const {map, LINES, S, adj} = game;
  const EVERY_MS = PARCEL_EVERY*60*1000;
  const data = () => game.st().parcels || (game.st().parcels = {list:[], next:0});
  const ready = () => game.owned().size >= PARCEL_FROM;
  const waiting = () => data().list.filter(p => !p.sent);
  const name = id => game.esc(S[id][0]);
  const pays = p => Math.min(PARCEL_MINUTES_MAX, PARCEL_MINUTES + PARCEL_MINUTES_PER_STOP*p.stops);

  // Which line joins two stations next to each other, and where they are along it: "a|b" -> [line, from, to]
  const legOf = {};
  LINES.forEach(ln => ln.stops.forEach((s, i) => { if(!i) return; const a = ln.stops[i-1];
    legOf[a+"|"+s] ??= [ln, ln.c[i-1], ln.c[i]]; legOf[s+"|"+a] ??= [ln, ln.c[i], ln.c[i-1]]; }));
  // Is there track you own between two stations next to each other? (Both ends yours.)
  const onTrack = (a, b) => game.owned().has(a) && game.owned().has(b) && legOf[a+"|"+b];
  // How many stops from one station to each of yours, along your own track (and how to get there)
  function reach(from){
    const steps = {[from]:0}, via = {}, queue = [from];
    for(let k = 0; k < queue.length; k++){ const s = queue[k];
      adj[s].forEach(n => { if(!(n in steps) && onTrack(s, n)){ steps[n] = steps[s]+1; via[n] = s; queue.push(n); } }); }
    return {steps, via};
  }

  // ---- New parcels
  function add(){
    const owned = [...game.owned()];
    // Busy stations send more parcels
    const weight = s => 1 + Math.sqrt(S[s][3]);
    let r = Math.random()*owned.reduce((sum, s) => sum + weight(s), 0);
    const from = owned.find(s => (r -= weight(s)) < 0) || owned[0];
    const {steps} = reach(from), far = Object.keys(steps).filter(s => steps[s] >= PARCEL_STOPS[0] && steps[s] <= PARCEL_STOPS[1]);
    const pool = far.length ? far : Object.keys(steps).filter(s => steps[s] >= 1); // a small network: anywhere
    if(!pool.length) return;
    const to = pool[Math.floor(Math.random()*pool.length)];
    data().list.push({from, to, stops:steps[to], sent:false});
  }
  // Called once a second: any parcels due since last time (while the game was closed too)
  let loaded = false;
  function check(){
    if(!ready()) return;
    const d = data(), now = Date.now();
    if(!loaded){ loaded = true;
      // A parcel for a station that's no longer on the map (it was rebuilt), or that has no track of
      // yours to it, is dropped: it could never be sent, and it would take one of the PARCEL_MAX places
      d.list = d.list.filter(p => S[p.from] && S[p.to] && game.owned().has(p.from) && game.owned().has(p.to) && (p.to in reach(p.from).steps));
      d.list.filter(p => p.sent).forEach(p => deliver(p, true)); } // on their way when the game was closed: got there meanwhile
    if(!d.next) d.next = now; // the very first one comes at once, so you find out about parcels
    if(now < d.next) { drawAll(); return; }
    const due = Math.floor((now - d.next)/EVERY_MS) + 1;
    for(let k = 0; k < due && waiting().length < PARCEL_MAX; k++) add();
    d.next += due*EVERY_MS;
    const fresh = waiting().length;
    drawAll(); game.save();
    if(fresh) fun.refresh();
  }

  // ---- On the map: a little box at each waiting parcel's station, and the ones on their way
  const marks = new Map(); // parcel -> its marker
  const boxIcon = (label, nth = 0) => L.divIcon({className:"parcel", html:`<svg viewBox="0 0 20 18" width="20" height="18" aria-hidden="true">`
    + `<rect x="1.5" y="4" width="17" height="12.5" rx="1.5" fill="#c08a4a" stroke="#fff" stroke-width="1.5"/>`
    + `<path d="M1.5 8h17M10 4v12.5" stroke="#7a5426" stroke-width="1.6"/></svg>${label ? `<span>${label}</span>` : ""}`,
    iconSize:[20, 18], iconAnchor:[10 - 14*nth, 22]}); // nth: a few at one station sit side by side
  function drawAll(){
    data().list.forEach(p => {
      if(p.sent || marks.has(p)) return;
      const same = data().list.filter(q => !q.sent && q.from === p.from), nth = same.indexOf(p);
      const m = L.marker([S[p.from][1], S[p.from][2]], {icon:boxIcon("", nth), zIndexOffset:800, keyboard:true,
        title:`A parcel for ${S[p.to][0]}, ${p.stops} stops away. Tap to send it.`}).addTo(map);
      m.on("click", () => send(p));
      marks.set(p, m);
    });
  }
  function unmark(p){ const m = marks.get(p); if(m){ map.removeLayer(m); marks.delete(p); } }

  // ---- Sending one: it rides along your track, stop to stop
  const riding = []; // {p, legs: [[line, from, to]], leg, at, m}
  function send(p){
    if(p.sent) return;
    const {steps, via} = reach(p.from);
    if(!(p.to in steps)){ // can't happen (you never lose stations, and check() drops these), but just in case: let it go
      data().list = data().list.filter(q => q !== p); unmark(p); fun.refresh(); return; }
    const route = [p.to]; while(route[0] !== p.from) route.unshift(via[route[0]]);
    const legs = route.slice(1).map((s, k) => legOf[route[k]+"|"+s]);
    p.sent = true; unmark(p);
    const m = L.marker([S[p.from][1], S[p.from][2]], {icon:boxIcon(name(p.to)), zIndexOffset:850, interactive:false}).addTo(map);
    riding.push({p, legs, leg:0, at:legs[0][1], m});
    game.say(`A parcel is on its way from ${S[p.from][0]} to ${S[p.to][0]}, ${p.stops} stops along your track.`);
    game.save(); fun.refresh();
    if(fun.shown() === "parcels") open(); // the list on the card is out of date
  }
  // Called every frame with the seconds since the last one
  function move(dt){
    for(let k = riding.length-1; k >= 0; k--){
      const r = riding[k];
      let go = game.speed()*PARCEL_SPEED_SHARE*dt;
      while(go > 0 && r.leg < r.legs.length){
        const [ln, from, to] = r.legs[r.leg], dir = Math.sign(to - from), left = Math.abs(to - r.at);
        if(go < left){ r.at += dir*go; go = 0; }
        else { go -= left; r.leg++; r.at = r.leg < r.legs.length ? r.legs[r.leg][1] : to; }
      }
      if(r.leg >= r.legs.length){ map.removeLayer(r.m); riding.splice(k, 1); deliver(r.p, false); continue; }
      r.m.setLatLng(game.posAt(r.legs[r.leg][0], r.at));
    }
  }
  // It's there: pay, and a "+coins" over the station
  function deliver(p, whileAway){
    const d = data(); d.list = d.list.filter(q => q !== p);
    const coins = fun.pay(pays(p));
    if(!whileAway){ // (while away: just the coins, so the welcome back message stays)
      game.say(`Parcel delivered to ${S[p.to][0]}! That's ${game.fmt(coins)} coins.`);
      const pop = L.marker([S[p.to][1], S[p.to][2]], {interactive:false, icon:L.divIcon({className:"pop parcelpop", html:"+"+game.fmt(coins), iconSize:[80, 16], iconAnchor:[40, 30]})}).addTo(map);
      setTimeout(() => map.removeLayer(pop), 1600);
    }
    fun.refresh();
    if(fun.shown() === "parcels") open();
  }

  // ---- The parcels button's card: what's waiting, and what's on its way
  function open(){
    if(!ready()){
      fun.show("parcels", `<h3>Parcels</h3><p>Parcels start turning up at your stations once you own ${PARCEL_FROM} (you have ${game.owned().size}). `
        + `Send them along your track for coins.</p>${fun.closeButton()}`);
      return;
    }
    const wait = waiting(), going = data().list.filter(p => p.sent);
    const mins = Math.max(1, Math.ceil((data().next - Date.now())/60000));
    const est = p => game.fmt(Math.max(1, Math.ceil(game.incomeRate()*pays(p)*60)));
    fun.show("parcels", `<h3>Parcels</h3>`
      + (wait.length ? `<ul class="plist">${wait.map(p => `<li><button class="pshow" data-show="${data().list.indexOf(p)}" title="Show it on the map"><b>${name(p.from)} to ${name(p.to)}</b><small>${p.stops} stops, pays about ${est(p)}</small></button>`
          + `<button data-send="${data().list.indexOf(p)}">Send</button></li>`).join("")}</ul>`
        : `<p>No parcels waiting just now.</p>`)
      + (going.length ? `<p>${going.length} on ${going.length > 1 ? "their" : "its"} way.</p>` : "")
      + `<p>${wait.length >= PARCEL_MAX ? `That's the most that can wait at once (${PARCEL_MAX}): send some to make room.`
          : `The next one turns up in about ${mins} minute${mins > 1 ? "s" : ""}, even with the game closed.`}</p>`
      + `<div class="cardbtns">${wait.length > 1 ? `<button data-sendall>Send them all</button>` : ""}${fun.closeButton()}</div>`);
    fun.card.querySelectorAll("[data-send]").forEach(b => b.addEventListener("click", () => send(data().list[+b.dataset.send])));
    fun.card.querySelectorAll("[data-show]").forEach(b => b.addEventListener("click", () => { const p = data().list[+b.dataset.show];
      map.flyTo([S[p.from][1], S[p.from][2]], Math.max(map.getZoom(), SHOW_ZOOM), {duration:.8}); fun.close(); }));
    const all = fun.card.querySelector("[data-sendall]");
    if(all) all.addEventListener("click", () => waiting().forEach(send));
  }

  // A reset: clear the map (the new game has no parcels)
  function end(){
    marks.forEach(m => map.removeLayer(m)); marks.clear();
    riding.forEach(r => map.removeLayer(r.m)); riding.length = 0;
    loaded = false;
  }
  const badge = () => ready() && waiting().length ? String(waiting().length) : null;
  const title = () => !ready() ? `Parcels: start at ${PARCEL_FROM} stations` : `Parcels: ${waiting().length} waiting`;
  return {move, check, end, open, badge, title};
}
