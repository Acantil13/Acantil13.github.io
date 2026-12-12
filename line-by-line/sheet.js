// Line by Line on a phone (Andy, 12 Dec 2026): the map fills the screen and the panel sits along the
// bottom as a sheet. Closed, it shows your coins, the three numbers and the latest message. Tap the
// bar at its top (or the message), or swipe up anywhere on it, to slide it up for the upgrades and
// lines; drag the bar to pull it up or down. The CSS for it is the @media (max-width:760px) part at the end of style.css; on a wider
// screen none of this does anything and the panel stays on the right.

(() => {
  const PHONE = matchMedia("(max-width: 760px)");
  const DRAG_PX = 8;        // a smaller move than this is a tap, not a drag
  const SNAP_PX = 40;       // dragged this far up (or down), the sheet opens (or closes) on letting go
  const OPEN_SHARE = 0.85;  // the open sheet's height, as a share of the screen (match style.css)
  const panel = document.querySelector(".panel");
  const msg = document.getElementById("msg");

  const grab = document.createElement("button");
  grab.className = "grab";
  grab.innerHTML = "<span></span>";
  panel.prepend(grab);

  const isOpen = () => panel.classList.contains("open");
  function setOpen(open){
    panel.classList.toggle("open", open);
    grab.setAttribute("aria-expanded", open);
    grab.setAttribute("aria-label", open ? "Show less of the panel" : "Show the upgrades and lines");
    if(!open){ panel.scrollTop = 0; measure(); } // things may have changed size while it was open
  }
  setOpen(false);

  // The closed sheet's height: down to the bottom of the message. Kept in --peek, which also sets
  // the map's height (the map ends where the closed sheet starts, so nothing on it is hidden).
  function measure(){
    if(!PHONE.matches || isOpen()) return;
    const peek = Math.ceil(msg.offsetTop + msg.offsetHeight + 12) + "px";
    if(document.documentElement.style.getPropertyValue("--peek") === peek) return;
    document.documentElement.style.setProperty("--peek", peek);
    window.dispatchEvent(new Event("resize")); // the map redraws itself for its new size
  }
  measure();
  window.addEventListener("resize", measure);
  if(document.fonts) document.fonts.ready.then(measure); // the game's font changes heights a little
  // ...and so does the game filling in the coins and numbers after it starts (the "of 19.5k" line
  // under Stations, say), which would otherwise leave the message cut off at the bottom
  if(window.ResizeObserver){
    const watch = new ResizeObserver(measure);
    for(const el of panel.children){ watch.observe(el); if(el === msg) break; }
  }
  PHONE.addEventListener("change", () => { setOpen(false); measure(); });

  // Closed, the panel never scrolls, even when the game scrolls a line into view in the list
  panel.addEventListener("scroll", () => { if(PHONE.matches && !isOpen()) panel.scrollTop = 0; });
  msg.addEventListener("click", () => { if(PHONE.matches && !isOpen()) setOpen(true); });
  // Tapping a line in the Lines list opens its card on the map (lines.js), so the sheet slides down
  // out of the way (Andy, 12 Dec 2026). The row's "+ train" button only buys a train: that stays.
  document.getElementById("lines").addEventListener("click", e => {
    if(PHONE.matches && isOpen() && e.target.closest("li.row") && !e.target.closest(".addt")) setOpen(false);
  });

  // Tap the bar to open or close; drag it to pull the sheet up or push it down. While the sheet is
  // closed, a swipe up from anywhere on it opens it too (Andy, 12 Dec 2026: the bar alone was hard
  // to catch). A tap on the closed sheet still reaches whatever was tapped, as the touch is only
  // held once it has moved far enough to be a drag.
  let start = null;
  panel.addEventListener("pointerdown", e => {
    if(!PHONE.matches) return;
    const onBar = grab.contains(e.target);
    if(!onBar && isOpen()) return; // open, the sheet scrolls as normal
    start = {y: e.clientY, height: panel.offsetHeight, moved: false, onBar, id: e.pointerId};
    if(onBar) grab.setPointerCapture(e.pointerId);
  });
  window.addEventListener("pointermove", e => {
    if(!start || e.pointerId !== start.id) return;
    const dy = e.clientY - start.y;
    if(!start.moved && Math.abs(dy) < DRAG_PX) return;
    if(!start.moved && !start.onBar) panel.setPointerCapture(e.pointerId);
    start.moved = true;
    panel.classList.add("dragging");
    const top = innerHeight * OPEN_SHARE, bottom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--peek")) || 0;
    panel.style.height = Math.max(bottom, Math.min(top, start.height - dy)) + "px";
  });
  const letGo = (e, cancelled) => {
    if(!start || e.pointerId !== start.id) return;
    const dy = e.clientY - start.y, {moved, onBar} = start;
    start = null;
    panel.classList.remove("dragging");
    panel.style.height = "";
    if(cancelled) return; // the phone took the touch away (a call, say): leave the sheet as it was
    if(!moved){ if(onBar) setOpen(!isOpen()); return; } // a tap elsewhere is just a tap
    if(dy < -SNAP_PX) setOpen(true);
    else if(dy > SNAP_PX) setOpen(false);
  };
  // followed on the whole window, so a quick flick that leaves the sheet still counts
  window.addEventListener("pointerup", e => letGo(e, false));
  window.addEventListener("pointercancel", e => letGo(e, true));
})();
