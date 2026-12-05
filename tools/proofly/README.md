# Proofly

See an InsiderOne email rendered across real email clients, inside the InsiderOne email design screen. One click sends a test through Mailgun Inspect and shows the proofs in the panel.

**Install:** https://triggermail.github.io/BlueOne/tools/proofly/installation/

Proofly's code lives in the private repo `adityanmol/Proofly`, because its server side (a Cloud Run proxy that holds the Mailgun key) is deployed from there. This folder only holds what users install from.

## `installation/`

| File | What it is |
| --- | --- |
| `index.html` | The install page (GitHub Pages). |
| `channels.json` | Prod and pre-prod: source branch, file name, proxy main and backup addresses. |
| `build.mjs` | Builds `proofly.user.js` / `proofly-preprod.user.js` (+ `.meta.js`, `versions.json`) from the private repo. |

The built files are **not committed**. The `Pages` workflow (`.github/workflows/pages.yml`) builds them and publishes them with the rest of the site:

- prod: branch `main` of `adityanmol/Proofly` → `proofly.user.js`
- pre-prod: branch `pre-prod` → `proofly-preprod.user.js`

It runs on every push here, every 15 minutes, and on demand (Actions > Pages > Run workflow). So a Proofly release (bump `@version`, push to `main` or `pre-prod` in `adityanmol/Proofly`) reaches users within about 15 minutes plus Tampermonkey's next update check, without touching this repo.

The build points each copy at its own proxy with a **main and a backup address** (`channels.json`). If the main address can't be reached, the script retries on the backup by itself. If both ever need replacing, change `channels.json` and push: every installed copy picks up the new addresses on its next update, no reinstall.

If a build fails (source unreadable, or not a Proofly userscript), the copy already published stays live and the workflow run fails, which GitHub emails you about.

## One-time setup

1. Repo Settings > Pages > Build and deployment > **Source: GitHub Actions**.
2. Repo Settings > Secrets and variables > Actions > **New repository secret** `PROOFLY_SOURCE_TOKEN`: a fine-grained token with read-only *Contents* on `adityanmol/Proofly` (the token the Cloud Run proxies use works).
3. Push. Check Actions > Pages for a green run, then open the install page.

Test a build locally: `node tools/proofly/installation/build.mjs /tmp/site --from ../Proofly-personal/proofly.user.js`
