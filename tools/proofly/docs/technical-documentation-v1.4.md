# Proofly: Technical Documentation

Nov 15, 2026 · @Aditya Anmol

## Overview

Proofly is three parts: a Tampermonkey userscript that runs inside the InsiderOne (IO) panel, a Google Cloud Run proxy that holds every secret, and Mailgun Inspect's Email Preview API, which produces the client screenshots. IO itself is the sender: Proofly triggers IO's own test send to a Mailgun preview address, so the renders reflect exactly what IO delivers.

The browser never talks to Mailgun directly. Every Mailgun call goes through the proxy, which adds the API key server-side. The same proxy also serves the userscript, which is how updates reach users.

*Note: this document describes the v1.4 architecture at a design level. Exact route names, polling intervals and payload shapes should be checked against the `adityanmol/Proofly` repo.*

## Tech stack

| Layer | Technology | Role |
| --- | --- | --- |
| Client | Tampermonkey userscript (JavaScript) | Injects the Proofly UI into IO's email editor and launch screen; drives IO's test send; shows renders |
| Host app | InsiderOne panel (`inone.useinsider.com`) | Sends the real test email to the Mailgun preview address |
| Proxy | Google Cloud Run service | Holds secrets, forwards Mailgun API calls, serves the userscript, hosts Public Preview pages |
| Rendering | Mailgun Inspect, Email Preview API (v2) | Receives the test email and renders it in 100+ clients and devices |
| Auth to Mailgun | HTTP Basic auth with a read-only Inspect API key | Added by the proxy only, never sent to the browser |
| Source and release | Private GitHub repo `adityanmol/Proofly`, `main` branch | Single source of truth; a push to `main` ships to all users |
| Config | Cloud Run environment settings | Mailgun key, preview inbox address, signing secret |

[Mailgun Inspect API reference](https://documentation.mailgun.com/docs/inspect/api-reference/openapi-final/email-preview)

## How a proof flows

&#91;embedded content: Proofly proof request · 10 steps across 3 systems\]

IO sends a real test email to the Mailgun preview inbox; the userscript then fetches the client renders through the proxy, which is the only place the Mailgun key exists. Re-render (step 9) refreshes screenshots on the existing test rather than sending a new email.

## Components

**1. Userscript (browser).** Matches IO email editor and launch URLs (`/email/{id}/launch`). It adds the Proofly button and results panel, fills IO's test-send form with the Mailgun preview address, ticks **Authorized to send**, and submits. It then asks the proxy for the matching Mailgun test and renders the screenshots it gets back.

**2. Cloud Run proxy.** A small stateless HTTPS service with three jobs:

- Forward Mailgun Inspect calls (find the test created by the incoming email, read its client results, trigger a re-render), adding the API key server-side.
- Serve the latest userscript, pulled from the repo's `main` branch.
- Serve Public Preview pages for a given proof, using the signing secret so links cannot be guessed or forged.

**3. Mailgun Inspect.** The preview inbox receives IO's test email; the preview test is created only once the proxy's API request is validated. Each client that produces a screenshot uses one preview credit. Clients can be refreshed without using extra credits ([Mailgun help](https://help.mailgun.com/hc/en-us/articles/4417647608475-What-Counts-as-an-Email-Preview-Credit)).

**4. InsiderOne.** Unchanged. Proofly uses IO's standard test-send feature, so no IO backend access or API key is needed.

## Proof matching (subject line tag)

Proofly tags each proof's subject line so every user sees only their own previews.

- **Why a real email:** IO cannot hand over the final rendered HTML, so Proofly cannot submit HTML to Mailgun directly. The only way to get a true render is a real test email sent by IO.
- **Why a tag:** every test email lands in the same shared Mailgun preview inbox. Without an identifier, Proofly could pick up the wrong test and show one user another user's proof.
- **How it works:** before IO sends the test, Proofly appends a unique tag to the subject line. The proxy then looks up the Mailgun test carrying that tag, tying each preview to the exact request that created it.

Planned: replace tag-based matching with submitting the complete rendered HTML to Mailgun, once IO makes it available.

## Distribution and auto-update

A push to `main` is a release. Users install the userscript once from a URL on the Cloud Run proxy. The proxy fetches the current script from the private repo's `main` branch, so the repo stays private and no GitHub token sits in anyone's browser.

Tampermonkey periodically re-checks the script URL and installs any newer version (based on the `@version` header). Release steps:

1. Merge changes to `main` and bump `@version`.
2. The proxy serves the new script on its next fetch.
3. Each user's Tampermonkey picks it up on its next update check, or immediately via **Check for userscript updates**.

The repo moved from the Bluecore GitHub org to `adityanmol/Proofly` because the org required admin approval for an access token.

## Security model

The Mailgun key never reaches the browser; the proxy adds it to each upstream call. The key is read-only for Inspect, which limits damage if it leaks.

| Secret | Where it lives | Exposure |
| --- | --- | --- |
| Mailgun Inspect API key (read-only) | Cloud Run environment setting | Readable by GCP project viewers |
| Mailgun preview inbox address | Cloud Run environment setting | Readable by GCP project viewers |
| Signing secret (Public Preview links) | Cloud Run environment setting | Readable by GCP project viewers |

Decision on record: secrets stay as plain Cloud Run settings rather than Secret Manager, accepted because the service is team-only. Moving them to Secret Manager is a small change if Proofly goes wider (for example, to IO Product).

Proofly ticks IO's **Authorized to send** box for every user. This is the intended way to send tests to the Mailgun inbox address, and it only ever sends to that address.

## Operations, limits and risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| IO changes its editor or launch-screen markup | Button or test-send automation breaks | Fix selectors and push to `main`; all users update automatically |
| Mailgun preview credits run out | Overage at $0.15 per client render | Track usage in Mailgun; prefer re-render (free) over new proofs |
| Single maintainer, personal repo | Bus factor of one | Move the repo back to the org once a token is approved; document runbook |
| Secrets in plain Cloud Run settings | Visible to project viewers | Restrict project access, or move to Secret Manager |
| Mailgun Inspect API changes | Renders stop loading | Pin to the v2 API; the Mailgun web login scrape remains as a backup path |

Cloud Run scales to zero when idle, so hosting cost is effectively nil at team usage (see the Proofly cost breakdown).
