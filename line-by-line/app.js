// Line by Line as an app you install on a PC or phone (Andy, 12 Dec 2026). Runs first, before the
// map library, so the "needs its web server" note still shows if that gets stuck.
//  - Opened straight from the disk (file:///...), the browser won't let the game load its data.
//  - The service worker (sw.js) lets the installed app open with no internet.
//  - The browser is asked to keep the game for good, so it's never cleared to free up space.
//  - An "Install app" button appears at the bottom of the panel when the browser offers it.

if(location.protocol === "file:"){
  document.getElementById("msg").textContent = "The game needs its little web server. Start it (see README), then open http://localhost:8000";
  document.getElementById("src").textContent = "Not loaded";
} else {
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("sw.js").catch(err => console.warn("No offline copy:", err));
  }
  // Installed apps are usually allowed this straight away; in a browser tab it may say no, which
  // only means the browser could clear the game if the device runs out of space.
  if(navigator.storage && navigator.storage.persist){
    navigator.storage.persisted().then(kept => kept || navigator.storage.persist()).catch(() => {});
  }
  offerInstall();
}

// The browser says when the game can be installed (Chrome and Edge, on a PC or Android). Until then,
// and once it's installed, there's no button.
function offerInstall(){
  let offer = null;
  const btn = document.createElement("button");
  btn.className = "fbtn install";
  btn.textContent = "Install app";
  btn.title = "Put Line by Line on this device as an app, with its own icon and window";
  btn.hidden = true;
  document.querySelector(".foot .btns").prepend(btn);
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); // our own button instead of the browser's pop-up
    offer = e;
    btn.hidden = false;
  });
  btn.addEventListener("click", async () => {
    if(!offer) return;
    offer.prompt();
    await offer.userChoice;
    offer = null;
    btn.hidden = true;
  });
  window.addEventListener("appinstalled", () => { offer = null; btn.hidden = true; });
}
