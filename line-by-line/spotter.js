// Line by Line: the trainspotter's notebook (Andy, 16 Dec 2026; one of the mini games, see fun.js).
// Every 10 to 20 minutes of play (SPOT_EVERY) a special train runs along one of your stretches for
// SPOT_STAY seconds: a steam special, a sleeper, a snowplough... Tap it to spot it. It pays some of
// your earnings (more for rarer ones) and goes in your notebook. Some only run at night or at
// one time of year, so it's worth looking in at different times. Fill a whole page of the notebook
// and every stop pays PAGE_BONUS more, for good. The notebook button on the map shows what you've
// spotted, and a hint for the rest. ?spotsoon on the address brings one after 5 seconds, for testing.
//
// Saved in st.spot: how many times you've spotted each kind ({steam: 2, ...}).

const SPOT_EVERY = [10*60, 20*60], SPOT_STAY = 40, SPOT_SPEED_SHARE = 1/3, PAGE_BONUS = 0.01;
// Rewards trimmed so the game's pace stays about the same (Andy, 16 Dec 2026; see CLAUDE.md, Mini games).
// How likely each is to turn up (weight) and what spotting one pays, in minutes of earnings.
// One you haven't spotted yet is UNSEEN_PULL times as likely, so the notebook keeps filling up.
const RARITY = {
  common:   {weight:10, minutes:0.5, word:"Common"},
  uncommon: {weight:4,  minutes:1, word:"Uncommon"},
  rare:     {weight:1,  minutes:2, word:"Rare"}
};
const UNSEEN_PULL = 2;
// Times of day and year (months count from 0, so 11 is December)
const NIGHT_FROM = 21, NIGHT_TO = 7;
const atNight = d => d.getHours() >= NIGHT_FROM || d.getHours() < NIGHT_TO;
const inMonths = (...months) => d => months.includes(d.getMonth());
const nearHalloween = d => (d.getMonth() === 9 && d.getDate() >= 24) || (d.getMonth() === 10 && d.getDate() <= 2);
const NIGHT_HINT = "Only runs at night (9 pm to 7 am)";
// The notebook, page by page. shape: how it's drawn (see trainPicture). when: only then, if given.
const SPOTS = [
  {id:"freight", page:"Everyday workers", name:"Freight train", rarity:"common", shape:"loco", body:"#6b4a2f", trim:"#e0b04a",
    fact:"A long line of wagons carrying stone, steel or containers, often while the passenger trains are fewer."},
  {id:"engineering", page:"Everyday workers", name:"Engineering train", rarity:"common", shape:"loco", body:"#f2a900", trim:"#2b2b2b",
    fact:"Brings ballast, sleepers and new rails for the weekend's track work."},
  {id:"light", page:"Everyday workers", name:"Light engine", rarity:"common", shape:"engine", body:"#3d5a80", trim:"#e0e6ee",
    fact:"A locomotive out on its own with nothing to pull, on its way to its next job."},
  {id:"empty", page:"Everyday workers", name:"Empty stock", rarity:"common", shape:"unit", body:"#9aa3ad", trim:"#ffffff",
    fact:"A passenger train with no passengers, off to the depot for a wash. Railway people call it ECS."},

  {id:"steam", page:"Specials", name:"Steam special", rarity:"uncommon", shape:"steam", body:"#1f2a24", trim:"#c8a24a",
    fact:"An old steam engine out for the day. People line the bridges to watch it go by."},
  {id:"railtour", page:"Specials", name:"Railtour", rarity:"uncommon", shape:"loco", body:"#2e7d4f", trim:"#f5e6b8",
    fact:"A charter train full of rail fans, often taking lines that hardly ever see passengers."},
  {id:"heritage", page:"Specials", name:"Heritage diesel", rarity:"uncommon", shape:"loco", body:"#1d5c8c", trim:"#f2d024",
    fact:"A classic diesel from the 1960s, kept running by volunteers."},
  {id:"royal", page:"Specials", name:"Royal train", rarity:"rare", shape:"loco", body:"#6d1a36", trim:"#d4af37",
    fact:"A claret train kept for state visits. It only runs a few times a year."},

  {id:"measure", page:"Looking after the track", name:"Measurement train", rarity:"uncommon", shape:"unit", body:"#f5d000", trim:"#1b1b1b",
    fact:"A bright yellow train that checks the track as it races along. Some call it the flying banana."},
  {id:"leaves", page:"Looking after the track", name:"Leaf-busting train", rarity:"uncommon", shape:"loco", body:"#b5541c", trim:"#f2c14e",
    when:inMonths(8, 9, 10), hint:"Only runs in autumn (September to November)",
    fact:"Squashed leaves make the rails as slippery as ice. This train blasts them off with jets of water."},
  {id:"snow", page:"Looking after the track", name:"Snowplough", rarity:"uncommon", shape:"plough", body:"#c0392b", trim:"#ffffff",
    when:inMonths(11, 0, 1), hint:"Only runs in winter (December to February)",
    fact:"Pushes a big wedge through the drifts so the morning trains can get through."},
  {id:"rescue", page:"Looking after the track", name:"Breakdown crane", rarity:"rare", shape:"crane", body:"#e8702a", trim:"#2b2b2b",
    fact:"A crane and its crew, on their way to put a stuck train back on the rails."},

  {id:"sleeper", page:"After dark and holidays", name:"Sleeper train", rarity:"uncommon", shape:"loco", body:"#1f2f5c", trim:"#d9c27a",
    when:atNight, hint:NIGHT_HINT, fact:"Beds instead of seats. Fall asleep in one city and wake up in another."},
  {id:"mail", page:"After dark and holidays", name:"Mail train", rarity:"uncommon", shape:"unit", body:"#c8102e", trim:"#ffd100",
    when:atNight, hint:NIGHT_HINT, fact:"Carries the post through the night, so the letters are there by morning."},
  {id:"santa", page:"After dark and holidays", name:"Santa special", rarity:"uncommon", shape:"steam", body:"#b3001b", trim:"#ffffff",
    when:inMonths(11), hint:"Only runs in December", fact:"A festive train with a very busy guest on board."},
  {id:"ghost", page:"After dark and holidays", name:"Ghost train", rarity:"rare", shape:"steam", body:"#d8e3e8", trim:"#7d8b93", ghost:true,
    when:nearHalloween, hint:"Only runs around Halloween", fact:"Nobody is quite sure who drives it."}
];
const PAGES = [...new Set(SPOTS.map(s => s.page))];

// A little side-on picture of a train, w pixels wide. Its colours are the notebook entry's own.
// unseen: a grey shadow, for one you haven't spotted yet.
function trainPicture(s, w, unseen){
  const body = unseen ? "#8890a0" : s.body, trim = unseen ? "#8890a0" : s.trim, op = s.ghost && !unseen ? .7 : 1;
  const wheels = xs => xs.map(x => `<circle cx="${x}" cy="15" r="2.2" fill="#222" stroke="#fff" stroke-width=".8"/>`).join("");
  const windows = xs => xs.map(x => `<rect x="${x}" y="6" width="3.5" height="3" rx=".6" fill="${trim}"/>`).join("");
  const parts = {
    loco:   `<path d="M3 13V6.5Q3 4 6 4h22q3 0 4 3.5V13z" fill="${body}"/>${windows([6, 25])}<rect x="3" y="10.5" width="29" height="1.3" fill="${trim}"/>${wheels([8, 13, 22, 27])}`,
    engine: `<path d="M8 13V6.5Q8 4 11 4h14q3 0 4 3.5V13z" fill="${body}"/>${windows([11, 22])}<rect x="8" y="10.5" width="21" height="1.3" fill="${trim}"/>${wheels([12, 25])}`,
    unit:   `<path d="M2 13V5q0-1.5 1.5-1.5h25Q32 3.5 33 8v5z" fill="${body}"/>${windows([5, 10, 15, 20, 25])}${wheels([7, 12, 23, 28])}`,
    steam:  `<rect x="4" y="6" width="19" height="7" rx="3" fill="${body}"/><rect x="21" y="3" width="10" height="10" rx="1" fill="${body}"/>`
          + `<rect x="7" y="2" width="3" height="4" fill="${body}"/><rect x="23" y="5" width="5" height="3" rx=".6" fill="${trim}"/>`
          + `<rect x="4" y="10.5" width="27" height="1.3" fill="${trim}"/>${wheels([9, 15, 21, 27])}`
          + (unseen ? "" : `<g class="puff"><circle cx="8.5" cy="0.5" r="1.8" fill="#fff" opacity=".85"/><circle cx="5" cy="-1" r="1.4" fill="#fff" opacity=".6"/></g>`),
    plough: `<path d="M8 13V6.5Q8 4 11 4h16q3 0 4 3.5V13z" fill="${body}"/>${windows([11, 24])}<path d="M8 4 1 14h7z" fill="${trim}" stroke="${body}" stroke-width="1"/>${wheels([13, 27])}`,
    crane:  `<path d="M3 13V8h28v5z" fill="${body}"/><path d="M8 8l14-6 2 1-13 5z" fill="${trim}"/><path d="M23 3v4" stroke="${trim}" stroke-width="1"/>${wheels([7, 12, 22, 27])}`
  };
  return `<svg viewBox="0 -3 35 21" width="${w}" height="${Math.round(w*21/35)}" aria-hidden="true" style="opacity:${op};overflow:visible">${parts[s.shape]}</svg>`;
}

function Spotter(game, fun){
  const {map} = game;
  const between = ([lo, hi]) => lo + Math.random()*(hi-lo);
  let spot = null, spotIn = new URLSearchParams(location.search).has("spotsoon") ? 5 : between(SPOT_EVERY);
  const seen = () => game.st().spot || (game.st().spot = {});
  const pageDone = page => SPOTS.every(s => s.page !== page || seen()[s.id]);

  // Every stop pays this much more for the full pages. Looked up at every stop, so it's worked out
  // again only when the notebook changes (or the save is a different one, after a reset).
  let boostFor = null, boostValue = 1;
  function boost(){
    const st = game.st();
    if(boostFor !== st){ boostFor = st; boostValue = 1 + PAGE_BONUS*PAGES.filter(pageDone).length; }
    return boostValue;
  }

  // Which one turns up: any that can run right now, rarer ones less often
  function pick(){
    const now = new Date(), can = SPOTS.filter(s => !s.when || s.when(now));
    const weight = s => RARITY[s.rarity].weight*(seen()[s.id] ? 1 : UNSEEN_PULL);
    let r = Math.random()*can.reduce((sum, s) => sum + weight(s), 0);
    return can.find(s => (r -= weight(s)) < 0) || can[0];
  }

  function start(){
    // One of your stretches with a train on it, one on screen if there is one (like the golden train)
    const trains = game.trains(), view = map.getBounds();
    const onScreen = trains.filter(t => view.contains(game.posAt(t.ln, (t.a+t.b)/2)));
    const pool = onScreen.length ? onScreen : trains, t = pool[Math.floor(Math.random()*pool.length)];
    const s = pick(), known = seen()[s.id];
    const icon = L.divIcon({className:"spot", html:trainPicture(s, 34), iconSize:[34, 21], iconAnchor:[17, 12]});
    const title = known ? `${s.name}: tap to spot it` : "A train you haven't seen before: tap to spot it";
    spot = {s, ln:t.ln, a:t.a, b:t.b, p:t.a + Math.random()*(t.b - t.a), dir:1, left:SPOT_STAY,
      m:L.marker(game.posAt(t.ln, t.a), {icon, title, keyboard:true, zIndexOffset:900}).addTo(map)};
    spot.m.on("click", spotted);
    const where = onScreen.length ? "" : " It's off the edge of the map: click the line in the Lines panel to find it.";
    game.say(known ? `A ${s.name.toLowerCase()} is running on the ${t.ln.name}! Tap it to spot it.${where}`
                   : `Something unusual is running on the ${t.ln.name}. Tap it to find out what it is.${where}`);
  }

  function spotted(){
    if(!spot) return;
    const s = spot.s, first = !seen()[s.id], pagesBefore = PAGES.filter(pageDone).length;
    seen()[s.id] = (seen()[s.id] || 0) + 1;
    boostFor = null; // the notebook changed
    end();
    const coins = fun.pay(RARITY[s.rarity].minutes);
    const full = PAGES.filter(pageDone).length > pagesBefore;
    game.say(`Spotted: ${s.name}! That's ${game.fmt(coins)} coins.` + (first ? " It's new in your notebook." : ` You've seen ${seen()[s.id]} now.`));
    if(!first) return;
    // Something new: a card, so it's a moment
    const onPage = SPOTS.filter(x => x.page === s.page), got = onPage.filter(x => seen()[x.id]).length;
    fun.show("notebook", `<h3>New in your notebook!</h3><div class="spotpic">${trainPicture(s, 120)}</div>`
      + `<p class="mname">${s.name}</p><p class="rar ${s.rarity}">${RARITY[s.rarity].word}</p><p>${s.fact}</p>`
      + `<p class="awayCoins"><span class="dot"></span><b>${game.fmt(coins)}</b> coins</p>`
      + (full ? `<p class="pagefull">Page complete: ${s.page}! Every stop now pays ${pct(PAGE_BONUS)} more, for good.</p>`
              : `<p>${s.page}: ${got} of ${onPage.length} spotted.</p>`)
      + `<div class="cardbtns"><button data-open-notebook>See the notebook</button>${fun.closeButton()}</div>`);
    fun.card.querySelector("[data-open-notebook]").addEventListener("click", open);
  }

  function end(){
    if(spot) map.removeLayer(spot.m);
    spot = null; spotIn = between(SPOT_EVERY);
  }
  // Called every frame with the seconds since the last one
  function move(dt){
    if(!spot){ spotIn -= dt; if(spotIn <= 0){ if(game.trains().length) start(); else spotIn = between(SPOT_EVERY); } return; }
    spot.left -= dt;
    if(spot.left <= 0){ end(); return; }
    spot.p += spot.dir*game.speed()*SPOT_SPEED_SHARE*dt; // up and down its stretch, slowly, so it's easy to tap
    if(spot.p >= spot.b){ spot.p = spot.b; spot.dir = -1; }
    if(spot.p <= spot.a){ spot.p = spot.a; spot.dir = 1; }
    spot.m.setLatLng(game.posAt(spot.ln, spot.p));
  }

  // The notebook: every page, what you've spotted and a hint for the rest
  function open(){
    const s = seen(), total = SPOTS.filter(x => s[x.id]).length, full = PAGES.filter(pageDone).length;
    const entry = x => s[x.id]
      ? `<li title="${x.fact}">${trainPicture(x, 52)}<b>${x.name}</b><small>Seen ${s[x.id]} time${s[x.id] > 1 ? "s" : ""}</small></li>`
      : `<li class="unseen">${trainPicture(x, 52, true)}<b>???</b><small>${x.hint || RARITY[x.rarity].word}</small></li>`;
    fun.show("notebook", `<h3>Trainspotter's notebook</h3>`
      + `<p>${total} of ${SPOTS.length} spotted. Special trains turn up on your lines now and then: tap one to spot it. `
      + `Fill a page and every stop pays ${pct(PAGE_BONUS)} more${full ? ` (you have +${pct(PAGE_BONUS*full)})` : ""}.</p>`
      + PAGES.map(page => { const on = SPOTS.filter(x => x.page === page), got = on.filter(x => s[x.id]).length;
          return `<h4>${page} <small>${pageDone(page) ? `&#9733; Complete, +${pct(PAGE_BONUS)}` : `${got} of ${on.length}`}</small></h4><ul class="spots">${on.map(entry).join("")}</ul>`; }).join("")
      + fun.closeButton());
  }

  const badge = () => null; // nothing to say on the button: the trains themselves turn up on the map
  const title = () => "Trainspotter's notebook";
  return {move, end, boost, open, badge, title};
}
