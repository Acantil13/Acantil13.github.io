// Line by Line: the mini games (Andy, 16 Dec 2026). Three of them, each for a different kind of visit:
//   the trainspotter's notebook (spotter.js)  special trains turn up on your lines while you watch;
//                                             tap one to spot it and it goes in your notebook
//   Next Stop (nextstop.js)                   a five-question puzzle about your own lines, once a day
//   Parcels (parcels.js)                      parcels pile up at your stations, even while the game
//                                             is closed; send them along your track for coins
// This file holds what they share: the three round buttons down the left of the map that open
// them, the card they show things on, and paying out "minutes of earnings" (like the golden train,
// so a reward grows with your network and the game's pace hardly changes).
//
// index.html calls Fun(game) once, handing over what the games need (see there), then fun.move(dt)
// every frame, fun.end() on a reset, and fun.boost() in what each stop pays (full notebook pages).

const FUN_FROM = 2; // the buttons show once the game has started (two stations)

function Fun(game){
  const {map, $} = game;

  // ---- Paying out: minutes of what your trains earn now, at least 1 coin. Says how many coins.
  function pay(minutes){
    const coins = Math.max(1, Math.ceil(game.incomeRate()*minutes*60)), st = game.st();
    st.coins += coins; st.earned += coins;
    game.save(); game.renderSide();
    return coins;
  }

  // ---- The card in the middle of the map (built like the "While you were away" one: .away in style.css)
  const card = document.createElement("div");
  card.className = "away funcard";
  card.setAttribute("role", "dialog");
  card.hidden = true;
  $("map").parentElement.appendChild(card);
  let shown = null; // which game the card belongs to now
  // html goes into the card as it is, so anything from the map in it must go through game.esc first
  function show(who, html){
    card.innerHTML = html; card.hidden = false; shown = who;
    card.scrollTop = 0;
    const first = card.querySelector("button:not(:disabled)"); if(first) first.focus({preventScroll:true}); // a long card starts at its top
  }
  function close(){ card.hidden = true; shown = null; refresh(); }
  card.addEventListener("click", e => { if(e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", e => { if(e.key === "Escape" && !card.hidden) close(); });
  const closeButton = (label = "Back to it") => `<button data-close>${label}</button>`;

  // ---- The buttons down the left of the map, under the zoom buttons
  const ICONS = {
    // a train ticket with a dashed tear line
    quiz: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M15 7v10" stroke="currentColor" stroke-width="2" stroke-dasharray="2 2"/></svg>`,
    // a parcel tied with string
    parcels: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 11h18M12 7v13M8 7l4-3 4 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
    // a notebook with a ring binding
    notebook: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 7h4M3 12h4M3 17h4M10 8h6M10 12h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
  };
  const bar = document.createElement("div");
  bar.className = "funbar leaflet-control";
  const games = {}; // filled in below: each game's open(), badge() and title
  const order = ["quiz", "parcels", "notebook"];
  bar.innerHTML = order.map(k => `<button class="funbtn" data-game="${k}">${ICONS[k]}<span class="badge" hidden></span></button>`).join("");
  const zoomBox = map.getContainer().querySelector(".leaflet-top.leaflet-left");
  zoomBox.appendChild(bar);
  L.DomEvent.disableClickPropagation(bar); L.DomEvent.disableScrollPropagation(bar);
  bar.addEventListener("click", e => {
    const b = e.target.closest(".funbtn"); if(!b) return;
    const k = b.dataset.game;
    if(shown === k) close(); else games[k].open(); // a second press closes it again
  });

  // Each button's little badge: a number, a dot ("") or nothing (null)
  function refresh(){
    const started = game.owned().size >= FUN_FROM;
    bar.hidden = !started;
    if(!started) return;
    order.forEach(k => {
      const b = bar.querySelector(`[data-game="${k}"]`), badge = b.querySelector(".badge"), text = games[k].badge();
      badge.hidden = text === null; badge.textContent = text || "";
      badge.classList.toggle("dot", text === "");
      b.title = games[k].title(); b.setAttribute("aria-label", b.title);
    });
  }

  const fun = {pay, show, close, closeButton, refresh, shown:() => shown, card};
  games.notebook = Spotter(game, fun);
  games.quiz = NextStop(game, fun);
  games.parcels = Parcels(game, fun);

  const REFRESH_EVERY = 1; // seconds between badge updates
  let tick = 0;
  // A mistake in a mini game must never stop the game itself (this runs inside its every-frame loop),
  // so one is written to the browser's console instead, once
  let failed = false;
  function move(dt){
    try {
      games.notebook.move(dt); games.parcels.move(dt);
      tick -= dt; if(tick <= 0){ tick = REFRESH_EVERY; games.parcels.check(); refresh(); }
    } catch(err){ if(!failed){ failed = true; console.error("Line by Line mini games:", err); } }
  }
  // A reset: take everything off the map (the new game's save has none of it)
  function end(){ games.notebook.end(); games.parcels.end(); close(); }
  refresh();
  return {move, end, boost:() => games.notebook.boost()};
}
