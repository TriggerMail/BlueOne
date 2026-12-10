// Builds the IO Bulk Domain Allowlist install files for GitHub Pages: a small loader userscript
// plus a minified, hash-pinned code bundle that Tampermonkey downloads through @require.
// Same scheme as ProofSet (tools/proofset/installation/build-loader.mjs).
//
//   node tools/io-bulk-domain-allowlist/installation/build-loader.mjs <out-dir>
//   node tools/io-bulk-domain-allowlist/installation/build-loader.mjs <out-dir> --from-dir <dir>
//        (testing: reads <dir>/io-domain-allowlist-tools.user.js instead of branch main)
//
// One channel: prod, from branch main, tools/io-bulk-domain-allowlist/dist/io-domain-allowlist-tools.user.js
// (built by ../build.sh). Writes into <out-dir>:
//   io-domain-allowlist-tools.user.js                   loader: header only, @require -> bundle#sha256
//   io-domain-allowlist-tools.meta.js                   the loader's header, for Tampermonkey's update checks
//   io-domain-allowlist-tools.<version>.<hash>.min.js   the code (minified). Tampermonkey refuses it if the hash differs.
// Tampermonkey re-downloads the bundle when the loader's @version goes up, so every release bumps
// @version (extension/manifest.json and userscript-header.txt, then ./build.sh).
// If the build fails, the copy already published is kept. Needs terser (npm install --no-save terser@5).
// Never touches another tool's files. The Chrome extension zip is not affected.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const SITE = "https://triggermail.github.io/BlueOne/tools/io-bulk-domain-allowlist/installation";
export const CHANNELS = [
  { id: "prod", branch: "main", source: "tools/io-bulk-domain-allowlist/dist/io-domain-allowlist-tools.user.js",
    file: "io-domain-allowlist-tools", name: "IO Domain Allowlist Tools", namespace: "bluecore.cam" },
];

function readSource(ch, fromDir) {
  if (fromDir) return fs.readFileSync(path.join(fromDir, path.basename(ch.source)), "utf8");
  let last;
  for (const ref of [`origin/${ch.branch}`, ch.branch]) {
    try { return execFileSync("git", ["show", `${ref}:${ch.source}`], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { last = e; }
  }
  throw new Error(`cannot read ${ch.source} on ${ch.branch}: ${String((last && last.stderr) || last).trim()}`);
}

const HEADER_RE = /\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n?/;
// The source must be this tool's userscript, set up to update from the Pages site.
export function check(ch, s) {
  const problems = [];
  if (typeof s !== "string" || s.length > 2_000_000 || !HEADER_RE.test(s)) return ["not a userscript"];
  const header = s.match(HEADER_RE)[0];
  const tag = (k) => ((header.match(new RegExp(`^// @${k}\\s+(.+?)\\s*$`, "m")) || [])[1] || "");
  if (tag("name") !== ch.name) problems.push(`@name is "${tag("name")}", expected "${ch.name}"`);
  if (tag("namespace") !== ch.namespace) problems.push(`@namespace is "${tag("namespace")}", expected "${ch.namespace}"`);
  if (!/^[0-9]+(\.[0-9]+)*$/.test(tag("version"))) problems.push(`bad @version "${tag("version")}"`);
  if (tag("downloadURL") !== `${SITE}/${ch.file}.user.js`) problems.push(`@downloadURL does not point to ${SITE}/${ch.file}.user.js`);
  if (tag("updateURL") !== `${SITE}/${ch.file}.meta.js`) problems.push(`@updateURL does not point to ${SITE}/${ch.file}.meta.js`);
  if (/^\/\/ @require/m.test(header)) problems.push("the source already has @require");
  return problems;
}
function headerLines(header) { return header.split("\n").filter((l) => /^\/\/ @/.test(l)); }

export async function build(ch, raw, minify) {
  const problems = check(ch, raw);
  if (problems.length) throw new Error(problems.join("; "));
  const header = raw.match(HEADER_RE)[0];
  const version = header.match(/^\/\/ @version\s+(\S+)/m)[1];
  const body = raw.slice(raw.indexOf(header) + header.length);
  const min = await minify(body, { compress: { passes: 2 }, mangle: true, format: { comments: false, ascii_only: true } });
  if (!min || !min.code) throw new Error("minify failed");
  const code = `/* ${ch.name} ${version} - built from TriggerMail/BlueOne@${ch.branch}. Do not edit: Tampermonkey checks this file's SHA-256. */\n` + min.code + "\n";
  new Function(code); // must be valid JavaScript
  const sha256 = crypto.createHash("sha256").update(code, "utf8").digest("hex");
  const bundleName = `${ch.file}.${version}.${sha256.slice(0, 10)}.min.js`;
  // The loader keeps the same @name / @namespace, so it updates an existing install in place.
  const keep = headerLines(header).filter((l) => !/^\/\/ @(require|downloadURL|updateURL)\b/.test(l));
  const meta = ["// ==UserScript==", ...keep,
    `// @require      ${SITE}/${bundleName}#sha256=${sha256}`,
    `// @downloadURL  ${SITE}/${ch.file}.user.js`,
    `// @updateURL    ${SITE}/${ch.file}.meta.js`,
    "// ==/UserScript==", ""].join("\n");
  const loader = meta + `\n/* ${ch.name} loader. The code is the @require bundle above; Tampermonkey verifies its SHA-256 before running it. */\n`;
  return { version, sha256, bundleName, code, loader, meta };
}

async function keepLive(ch) { // if the build fails, keep what is already published
  try {
    const [u, m] = await Promise.all([`${ch.file}.user.js`, `${ch.file}.meta.js`].map((f) => fetch(`${SITE}/${f}`)));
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
  const fi = process.argv.indexOf("--from-dir");
  const fromDir = fi > 0 ? process.argv[fi + 1] : "";
  if (!out) { console.error("usage: build-loader.mjs <out-dir> [--from-dir dir]"); process.exit(2); }
  fs.mkdirSync(out, { recursive: true });
  const errors = [];
  let minify = null;
  try { ({ minify } = await import("terser")); } catch (e) { errors.push(`terser not available: ${e.message}`); }
  for (const ch of CHANNELS) {
    try {
      if (!minify) throw new Error("terser not available");
      const r = await build(ch, readSource(ch, fromDir), minify);
      fs.writeFileSync(path.join(out, r.bundleName), r.code);
      fs.writeFileSync(path.join(out, `${ch.file}.user.js`), r.loader);
      fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), r.meta);
      console.log(JSON.stringify({ [ch.id]: { branch: ch.branch, version: r.version, bundle: r.bundleName, bytes: r.code.length } }));
    } catch (e) {
      const live = fromDir ? null : await keepLive(ch);
      if (live) {
        fs.writeFileSync(path.join(out, live.bundleName), live.code);
        fs.writeFileSync(path.join(out, `${ch.file}.user.js`), live.user);
        fs.writeFileSync(path.join(out, `${ch.file}.meta.js`), live.meta);
      }
      errors.push(`${ch.id} (${ch.branch}): ${e.message}${live ? " - kept the copy already published" : " - not published"}`);
    }
  }
  if (errors.length) {
    console.error("PROBLEMS:\n" + errors.join("\n"));
    fs.appendFileSync(process.env.ERRORS_FILE || path.join(out, "..", "io-bulk-domain-allowlist-build-errors.txt"), errors.join("\n") + "\n");
  }
}
