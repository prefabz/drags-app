// npm run voice: gets the free voice into voice/data (99 MB, not in git). Every file is pinned to a version and checked, so a build is always the same
import { createHash } from "node:crypto"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "voice", "data"), list = JSON.parse(fs.readFileSync(path.join(dir, "..", "files.json"), "utf8"));
const sum = (b) => createHash("sha256").update(b).digest("hex");
for (const [f, { url, sha256 }] of Object.entries(list)) {
  const to = path.join(dir, f); if (fs.existsSync(to) && sum(fs.readFileSync(to)) === sha256) continue;
  const r = await fetch(url), b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || sum(b) !== sha256) { console.error(`${f}: not the file we expect (${r.status})`); process.exit(1); }
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b); console.log("got", f);
}
console.log("voice files: all here");
