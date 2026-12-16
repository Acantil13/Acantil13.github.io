// Easier station taps on a touch screen (Andy, 15 Dec 2026: on a phone, stations were hard to hit).
// The dots are 8 to 16 pixels across and a fingertip is about 40, so:
// - A tap near a station counts as a tap on one you can see, up to TAP_PX away: a station whose dot
//   is right under the finger, or else the nearest one for sale, or else the nearest. (For sale
//   first, as those are the ones you're after, and they sit among your own.) A tap that just
//   missed used to do nothing at all.
// - After the first tap shows a station's price (index.html, clickStation), a Buy button waits at
//   the bottom of the map, so the second tap doesn't have to find the same small dot again.
// - A tap near a golden train, a special train or a parcel (the mini games, fun.js) goes to that,
//   up to PRIZE_PX away (PARCEL_PX for parcels): they're small, and the trains keep moving (Andy,
//   16 Dec 2026). A tap right on a station's dot still goes to the station.
// On a screen with a mouse none of this happens: clicks work as before.
//
// index.html calls Taps once with what it needs, then offer(id, text) to show the button for the
// station tapped first, and offer(null) to take it away.

const TAP_PX = 22;     // a tap this close to a station's middle (in screen pixels) is on that station
const ON_DOT_PX = 3;   // this close to a dot's edge still counts as right on it
const TAP_MOVE_PX = 8; // a press that moves further than this is a drag of the map, not a tap
const PRIZE_PX = 30;   // a tap this close to a golden or special train is on it
const PARCEL_PX = 18;  // and this close to a waiting parcel (they sit still, just above their station)
const PRIZES = ".leaflet-marker-icon.leaflet-interactive:is(.gold, .spot, .parcel)";

function Taps({map, S, mk, touch, forSale, tap, untap}){
  const box = map.getContainer();
  const btn = document.createElement("button");
  btn.className = "buybtn";
  btn.hidden = true;
  box.appendChild(btn);
  L.DomEvent.disableClickPropagation(btn); // the map shouldn't take a press on the button for one on the map
  let offered = null; // the station the button buys
  btn.addEventListener("click", () => { if(offered) tap(offered); });

  function offer(id, text){
    offered = touch ? id : null;
    btn.hidden = !offered;
    if(offered) btn.textContent = text;
  }

  // The station a tap at a point on the screen is after (see the top), or null if none is near.
  // onDot: only a station whose dot is right under the finger.
  function nearest(x, y, onDot){
    let under = null, sale = null, any = null;
    for(const id in mk){
      const p = map.latLngToContainerPoint([S[id][1], S[id][2]]);
      const px = Math.hypot(p.x - x, p.y - y);
      if(px >= TAP_PX) continue;
      if(px <= mk[id].options.radius + ON_DOT_PX && (!under || px < under.px)) under = {id, px};
      if(forSale(id) && (!sale || px < sale.px)) sale = {id, px};
      if(!any || px < any.px) any = {id, px};
    }
    return ((onDot ? under : under || sale || any) || {}).id || null;
  }

  // The golden train, special train or parcel a tap at a point on the page is after, or null
  function prizeNear(x, y){
    let best = null;
    box.querySelectorAll(PRIZES).forEach(el => {
      const r = el.getBoundingClientRect(), px = Math.hypot(r.left + r.width/2 - x, r.top + r.height/2 - y);
      if(px < (el.classList.contains("parcel") ? PARCEL_PX : PRIZE_PX) && (!best || px < best.px)) best = {el, px};
    });
    return best && best.el;
  }

  if(touch){
    let downAt = null;
    box.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; }, true);
    // This listens before the map does (the "true"), so a tap near a station goes to the station
    // and nothing else: not the track under it, and not a line's card.
    box.addEventListener("click", e => {
      if(e.target.closest(".leaflet-control, .leaflet-popup, .leaflet-marker-icon, button, a, input, .find, .bulkpick")) return;
      if(downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > TAP_MOVE_PX) return;
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const prize = !nearest(x, y, true) && prizeNear(e.clientX, e.clientY); // a station's dot right under the finger wins
      if(prize){ e.stopPropagation(); e.preventDefault(); prize.click(); return; } // its own click does the rest
      const id = nearest(x, y);
      if(!id){ untap(); return; } // a tap on the open map lets the station go (and the map carries on)
      e.stopPropagation(); e.preventDefault();
      tap(id);
    }, true);
  }

  return {offer};
}
