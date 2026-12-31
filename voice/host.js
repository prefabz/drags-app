// the app's side of the voice: starts it, asks it, gives up on it in time, starts it again. `fork` makes the process (a pretend one in the tests)
"use strict";
function makeHost({ fork, wait = 6000, most = 6, log = console.error, now = Date.now, later = setTimeout }) {
  let p = null, ready = false, n = 0, stopped = false, falls = [];
  const asked = new Map();
  const drop = (why) => { for (const [, a] of asked) { clearTimeout(a.t); a.no(new Error(why)); } asked.clear(); };
  function start() {
    if (stopped) return;
    const me = (p = fork()); ready = false;
    me.on("message", (m) => {
      if (me !== p) return;
      if (m.ready) { ready = true; return; }
      const a = asked.get(m.id); if (!a) return;
      asked.delete(m.id); clearTimeout(a.t); if (m.err) a.no(new Error(m.err)); else a.ok(m.wav ? Buffer.from(m.wav) : null);
    });
    me.on("exit", (code) => {
      if (me !== p || stopped) return;
      p = null; ready = false; drop("the voice stopped");
      falls = falls.filter((t) => now() - t < 600_000); falls.push(now());
      const s = Math.min(300, 2 ** falls.length); log(`voice: stopped (${code}), again in ${s} s`); // 2 s, 4, 8 ... 5 min
      later(start, s * 1000);
    });
  }
  return {
    start, ready: () => ready,
    /** a WAV; null: nothing in it this voice can say. Throws when it can't right now: whoever asked uses another voice */
    say(text, voice) {
      if (!ready || asked.size >= most) return Promise.reject(new Error(ready ? "busy" : "not ready"));
      const id = ++n;
      return new Promise((ok, no) => {
        const t = setTimeout(() => { asked.delete(id); no(new Error("too slow")); }, wait);
        asked.set(id, { ok, no, t }); try { p.postMessage({ id, text, voice }); } catch (e) { clearTimeout(t); asked.delete(id); no(e); }
      });
    },
    stop() { stopped = true; ready = false; drop("closing"); try { p?.kill(); } catch {} p = null; },
  };
}
/** the answer to drags-voice://app/... */
async function answer(url, host, picked, origin) {
  const u = new URL(url), h = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store" }, j = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (u.pathname === "/ready") return j({ ok: host.ready(), voice: picked() });
  if (u.pathname !== "/say") return j({ error: "unknown" }, 404);
  try {
    const wav = await host.say((u.searchParams.get("t") ?? "").slice(0, 240), u.searchParams.get("v") || picked());
    return wav ? new Response(wav, { headers: { ...h, "Content-Type": "audio/wav", "Content-Length": String(wav.length) } }) : j({ error: "not a line for this voice" }, 422);
  } catch (e) { return j({ error: String(e.message) }, 503); }
}
/** "1.10.0" is newer than "1.9.2" */
const newer = (a, b) => { const x = String(a).replace(/^v/, "").split(".").map(Number), y = String(b).replace(/^v/, "").split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
module.exports = { makeHost, answer, newer };
