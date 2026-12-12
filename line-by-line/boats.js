// Line by Line: how ferries and walks look (Andy's pick, 11 Dec 2026). Some links between stations
// aren't track: a ferry over the sea (Stranraer to Larne, Nice to Bastia) or a short walk between
// two stations (Nice-Ville to Nice CP). network.json marks those lines with "kind" (tools/
// build_network.py, HAND_LINKS). A ferry is a dashed blue line over the sea with a little boat going
// back and forth instead of a train dot; a walk is a short dotted grey line with a walking figure.
// They pay at each end like any train.
//
// index.html uses these plain functions when it draws lines and trains.

const KIND_COLOURS = {ferry: "#2a7fc1", walk: "#7a8290"};
// Dashes for a ferry or walk you own (Leaflet dashArray: dash, gap, in pixels)
const KIND_DASHES = {ferry: "10 8", walk: "1 7"};

// A line's colour: blue for a ferry, grey for a walk, otherwise its own
const lineColour = l => KIND_COLOURS[l.kind] || l.color;

// Owned track on a ferry or walk is dashed (added to its drawing options); ordinary track is solid
const kindDash = kind => KIND_DASHES[kind] ? {dashArray: KIND_DASHES[kind], lineCap: "round"} : {};

// Little pictures for what runs on a ferry or walk, darker than the line so they stand out on it,
// with a white edge. size: [width, height] in pixels.
const BOAT_INK = "#173f63", WALKER_INK = "#3d434d";
const KIND_ICONS = {
  ferry: {size: [34, 22], svg: `<svg viewBox="0 0 34 22" width="34" height="22" aria-hidden="true">`
    + `<path d="M2 12h30l-5 8H7z" fill="${BOAT_INK}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`
    + `<rect x="9" y="5" width="14" height="7" rx="1.5" fill="#fff" stroke="${BOAT_INK}" stroke-width="2"/>`
    + `<rect x="15" y="1" width="5" height="4" fill="${KIND_COLOURS.ferry}" stroke="${BOAT_INK}" stroke-width="1.5"/></svg>`},
  walk: {size: [18, 22], svg: `<svg viewBox="0 0 18 22" width="18" height="22" aria-hidden="true">`
    + `<g stroke-linecap="round" fill="none"><path d="M9 8l-1 6M8 14l-3 6M8 14l3 6M9 9l-4 3M9 9l4 2" stroke="#fff" stroke-width="5"/>`
    + `<path d="M9 8l-1 6M8 14l-3 6M8 14l3 6M9 9l-4 3M9 9l4 2" stroke="${WALKER_INK}" stroke-width="2.6"/></g>`
    + `<circle cx="9.5" cy="4" r="3" fill="${WALKER_INK}" stroke="#fff" stroke-width="1.5"/></svg>`}
};

// The marker for what runs on a ferry or walk, or null for a train (a plain dot, drawn by index.html)
function kindMarker(kind, at){
  const icon = KIND_ICONS[kind];
  if(!icon) return null;
  const [w, h] = icon.size;
  return L.marker(at, {interactive: false, keyboard: false, pane: "trains",
    icon: L.divIcon({className: "boat", html: icon.svg, iconSize: [w, h], iconAnchor: [w/2, h/2]})});
}
