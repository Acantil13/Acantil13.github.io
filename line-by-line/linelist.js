// Line by Line: the Lines list in the side panel, in a dropdown for each country (Andy, 7 Dec 2026:
// the list got long). Each country's heading shows how much of it you own, with a gold star and its
// bonus once it's finished (country goals, see AREAS in index.html); open it to see its lines. A
// line that crosses a border shows under every country it runs through (Andy's pick), so the West
// Coast Main Line is under both England and Scotland. The In progress / Complete tabs above still
// pick which lines show. A map without countries shows a plain list.
//
// index.html calls LineList(game) once, handing over what it needs from the game (see there).

function LineList(game){
  const {LINES, $} = game;
  const countries = game.countries; // {areas: id -> {name, stations, done}, of: station id -> country id, bonus}
  // Which countries each line runs through
  const countriesOf = LINES.map(ln => [...new Set(ln.stops.map(s => countries.of[s]).filter(Boolean))]);
  // A country's dropdown is open until it's finished, unless you've opened or shut it yourself
  const chosen = {}; // country id -> true (open) or false (shut), once you've clicked it
  const isOpen = (cid, a) => cid in chosen ? chosen[cid] : !a.done;

  // One line's row: its colour, name, stations and trains, and its + Train button
  function row(li){
    const ln = LINES[li], sg = game.seg(li), n = game.st().lt[li]||0, owned = game.owned();
    return `<li class="row${li === game.shownLine() ? " sel" : ""}" data-li="${li}" title="Show it on the map"><i style="background:${ln.col}"></i>`
      + `<span class="ln">${ln.name}${ln.done ? `<span class="done">&#9733; Complete, +${game.bonusText}</span>` : ""}`
      + `<small>${ln.stops.filter(s => owned.has(s)).length} of ${ln.stops.length} stations${sg ? `, ${n} of ${sg.k-1} trains` : ""}</small></span>`
      + (sg ? (n < sg.k-1 ? `<button class="addt" data-li="${li}">+ Train <span class="cost">${game.fmt(game.trainCost())}</span></button>` : `<em>Full</em>`) : "")
      + `</li>`;
  }

  // The list's rows for the lines on one tab (showDone: the Complete tab)
  function render(showDone){
    const shown = LINES.filter((ln, li) => game.revealed(li) && !!ln.done === showDone).map(ln => ln.li);
    if(!Object.keys(countries.areas).length) return shown.map(row).join("");
    const owned = game.owned();
    return Object.entries(countries.areas)
      .map(([cid, a]) => ({cid, a, mine: a.stations.filter(s => owned.has(s)).length, lis: shown.filter(li => countriesOf[li].includes(cid))}))
      .filter(x => x.lis.length)
      // finished countries first, then the closest to finishing (like the Counties list)
      .sort((x, y) => (y.a.done - x.a.done) || (y.mine/y.a.stations.length - x.mine/x.a.stations.length) || x.a.name.localeCompare(y.a.name))
      .map(({cid, a, mine, lis}) => `<li class="cgroup"><details data-country="${cid}"${isOpen(cid, a) ? " open" : ""}><summary>`
        + `<span class="ln"><b>${game.esc(a.name)}</b>${a.done ? `<span class="done">&#9733; Complete, +${pct(countries.bonus)}</span>` : ""}`
        + `<small>${mine} of ${a.stations.length} stations, ${lis.length} line${lis.length > 1 ? "s" : ""}</small>`
        + `<span class="bar"><span style="width:${Math.round(100*mine/a.stations.length)}%"></span></span></span>`
        + `</summary><ul>${lis.map(row).join("")}</ul></details></li>`)
      .join("")
      + `<li class="undisc">Own every station in a country and they all pay ${pct(countries.bonus)} more.</li>`;
  }

  // Remember a country you open or shut, so the list (redrawn after every purchase) keeps it that way.
  // The click comes before the dropdown opens or shuts, so it's about to become the opposite.
  $("lines").addEventListener("click", e => {
    const sum = e.target.closest("li.cgroup > details > summary"); if(!sum) return;
    chosen[sum.parentElement.dataset.country] = !sum.parentElement.open;
  });

  // Make sure line li can be seen in the list: the Lines box and its countries' dropdowns open
  function reveal(li){
    $("linesBox").open = true;
    countriesOf[li].forEach(cid => { chosen[cid] = true; });
  }
  // Run fn (which redraws the list), then scroll the panel so row is back where it was under your
  // finger: the message above the list can change size as it's redrawn (Andy, 16 Dec 2026). A line
  // that crosses a border shows under more than one country, so find it in the same country again.
  function keepPlace(row, fn){
    const panel = $("lines").closest(".panel"), top = row.getBoundingClientRect().top;
    const sel = `li.row[data-li="${row.dataset.li}"]`, cid = row.closest("details[data-country]")?.dataset.country;
    fn();
    const now = (cid && $("lines").querySelector(`details[data-country="${cid}"] ${sel}`)) || $("lines").querySelector(sel);
    if(now && panel) panel.scrollTop += now.getBoundingClientRect().top - top;
  }
  return {render, reveal, keepPlace};
}
