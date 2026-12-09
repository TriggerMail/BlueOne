// Builds the Proofly install files for GitHub Pages from this repo (BlueOne).
//
//   node tools/proofly/installation/build.mjs <out-dir>        (needs the channel branches fetched)
//   node tools/proofly/installation/build.mjs <out-dir> --from <local proofly.user.js>   (testing)
//
// For each channel in channels.json it reads tools/proofly/proofly.user.js from that channel's
// branch of this repo (git show origin/<branch>:<path>, falling back to the local branch),
// points it at that channel's proxy (main address + backup address), and makes it install and
// update from this site. Then, like Proofly (EOA), it ships each channel as a small LOADER
// userscript plus a minified, SHA-256-pinned code bundle that Tampermonkey downloads through
// @require. For each channel it writes into <out-dir>:
//   <file>.user.js                  loader: the userscript header only, @require -> bundle#sha256
//   <file>.meta.js                  the loader's header, for small update checks
//   <file>.<version>.<hash>.min.js  the code (minified). Tampermonkey refuses it if the hash differs.
// Tampermonkey re-downloads the bundle when the loader's @version goes up, so bump @version in
// tools/proofly/proofly.user.js on each channel's branch for every release.
// Needs terser (npm install --no-save terser@5). A channel that cannot be built keeps the copy
// already on the site (loader + meta + bundle) and never blocks the other channel.
// A fetched file that is not recognisably the Proofly userscript stops that channel only.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(here, "channels.json"), "utf8"));
const out = process.argv[2];
const fromIdx = process.argv.indexOf("--from");
const fromFile = fromIdx > 0 ? process.argv[fromIdx + 1] : "";
if (!out) { console.error("usage: build.mjs <out-dir> [--from file]"); process.exit(2); }

const host = (u) => u.replace(/^https?:\/\//, "");
const looksLikeProofly = (s) => typeof s === "string" && s.length < 2_000_000 &&
  /\/\/ ==UserScript==[\s\S]*?\/\/ @name\s+Proofly\s*$[\s\S]*?\/\/ ==\/UserScript==/m.test(s) &&
  /^\/\/ @version\s+\S+/m.test(s) && s.includes(cfg.bakedOrigin);

async function fetchSource(branch) {
  if (fromFile) return fs.readFileSync(fromFile, "utf8");
  let lastErr;
  for (const ref of [`origin/${branch}`, branch]) {
    try {
      return execFileSync("git", ["show", `${ref}:${cfg.sourcePath}`], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) { lastErr = e; }
  }
  throw new Error(`cannot read ${cfg.sourcePath} on branch ${branch}: ${String((lastErr && lastErr.stderr) || lastErr).trim()}`);
}

function setHeader(src, key, value) {
  const re = new RegExp(`^(// @${key}\\s+).*$`, "m");
  if (!re.test(src)) throw new Error(`@${key} missing`);
  return src.replace(re, `$1${value}`);
}
function setConfig(src, key, value) {
  const re = new RegExp(`(\\b${key}: )"[^"]*"`);
  if (!re.test(src)) throw new Error(`CONFIG.${key} missing (needs Proofly 1.7.0+)`);
  return src.replace(re, `$1${JSON.stringify(value)}`);
}

// Turn the raw Proofly userscript into this channel's full userscript: pointed at the channel
// proxy (main + backup), installing/updating from this site, with the channel's identity.
export function transform(raw, ch) {
  if (!looksLikeProofly(raw)) throw new Error(`${ch.id}: source is not the Proofly userscript`);
  // 1. Every reference to the baked-in proxy -> this channel's main proxy address.
  let s = raw.split(cfg.bakedOrigin).join(ch.proxy).split(host(cfg.bakedOrigin)).join(host(ch.proxy));
  // 2. Backup proxy address and the extra hosts the script may contact.
  s = setConfig(s, "PROXY_FALLBACK_URL", ch.fallback);
  s = s.replace(/^(\/\/ @connect\s+.*)$/m, `$1\n// @connect      ${host(ch.fallback)}\n// @connect      ${new URL(cfg.siteBase).host}`);
  // 3. Install and update from this site (the .meta.js keeps update checks small).
  const userUrl = `${cfg.siteBase}/${ch.file}.user.js`;
  s = setHeader(s, "downloadURL", userUrl);
  s = setHeader(s, "updateURL", `${cfg.siteBase}/${ch.file}.meta.js`);
  s = setConfig(s, "UPDATE_URL", userUrl);
  // 4. Channel identity (pre-prod is a separate Tampermonkey script).
  s = setHeader(s, "name", ch.name);
  s = setHeader(s, "namespace", ch.namespace);
  if (ch.id !== "prod") s = s.replace('var CHANNEL = "prod";', `var CHANNEL = "${ch.id}";`);
  return s;
}

const HEADER_RE = /\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n?/;
const headerLines = (header) => header.split("\n").filter((l) => /^\/\/ @/.test(l));

// Split the channel's full userscript into a loader (header + @require to the bundle) and a
// minified, hash-pinned bundle (the code). Returns everything the publisher needs to write.
export async function buildChannel(raw, ch, minify) {
  const s = transform(raw, ch);
  const header = s.match(HEADER_RE)[0];
  const version = (header.match(/^\/\/ @version\s+(\S+)/m) || [])[1];
  if (!version || !/^[0-9]+(\.[0-9]+)*$/.test(version)) throw new Error(`${ch.id}: bad @version ${version}`);
  // The code: everything after the header. UPDATE_URL was already pointed at the loader.
  const body = s.slice(s.indexOf(header) + header.length);
  const min = await minify(body, { compress: { passes: 2 }, mangle: true, format: { comments: false, ascii_only: true } });
  if (!min || !min.code) throw new Error(`${ch.id}: minify failed`);
  const code = `/* ${ch.name} ${version} - built from TriggerMail/BlueOne@${ch.branch}. Do not edit: Tampermonkey checks this file's SHA-256. */\n` + min.code + "\n";
  new Function(code); // must be valid JavaScript
  const sha256 = crypto.createHash("sha256").update(code, "utf8").digest("hex");
  const bundleName = `${ch.file}.${version}.${sha256.slice(0, 10)}.min.js`;
  // The loader: the channel header, with a fresh @require to the hash-pinned bundle.
  const keep = headerLines(header).filter((l) => !/^\/\/ @require\b/.test(l));
  const requireLine = `// @require      ${cfg.siteBase}/${bundleName}#sha256=${sha256}`;
  const connLast = keep.map((l) => /^\/\/ @connect\b/.test(l)).lastIndexOf(true);
  if (connLast >= 0) keep.splice(connLast + 1, 0, requireLine); else keep.push(requireLine);
  const metaBlock = ["// ==UserScript==", ...keep, "// ==/UserScript==", ""].join("\n");
  const loader = metaBlock + `\n/* ${ch.name} loader. The code is the @require bundle above; Tampermonkey verifies its SHA-256 before running it. */\n`;
  return { version, sha256, bundleName, code, loader, meta: metaBlock };
}

export const metaOf = (s) => (s.match(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/) || [""])[0] + "\n";

// A channel that cannot be built keeps the loader, meta and bundle already on the site.
async function keepLive(ch) {
  try {
    const [u, m] = await Promise.all([`${ch.file}.user.js`, `${ch.file}.meta.js`].map((f) => fetch(`${cfg.siteBase}/${f}`)));
    if (!u.ok || !m.ok) return null;
    const user = await u.text(), meta = await m.text();
    const req = (user.match(/^\/\/ @require\s+\S+\/([^\/#\s]+)#/m) || [])[1];
    if (!req) return null;
    const b = await fetch(`${cfg.siteBase}/${req}`); if (!b.ok) return null;
    return { user, meta, bundleName: req, code: await b.text() };
  } catch (e) { return null; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(out, { recursive: true });
  let minify = null;
  try { ({ minify } = await import("terser")); } catch (e) { /* no terser: each channel keeps its already-published copy below, nothing is wiped */ }
  const summary = {}, errors = [];
  for (const ch of cfg.channels) {
    try {
      if (!minify) throw new Error("terser is not installed");
      const r = await buildChannel(await fetchSource(ch.branch), ch, minify);
      fs.writeFileSync(path.join(out, r.bundleName), r.code);
      fs.writeFileSync(path.join(out, `${ch.file}.user.js`), r.loader);
      fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), r.meta);
      summary[ch.id] = { branch: ch.branch, version: r.version, bundle: r.bundleName, bytes: r.code.length };
    } catch (e) {
      const live = fromFile ? null : await keepLive(ch);
      if (live) {
        fs.writeFileSync(path.join(out, live.bundleName), live.code);
        fs.writeFileSync(path.join(out, `${ch.file}.user.js`), live.user);
        fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), live.meta);
        summary[ch.id] = { branch: ch.branch, version: (live.user.match(/^\/\/ @version\s+(\S+)/m) || [])[1], bundle: live.bundleName, kept: true };
      }
      errors.push(`${ch.id} (${ch.branch}): ${e.message}${live ? " - kept the copy already published" : " - not published"}`);
    }
  }
  fs.writeFileSync(path.join(out, "versions.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary));
  if (errors.length) { console.error("PROBLEMS:\n" + errors.join("\n")); fs.appendFileSync(process.env.ERRORS_FILE || path.join(out, "..", "proofly-build-errors.txt"), errors.join("\n") + "\n"); }
}
