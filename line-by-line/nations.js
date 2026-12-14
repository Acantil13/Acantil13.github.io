// Line by Line: the countries you move between (Andy's rule, 7 Dec 2026: finish a country before
// moving next door). Great Britain is one of them, the island of Ireland another, France a third
// (network.json's "nations", from tools/counties.py). England, Scotland and Wales are still goal
// countries of their own for the +20% bonus; that's AREAS in index.html, not this.
//
// How it works (Andy's picks, 11 Dec 2026):
//   - One country in progress at a time. Its stations can be bought as usual. Stations over the
//     border show in grey, and say what's left: "Finish Great Britain first: 1,689 stations to go".
//   - Finish it and a card says where you can go next: every country joined to one you've finished
//     (by track, the Channel Tunnel or a ferry) that you haven't started yet. So as more of Europe
//     comes onto the map, finishing France will offer the countries next to it too (Andy's note).
//   - Buying your first station over a border picks that country; the others wait until it's done.
//   - A new game starts by picking a country (a card over the map), then a station in it.
//
// index.html calls Nations(game) once. buyable() asks open(id) whether a station's country can be
// bought in now, and lockText(id) says what to tell you when it can't. Around a purchase,
// doneNow() before and celebrate(before) after show the card for a country just finished.

function Nations(game){
  const {DATA, ids, LINES, $, fmt, esc} = game;
  // Maps from before Europe have no "nations": the whole map is one country then
  const list = DATA.nations && Object.keys(DATA.nations).length ? DATA.nations : {all: {name: "the map", countries: []}};
  const nids = Object.keys(list);
  const byCountry = {};
  nids.forEach(n => list[n].countries.forEach(c => byCountry[c] = n));
  const of = {}, stations = {};
  nids.forEach(n => stations[n] = []);
  ids.forEach(id => { const n = byCountry[DATA.stations[id].country] || nids[0]; of[id] = n; stations[n].push(id); });

  // What joins one country to another: a line with stops in both (the Channel Tunnel, a ferry)
  const links = {};
  nids.forEach(n => links[n] = []);
  LINES.forEach(ln => {
    const ns = [...new Set(ln.stops.map(s => of[s]))];
    if(ns.length === 2){ links[ns[0]].push({to: ns[1], line: ln}); links[ns[1]].push({to: ns[0], line: ln}); }
  });

  const name = n => list[n].name;
  const startNation = () => nids.length === 1 ? nids[0] : game.st().startNation || null;
  // "France", "France and Ireland", "France, Belgium and Ireland" (or "... or Ireland")
  const andList = (xs, word = "and") => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${word} ${xs.at(-1)}`;

  // Where things stand: how many stations you own in each country, which one you're working on and
  // which you can go to next. buyable() asks for every station on screen after each purchase, so it's
  // worked out once and kept until you own more (or start again).
  let memo = null;
  function state(){
    const own = game.owned(), start = startNation();
    if(memo && memo.own === own && memo.size === own.size && memo.start === start) return memo;
    const mine = {};
    nids.forEach(n => mine[n] = 0);
    own.forEach(s => { if(of[s]) mine[of[s]]++; });
    const done = n => mine[n] === stations[n].length, started = n => mine[n] > 0;
    // the country (or countries, in an old save) you're working on
    const current = nids.filter(n => started(n) && !done(n));
    // countries you haven't started, joined to one you've finished: one entry per way in ({to, line})
    const ways = nids.filter(done).flatMap(n => links[n]).filter(l => !started(l.to));
    const open = new Set(!own.size ? [start] : current.length ? current : ways.map(l => l.to));
    memo = {own, size: own.size, start, mine, done, started, current, ways, open};
    return memo;
  }
  const left = n => stations[n].length - state().mine[n];

  // Can stations in id's country be bought now? (On top of the usual "next to one of yours".)
  const open = id => state().open.has(of[id]);
  // What to say about a station over the border (plain text: index.html escapes it for labels)
  function lockText(id){
    const now = state().current;
    if(!now.length) return `${DATA.stations[id].name} is in ${name(of[id])}, which you can't reach yet.`;
    const togo = now.reduce((sum, n) => sum + left(n), 0);
    return `Finish ${andList(now.map(name))} first: ${fmt(togo)} station${togo === 1 ? "" : "s"} to go.`;
  }

  // ---- Finishing a country: the card
  const doneNow = () => new Set(nids.filter(state().done));
  // Where you can go now that a country's finished: "Next, you can go on to France (the Channel
  // Tunnel) or Ireland (the Stranraer to Larne ferry). ..."
  function nextWords(){
    const s = state(), next = [...new Set(s.ways.map(l => l.to))];
    // One or two countries: say which lines cross ("Ireland (the Stranraer to Larne ferry)"). More
    // than that (France has six neighbours) and the list of crossings gets too long: names only.
    const where = next.length > 2 ? next.map(name) : next.map(to =>
      `${name(to)} (${andList(s.ways.filter(l => l.to === to).map(l => `the ${l.line.name}`), "or")})`);
    if(where.length) return `Next, you can go on to ${andList(where, "or")}. Buy a station over the border to start there`
      + (where.length > 1 ? "; the others wait until that country is finished." : ".");
    return nids.every(s.done) ? "You own every station on the map. Every single one." : "";
  }
  // The card for finished countries (names, how many stations). Gives back what it said, for the
  // side panel too.
  function showCard(fresh){
    const names = andList(fresh.map(name));
    const text = `You own all ${fmt(fresh.reduce((sum, n) => sum + stations[n].length, 0))} of its stations. ${nextWords()}`;
    game.card("&#9733; Country complete! &#9733;", names, text);
    return `${names} complete! ${text}`;
  }
  // After a purchase: the card for a country just finished ("" if none was)
  function celebrate(before){
    const fresh = nids.filter(n => state().done(n) && !before.has(n));
    return fresh.length && nids.length > 1 ? showCard(fresh) : "";
  }

  // For the "map has grown" message: what's over the border. A save that had already finished its
  // country (Andy's Great Britain, when France and Ireland came) gets the card as well.
  function waiting(){
    const s = state(), ahead = nids.filter(n => !s.started(n));
    if(nids.length === 1 || !ahead.length) return "";
    // (more than a few are counted, not named: the last map update brought 21 at once)
    const who = ahead.length > 4 ? `${ahead.length} more countries` : andList(ahead.map(name));
    if(s.current.length) return ` ${who} ${ahead.length > 1 ? "are" : "is"} over the border: finish ${andList(s.current.map(name))} first.`;
    return s.ways.length ? " " + showCard(nids.filter(s.done)) : "";
  }

  // ---- A new game: pick a country first (the map is too big to show every station at once)
  const picker = document.createElement("div");
  picker.className = "away nationpick";
  picker.setAttribute("role", "dialog");
  picker.setAttribute("aria-labelledby", "nationPickTitle");
  picker.hidden = true;
  picker.innerHTML = `<h3 id="nationPickTitle">Where will you start?</h3><p>Pick a country, then any station in it.</p>`
    + nids.map(n => `<button data-n="${n}">${esc(name(n))} <small>${fmt(stations[n].length)} stations</small></button>`).join("");
  $("map").parentElement.appendChild(picker);
  picker.addEventListener("click", e => {
    const b = e.target.closest("button[data-n]");
    if(!b) return;
    picker.hidden = true;
    game.chooseStart(b.dataset.n, name(b.dataset.n));
  });
  // Show the picker if a new game hasn't picked a country yet. Says true if it's showing.
  function askStart(){
    picker.hidden = !!(game.owned().size || startNation());
    if(!picker.hidden) picker.querySelector("button").focus();
    return !picker.hidden;
  }
  // Before the first pick: is this station in the country you're starting in? (All of them, until
  // you've picked one.) And the stations to frame on the map.
  const inStart = id => !startNation() || of[id] === startNation();
  const startStations = () => stations[startNation()] || ids;

  return {open, lockText, doneNow, celebrate, waiting, askStart, inStart, startStations};
}
