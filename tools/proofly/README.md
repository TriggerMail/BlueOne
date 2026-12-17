# Proofly

See your InsiderOne email rendered across every real email client, right inside the
InsiderOne panel. One click sends a test through Mailgun Inspect and shows the proofs
(Gmail, Outlook, Apple Mail, Yahoo across every OS and device) in a panel. The Mailgun
API key, the Mailgun inbox address and every other secret stay on a small Cloud Run proxy. The script itself contains no secrets.

Part of [BlueOne](https://github.com/TriggerMail/BlueOne), under `tools/proofly/`. Fully self-contained: its own code, proxy, version, build and install links. Release tags are prefixed: `proofly-stable-v2.0.0`. History before the move comes from `adityanmol/Proofly`.

**Install page:** <https://triggermail.github.io/BlueOne/tools/proofly/installation/>

## What's in here

- **`proofly.user.js`** - the Tampermonkey userscript (the whole in-panel tool).
- **`server.js`** + `Dockerfile` + `package.json` - the Cloud Run proxy that holds the
  read-only Mailgun key and returns the client screenshots. It can also serve the
  userscript at `/proofly.user.js` (legacy install URL).
- **`setup.sh`** - one-command deploy/setup for the proxy on Google Cloud Run.
- **`installation/`** - the install page and the build that publishes the userscript on GitHub Pages (see below).
- **`docs/`** - overview, technical documentation and user guide (demo video in `assets/video/`); `SECURITY.md` (security model) and `SECURITY-RUNBOOK.md` (rotation and hardening steps).
- `scripts/` - admin scripts: purge a leaked secret, GitHub branch protection, GCP audit, alerts.
- `test/` - proxy and userscript tests (`npm test`, run from this folder).
- CI: `.github/workflows/proofly-security.yml` at the repo root (secret scan, tests, audit) runs only when `tools/proofly/` changes.

## Install (team members)

Open the install page in a browser with Tampermonkey installed and click **Install Proofly**:

```
https://triggermail.github.io/BlueOne/tools/proofly/installation/
```

That's it. Tampermonkey auto-updates whenever a new version ships.
Then open an InsiderOne email's design screen and click **Preview with Proofly**.

## How it works

```
InsiderOne (editor/launch)  --click-->  Proofly registers a short-lived run with the proxy
                                         (partner, campaign, subject)
Proofly keeps only the Mailgun recipient, ticks "Authorized", clicks Send  -->  InsiderOne sends the test
Proxy  --claims the ONE matching test for this run-->  returns a token for that test only
         (if someone is already testing the same subject, you wait in line for a minute or two)
InsiderOne panel  shows the proofs from short-lived signed image links
```

## Branches and environments

Proofly's branches only ever change files in `tools/proofly/`, so merging them into `main` never touches another tool.

| Branch | Environment | Install URL |
| --- | --- | --- |
| `proofly-staging` | development only | none |
| `proofly-preprod` | Proofly (pre-prod), amber PRE button | `https://triggermail.github.io/BlueOne/tools/proofly/installation/proofly-preprod.user.js` |
| `main` | Proofly (prod), blue button | `https://triggermail.github.io/BlueOne/tools/proofly/installation/proofly.user.js` |
| `proofly-eoa` | experiment: IO's native Spam Test (Email on Acid). Never merge unless decided. | `https://triggermail.github.io/BlueOne/tools/proofly/installation/proofly-eoa.user.js` (loader; the code is a minified bundle pulled by `@require` and checked by SHA-256, built by `installation/build-eoa.mjs`) |

Flow: `proofly-staging` -> `proofly-preprod` (test) -> `main`. A release is: bump `@version` in `proofly.user.js`, push the branch.

## `installation/` (GitHub Pages)

| File | What it is |
| --- | --- |
| `index.html` | The install page. |
| `channels.json` | Prod and pre-prod: source branch, file name, proxy main and backup addresses. |
| `build.mjs` | Builds `proofly.user.js` / `proofly-preprod.user.js` (+ `.meta.js`, `versions.json`) from this repo. |

The built files are **not committed**. The `Pages` workflow (`.github/workflows/pages.yml`) reads `tools/proofly/proofly.user.js` from branch `main` (prod) and branch `proofly-preprod` (pre-prod), builds the install files and publishes them with the rest of the site. It runs on every push to `main`, every 15 minutes and on demand (Actions > Pages > Run workflow), so a push to `proofly-preprod` reaches pre-prod users within about 15 minutes plus Tampermonkey's next update check. No token is needed.

The build points each copy at its own proxy with a **main and a backup address** (`channels.json`). If the main address can't be reached, the script retries on the backup by itself. If both ever need replacing, change `channels.json` and push: every installed copy picks up the new addresses on its next update, no reinstall.

If a build fails (source unreadable, or not a Proofly userscript), the copy already published stays live and the workflow run fails, which GitHub emails you about.

Test a build locally (from the repo root, with `origin/proofly-preprod` fetched): `node tools/proofly/installation/build.mjs /tmp/site`, or `... --from tools/proofly/proofly.user.js` for one file.

## Deploying the proxy

Needed the first time and whenever `server.js`, `package*.json` or the `Dockerfile` change. In Google Cloud Shell, from `tools/proofly` in a checkout of the branch:

```
git checkout main            && bash setup.sh                           # prod
git checkout proofly-preprod && PROOFLY_CHANNEL=preprod bash setup.sh   # pre-prod
```

It asks for the Mailgun API key, the Mailgun inbox and a read-only GitHub token (hidden; Enter keeps the service's current value) and stores them only in that service's Cloud Run settings. By default the proxy serves the legacy install URL from `TriggerMail/BlueOne` `tools/proofly/proofly.user.js` (`GITHUB_REPO`, `GITHUB_SCRIPT_PATH`, `GITHUB_REF` override this). Details: "Branches, environments and releases" in `docs/SECURITY-RUNBOOK.md`.

## Notes

- **Refresh proof:** on the large preview, click it to make Mailgun re-render that client (for example if a screenshot looks cut off). The tile shows "Re-rendering…" and updates by itself. Mailgun allows about 20 refreshes per test.
- **Public Preview URL:** after the proofs load, click it to open a public page with them (Mailgun's share page), or click the copy icon next to it to copy the link. Anyone with the link can view it.
- The script has no credentials. Access is granted per run and per test by the proxy (see `docs/SECURITY.md`).
- Proofly removes every recipient except the Mailgun test address, then ticks InsiderOne's "Authorized to send" box and sends the test for you. Proofly never emails real people. Your saved recipients are put back after the send and show again the next time the page loads.
- The set of clients Mailgun renders comes from the Mailgun account's client list. Proofly can narrow it with `ALLOWED_CLIENTS`.
