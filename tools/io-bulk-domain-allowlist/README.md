# IO Domain Allowlist Tools

Author: Aditya Anmol (CAM, Bluecore)

Part of [BlueOne](https://github.com/TriggerMail/BlueOne), under `tools/io-bulk-domain-allowlist/`. Fully self-contained: its own version, build and install links. Release tags are prefixed: `io-bulk-domain-allowlist-v1.4.2`.

Chrome extension and Tampermonkey userscript for the InsiderOne (IO) panel.

## What it does

### 1. Bulk Add (Settings > Security > Domain Allowlist)
- Adds a **Bulk Add** button to the right of **+ Add Domains**.
- Paste any list: commas, new lines, spaces, semicolons, Markdown links, Slack links, bullets, full URLs.
- Cleans, dedupes and validates the list; flags likely typos (e.g. `blomingtribute.com`).
- Drops a leading `www.`: `www.united.com` is matched against and added as `united.com`. The same rule applies to the allowlist itself and to the editor check.
- Reads the panel's current allowlist and skips domains already in it, because IO rejects a whole batch if any domain already exists.
- Opens IO's own Add Domains drawer and types the domains in as chips, without reloading the page. You review and click **Add**.
- Splits large lists into batches (default 200, modal max 1000).

### 2. Allowlist check (IO email editors)
- Runs on:
  - Architect HTML editor: `/architect/.../editor` (CodeMirror)
  - Email template HTML editor: `/email/templates/<id>` (CodeMirror)
  - Drag-and-drop editor: `/email/<id>/design/editor` (Stripo; reads the compiled HTML and CSS via `StripoEditorApi.actionsApi.getTemplateData`)
  - Campaign HTML editor: `/email/<id>/design/html-editor` (CodeMirror)
- Shows a pill: "N domains not in allowlist" (above Save in the HTML editors, bottom centre in the drag-and-drop editor).
- The panel lists each missing domain, how it is used (Link, Image, Email address, Text mention), its line numbers (HTML editors) or number of uses (drag-and-drop), and whether its parent domain is listed.
- Re-checks automatically while you edit (every 2s in the HTML editors, every 5s in drag-and-drop). **Add missing to allowlist** opens Settings in a new tab with Bulk Add pre-filled.

## IO internals it relies on
- Allowlist: `GET /api/architect/v3/allowlist/domain` returns a flat JSON array of domains (confirmed on teleflorapartnertest).
- Add Domains deep link: `/settings?openAddModal=true&type=domain&values=<base64 of comma-separated list>#security` (used only for the optional "Load with page reload" fallback).
- Editor: CodeMirror 6; the full template is read from `.cm-content`'s `cmTile.view.state.doc`. This is why the scripts run in the page's MAIN world.
- Add Domains drawer chip input: `input.new-tag`, counter text `N/1000`.

## Install

**Install page:** <https://triggermail.github.io/BlueOne/tools/io-bulk-domain-allowlist/installation/>
- **Chrome extension:** unzip `dist/io-domain-allowlist-tools-extension.zip` (or use the `extension/` folder directly), open `chrome://extensions`, enable Developer mode, **Load unpacked**, pick the folder.
- **Userscript:** with Tampermonkey installed, open the install link <https://triggermail.github.io/BlueOne/tools/io-bulk-domain-allowlist/installation/io-domain-allowlist-tools.user.js> and click **Install**. It is a small loader: the code comes from a minified bundle on the same Pages site that Tampermonkey downloads with `@require` and checks by SHA-256. The Pages workflow rebuilds it from `main` (`installation/build-loader.mjs`), and Tampermonkey picks up each new `@version`. Installs from the old raw GitHub link move to the loader on their next update.

Reload the IO page after installing or updating.

## Develop
- Edit `src/bulk-add.js` and `src/editor-check.js`.
- Bump the version in `extension/manifest.json` and `userscript-header.txt`.
- Run `./build.sh` to regenerate `extension/content.js`, `extension/editor-check.js` and everything in `dist/`.
- Console logs are prefixed `[IO Bulk Add]` and `[IO Allowlist Check]`.

## Also included
- `web-tool/index.html`: the standalone page that builds Add Domains deep links from a pasted list (no install needed).

## Known limits
- Not yet confirmed whether the allowlist API includes Unverified domains as well as Verified.
- Not yet confirmed whether IO's save check counts email addresses and plain-text `www.` mentions; the editor panel lists them so you can decide.
