// the voice runs in a process of its own: working out a line never freezes the app, and if it ever dies the app starts it again
"use strict";
const os = require("os"), { makeEngine } = require("./engine.js");
const [dir, threads] = [process.argv[2], Number(process.argv[3]) || 2];
try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {} // the game and LIVE Studio go first
const port = process.parentPort;
makeEngine({ ort: require("onnxruntime-node"), dir, threads }).then(async (e) => {
  await e.say("Hello there.", process.argv[4]); // the first line is the slow one: not in front of the viewers
  port.on("message", ({ data: { id, text, voice } }) => e.say(text, voice).then((wav) => port.postMessage({ id, wav }), (err) => port.postMessage({ id, err: String(err?.message ?? err).slice(0, 200) })));
  port.postMessage({ ready: true });
}).catch((err) => { console.error("voice:", err); process.exit(1); });
