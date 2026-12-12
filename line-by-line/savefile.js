// Line by Line: the "Save to file" and "Load file" buttons. Moved out of index.html when that grew
// past 800 lines (7 Dec 2026).
// The game lives in the browser's own storage, which clearing browsing data wipes. "Save to file"
// downloads it as a small file to keep somewhere safe; "Load file" carries on from one
// (Andy, 5 Dec 2026). Loading keeps the game it replaces in BEFORE_LOAD_KEY, just in case.
//
// index.html calls SaveFile(game) once, handing over what it needs from the game (see there).

const BEFORE_LOAD_KEY = "linebyline-before-load";
const LOAD_RELOAD_MS = 600; // long enough to read "Loading your saved game..."

function SaveFile(game){
  const {$, SAVE_KEY} = game;

  $("export").addEventListener("click", () => {
    game.save();
    const file = {game:"Line by Line", savedOn:new Date().toISOString(), save:JSON.parse(localStorage.getItem(SAVE_KEY)||"null")};
    if(!file.save){ game.say("Nothing to save yet: pick your first station."); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], {type:"application/json"}));
    a.download = `line-by-line-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    game.say(`Saved to a file called ${a.download}, in your Downloads. Keep it somewhere safe; "Load file" carries on from it.`);
  });
  $("import").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = ""; // so picking the same file again still works
    if(f) loadFile(await f.text());
  });

  // A save file must hold a list of stations and a number of coins; anything else is turned away
  function loadFile(text){
    let data = null;
    try { data = JSON.parse(text); } catch(err){ data = null; }
    const s = data && data.save;
    const ok = s && Array.isArray(s.owned) && s.owned.every(id => typeof id === "string") && Number.isFinite(s.coins);
    if(!ok){ game.say("That file isn't a Line by Line save, so nothing has changed."); return; }
    try {
      localStorage.setItem(BEFORE_LOAD_KEY, localStorage.getItem(SAVE_KEY) || "");
      // Time since the file was made doesn't count as time away: no free coins for loading an old file
      localStorage.setItem(SAVE_KEY, JSON.stringify({...s, savedAt:Date.now()}));
    } catch(err){ game.say("Your browser wouldn't let the game store that save, so nothing has changed."); return; }
    game.freeze(); // the page reloads with the loaded save; don't let the old game save over it first
    game.say(`Loading your saved game: ${s.owned.length} stations and ${game.fmt(s.coins)} coins...`);
    setTimeout(() => location.reload(), LOAD_RELOAD_MS);
  }
}
