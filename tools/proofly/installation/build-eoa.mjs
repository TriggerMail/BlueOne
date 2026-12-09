// Builds the Proofly (EOA) install files for GitHub Pages: a small loader userscript plus a
// minified, hash-pinned code bundle that Tampermonkey downloads through @require.
//
//   node tools/proofly/installation/build-eoa.mjs <out-dir>                 (reads branch proofly-eoa)
//   node tools/proofly/installation/build-eoa.mjs <out-dir> --from <file>   (testing)
//
// Writes into <out-dir>:
//   proofly-eoa.user.js                  loader: the userscript header only, @require -> bundle#sha256
//   proofly-eoa.meta.js                  the loader's header, for small update checks
//   proofly-eoa.<version>.<hash>.min.js  the code (minified). Tampermonkey refuses it if the hash differs.
// Tampermonkey re-downloads the bundle when the loader's @version goes up, so bump @version
// in tools/proofly/proofly.user.js on branch proofly-eoa for every release.
// Needs terser (npm install --no-save terser@5). Never touches the prod or pre-prod files.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const BRANCH = "proofly-eoa";
const SOURCE = "tools/proofly/proofly.user.js";
const SITE = "https://triggermail.github.io/BlueOne/tools/proofly/installation";
const FILE = "proofly-eoa";

function readSource(fromFile) {
  if (fromFile) return fs.readFileSync(fromFile, "utf8");
  let last;
  for (const ref of [`origin/${BRANCH}`, BRANCH]) {
    try { return execFileSync("git", ["show", `${ref}:${SOURCE}`], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { last = e; }
  }
  throw new Error(`cannot read ${SOURCE} on ${BRANCH}: ${String((last && last.stderr) || last).trim()}`);
}

const HEADER_RE = /\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n?/;
export function looksLikeEoa(s) {
  return typeof s === "string" && s.length < 2_000_000 && HEADER_RE.test(s) &&
    /^\/\/ @name\s+Proofly \(EOA\)\s*$/m.test(s) && /^\/\/ @version\s+\S+/m.test(s) &&
    /var CHANNEL = "eoa";/.test(s) && !/^\/\/ @(connect|require).*run\.app/m.test(s);
}
function setConfig(src, key, value) {
  const re = new RegExp(`(\\b${key}: )"[^"]*"`);
  if (!re.test(src)) throw new Error(`CONFIG.${key} missing`);
  return src.replace(re, `$1${JSON.stringify(value)}`);
}
function headerLines(header) { return header.split("\n").filter((l) => /^\/\/ @/.test(l)); }

export async function build(raw, minify) {
  if (!looksLikeEoa(raw)) throw new Error("source is not the Proofly (EOA) userscript");
  const header = raw.match(HEADER_RE)[0];
  const version = header.match(/^\/\/ @version\s+(\S+)/m)[1];
  if (!/^[0-9]+(\.[0-9]+)*$/.test(version)) throw new Error(`bad @version ${version}`);
  // The code: everything after the header, told where to check for updates.
  let body = setConfig(raw.slice(raw.indexOf(header) + header.length), "UPDATE_URL", `${SITE}/${FILE}.user.js`);
  const min = await minify(body, { compress: { passes: 2 }, mangle: true, format: { comments: false, ascii_only: true } });
  if (!min || !min.code) throw new Error("minify failed");
  const code = `/* Proofly (EOA) ${version} - built from TriggerMail/BlueOne@${BRANCH}. Do not edit: Tampermonkey checks this file's SHA-256. */\n` + min.code + "\n";
  new Function(code); // must be valid JavaScript
  const sha256 = crypto.createHash("sha256").update(code, "utf8").digest("hex");
  const bundleName = `${FILE}.${version}.${sha256.slice(0, 10)}.min.js`;
  // The loader: the same header, minus anything for the code, plus @require/install/update lines.
  const keep = headerLines(header).filter((l) => !/^\/\/ @(require|downloadURL|updateURL|connect|run-at)\b/.test(l));
  const loader = ["// ==UserScript==", ...keep,
    `// @connect      triggermail.github.io`,
    `// @require      ${SITE}/${bundleName}#sha256=${sha256}`,
    `// @downloadURL  ${SITE}/${FILE}.user.js`,
    `// @updateURL    ${SITE}/${FILE}.meta.js`,
    `// @run-at       document-idle`,
    "// ==/UserScript==", ""].join("\n");
  const loaderFull = loader + "\n/* Proofly (EOA) loader. The code is the @require bundle above; Tampermonkey verifies its SHA-256 before running it. */\n";
  return { version, sha256, bundleName, code, loader: loaderFull, meta: loader };
}

async function keepLive() { // if the build fails, keep what is already published
  try {
    const [u, m] = await Promise.all([`${FILE}.user.js`, `${FILE}.meta.js`].map((f) => fetch(`${SITE}/${f}`)));
    if (!u.ok || !m.ok) return null;
    const user = await u.text(), meta = await m.text();
    const req = (user.match(/^\/\/ @require\s+\S+\/([^\/#\s]+)#/m) || [])[1];
    if (!req) return null;
    const b = await fetch(`${SITE}/${req}`); if (!b.ok) return null;
    return { user, meta, bundleName: req, code: await b.text() };
  } catch (e) { return null; }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  const fi = process.argv.indexOf("--from");
  if (!out) { console.error("usage: build-eoa.mjs <out-dir> [--from file]"); process.exit(2); }
  fs.mkdirSync(out, { recursive: true });
  try {
    const { minify } = await import("terser");
    const r = await build(readSource(fi > 0 ? process.argv[fi + 1] : ""), minify);
    fs.writeFileSync(path.join(out, r.bundleName), r.code);
    fs.writeFileSync(path.join(out, `${FILE}.user.js`), r.loader);
    fs.writeFileSync(path.join(out, `${FILE}.meta.js`), r.meta);
    console.log(JSON.stringify({ eoa: { branch: BRANCH, version: r.version, bundle: r.bundleName, bytes: r.code.length } }));
  } catch (e) {
    const live = fi > 0 ? null : await keepLive();
    if (live) {
      fs.writeFileSync(path.join(out, live.bundleName), live.code);
      fs.writeFileSync(path.join(out, `${FILE}.user.js`), live.user);
      fs.writeFileSync(path.join(out, `${FILE}.meta.js`), live.meta);
    }
    const msg = `eoa (${BRANCH}): ${e.message}${live ? " - kept the copy already published" : " - not published"}`;
    console.error("PROBLEMS:\n" + msg);
    fs.appendFileSync(process.env.ERRORS_FILE || path.join(out, "..", "proofly-build-errors.txt"), msg + "\n");
  }
}
