// drags.lol desktop app: the whole drags.lol site in its own window, and the streamer's TTS + Sound Alerts playing from
// this app in the background. LIVE Studio lists it under Audio mixer -> Application as "drags.lol", so Desktop audio
// can stay muted (keeps Discord etc. off stream). Everything is the live site: site fixes show up here by themselves.
const { app, BrowserWindow, ipcMain, shell, session, dialog, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

const SITE = "https://drags.lol";
const SB_HOST = "bttlhurznxlxkhndyxrx.supabase.co";
app.setAppUserModelId("lol.drags.app");
// dev testing only (never in the installed app): --room=<room> skips the login lookup, runs with its own profile and a
// hidden site window, and logs what it would show
const TEST_ROOM = !app.isPackaged && (process.argv.find((a) => a.startsWith("--room=")) || "").slice(7).replace(/[^a-z0-9]/gi, "");
if (TEST_ROOM) app.setPath("userData", path.join(app.getPath("temp"), "drags-app-test"));
if (!app.requestSingleInstanceLock()) app.quit();

const CFG = () => path.join(app.getPath("userData"), "config.json");
const load = () => { try { return JSON.parse(fs.readFileSync(CFG(), "utf8")); } catch { return {}; } };
const save = () => { try { fs.writeFileSync(CFG(), JSON.stringify(cfg)); } catch {} };
let cfg = { tts: true, sounds: true };

let win = null, setupWin = null, room = null, auth = null, findT = null;
const players = { tts: null, sounds: null };
const LINKS = {
  tts: (r) => `${SITE}/overlay/tts/${r}?mode=cmd&voice=en-US-Standard-J`,
  sounds: (r) => `${SITE}/overlay/alerts/${r}?only=sound`,
};

// ---- background players: the site's own overlay pages in hidden windows ----
function startPlayer(kind) {
  stopPlayer(kind);
  if (!room || !cfg[kind]) return;
  const w = new BrowserWindow({
    show: false, width: 640, height: 360, skipTaskbar: true,
    webPreferences: { backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", contextIsolation: true, sandbox: true },
  });
  players[kind] = w;
  const wc = w.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e, url) => { if (!url.startsWith(`${SITE}/overlay/`)) e.preventDefault(); });
  // no internet / site hiccup: keep trying, a LIVE tool must come back by itself
  const again = () => { if (players[kind] === w) setTimeout(() => { if (players[kind] === w) startPlayer(kind); }, 5000); };
  wc.on("did-fail-load", (_e, code) => { if (code !== -3) again(); });
  wc.on("render-process-gone", again);
  w.loadURL(LINKS[kind](room));
}
function stopPlayer(kind) { const w = players[kind]; players[kind] = null; if (w && !w.isDestroyed()) w.destroy(); }
function restartPlayers() { startPlayer("tts"); startPlayer("sounds"); sendSetup(); }

// ---- which streamer is logged in: read from the site's own Supabase calls (no keys stored in the app) ----
function hookAuth() {
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [`https://${SB_HOST}/*`] }, (d, cb) => {
    const h = d.requestHeaders, key = h.apikey || h.Apikey, bearer = h.Authorization || h.authorization;
    if (key && bearer && bearer !== `Bearer ${key}`) {
      if (!auth || auth.bearer !== bearer) { auth = { key, bearer }; clearTimeout(findT); findT = setTimeout(findRoom, 500); }
    } else if (key && bearer === `Bearer ${key}` && auth && d.webContentsId === (win && win.webContents.id)) {
      // logged out on the site: stop playing that streamer's sounds
      auth = null; clearTimeout(findT); if (room) { room = null; restartPlayers(); }
    }
    cb({ requestHeaders: h });
  });
}
function jwtSub(bearer) {
  try { return JSON.parse(Buffer.from(bearer.split(" ")[1].split(".")[1], "base64url").toString()).sub; } catch { return null; }
}
async function findRoom() {
  if (!auth) return;
  const uid = jwtSub(auth.bearer);
  if (!uid) return;
  try {
    const r = await fetch(`https://${SB_HOST}/rest/v1/stream_hosts?select=room&user_id=eq.${encodeURIComponent(uid)}`, { headers: { apikey: auth.key, Authorization: auth.bearer } });
    if (!r.ok) return;
    const rows = await r.json();
    const next = rows && rows[0] && /^[a-z0-9]{4,12}$/i.test(rows[0].room) ? rows[0].room : null;
    if (next !== room) { room = next; restartPlayers(); }
  } catch {}
}

// ---- the setup screen (how to add it to LIVE Studio, on/off for each sound) ----
function sendSetup() { if (setupWin && !setupWin.isDestroyed()) setupWin.webContents.send("state", { room, tts: cfg.tts, sounds: cfg.sounds }); }
function openSetup() {
  if (setupWin && !setupWin.isDestroyed()) { setupWin.focus(); return; }
  setupWin = new BrowserWindow({
    width: 500, height: 950, minWidth: 440, minHeight: 640, parent: win || undefined, title: "drags.lol app setup", backgroundColor: "#0d100b",
    icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  setupWin.removeMenu();
  setupWin.loadFile(path.join(__dirname, "ui.html"));
  setupWin.on("closed", () => { setupWin = null; });
  const shot = !app.isPackaged && (process.argv.find((a) => a.startsWith("--shot=")) || "").slice(7);
  if (shot) setupWin.webContents.once("did-finish-load", () => setTimeout(async () => { fs.writeFileSync(shot, (await setupWin.webContents.capturePage()).toPNG()); app.quit(); }, 1500));
}
ipcMain.handle("state", () => ({ room, tts: cfg.tts, sounds: cfg.sounds }));
ipcMain.handle("set", (_e, kind, on) => { if (kind !== "tts" && kind !== "sounds") return; cfg[kind] = !!on; cfg.seen = true; save(); startPlayer(kind); sendSetup(); });
ipcMain.handle("done", () => { cfg.seen = true; save(); if (setupWin) setupWin.close(); });
ipcMain.handle("test", async () => {
  const w = players.tts;
  if (!room || !w || w.isDestroyed()) return false;
  try { await w.webContents.executeJavaScript(`new Audio(${JSON.stringify(`${SITE}/api/live/tts?room=${room}&prev=1`)}).play().then(() => true)`); return true; } catch { return false; }
});

// ---- the main window: the site itself ----
const ours = (url) => { try { const u = new URL(url); return u.protocol === "https:" && /^(www\.)?drags\.lol$/.test(u.hostname); } catch { return false; } };
const authHost = (url) => { try { return /(^|\.)discord\.com$|(^|\.)supabase\.co$/.test(new URL(url).hostname); } catch { return false; } };
function googleNote() {
  if (TEST_ROOM) { console.log("TEST google-note"); return; }
  dialog.showMessageBox(win, {
    type: "info", title: "Sign in with your email", buttons: ["OK"],
    message: "Google sign-in doesn't work inside apps (Google blocks it).",
    detail: "Use \"Continue with email\" instead and type the 6-digit code. Same email = same drags.lol account.",
  });
}
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 420, minHeight: 600, title: "drags.lol", backgroundColor: "#0d100b", show: !TEST_ROOM,
    icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  const wc = win.webContents;
  // drags.lol pages + the Discord / email sign-in stay in the app; Google sign-in can't; everything else opens in the browser
  const route = (e, url) => {
    if (ours(url) || authHost(url)) return;
    e.preventDefault();
    if (/accounts\.google\.com/.test(url)) { googleNote(); return; }
    if (TEST_ROOM) { console.log("TEST external", url); return; }
    if (/^https?:/.test(url)) shell.openExternal(url);
  };
  wc.on("will-navigate", route);
  wc.on("will-redirect", route);
  wc.setWindowOpenHandler(({ url }) => {
    if (ours(url)) { wc.loadURL(url); return { action: "deny" }; }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  wc.on("page-title-updated", (e) => { e.preventDefault(); win.setTitle("drags.lol"); });
  wc.on("did-fail-load", (_e, code, _d, url, main) => {
    if (main && code !== -3) setTimeout(() => { if (win && !win.isDestroyed()) wc.loadURL(url && ours(url) ? url : `${SITE}/stream`); }, 4000);
  });
  win.loadURL(cfg.last && ours(cfg.last) ? cfg.last : `${SITE}/stream`);
  wc.on("did-navigate", (_e, url) => { if (ours(url) && !/\/overlay\//.test(url)) { cfg.last = url; save(); } });
  win.on("closed", () => { win = null; app.quit(); });
  // dev only: --shotmain=<file.png> saves a picture of the site window
  const shot = !app.isPackaged && (process.argv.find((a) => a.startsWith("--shotmain=")) || "").slice(11);
  if (shot) wc.once("did-finish-load", () => setTimeout(async () => { fs.writeFileSync(shot, (await wc.capturePage()).toPNG()); app.quit(); }, 5000));
}

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "App", submenu: [
      { label: "LIVE Studio sound setup", click: openSetup },
      { label: "Stream tools", click: () => win && win.loadURL(`${SITE}/stream`) },
      { label: "Reload", accelerator: "F5", click: () => win && win.webContents.reload() },
      { type: "separator" },
      { label: "Quit", role: "quit" },
    ] },
    { label: "Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    { label: "View", submenu: [{ role: "zoomIn" }, { role: "zoomOut" }, { role: "resetZoom" }, { role: "togglefullscreen" }] },
  ]));
}

// LIVE Studio's Application list only shows apps that have sound playing, so the app keeps a silent sound channel open
// from the start: "drags.lol" can be added in LIVE Studio before anyone logs in or any TTS plays
let keep = null;
function keepAudio() {
  keep = new BrowserWindow({ show: false, skipTaskbar: true, webPreferences: { backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", sandbox: true } });
  // a 10 Hz tone at -80 dB: nobody can hear it, but Windows counts the app as playing (pure silence doesn't count)
  const js = "(()=>{const c=new AudioContext();const o=c.createOscillator();o.frequency.value=10;const g=c.createGain();g.gain.value=0.0001;o.connect(g).connect(c.destination);o.start();setInterval(()=>{if(c.state!=='running')c.resume()},2000);return true})()";
  keep.loadURL("about:blank").then(() => keep.webContents.executeJavaScript(js)).catch(() => {});
  keep.webContents.on("render-process-gone", () => setTimeout(() => { if (keep && !keep.isDestroyed()) keep.destroy(); keepAudio(); }, 2000));
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  cfg = { ...cfg, ...load() };
  menu();
  hookAuth();
  keepAudio();
  createWindow();
  if (TEST_ROOM) {
    room = TEST_ROOM; restartPlayers();
    for (const k of ["tts", "sounds"]) players[k] && players[k].webContents.on("did-finish-load", () => console.log("TEST player loaded", k));
    setTimeout(async () => { const w = players.tts; const r = await w.webContents.executeJavaScript(`new Audio(${JSON.stringify(`${SITE}/api/live/tts?room=${TEST_ROOM}&prev=1`)}).play().then(() => "played", (e) => "fail " + e)`); console.log("TEST preview", r); }, 8000);
    // the Google button and an outside link, as the site window would hit them
    setTimeout(() => { win.webContents.executeJavaScript(`location.href = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x"`); }, 12000);
    setTimeout(() => { win.webContents.executeJavaScript(`location.href = "https://www.tiktok.com/@prefabz"`); }, 13000);
    setTimeout(() => console.log("TEST site url", win.webContents.getURL()), 15000);
    return;
  }
  if (!cfg.seen || process.argv.some((a) => a.startsWith("--shot="))) openSetup();
});
app.on("window-all-closed", () => app.quit());
