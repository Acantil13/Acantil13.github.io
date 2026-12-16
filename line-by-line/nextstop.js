// Line by Line: Next Stop, a puzzle a day (Andy, 16 Dec 2026; one of the mini games, see fun.js).
// Five questions about your own lines, each with four answers to pick from:
//   "On the Calder Valley Line, heading towards Leeds, what's the next stop after Hebden Bridge?"
//   "Which line runs between Stockport and Heaton Chapel?"
//   "Which of these is the busiest station?"
//   "Which of these stations is NOT on the Styal Line?"
// Every right answer pays QUIZ_MINUTES of earnings, all five pay PERFECT_MINUTES more, and playing
// on days in a row builds a streak. A new puzzle comes every day at midnight (your own clock). The
// ticket button on the map has a gold dot while today's is waiting. It starts once you own
// QUIZ_FROM stations, so there's enough of your own map to ask about.
//
// Saved in st.quiz: today's questions and answers so far, and the streak.

const QUIZ_FROM = 8, QUIZ_LENGTH = 5, QUIZ_MINUTES = 1, PERFECT_MINUTES = 1;
// Rewards trimmed so the game's pace stays about the same (Andy, 16 Dec 2026; see CLAUDE.md, Mini games).

function NextStop(game, fun){
  const {LINES, S, adj, linesOf} = game;
  const name = id => game.esc(S[id][0]);
  const any = list => list[Math.floor(Math.random()*list.length)];
  const shuffle = list => { const out = [...list]; for(let i = out.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
  // Today as "2026-12-16", on the player's own clock
  const dayOf = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate()-1); return dayOf(d); };
  const quiz = () => game.st().quiz || (game.st().quiz = {streak:0});
  const ready = () => game.owned().size >= QUIZ_FROM;
  const waiting = () => ready() && !(quiz().day === today() && quiz().done);
  // The closest of some stations to station id (for wrong answers that aren't too easy)
  const near = (id, list) => { const [, la, lo] = S[id], k = Math.cos(la*Math.PI/180), d = s => (S[s][1]-la)**2 + ((S[s][2]-lo)*k)**2;
    return [...list].sort((x, y) => d(x) - d(y)); };

  // ---- The questions. Each says {q, opts, right, why} or null if it can't be asked on this map.
  // Four answers: the right one and three wrong ones, picked from the first of the lists given
  // (never the right one, or one in leaveOut), each name once. Returns null if there aren't three.
  // A list can be a function that makes it, so a slow one (sorting all your stations) is only made
  // if the ones before it didn't have enough.
  function answers(right, wrongLists, leaveOut = []){
    const names = new Set([right, ...leaveOut]), wrong = [];
    for(const get of wrongLists){
      if(wrong.length >= 3) break;
      for(const w of typeof get === "function" ? get() : get){ if(wrong.length < 3 && !names.has(w)){ names.add(w); wrong.push(w); } }
    }
    if(wrong.length < 3) return null;
    const opts = shuffle([right, ...wrong]);
    return {opts, right:opts.indexOf(right)};
  }
  // Every pair of your own stations next to each other on a line (not a ferry or a walk):
  // [line, stop number, direction]
  function ownedSteps(){
    const owned = game.owned(), out = [];
    LINES.forEach(ln => { if(ln.kind) return; ln.stops.forEach((s, i) => {
      if(!owned.has(s)) return;
      [1, -1].forEach(dir => { const n = ln.stops[i+dir]; if(n && owned.has(n) && n !== s) out.push([ln, i, dir]); }); }); });
    return out;
  }
  const mine = () => [...game.owned()];

  function nextStop(used){
    const steps = ownedSteps().filter(([ln, i, dir]) => !used.has(ln.stops[i]));
    // Rather not where the next stop is the end of the line: "heading towards" would give it away
    const good = steps.filter(([ln, i, dir]) => i+2*dir >= 0 && i+2*dir < ln.stops.length);
    if(!steps.length) return null;
    const [ln, i, dir] = any(good.length ? good : steps), here = ln.stops[i], next = ln.stops[i+dir];
    const end = dir > 0 ? ln.stops.at(-1) : ln.stops[0];
    // Wrong answers: the stop before (the classic slip), the one after next, the other stations
    // next door, then the rest of the line, then anywhere near
    const back = ln.stops[i-dir], after = ln.stops[i+2*dir];
    const set = answers(name(next), [[back, after].filter(Boolean).map(name), [...adj[here]].map(name),
      () => near(here, ln.stops).map(name), () => near(here, mine()).map(name)], [name(here)]);
    if(!set) return null;
    used.add(here);
    return {...set, q:`On the ${game.esc(ln.name)}, heading towards ${name(end)}, what's the next stop after ${name(here)}?`,
      why:`After ${name(here)} comes ${name(next)}.`};
  }

  function whichLine(used){
    const steps = ownedSteps().filter(([ln, i, dir]) => dir > 0 && !used.has(ln.stops[i]));
    if(!steps.length) return null;
    const [ln, i] = any(steps), a = ln.stops[i], b = ln.stops[i+1];
    // Lines that also run between those two can't be wrong answers
    const between = new Set(linesOf[a].filter(li => linesOf[b].includes(li)).map(li => LINES[li].name));
    const yours = shuffle(LINES.filter(l => !l.kind && l.stops.some(s => game.owned().has(s))).map(l => l.name));
    const nearby = shuffle([...adj[a], ...adj[b]].flatMap(s => linesOf[s]).map(li => LINES[li].name));
    const set = answers(game.esc(ln.name), [yours, nearby, () => shuffle(LINES.map(l => l.name))].map(l => () => (typeof l === "function" ? l() : l).filter(n => !between.has(n)).map(game.esc)));
    if(!set) return null;
    used.add(a);
    return {...set, q:`Which line runs between ${name(a)} and ${name(b)}?`, why:`The ${game.esc(ln.name)} runs between them.`};
  }

  function busiest(used){
    // Four of yours, each with a different number of trains stopping and a different name (511
    // names are used twice on the map: two answers both saying "Newport" would be no good)
    const bySize = {}, seenNames = new Set();
    shuffle(mine()).forEach(s => { if(!used.has(s) && !(S[s][3] in bySize) && !seenNames.has(S[s][0])){ bySize[S[s][3]] = s; seenNames.add(S[s][0]); } });
    const four = shuffle(Object.values(bySize)).slice(0, 4);
    if(four.length < 4) return null;
    const top = four.reduce((x, y) => S[y][3] > S[x][3] ? y : x);
    four.forEach(s => used.add(s));
    const opts = four.map(name);
    return {opts, right:four.indexOf(top), q:"Which of these is the busiest station?",
      why:`${name(top)}: ${S[top][3]} train services stop there, so it pays ${game.basePay(top)} a train before bonuses.`};
  }

  function notOnLine(used){
    const owned = game.owned();
    const lines = LINES.filter(l => !l.kind && l.stops.filter(s => owned.has(s)).length >= 3);
    if(!lines.length) return null;
    const ln = any(lines), on = shuffle(ln.stops.filter(s => owned.has(s))).slice(0, 3);
    const off = near(on[0], mine().filter(s => !ln.stops.includes(s)))[0];
    if(!off) return null;
    const names = new Set(on.map(name)); if(names.has(name(off)) || names.size < 3) return null;
    const opts = shuffle([...on, off]).map(name);
    used.add(off);
    return {opts, right:opts.indexOf(name(off)), q:`Which of these stations is NOT on the ${game.esc(ln.name)}?`,
      why:`${name(off)} isn't on it. It's on the ${linesOf[off].map(li => game.esc(LINES[li].name)).join(" and ")}.`};
  }

  // Today's five, in a mixed-up order. Any that can't be asked become another "next stop".
  function makeQuestions(){
    const used = new Set(), out = [];
    shuffle([nextStop, whichLine, nextStop, busiest, notOnLine]).forEach(make => {
      const q = make(used) || nextStop(used) || nextStop(new Set());
      if(q) out.push(q);
    });
    return out;
  }

  // ---- The card
  function open(){
    if(!ready()){
      fun.show("quiz", `<h3>Next Stop</h3><p>A puzzle a day about your own lines. It starts once you own ${QUIZ_FROM} stations `
        + `(you have ${game.owned().size}).</p>${fun.closeButton()}`);
      return;
    }
    const z = quiz();
    if(z.day !== today()){ Object.assign(z, {day:today(), qs:makeQuestions(), at:0, score:0, picks:[], done:false}); game.save(); }
    if(!z.qs.length){ fun.show("quiz", `<h3>Next Stop</h3><p>No puzzle could be made from your lines today. Try again tomorrow.</p>${fun.closeButton()}`); return; }
    if(z.done) results(null); else ask();
  }
  function header(){
    const z = quiz();
    return `<h3>Next Stop <small>Question ${Math.min(z.at+1, z.qs.length)} of ${z.qs.length}</small></h3>`
      + `<p class="qdots">${z.qs.map((q, k) => `<span class="${k < z.at ? (z.picks[k] === z.qs[k].right ? "ok" : "no") : k === z.at ? "now" : ""}"></span>`).join("")}</p>`;
  }
  function ask(){
    const z = quiz(), q = z.qs[z.at];
    fun.show("quiz", header() + `<p class="q">${q.q}</p><div class="opts">`
      + q.opts.map((o, k) => `<button class="opt" data-k="${k}">${o}</button>`).join("") + `</div>`);
    fun.card.querySelectorAll(".opt").forEach(b => b.addEventListener("click", () => answer(+b.dataset.k)));
  }
  function answer(k){
    const z = quiz(), q = z.qs[z.at];
    if(z.picks.length > z.at) return; // already answered
    z.picks.push(k);
    const right = k === q.right;
    if(right) z.score++;
    fun.card.querySelectorAll(".opt").forEach(b => { const n = +b.dataset.k; b.disabled = true;
      b.classList.toggle("ok", n === q.right); b.classList.toggle("no", n === k && !right); });
    const last = z.at+1 >= z.qs.length;
    z.at++;
    if(last) finish();
    game.save();
    fun.card.querySelector(".opts").insertAdjacentHTML("afterend",
      `<p class="why ${right ? "ok" : "no"}"><b>${right ? "Right!" : "Not quite."}</b> ${q.why}</p><button data-next>${last ? "See how you did" : "Next question"}</button>`);
    const next = fun.card.querySelector("[data-next]");
    next.addEventListener("click", () => last ? results(z.paid) : ask());
    next.focus();
  }
  // All five answered: the streak, and the coins
  function finish(){
    const z = quiz();
    z.done = true;
    z.streak = z.last === yesterday() ? (z.streak || 0) + 1 : 1;
    z.last = today();
    z.paid = z.score ? fun.pay(z.score*QUIZ_MINUTES + (z.score === z.qs.length ? PERFECT_MINUTES : 0)) : 0;
    game.say(`Next Stop: ${z.score} out of ${z.qs.length}` + (z.paid ? `, for ${game.fmt(z.paid)} coins.` : ".") + ` Your streak is ${z.streak} day${z.streak > 1 ? "s" : ""}.`);
  }
  // coins: just won (shown big), or null when looking back at today's
  function results(coins){
    const z = quiz(), perfect = z.score === z.qs.length;
    fun.show("quiz", `<h3>Next Stop <small>${perfect ? "Full marks!" : "Today's done"}</small></h3>`
      + `<p class="qdots">${z.qs.map((q, k) => `<span class="${z.picks[k] === q.right ? "ok" : "no"}"></span>`).join("")}</p>`
      + `<p class="mname">${z.score} out of ${z.qs.length}</p>`
      + (coins ? `<p class="awayCoins"><span class="dot"></span><b>${game.fmt(coins)}</b> coins</p>` : "")
      + `<p>Streak: <b>${z.streak} day${z.streak > 1 ? "s" : ""}</b> in a row. A new puzzle comes at midnight.</p>`
      + fun.closeButton());
  }

  // The ticket button's gold dot: today's puzzle is waiting
  const badge = () => waiting() ? "" : null;
  const title = () => !ready() ? `Next Stop: starts at ${QUIZ_FROM} stations` : waiting() ? "Next Stop: today's puzzle is ready" : "Next Stop: done for today";
  return {open, badge, title};
}
