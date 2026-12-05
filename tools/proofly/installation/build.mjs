// Builds the Proofly install files for GitHub Pages from the private source repo.
//
//   SOURCE_TOKEN=<read-only token> node tools/proofly/installation/build.mjs <out-dir>
//   node tools/proofly/installation/build.mjs <out-dir> --from <local proofly.user.js>   (testing)
//
// For each channel in channels.json it fetches proofly.user.js from that channel's branch,
// points it at that channel's proxy (main address + backup address), makes it install and
// update from this site, and writes <file>.user.js and <file>.meta.js into <out-dir>.
// A fetched file that is not recognisably the Proofly userscript stops the build.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
  const token = process.env.SOURCE_TOKEN;
  if (!token) throw new Error("SOURCE_TOKEN is not set");
  const url = `https://api.github.com/repos/${cfg.sourceRepo}/contents/${cfg.sourcePath}?ref=${encodeURIComponent(branch)}`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json",
    "User-Agent": "blueone-proofly-build", "X-GitHub-Api-Version": "2022-11-28" } });
  if (!r.ok) throw new Error(`GitHub ${r.status} reading ${cfg.sourceRepo}@${branch}`);
  return r.text();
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
export const metaOf = (s) => (s.match(/\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/) || [""])[0] + "\n";

async function keepLive(ch) { // a channel that can't be built keeps the copy already on the site
  try {
    const [u, m] = await Promise.all([`${ch.file}.user.js`, `${ch.file}.meta.js`].map((f) => fetch(`${cfg.siteBase}/${f}`)));
    if (u.ok && m.ok) return [await u.text(), await m.text()];
  } catch (e) {}
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(out, { recursive: true });
  const summary = {}, errors = [];
  for (const ch of cfg.channels) {
    try {
      const s = transform(await fetchSource(ch.branch), ch);
      new Function(s); // must still be valid JavaScript
      fs.writeFileSync(path.join(out, `${ch.file}.user.js`), s);
      fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), metaOf(s));
      summary[ch.id] = { branch: ch.branch, version: (s.match(/^\/\/ @version\s+(\S+)/m) || [])[1] };
    } catch (e) {
      const live = fromFile ? null : await keepLive(ch);
      if (live) {
        fs.writeFileSync(path.join(out, `${ch.file}.user.js`), live[0]);
        fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), live[1]);
        summary[ch.id] = { branch: ch.branch, version: (live[0].match(/^\/\/ @version\s+(\S+)/m) || [])[1], kept: true };
      }
      errors.push(`${ch.id} (${ch.branch}): ${e.message}${live ? " - kept the copy already published" : " - not published"}`);
    }
  }
  fs.writeFileSync(path.join(out, "versions.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary));
  if (errors.length) { console.error("PROBLEMS:\n" + errors.join("\n")); fs.writeFileSync(process.env.ERRORS_FILE || path.join(out, "..", "proofly-build-errors.txt"), errors.join("\n") + "\n"); }
}
