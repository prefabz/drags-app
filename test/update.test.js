const { test } = require("node:test"), assert = require("node:assert/strict"), { EventEmitter } = require("node:events");
const { makeUpdate, LIVE_WAIT, LIVE_MOST } = require("../update.js");
/** a made-up updater: has = the version on GitHub, bad = what goes wrong */
function world({ has = "", bad = {}, live = async () => false } = {}) {
  const u = Object.assign(new EventEmitter(), { asked: 0, loads: 0, checkForUpdates: async () => { u.asked++; if (bad.check) throw new Error("no internet"); return has ? { isUpdateAvailable: true, updateInfo: { version: has } } : { isUpdateAvailable: false }; }, downloadUpdate: async () => { u.loads++; if (bad.load) throw new Error("sha512 mismatch"); } });
  const waits = [], out = { ready: [], stuck: [] };
  const up = makeUpdate({ updater: u, live, ready: (v) => out.ready.push(v), stuck: (v) => out.stuck.push(v), later: (f, ms) => { waits.push(ms); setImmediate(f); } });
  return { u, up, out, waits };
}
test("nothing new: nothing happens", async () => { const w = world(); await w.up.look(); assert.deepEqual([w.u.loads, w.out], [0, { ready: [], stuck: [] }]); });
test("a new version: downloaded once, put in when the app closes, never by itself", async () => {
  const w = world({ has: "1.2.0" }); assert.equal(w.u.autoInstallOnAppQuit, true); assert.equal(w.u.autoDownload, false); assert.equal(w.u.allowDowngrade, false);
  await w.up.look(); await w.up.look(); assert.deepEqual([w.u.loads, w.out.ready, w.up.got()], [1, ["1.2.0"], "1.2.0"]);
});
test("LIVE: it waits, and comes right after", async () => { let n = 5; const w = world({ has: "1.2.0", live: async () => n-- > 0 }); await w.up.look(); assert.deepEqual([w.waits, w.u.loads], [Array(5).fill(LIVE_WAIT), 1]); });
test("a LIVE that never seems to end holds it up for half a day at most; not knowing doesn't", async () => {
  const w = world({ has: "1.2.0", live: async () => true }); await w.up.look(); assert.deepEqual([w.waits.length, w.u.loads], [LIVE_MOST / LIVE_WAIT, 1]);
  const x = world({ has: "1.2.0", live: async () => { throw new Error("?"); } }); await x.up.look(); assert.equal(x.u.loads, 1);
});
test("no internet: quiet, however often. A download that keeps failing: said once, and it goes on trying", async () => {
  const w = world({ has: "1.2.0", bad: { check: true } }); for (let i = 0; i < 9; i++) await w.up.look(); assert.deepEqual(w.out.stuck, []);
  const bad = { load: true }, x = world({ has: "1.2.0", bad }); for (let i = 0; i < 9; i++) await x.up.look(); assert.deepEqual([x.out.stuck, x.u.loads], [["1.2.0"], 9]);
  bad.load = false; await x.up.look(); assert.deepEqual(x.out.ready, ["1.2.0"]);
});
test("an error nobody waits for doesn't end the app; two looks at once are one", async () => { const w = world({ has: "1.2.0" }); w.u.emit("error", new Error("x")); await Promise.all([w.up.look(), w.up.look()]); assert.equal(w.u.loads, 1); });
test("how often it looks: every 6 hours, half an hour after something went wrong, and never 200 MB every half hour for good", async () => {
  const run = async (o) => { const w = world(o); let n = 0; const waits = []; const up = makeUpdate({ updater: w.u, live: async () => false, ready() {}, stuck() {}, later: (f, ms) => { waits.push(ms / 60_000); if (++n < 7) setImmediate(f); } }); up.start(); await new Promise((r) => setTimeout(r, 60)); return waits.slice(1); };
  assert.deepEqual(await run({}), Array(6).fill(360)); assert.deepEqual(await run({ has: "1.2.0", bad: { load: true } }), [30, 30, 360, 360, 360, 360]); assert.deepEqual(await run({ bad: { check: true } }), Array(6).fill(30));
});
