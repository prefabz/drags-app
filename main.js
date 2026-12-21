// drags.lol Audio: plays the streamer's drags.lol TTS from its own app, so TikTok LIVE Studio can add it under
// Applications -> "Add as audio source" while Desktop audio stays muted (keeps Discord etc. off stream).
// The TTS itself is the site's real TTS overlay page in a hidden window, so every site fix applies here too.
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs");

app.setAppUserModelId("lol.drags.audio");
if (!app.requestSingleInstanceLock()) app.quit();

const CFG = () => path.join(app.getPath("userData"), "config.json");
const load = () => { try { return JSON.parse(fs.readFileSync(CFG(), "utf8")); } catch { return {}; } };
const save = (c) => { try { fs.writeFileSync(CFG(), JSON.stringify(c)); } catch {} };

// only the TTS overlay link from drags.lol: https://drags.lol/overlay/tts/<room>?...
function parse(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (u.protocol !== "https:" || !/^(www\.)?drags\.lol$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/overlay\/tts\/([a-z0-9]{4,12})\/?$/i);
    if (!m) return null;
    u.searchParams.delete("here"); u.searchParams.delete("hs"); // the dashboard's own reader flags, never ours
    u.hostname = "drags.lol";
    return { link: u.toString(), room: m[1] };
  } catch { return null; }
}

let ui = null, player = null, cfg = {}, retry = null;

function startPlayer() {
  stopPlayer();
  const p = parse(cfg.link);
  if (!p) return;
  player = new BrowserWindow({
    show: false, width: 400, height: 300, skipTaskbar: true,
    webPreferences: { backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", contextIsolation: true, sandbox: true },
  });
  const wc = player.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e, url) => { if (!url.startsWith("https://drags.lol/overlay/tts/")) e.preventDefault(); });
  // no internet / site hiccup: try again in a bit, forever (it's a LIVE tool, it must come back by itself)
  wc.on("did-fail-load", (_e, code) => { if (code === -3) return; send("status", "retry"); clearTimeout(retry); retry = setTimeout(startPlayer, 5000); });
  wc.on("render-process-gone", () => { clearTimeout(retry); retry = setTimeout(startPlayer, 3000); });
  wc.on("did-finish-load", () => send("status", "on"));
  player.loadURL(p.link);
}
function stopPlayer() {
  clearTimeout(retry);
  if (player && !player.isDestroyed()) player.destroy();
  player = null;
}
const send = (ch, v) => { if (ui && !ui.isDestroyed()) ui.webContents.send(ch, v); };

ipcMain.handle("state", () => { const p = parse(cfg.link); return { room: p ? p.room : null }; });
ipcMain.handle("start", (_e, raw) => {
  const p = parse(raw);
  if (!p) return { ok: false };
  cfg.link = p.link; save(cfg); startPlayer();
  return { ok: true, room: p.room };
});
ipcMain.handle("change", () => { stopPlayer(); delete cfg.link; save(cfg); return true; });
// one fixed test line through the same app, so the streamer can check LIVE Studio picks it up
ipcMain.handle("test", async () => {
  const p = parse(cfg.link);
  if (!p || !player || player.isDestroyed()) return false;
  const src = `https://drags.lol/api/live/tts?room=${p.room}&prev=1`;
  try { await player.webContents.executeJavaScript(`new Audio(${JSON.stringify(src)}).play().then(() => true)`); return true; } catch { return false; }
});
ipcMain.handle("site", () => shell.openExternal("https://drags.lol/dashboard"));

app.on("second-instance", () => { if (ui) { if (ui.isMinimized()) ui.restore(); ui.show(); ui.focus(); } });
// dev check only: --selftest=<room> plays the fixed preview line very quietly from the player and quits after 8 s
// (so Windows' per-app audio list can be checked without opening anyone's live TTS)
const self = (process.argv.find((a) => a.startsWith("--selftest=")) || "").slice(11).replace(/[^a-z0-9]/gi, "");
app.whenReady().then(() => {
  if (self) {
    player = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", sandbox: true } });
    player.loadURL("about:blank").then(() => player.webContents.executeJavaScript(
      `(() => { const a = new Audio("https://drags.lol/api/live/tts?room=${self}&prev=1"); a.volume = 0.04; a.loop = true; return a.play().then(() => "playing", (e) => "fail " + e); })()`,
    )).then((r) => { console.log("selftest:", r); });
    setTimeout(() => app.quit(), 8000);
    return;
  }
  cfg = load();
  ui = new BrowserWindow({
    width: 480, height: 740, minWidth: 420, minHeight: 640, title: "drags.lol Audio", backgroundColor: "#0d100b",
    icon: path.join(__dirname, "build", "icon.png"), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  ui.removeMenu();
  ui.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  ui.loadFile(path.join(__dirname, "ui.html"));
  // dev only: --shot=<file.png> saves a picture of the window and quits
  const shot = !app.isPackaged && (process.argv.find((a) => a.startsWith("--shot=")) || "").slice(7);
  if (shot) ui.webContents.once("did-finish-load", () => setTimeout(async () => { fs.writeFileSync(shot, (await ui.webContents.capturePage()).toPNG()); app.quit(); }, 1500));
  ui.on("closed", () => { ui = null; app.quit(); });
  startPlayer();
});
app.on("window-all-closed", () => app.quit());
