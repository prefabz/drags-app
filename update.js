// The app updates itself: looks for a newer version on GitHub, downloads it in the background, and puts it in when the app is closed. Never
// while they're LIVE (200 MB can make a stream stutter), and it never closes the app by itself. Tests: test/update.test.js
const FIRST = 20_000, EVERY = 6 * 3600_000, LIVE_WAIT = 10 * 60_000, LIVE_MOST = 12 * 3600_000, TRIES = 3;
/** updater = electron-updater's autoUpdater. live = are they LIVE right now (can't tell: false). ready = it's here, waits for the app to close.
 *  stuck = it didn't work a few times in a row: tell them where to get it */
function makeUpdate({ updater, live, ready, stuck, log = () => {}, later = setTimeout }) {
  let fails = 0, got = "", busy = false, told = "", soon = false;
  updater.autoDownload = false; updater.autoInstallOnAppQuit = true; updater.allowDowngrade = false; updater.logger = null;
  updater.on("error", () => {}); // (every call below hears about its own; without this one it would end the app)
  async function look() {
    if (busy || got) return;
    busy = true; soon = false; let v = "";
    try {
      const r = await updater.checkForUpdates();
      if (r?.isUpdateAvailable) {
        v = r.updateInfo.version;
        for (let w = 0; w < LIVE_MOST && (await live().catch(() => false)); w += LIVE_WAIT) { log("LIVE: the update waits"); await new Promise((ok) => later(ok, LIVE_WAIT)); }
        await updater.downloadUpdate(); got = v; fails = 0; log(`update ${v} is here`); ready(v);
      }
    } catch (e) {
      log(`update: ${String(e?.message ?? e).slice(0, 200)}`);
      // (no internet, or GitHub down: v is empty, and there is nothing to tell them)
      if (v && ++fails >= TRIES && told !== v) { told = v; stuck(v); }
      soon = fails < TRIES; // (each try can be 200 MB: after a few, back to the usual pace)
    } finally { busy = false; }
  }
  const again = () => later(async () => { await look(); again(); }, soon ? EVERY / 12 : EVERY);
  return { start() { later(async () => { await look(); again(); }, FIRST); }, look, got: () => got };
}
module.exports = { makeUpdate, FIRST, EVERY, LIVE_WAIT, LIVE_MOST };
