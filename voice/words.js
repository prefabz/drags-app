// chat text -> the sounds the voice model says (12-30). The words come from the model's own dictionary (Misaki, Apache-2.0),
// what isn't in there is chat: slang, usernames, stretched words, typos. Those are looked up here, taken apart into words that
// are in there, or read letter by letter the way English is read. Nothing here can fail: worst case a word sounds a bit off.
"use strict";

// how streamers and viewers say it. A capital-letter list (B R B) is spelled, anything else is looked up again
const SLANG = {
  lol: "=lˈɑl", lmao: "=ləmˈW", lmfao: "=ləmfˈW", rofl: "=ɹˈɑfᵊl", omg: "O M G", wtf: "W T F", wth: "W T H", brb: "B R B", gg: "G G", ggs: "G G's", ggwp: "G G W P", gl: "good luck", hf: "have fun", glhf: "good luck have fun", afk: "A F K",
  idk: "I don't know", idc: "I don't care", ngl: "not gonna lie", tbh: "to be honest", fr: "for real", frfr: "for real for real", ong: "on god", imo: "in my opinion", imho: "in my opinion", ikr: "I know right", smh: "S M H", btw: "by the way", rn: "right now", asap: "as soon as possible",
  ty: "thank you", tysm: "thank you so much", thx: "thanks", tnx: "thanks", np: "no problem", yw: "you're welcome", pls: "please", plz: "please", plss: "please", ur: "your", u: "you", r: "are", y: "why", n: "and", k: "okay", kk: "okay", ok: "okay", w: "W", l: "L", ws: "W's", ls: "L's", f: "F",
  bc: "because", cuz: "=kˈʌz", coz: "=kˈʌz", cus: "=kˈʌz", tho: "though", thru: "through", gonna: "=ɡˈʌnə", wanna: "=wˈɑnə", gotta: "=ɡˈɑɾə", tryna: "=tɹˈInə", finna: "=fˈɪnə", lemme: "=lˈɛmi", gimme: "=ɡˈɪmi", dunno: "=dənˈO", kinda: "=kˈIndə", sorta: "=sˈɔɹɾə", ima: "=ˈImə", imma: "=ˈImə", yall: "=jˈɔl", "y'all": "=jˈɔl", aint: "ain't",
  dont: "don't", cant: "can't", wont: "won't", im: "I'm", ive: "I've", ill: "=ˈɪl", thats: "that's", whats: "what's", hows: "how's", wheres: "where's", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", wasnt: "wasn't", couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", havent: "haven't", youre: "you're", theyre: "they're", hes: "he's", shes: "she's", theres: "there's", lets: "let's",
  tiktok: "=tˈɪktˌɑk", youtube: "=jˈutˌub", yt: "YouTube", ig: "I G", insta: "=ˈɪnstə", dm: "D M", dms: "D M's", fyp: "F Y P", irl: "I R L", pov: "P O V", npc: "N P C", pfp: "P F P", vip: "V I P", mvp: "M V P", tts: "T T S", ai: "A I", fps: "F P S", pc: "P C", xp: "X P", hp: "H P", pvp: "P V P", rpg: "R P G", gpu: "G P U", cpu: "C P U", ps5: "P S five", ps4: "P S four", xbox: "=ˈɛksbˌɑks", roblox: "=ɹˈOblˌɑks", minecraft: "=mˈInkɹˌæft", fortnite: "=fˈɔɹtnˌIt", valorant: "=vˈælɚənt", gta: "G T A", cod: "=kˈɑd",
  rizz: "=ɹˈɪz", sus: "=sˈʌs", simp: "=sˈɪmp", yeet: "=jˈit", yolo: "=jˈOlO", bruh: "=bɹˈʌ", bro: "=bɹˈO", bros: "=bɹˈOz", sis: "=sˈɪs", bestie: "=bˈɛsti", goat: "goat", goated: "=ɡˈOtᵻd", pog: "=pˈɑɡ", poggers: "=pˈɑɡɚz", noob: "=nˈub", ez: "easy", skibidi: "=skˈɪbᵻdi", gyatt: "=ɡjˈɑt", sigma: "sigma", cringe: "=kɹˈɪnʤ", lowkey: "low key", highkey: "high key", deadass: "dead ass", af: "A F", lil: "little", ya: "=jə", yea: "=jˈæ", yeah: "=jˈæ", yep: "=jˈɛp", nah: "=nˈɑ", nope: "=nˈOp", yo: "=jˈO", hmm: "=hˈʌm", hm: "=hˈʌm", mhm: "=mhˈʌm", umm: "=ˈʌm", shh: "=ʃˈʌ", pfft: "=fˈʌt", ugh: "=ˈʌɡ", huh: "=hˈʌ", aww: "=ˈɔ", awww: "=ˈɔ", ahh: "=ˈɑ", ooh: "=ˈu", woah: "=wˈO", whoa: "=wˈO", yay: "=jˈA", hiya: "=hˈIjə", heyy: "hey", hii: "hi", sup: "=sˈʌp", wsg: "what's good", wyd: "what you doing", wya: "where you at", hbu: "how about you", hru: "how are you", ily: "I love you", ilysm: "I love you so much", jk: "just kidding", ttyl: "talk to you later", gn: "good night", gm: "good morning", ofc: "of course", omw: "on my way", tf: "the F", stfu: "S T F U", mf: "M F", gf: "girlfriend", bf: "boyfriend", bff: "B F F", vs: "versus", "w/": "with", abt: "about", ppl: "people", msg: "message", vid: "=vˈɪd", vids: "=vˈɪdz", fav: "=fˈAv", pic: "pick", pics: "picks", collab: "=kˈOlæb", nvm: "never mind", ik: "I know", istg: "I swear to god", iykyk: "if you know you know", fomo: "=fˈOmO", "2nite": "tonight", b4: "before", gr8: "great", m8: "mate", l8r: "later", drags: "=dɹˈæɡz",
};
const LETTER = { a: "ˈA", b: "bˈi", c: "sˈi", d: "dˈi", e: "ˈi", f: "ˈɛf", g: "ʤˈi", h: "ˈAʧ", i: "ˈI", j: "ʤˈA", k: "kˈA", l: "ˈɛl", m: "ˈɛm", n: "ˈɛn", o: "ˈO", p: "pˈi", q: "kjˈu", r: "ˈɑɹ", s: "ˈɛs", t: "tˈi", u: "jˈu", v: "vˈi", w: "dˈʌbᵊlju", x: "ˈɛks", y: "wˈI", z: "zˈi" };
const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = ", ,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety".split(",");
const upTo999 = (n) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${upTo999(n % 100)}` : ""}` : n >= 20 ? `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}` : ONES[n]);
/** 1250 -> one thousand two hundred fifty */
function number(s) {
  if (s.length > 12 || (s.length > 1 && s[0] === "0")) return [...s].map((d) => ONES[+d]).join(" ");
  let n = Number(s); if (!n) return "zero";
  if (n >= 1100 && n < 10_000 && n % 100 === 0 && n % 1000) return `${upTo999(n / 100)} hundred`;
  const out = []; for (const [v, w] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"], [1, ""]]) { const k = Math.floor(n / v); if (k) { out.push(upTo999(k), w); n -= k * v; } }
  return out.filter(Boolean).join(" ");
}
const ORD = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
const ordinal = (s) => { const w = number(s).split(" "), l = w.pop(); w.push(ORD[l] ?? (l.endsWith("y") ? `${l.slice(0, -1)}ieth` : `${l}th`)); return w.join(" "); };

// letters -> sounds for what no dictionary knows (made-up names). Longest first; [pattern, sound]. ^ start, $ end
const RULES = [["^kn", "n"], ["^wr", "ɹ"], ["^ps", "s"], ["^x", "z"], ["^y", "j"], ["tion", "ʃən"], ["sion", "ʒən"], ["ture", "ʧɚ"], ["ought", "ɔt"], ["aught", "ɔt"], ["ight", "It"], ["eigh", "A"], ["tch", "ʧ"], ["dge", "ʤ"], ["sch", "sk"], ["que$", "k"], ["ck", "k"], ["ch", "ʧ"], ["sh", "ʃ"], ["th", "θ"], ["ph", "f"], ["wh", "w"], ["gh", "ɡ"], ["ng", "ŋ"], ["qu", "kw"], ["nk", "ŋk"],
  ["eer", "ɪɹ"], ["ear", "ɪɹ"], ["air", "ɛɹ"], ["oor", "ɔɹ"], ["our", "ɔɹ"], ["are$", "ɛɹ"], ["ire$", "Iɹ"], ["ore$", "ɔɹ"], ["ure$", "jʊɹ"], ["ee", "i"], ["ea", "i"], ["oo", "u"], ["ou", "W"], ["ow$", "O"], ["ow", "W"], ["oi", "Y"], ["oy", "Y"], ["ia$", "iə"], ["ae", "A"], ["ai", "A"], ["ay", "A"], ["ey$", "i"], ["ei", "A"], ["ie$", "i"], ["ie", "i"], ["oa", "O"], ["oe$", "O"], ["au", "ɔ"], ["aw", "ɔ"], ["ew", "u"], ["ue$", "u"],
  ["ar", "ɑɹ"], ["er", "ɚ"], ["ir", "ɚ"], ["ur", "ɚ"], ["or", "ɔɹ"], ["le$", "ᵊl"], ["es$", "z"], ["e$", ""], ["y$", "i"], ["a$", "ə"], ["o$", "O"], ["i$", "i"], ["u$", "u"],
  ["bb", "b"], ["cc", "k"], ["dd", "d"], ["ff", "f"], ["gg", "ɡ"], ["ll", "l"], ["mm", "m"], ["nn", "n"], ["pp", "p"], ["rr", "ɹ"], ["ss", "s"], ["tt", "t"], ["zz", "z"], ["ce", "sɛ"], ["ci", "sɪ"], ["cy", "si"], ["ge$", "ʤ"], ["gi", "ʤɪ"]];
const ONE = { a: "æ", b: "b", c: "k", d: "d", e: "ɛ", f: "f", g: "ɡ", h: "h", i: "ɪ", j: "ʤ", k: "k", l: "l", m: "m", n: "n", o: "ɑ", p: "p", q: "k", r: "ɹ", s: "s", t: "t", u: "ʌ", v: "v", w: "w", x: "ks", y: "i", z: "z" };
const LONG = { a: "A", e: "i", i: "I", o: "O", u: "u" }, V = "AIOWYiuæɑɔɛɜɪʊʌəɚᵊᵻ", VOICELESS = "ptkfθ", HISS = "szʃʒʧʤ";
function sound(w) {
  let out = "", i = 0;
  while (i < w.length) {
    const rest = w.slice(i);
    // cake, like, home: a vowel, one consonant and an e at the end
    if (/^[aeiou][bcdfgklmnpstvz]e$/.test(rest)) { out += LONG[rest[0]]; i++; continue; }
    const r = RULES.find(([p]) => { const a = p[0] === "^", z = p.endsWith("$"), q = p.replace(/[\^$]/g, ""); return (!a || i === 0) && rest.startsWith(q) && (!z || rest.length === q.length) && !(p === "e$" && !out); });
    if (r) { out += r[1]; i += r[0].replace(/[\^$]/g, "").length; } else out += ONE[w[i++]] ?? "";
  }
  const at = [...out].findIndex((c) => V.includes(c)); // the stress on the first vowel that is one
  return at < 0 ? "" : out.slice(0, at) + "ˈ" + out.slice(at);
}

/** gold, silver: the two dictionaries, { word: sounds or { DEFAULT, VERB ... } } */
function makeWords(gold, silver) {
  const has = (d, w) => (Object.prototype.hasOwnProperty.call(d, w) ? d[w] : null);
  const raw = (w) => { const x = has(gold, w) ?? has(silver, w); return typeof x === "string" ? x : x?.DEFAULT ?? null; };
  const dict = (w) => raw(w) ?? raw(w[0].toUpperCase() + w.slice(1));
  const s = (p) => p + (HISS.includes(p.at(-1)) ? "ᵻz" : VOICELESS.includes(p.at(-1)) ? "s" : "z"), ed = (p) => p + ("td".includes(p.at(-1)) ? "ᵻd" : VOICELESS.includes(p.at(-1)) || "sʃʧ".includes(p.at(-1)) ? "t" : "d");
  /** in the dictionary, or a word that is with an ending on it */
  const known = (w) => {
    const d = dict(w); if (d) return d;
    if (w.length < 4) return null;
    let b;
    if (/'?s$/.test(w) && (b = dict(w.replace(/'?s$/, "")))) return s(b);
    if (w.endsWith("es") && (b = dict(w.slice(0, -2)))) return s(b);
    if (w.endsWith("ies") && (b = dict(`${w.slice(0, -3)}y`))) return s(b);
    const stems = (x) => [x, `${x}e`, ...(x.at(-1) === x.at(-2) ? [x.slice(0, -1)] : [])];
    for (const [end, f] of [["ed", ed], ["ing", (p) => `${p}ɪŋ`], ["in", (p) => `${p}ɪn`], ["in'", (p) => `${p}ɪn`], ["er", (p) => `${p}ɚ`], ["ers", (p) => `${p}ɚz`], ["y", (p) => `${p}i`], ["ly", (p) => `${p}li`]])
      if (w.endsWith(end) && w.length - end.length >= 3) for (const x of stems(w.slice(0, -end.length))) if ((b = dict(x))) return f(b);
    return null;
  };
  // pixelqueen -> pixel + queen. The fewest pieces win, nothing shorter than 3 letters
  const COMMON = new Set("the and big red ice fox cat dog boy man guy mrs mr its not one top pro max sir god sky sun fan fun hot his her you all day bad new old mad fat tiny real best love life king girl baby lord dark star wolf fire gold blue pink lady soul moon game play live".split(" "));
  const apart = (w) => {
    if (w.length < 6 || w.length > 24) return null;
    const best = Array(w.length + 1).fill(null); best[0] = [];
    for (let i = 0; i < w.length; i++) if (best[i]) for (let j = i + 3; j <= w.length; j++) { const x = w.slice(i, j); if ((x.length > 3 ? has(gold, x) : COMMON.has(x)) && (!best[j] || best[i].length + 1 < best[j].length)) best[j] = [...best[i], x]; }
    const b = best[w.length]; return b && b.length > 1 && b.length <= 4 ? b : null;
  };
  const spell = (w) => [...w].map((c) => LETTER[c] ?? "").filter(Boolean).join(" ");
  const say = (word, deep = 0) => {
    const w = word.toLowerCase();
    const sl = has(SLANG, w);
    if (sl && deep < 3) return sl[0] === "=" ? sl.slice(1) : sl.split(" ").map((x) => (/^[A-Z]$/.test(x) && x !== "I" ? LETTER[x.toLowerCase()] : /^[A-Z]'s$/.test(x) ? s(LETTER[x[0].toLowerCase()]) : say(x, deep + 1))).join(" ");
    if (w.length === 1) return LETTER[w] ?? "";
    if (/^[a-z]'s$/.test(w)) return s(LETTER[w[0]]); // W's
    const k = known(w); if (k) return k;
    // sooooo, yesss, heyyyy: the word without the extra letters
    if (/(.)\1/.test(w)) for (const x of [w.replace(/(.)\1{2,}/g, "$1$1"), w.replace(/(.)\1{2,}/g, "$1"), w.replace(/(.)\1+/g, "$1")]) { if (x === w) continue; if (has(SLANG, x)) return say(x, deep + 1); const y = x.length > 1 && known(x); if (y) return y; }
    if (/^(ha){2,}h?$/.test(w)) return "hˈɑhˌɑ"; if (/^(he){2,}h?$/.test(w)) return "hˈihˌi"; if (/^[asdfghjkl;]{6,}$/.test(w)) return "kˈibˌɔɹd smˈæʃ";
    if (!/[aeiouy]/.test(w)) return w.length <= 6 ? spell(w) : spell(w.slice(0, 6));
    if (word === word.toUpperCase() && w.length <= 3) return spell(w);
    const a = apart(w); if (a) return a.map((x) => known(x)).join(" ");
    return sound(w.replace(/(.)\1{2,}/g, "$1$1")) || spell(w.slice(0, 6));
  };
  const SMALL = { a: "ɐ", an: "ɐn", the: "ðə", to: "tə", and: "ænd", i: "I", "i'm": "Im" };
  /** a chat line -> sounds, "" when there is nothing in it this voice can say (another alphabet, only emojis) */
  return function sounds(text) {
    let t = String(text ?? "").normalize("NFKC").replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"').replace(/https?:\/\/\S+|www\.\S+/gi, " link ");
    const letters = t.match(/\p{L}/gu) ?? [], latin = t.match(/\p{Script=Latin}/gu) ?? [];
    if (letters.length && latin.length < letters.length * 0.6) return ""; // (Cyrillic, Arabic, Japanese ...: not this voice's)
    t = t.replace(/ß/g, "ss").replace(/[æ]/gi, "ae").replace(/[ø]/gi, "o").replace(/ł/gi, "l").normalize("NFD").replace(/\p{M}/gu, ""); // José -> Jose
    t = t.replace(/([$€£])\s?(\d[\d,]*)(\.\d\d)?/g, (_, c, n, d) => ` ${n}${d && d !== ".00" ? `${d}` : ""} ${c === "$" ? "dollars" : c === "€" ? "euros" : "pounds"} `)
      .replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/(\d)\s?%/g, "$1 percent").replace(/(\d+)\.(\d+)/g, (_, a, b) => `${a} point ${[...b].join(" ")}`).replace(/\b(\d+)x\b/gi, "$1 times").replace(/\bx(\d+)\b/gi, "times $1")
      .replace(/\b(\d+)(st|nd|rd|th)\b/gi, (_, n) => ordinal(n)).replace(/\b(\d+)k\b/gi, "$1 thousand").replace(/\b(\d+)m\b/gi, "$1 million")
      .replace(/<3+/g, " love ").replace(/&/g, " and ").replace(/@/g, " ").replace(/(\S)\+(?=\s|$)/g, "$1 plus").replace(/\+/g, " plus ").replace(/=/g, " equals ").replace(/#(?=\d)/g, " number ").replace(/\bw\/(?=\s)/gi, "with")
      .replace(/([.!?])[.!?]+/g, (m) => (m.includes("?") ? "?" : m[0])).replace(/[_/\\|~*#^<>[\]{}]+/g, " ");
    const out = []; let any = false;
    const toks = t.match(/[A-Za-z][A-Za-z']*|\d+|[.,!?;:—…]|-/g) ?? [];
    const flat = []; // PixelQueen99 -> Pixel Queen 99; OMG and McDonald stay whole
    for (const k of toks) { const parts = /^[A-Z]?[a-z']+(?:[A-Z][a-z']+)+$/.test(k) && !dict(k.toLowerCase()) ? k.match(/[A-Z]?[a-z']+/g) : [k]; flat.push(...parts); }
    for (let i = 0; i < flat.length; i++) {
      const k = flat[i];
      if (/^[.,!?;:—…]$/.test(k)) { if (out.length) out[out.length - 1] = out.at(-1).replace(/[.,!?;:—…]$/, "") + (k === "…" ? "." : k); continue; }
      if (k === "-") continue;
      if (/^\d+$/.test(k)) { any = true; for (const w of number(k).split(" ")) out.push(known(w) ?? sound(w)); continue; }
      const w = k.replace(/^'+|'+$/g, ""), lw = w.toLowerCase(); if (!w) continue;
      let p = Object.prototype.hasOwnProperty.call(SMALL, lw) && flat.length > 1 ? SMALL[lw] : say(w);
      if (lw === "the" || lw === "to") { const nx = flat[i + 1]; const np = nx && /[A-Za-z]/.test(nx) ? say(nx).replace(/[ˈˌ]/g, "") : ""; if (np && V.includes(np[0])) p = lw === "the" ? "ði" : "tʊ"; }
      if (p) { out.push(p); any = true; }
    }
    if (!any) return "";
    const r = out.join(" ").replace(/\s+/g, " ").trim();
    return /[.!?,;:—]$/.test(r) ? r : `${r}.`; // (an end makes it say the last word whole)
  };
}
module.exports = { makeWords, number, ordinal, SLANG };
