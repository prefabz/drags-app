const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), { EventEmitter } = require("events");
const { makeWords, number, ordinal, SLANG } = require("../voice/words.js"), { makeHost, answer, newer } = require("../voice/host.js"), { makeEngine, VOICES, DEFAULT, trim } = require("../voice/engine.js");
const dir = path.join(__dirname, "..", "voice", "data"), json = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), vocab = json("tokenizer.json").model.vocab, say = makeWords(json("us_gold.json"), json("us_silver.json"));
const known = (p) => [...p].every((c) => vocab[c] !== undefined);

test("numbers", () => { assert.deepEqual(["0", "7", "19", "42", "100", "1250", "2500", "10000", "1000000", "007"].map(number), ["zero", "seven", "nineteen", "forty two", "one hundred", "one thousand two hundred fifty", "twenty five hundred", "ten thousand", "one million", "zero zero seven"]); assert.deepEqual(["1", "2", "3", "20", "21", "112"].map(ordinal), ["first", "second", "third", "twentieth", "twenty first", "one hundred twelfth"]); });
test("chat words", () => {
  assert.equal(say("lol"), "lˈɑl."); assert.equal(say("gg"), "ʤˈi ʤˈi."); assert.equal(say("sooooo"), say("so")); assert.equal(say("PLEASE"), say("please")); assert.equal(say("pls"), say("please"));
  assert.equal(say("PixelQueen"), say("pixel queen")); assert.equal(say("pixelqueen"), say("pixel queen")); assert.equal(say("José"), say("Jose")); assert.equal(say("the apple").slice(0, 3), "ði "); assert.match(say("really???"), /\?$/);
  for (const w of Object.keys(SLANG)) assert.ok(known(say(w)) && say(w).length > 1, w);
});
test("another alphabet, only emojis, nothing: not this voice's", () => { for (const t of ["привет как дела", "مرحبا", "こんにちは", "😂😂", "", "...", null, undefined]) assert.equal(say(t), "", String(t)); assert.notEqual(say("lol 😂 привет"), undefined); });
test("whatever chat types, it comes out as sounds the model knows, quickly", () => {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8000; i++) { let x = ""; for (let n = rnd() * 60; n > 0; n--) x += String.fromCodePoint(rnd() < 0.75 ? 32 + Math.floor(rnd() * 95) : Math.floor(rnd() * 0xd7ff)); assert.ok(known(say(x)), JSON.stringify(x)); }
  const t = Date.now(); for (const x of ["a".repeat(240), "ha".repeat(120), "'".repeat(240), "1".repeat(240), "aA".repeat(120), "the".repeat(80), "x-".repeat(120)]) assert.ok(known(say(x))); assert.ok(Date.now() - t < 500);
});
test("nothing said: null; the quiet at both ends goes, loudness is evened out, never clipped", () => {
  assert.equal(trim(new Float32Array(24000)), null); assert.equal(trim(new Float32Array(24000).fill(NaN)), null);
  for (const loud of [0.05, 0.4, 3]) { const x = new Float32Array(48000); for (let i = 12000; i < 36000; i++) x[i] = Math.sin(i / 20) * loud; const y = trim(x); assert.ok(y.length > 24000 && y.length < 30000); assert.ok(Math.max(...y.slice(0, 20000)) <= 0.96); assert.ok(Math.abs(Math.sqrt(y.reduce((a, v) => a + v * v, 0) / y.length) - 0.13) < 0.02); }
});

const fake = () => { const all = []; const fork = () => { const p = new EventEmitter(); p.got = []; p.postMessage = (m) => p.got.push(m); p.kill = () => {}; all.push(p); return p; }; return { all, fork }; };
test("the voice's process dies: whoever waits hears it at once, it starts again, later each time", async () => {
  const f = fake(), waits = [], h = makeHost({ fork: f.fork, log() {}, now: () => 0, later: (fn, ms) => waits.push([fn, ms]) }); h.start();
  await assert.rejects(h.say("a"), /not ready/); f.all[0].emit("message", { ready: true }); assert.ok(h.ready());
  const p = h.say("hi", "v"); f.all[0].emit("exit", 1); await assert.rejects(p, /stopped/); assert.equal(h.ready(), false);
  waits[0][0](); f.all[1].emit("message", { ready: true }); assert.ok(h.ready()); f.all[1].emit("exit", 1); assert.deepEqual(waits.map((x) => x[1]), [2000, 4000]);
  h.stop(); waits[1][0](); assert.equal(f.all.length, 2, "closed: it stays closed");
});
test("too slow or too many: it says so in time, a late answer is ignored", async () => {
  const f = fake(), h = makeHost({ fork: f.fork, wait: 30, most: 2, log() {} }); h.start(); f.all[0].emit("message", { ready: true });
  const a = h.say("1"), b = h.say("2"); await assert.rejects(h.say("3"), /busy/); await assert.rejects(a, /too slow/); await assert.rejects(b, /too slow/);
  f.all[0].emit("message", { id: 1, wav: Buffer.from("x") }); const c = h.say("4"); f.all[0].emit("message", { id: f.all[0].got.at(-1).id, wav: Buffer.from("ok") }); assert.equal(String(await c), "ok"); h.stop();
});
test("what the page gets", async () => {
  const host = { ready: () => true, say: async (t, v) => (t === "slow" ? Promise.reject(new Error("busy")) : t ? Buffer.from(`${v}:${t}`) : null) }, get = (u) => answer(`drags-voice://app${u}`, host, () => "am_puck", "https://drags.lol");
  const r = await get("/ready"); assert.deepEqual(await r.json(), { ok: true, voice: "am_puck" }); assert.equal(r.headers.get("access-control-allow-origin"), "https://drags.lol");
  const s = await get("/say?t=hey%20you"); assert.deepEqual([s.status, s.headers.get("content-type"), await s.text()], [200, "audio/wav", "am_puck:hey you"]);
  assert.deepEqual([(await get("/say?t=")).status, (await get("/say?t=slow")).status, (await get("/x")).status], [422, 503, 404]);
});
test("which version is newer", () => { for (const [a, b, y] of [["v1.1.0", "1.0.1", true], ["1.0.1", "1.1.0", false], ["v1.10.0", "1.9.9", true], ["v1.1.0", "1.1.0", false], ["v2.0.0", "1.99.99", true]]) assert.equal(newer(a, b), y, a + b); });
test("the real voice: every voice says something, lines asked at once come out in order, the second time costs nothing", async () => {
  const e = await makeEngine({ ort: require("onnxruntime-node"), dir, threads: 4 });
  for (const v of Object.keys(VOICES)) { const w = await e.say("lol", v); assert.equal(w.toString("latin1", 0, 4), "RIFF"); assert.ok(w.length > 12000 && w.length < 100000, `${v} ${w.length}`); }
  const order = []; await Promise.all(["one", "two", "three"].map((t) => e.say(t).then(() => order.push(t)))); assert.deepEqual(order, ["one", "two", "three"]);
  const t = performance.now(); await e.say("LOL", "am_puck"); assert.ok(performance.now() - t < 20); assert.equal(await e.say("привет"), null); assert.ok(await e.say("nobody", "__proto__")); assert.equal(VOICES[DEFAULT], "Michael"); await e.close();
});
