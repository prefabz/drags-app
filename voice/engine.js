// the free voice (Kokoro, Apache-2.0) as the app runs it: text in, a WAV out, all on this PC. No network, no Electron in here,
// so the tests run the very same file. One line at a time: two at once would only make both late.
"use strict";
const fs = require("fs"), path = require("path");
const { makeWords } = require("./words.js");
const RATE = 24000;
// the ones people pick from. id -> name, all from the same model
const VOICES = { am_michael: "Michael", am_fenrir: "Fenrir", am_puck: "Puck", af_heart: "Heart", af_bella: "Bella", af_nicole: "Nicole (whisper)", bf_emma: "Emma", bm_george: "George" };
const DEFAULT = "am_michael";

function wav(f32) {
  const n = f32.length, b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, f32[i])) * 32767), 44 + i * 2);
  return b;
}
/** the model leaves about a third of a second of nothing at both ends: chat should answer at once. Some voices are twice as loud
 *  as others: every line comes out about equally loud, never clipped */
function trim(x, quiet = 0.003, head = 0.06, tail = 0.12) {
  let a = 0, z = x.length - 1; while (a < z && !(Math.abs(x[a]) >= quiet)) a++; while (z > a && !(Math.abs(x[z]) >= quiet)) z--;
  if (z - a < RATE * 0.05) return null; // nothing was said
  const y = x.slice(Math.max(0, a - Math.round(head * RATE)), Math.min(x.length, z + Math.round(tail * RATE)));
  let peak = 0, sum = 0; for (const v of y) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  const g = Math.min(0.95 / peak, 0.13 / Math.sqrt(sum / y.length)); for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}

/** ort: onnxruntime. dir: where the model, the voices and the words are */
async function makeEngine({ ort, dir, threads = 2, keep = 200 }) {
  const read = (f) => fs.readFileSync(path.join(dir, f)), json = (f) => JSON.parse(read(f).toString("utf8"));
  const vocab = json("tokenizer.json").model.vocab, sounds = makeWords(json("us_gold.json"), json("us_silver.json"));
  const session = await ort.InferenceSession.create(path.join(dir, "model_quantized.onnx"), { executionProviders: ["cpu"], intraOpNumThreads: threads, interOpNumThreads: 1 });
  const styles = new Map(), done = new Map(); let last = Promise.resolve();
  const style = (v) => { if (!styles.has(v)) { const b = read(path.join("voices", `${v}.bin`)); styles.set(v, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))); } return styles.get(v); };
  async function make(ids, voice) {
    const n = ids.length, st = style(voice), at = Math.min(n, st.length / 256 - 1) * 256;
    const feeds = { input_ids: new ort.Tensor("int64", BigInt64Array.from([0, ...ids, 0].map(BigInt)), [1, n + 2]), style: new ort.Tensor("float32", st.slice(at, at + 256), [1, 256]), speed: new ort.Tensor("float32", Float32Array.of(1.05), [1]) };
    const x = trim((await session.run(feeds)).waveform.data);
    return x && wav(x);
  }
  /** a WAV, or null when there's nothing in the line this voice can say */
  function say(text, voice) {
    const v = Object.prototype.hasOwnProperty.call(VOICES, voice) ? voice : DEFAULT;
    const ids = [...sounds(String(text ?? "").slice(0, 240))].map((c) => vocab[c]).filter((x) => x !== undefined).slice(0, 508);
    if (ids.length < 2) return Promise.resolve(null);
    const key = `${v} ${ids.join(",")}`, had = done.get(key);
    if (had) { done.delete(key); done.set(key, had); return Promise.resolve(had); } // said before: nothing to work out
    const p = last.then(() => done.get(key) ?? make(ids, v)).then((b) => { if (b) { done.set(key, b); if (done.size > keep) done.delete(done.keys().next().value); } return b; });
    last = p.catch(() => {});
    return p;
  }
  return { say, voices: VOICES, close: () => session.release?.() };
}
module.exports = { makeEngine, VOICES, DEFAULT, wav, trim };
