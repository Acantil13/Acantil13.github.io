// Line by Line: pop-ups for finishing a county or a country, so they aren't missed (Andy, 7 Dec 2026:
// the message in the side panel was easy to miss). Andy's picks: a county gets a small gold banner
// at the top of the map that fades by itself after a few seconds, so play isn't interrupted; a
// country is a big moment, so it gets a card in the middle of the map that stays until you close
// it. Finished lines don't get one (they finish too often); they keep the side panel message.
//
// index.html calls Milestones(game) once and then milestones.show(kind, area) whenever an area is
// finished (kind is AREAS.county or AREAS.country, area is {name, stations}). nations.js uses the
// same card for finishing a whole country you move on from (milestones.card).

function Milestones(game){
  const {$} = game;
  const TOAST_MS = 5000; // how long a county's banner stays, fading at the end (see .toast in style.css)

  // The county banners stack here, so two at once sit one under the other
  const stack = document.createElement("div");
  stack.className = "toasts";
  stack.setAttribute("aria-live", "polite"); // screen readers read each one out
  $("map").parentElement.appendChild(stack);

  // The country card, built like the "While you were away" one (style.css: .away)
  const card = document.createElement("div");
  card.className = "away milestone";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-labelledby", "milestoneTitle");
  card.hidden = true;
  card.innerHTML = `<h3 id="milestoneTitle">&#9733; Country complete! &#9733;</h3><p class="mname"></p>`
    + `<p class="mtext"></p><button>Brilliant</button>`;
  $("map").parentElement.appendChild(card);
  const button = card.querySelector("button");
  const closeCard = () => { card.hidden = true; };
  button.addEventListener("click", closeCard);
  document.addEventListener("keydown", e => { if(e.key === "Escape" && !card.hidden) closeCard(); });

  // A small banner that fades away by itself
  function toast(kind, area){
    // Sit below the "Pick your starting station" banner while that's still up
    const banner = $("banner");
    stack.style.top = banner.style.display === "none" ? "" : `${banner.offsetTop + banner.offsetHeight + 8}px`;
    const el = document.createElement("div");
    el.className = "toast";
    el.style.animationDuration = `${TOAST_MS}ms`;
    const n = area.stations.length;
    el.innerHTML = `<b>&#9733; ${kind.Word} complete: ${game.esc(area.name)}</b>`
      + `<span>${n > 1 ? `Its ${game.fmt(n)} stations pay` : "Its only station pays"} ${pct(kind.bonus)} more, for good.</span>`;
    stack.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  // The card in the middle of the map, until you close it. title is HTML (the stars); the rest is text.
  function showCard(title, name, text){
    card.querySelector("h3").innerHTML = title;
    card.querySelector(".mname").textContent = name;
    card.querySelector(".mtext").textContent = text;
    card.hidden = false;
    button.focus();
  }

  function show(kind, area){
    if(kind.word === "country") showCard("&#9733; Country complete! &#9733;", area.name,
      `All ${game.fmt(area.stations.length)} of its stations now pay ${pct(kind.bonus)} more, for good.`);
    else toast(kind, area);
  }
  return {show, card: showCard};
}
