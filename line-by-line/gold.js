// Line by Line: the golden train (Andy, 5 Dec 2026). Moved out of index.html when that grew past
// 800 lines (7 Dec 2026).
// Every 15 to 25 minutes of play, a golden train turns up on one of your lines. It's slow, so it's
// easy to click, and it runs on its own: it doesn't earn at stations or get in other trains' way.
// Click it for GOLD_MINUTES minutes of your earnings; it leaves after GOLD_STAY seconds. The timer
// only runs while the game is open. Add ?goldsoon to the address to get one after a few seconds,
// for testing.
//
// index.html calls GoldenTrain(game) once, handing over what it needs from the game (see there),
// then move(dt) every frame and end() on a reset.

const GOLD_EVERY = [15*60, 25*60], GOLD_STAY = 45, GOLD_SPEED_SHARE = 1/4, GOLD_MINUTES = 10;

function GoldenTrain(game){
  const {map} = game;
  const between = ([lo, hi]) => lo + Math.random()*(hi-lo);
  let gold = null, goldIn = new URLSearchParams(location.search).has("goldsoon") ? 5 : between(GOLD_EVERY);

  function start(){
    // Pick one of your stretches with a train on it, one on screen if there is one
    const trains = game.trains(), view = map.getBounds();
    const seen = trains.filter(t => view.contains(game.posAt(t.ln, (t.a+t.b)/2)));
    const pool = seen.length ? seen : trains, t = pool[Math.floor(Math.random()*pool.length)];
    const icon = L.divIcon({className: "gold", iconSize: [22, 22]});
    gold = {ln: t.ln, a: t.a, b: t.b, p: t.a, dir: 1, left: GOLD_STAY,
      m: L.marker(game.posAt(t.ln, t.a), {icon, title: "Golden train! Click it", zIndexOffset: 1000}).addTo(map)};
    gold.m.on("click", caught);
    game.say(`A golden train is running on the ${t.ln.name}! Click it before it leaves.` +
      (seen.length ? "" : " It's off the edge of the map: click the line in the Lines panel to find it."));
  }
  function caught(){
    if(!gold) return;
    const coins = Math.max(1, Math.ceil(game.incomeRate()*GOLD_MINUTES*60)), st = game.st();
    st.coins += coins; st.earned += coins;
    game.say(`Golden train! That's ${game.fmt(coins)} coins, ${GOLD_MINUTES} minutes of earnings in one go.`);
    end(); game.save(); game.renderSide();
  }
  function end(){
    if(gold) map.removeLayer(gold.m);
    gold = null; goldIn = between(GOLD_EVERY);
  }
  // Called every frame with the seconds since the last one
  function move(dt){
    if(!gold){ goldIn -= dt; if(goldIn <= 0){ if(game.trains().length) start(); else goldIn = between(GOLD_EVERY); } return; }
    gold.left -= dt;
    if(gold.left <= 0){ end(); return; }
    gold.p += gold.dir*game.SPEED*GOLD_SPEED_SHARE*dt; // runs up and down its stretch, like the others
    if(gold.p >= gold.b){ gold.p = gold.b; gold.dir = -1; }
    if(gold.p <= gold.a){ gold.p = gold.a; gold.dir = 1; }
    gold.m.setLatLng(game.posAt(gold.ln, gold.p));
  }
  return {move, end};
}
