// Line by Line: the "Find a station" box at the bottom left of the map. Moved out of index.html
// when that grew past 800 lines (7 Dec 2026).
// Type part of a name to find it. Only stations you can see are listed (fog of war still applies).
// Picking one flies the map there and flashes a ring round it.
//
// index.html calls StationSearch(game) once, handing over what it needs from the game (see there).

const MAX_FOUND = 6, FIND_ZOOM = 13, FIND_FLY_SECONDS = .8, RING_MS = 3200;

// Letters that don't come apart into a plain letter and an accent, and what people type for them
const PLAIN_LETTERS = {"ł":"l", "ø":"o", "đ":"d", "ð":"d", "ß":"ss", "æ":"ae", "œ":"oe", "ı":"i", "’":"'"};
// A name in small plain letters, so typing "lodz" finds Łódź and "malmo" finds Malmö
function plainText(name){
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[łøđðßæœı’]/g, c => PLAIN_LETTERS[c]);
}

function StationSearch(game){
  const {map, S, ids, $} = game;
  let pendingRing = null;
  // Every station's plain name, worked out the first time it's searched, then kept
  const plainNames = new Map();
  const plainName = id => {
    if(!plainNames.has(id)) plainNames.set(id, plainText(S[id][0]));
    return plainNames.get(id);
  };

  function findStations(text){
    const q = plainText(text.trim());
    if(!q) return [];
    const hits = ids.filter(id => game.visible(id) && plainName(id).includes(q));
    // Names that start with what you typed come first, then alphabetical
    hits.sort((a,b) => (plainName(b).startsWith(q) - plainName(a).startsWith(q)) || S[a][0].localeCompare(S[b][0]));
    return hits.slice(0, MAX_FOUND);
  }
  function showFound(){
    const found = findStations($("find").value), owned = game.owned();
    const tag = id => owned.has(id) ? "yours" : game.buyable(id) && owned.size>=2 ? game.fmt(game.stationCost(id)) : "";
    $("found").innerHTML = found.map(id => `<li><button data-id="${id}">${game.esc(S[id][0])}<small>${tag(id)}</small></button></li>`).join("");
    if($("find").value.trim() && !found.length) $("found").innerHTML = `<li><button disabled>No station you can see</button></li>`;
  }
  function goTo(id){
    // Ring goes on once the map has finished flying, so you see all of it.
    // A new search cancels the ring still waiting from the last one.
    if(pendingRing) map.off("moveend", pendingRing);
    pendingRing = () => {
      pendingRing = null;
      const ring = L.circleMarker([S[id][1],S[id][2]],{radius:18,color:"#f2b705",weight:3,fill:false,interactive:false,className:"ring"}).addTo(map);
      setTimeout(() => map.removeLayer(ring), RING_MS);
    };
    map.once("moveend", pendingRing);
    map.flyTo([S[id][1],S[id][2]], Math.max(map.getZoom(), FIND_ZOOM), {duration:FIND_FLY_SECONDS});
    $("find").value = ""; $("found").innerHTML = ""; $("find").blur();
    game.say(game.owned().size ? `There's ${S[id][0]}.` : `There's ${S[id][0]}. Click it to make it your first station.`);
  }
  $("find").addEventListener("input", showFound);
  $("find").addEventListener("keydown", e => {
    if(e.key === "Escape"){ $("find").value = ""; $("found").innerHTML = ""; }
    if(e.key === "Enter"){ const first = findStations($("find").value)[0]; if(first) goTo(first); }
  });
  $("found").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if(b) goTo(b.dataset.id); });
}
