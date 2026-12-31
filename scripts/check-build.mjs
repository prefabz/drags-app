// npm run check: starts the program that was just packaged (its own throwaway profile, almost silent) and makes it say a line. What works from
// the source can still be missing in the installer (it was, 12-30), so no build goes out without this
import { spawn, execFileSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const exe = path.resolve("dist/win-unpacked/drags.lol.exe"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "drags-check-")), port = 9300 + Math.floor(Math.random() * 600);
const p = spawn(exe, [`--user-data-dir=${dir}`, `--remote-debugging-port=${port}`], { stdio: ["ignore", "ignore", "pipe"] }); let err = ""; p.stderr.on("data", (d) => { err += d; });
const end = (ok, say) => { console.log(ok ? "OK" : "BROKEN", say); if (!ok) console.log(err.split("\n").filter((l) => /voice/i.test(l)).slice(0, 5).join("\n")); try { execFileSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" }); } catch {} setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit(ok ? 0 : 1); }, 800); };
setTimeout(() => end(false, "no answer in 45 s"), 45_000);
const js = `(async () => { let r = {}; for (let i = 0; i < 40 && !r.ok; i++) { r = await fetch("drags-voice://app/ready").then((x) => x.json(), () => ({})); if (!r.ok) await new Promise((k) => setTimeout(k, 500)); }
  if (!r.ok) return "the voice never got ready"; const a = new Audio("drags-voice://app/say?t=" + encodeURIComponent("this is the installed app")); a.volume = 0.01; return new Promise((ok) => { a.onended = () => ok("said it, " + a.duration.toFixed(1) + " s"); a.onerror = () => ok("no sound"); a.play().catch((e) => ok(String(e))); }); })()`;
for (;;) {
  await new Promise((r) => setTimeout(r, 1000));
  const page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.url.startsWith("https://drags.lol/"))).catch(() => null); if (!page) continue;
  const w = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => { w.onopen = r; });
  w.onmessage = (m) => { const v = JSON.parse(m.data).result?.result?.value; if (v) end(/^said it/.test(v), v); };
  w.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: js, awaitPromise: true, userGesture: true } })); break;
}
