# BlueOne

**The best of Bluecore, built into Insider One.**

BlueOne is the handshake between Bluecore and InsiderOne, bridging migration gaps with tools built by the people who know Bluecore best, now bringing that expertise home to IO. Each tool brings a proven Bluecore capability into the InsiderOne panel.

## Tools

| Tool | What it does | Folder | Install |
|---|---|---|---|
| Proofly | Renders the IO email across real email clients (Mailgun Inspect) inside the design screen | [`tools/proofly`](tools/proofly) | [Install page](https://triggermail.github.io/BlueOne/tools/proofly/installation/) |
| ProofSet | Bluecore-style proof set in the IO email editor: previews the email for a sample of customers in a segment | [`tools/proofset`](tools/proofset) | [Userscript](https://triggermail.github.io/BlueOne/tools/proofset/installation/proofset.user.js) |
| IO Bulk Domain Allowlist | Bulk-adds domains to the IO Domain Allowlist and flags template domains that are not allowlisted | [`tools/io-bulk-domain-allowlist`](tools/io-bulk-domain-allowlist) | [Userscript](https://raw.githubusercontent.com/TriggerMail/BlueOne/main/tools/io-bulk-domain-allowlist/dist/io-domain-allowlist-tools.user.js) / [Extension](tools/io-bulk-domain-allowlist/dist) |

Each tool's own README has full install, update and development steps.

## Branches

`main` is production for every tool. Other branches belong to one tool and only change that tool's folder.

| Branch | Tool | Purpose |
|---|---|---|
| `proofly-staging` | Proofly | Development |
| `proofly-preprod` | Proofly | Pre-prod install (built to GitHub Pages every 15 minutes) |
| `proofly-eoa` | Proofly | Experiment: IO's native Spam Test (Email on Acid). Kept separate, never merged unless decided. Built to GitHub Pages as a loader + hash-pinned bundle: [install](https://triggermail.github.io/BlueOne/tools/proofly/installation/proofly-eoa.user.js) |
| `proofset-staging` | ProofSet | Development |
| `proofset-preprod` | ProofSet | Pre-prod install. Built to GitHub Pages as a loader + hash-pinned bundle: [install](https://triggermail.github.io/BlueOne/tools/proofset/installation/proofset-preprod.user.js) |
| `io-bulk-domain-allowlist-staging` | IO Bulk Domain Allowlist | Development; merge to `main` to release |

Each tool's history from its old repo (`adityanmol/Proofly`, `adityanmol/ProofSet`, `adityanmol/io-bulk-domain-allowlist`) was imported with it, so `git log -- tools/<tool>` shows the full story. Old tags are prefixed (`proofly-stable-v2.0.0`, `proofset-v1.0.0`).

## Documentation

Tool overview pages live in `tools/<tool>/docs/`. The [docs page](https://triggermail.github.io/BlueOne/docs/) brings them together in one place.

## How the repo is organized

BlueOne keeps the tools together for easy management, but every tool is independent:

- **One folder per tool** under `tools/`. Everything a tool needs (source, build script, builds, README, CHANGELOG, version) lives inside its folder. Nothing is shared between tools.
- **Own install links.** Each tool installs from its own file path. There is no shared installer.
- **Own versions.** Each tool keeps its own version number and bumps it on its own schedule.
- **Prefixed tags.** Releases are tagged per tool: `proofset-v1.0.0`, `io-bulk-domain-allowlist-v1.4.2`.
- **Prefixed branches.** A tool that needs extra release channels gets branches named after it (`proofset-staging`, `proofset-preprod`). Those branches only change files in that tool's folder, so merging them into `main` never touches another tool.
- **Own CI.** A tool's workflow lives in `.github/workflows/<tool>-*.yml` and only runs when that tool's folder changes (e.g. `proofly-security.yml`).
- **Commits touch one tool.** Keep each commit inside one tool's folder and start the message with the tool name, e.g. `proofset: ...`.

## Adding a tool

1. Create `tools/<tool-name>/` (lowercase, hyphens, no spaces).
2. Put the tool's code, README and build files inside it.
3. Point its install and update URLs at `https://raw.githubusercontent.com/TriggerMail/BlueOne/main/tools/<tool-name>/...`.
4. Add a row to the table above.

## Removing a tool

Delete its folder under `tools/`, remove its row from the table above, delete its workflows in `.github/workflows/`, and delete any branches and tags named after it. No other tool is affected.
