# Proofly Version History

Nov 19, 2026 · @Aditya Anmol

## Summary

Proofly is a Tampermonkey userscript that adds a **Preview with Proofly** button to InsiderOne email screens (`https://*.inone.useinsider.com/*`). It sends a test email to a Mailgun Inspect inbox and shows the rendered proofs for many email clients inside InsiderOne. A small Node/Express proxy on Cloud Run (project `bluecore-qa`, region `us-central1`) holds the Mailgun credentials and is the only component that talks to Mailgun.

This document records every version from **v1.0.3** (the first version available for review, audited from 2026-11-02) to **v1.5.2** (2026-11-17). The source of truth is the git history of `adityanmol/Proofly`; each entry lists the version, date, commit, what changed and why.

| Field | Value |
| --- | --- |
| Baseline | v1.0.3 (commit `4386642`, 2026-10-28) |
| Latest | v1.5.2 (commit `0dc544d`, 2026-11-17) |
| Releases covered | 21 releases after the baseline, plus 8 docs, setup and test commits |
| Prod service | `mailgun-inspect-proxy` (v1.4.4 confirmed live on 2026-11-17; later releases ship when the owner deploys them) |
| Pre-prod service | `mailgun-inspect-proxy-preprod` (added in v1.5.0; deployment not yet confirmed at the time of writing) |
| Code branch | `security-hardening`, tracking `pre-prod`, merged to `main` for production |

**Themes, in order:** security hardening (v1.1.0 to v1.2.1), safe concurrent testing (v1.2.0 to v1.2.3), automated sending restored with safeguards (v1.2.4 to v1.2.6), new features (v1.3.0 to v1.4.0), tenant isolation with subject markers (v1.4.1 to v1.4.5), reliability (v1.4.6) and a separate pre-prod environment (v1.5.0 to v1.5.2).

## Release log

Newest first. Dates are commit dates (2026). Test counts are the automated checks that passed with that release.

### At a glance

| Version | Date | Commit | Headline |
| --- | --- | --- | --- |
| v1.5.2 | Nov 17 | `0dc544d` | Pre-prod button is amber with a superscript PRE badge |
| v1.5.1 | Nov 17 | `12284bf` | Pre-prod button reads "Preview with Proofly\*" |
| v1.5.0 | Nov 17 | `5008104` | Separate pre-prod environment |
| v1.4.6 | Nov 17 | `fb95f2a` | Fix broken proof images after reopening the panel |
| v1.4.5 | Nov 16 | `db641bc` | Tag the Subject when Liquid Tags is off |
| v1.4.4 | Nov 16 | `4679a5e` | Marker format " \| IO-…"; better Subject finder |
| v1.4.3 | Nov 16 | `c24470e` | Tag warning as a toast |
| v1.4.2 | Nov 16 | `72acbdd` | Tests fixed for markers; tag guard |
| v1.4.1 | Nov 16 | `3faa944` | Per-run subject marker closes cross-tenant proof leak |
| v1.4.0 | Nov 11 | `df26555` | Refresh proof (Mailgun reprocess) |
| v1.3.2 | Nov 11 | `d508a00` | Never hand out a public link that does not load |
| v1.3.1 | Nov 11 | `dea452c` | Match Mailgun's real share links |
| v1.3.0 | Nov 11 | `2e4d97d` | Public Preview URL with copy button |
| v1.2.6 | Nov 11 | `3ecdc86` | Put saved recipients back after sending |
| v1.2.5 | Nov 11 | `e076e9c` | Keep only the Mailgun recipient before auto-send |
| v1.2.4 | Nov 11 | `75b8141` | Auto-tick "Authorized to send" again (accepted risk) |
| v1.2.3 | Nov 11 | `2150087` | Never wait behind your own earlier run |
| v1.2.2 | Nov 10 | `227781e` | Accept any subject; wider lock |
| v1.2.1 | Nov 10 | `1586194` | InsiderOne login gate; inbox address server-side |
| v1.2.0 | Nov 4 | `c3fb81a` | Same-subject lock for concurrent testers |
| v1.1.0 | Nov 4 | `79acc50` | Security hardening |
| v1.0.3 | Oct 28 | `4386642` | Baseline (pre-review) |

### v1.5.2 (2026-11-17, `0dc544d`)

- **Changed:** the pre-prod CTA is amber (`#b54708`) with a superscript **PRE** badge; prod stays blue (`#0a2ecc`).
- **Why:** a clearer visual difference than an asterisk, so testers never confuse the two scripts.
- Follow-up commit `d03beb7`: the channel test reads the label code without its trailing comment.

### v1.5.1 (2026-11-17, `12284bf`)

- **Changed:** pre-prod button label "Preview with Proofly\*".
- **Why:** first request to tell pre-prod and prod apart on screen; superseded by v1.5.2.

### v1.5.0 (2026-11-17, `5008104`)

- **Added:** `PROOFLY_CHANNEL=preprod`. The proxy serves the same userscript renamed "Proofly (pre-prod)" with its own `@namespace`, pointed at its own URL for API calls, `@connect` and updates. Prod serves the repo script unchanged.
- `setup.sh` deploys pre-prod to `mailgun-inspect-proxy-preprod`.
- If both scripts are enabled, the first to load wins and the other stays off (no double buttons or double sends).
- `/health` reports the channel. New `test/channel.js` (6 checks). Runbook and README describe the release flow.
- Docs commit `cb26070`: pre-prod uses its own Mailgun inbox, entered at deploy time and never stored in the repo.
- **Why:** test changes safely before they are pushed to `main`.

### v1.4.6 (2026-11-17, `fb95f2a`)

- **Fixed:** proof images broke after closing and reopening the panel. Screenshot links are signed for 5 minutes, so saved proofs showed expired links; Refresh only worked because it ran a new test (and used Mailgun credits).
- Reopening saved proofs now fetches fresh links for the same test; an image that fails to load triggers one renewal (one call at a time, 30 s back-off after a failure).
- Test token lifetime raised from 1 h to 8 h (`TEST_TTL_SEC=28800`) so proofs can be renewed through a working day. Image links stay 5 minutes.
- New `test/renew.js` (8 checks).

### v1.4.5 (2026-11-16, `db641bc`)

- **Fixed:** with Liquid Tags off, the InsiderOne Subject is `div#subject-0-attribute` with `contenteditable="plaintext-only"` over a hidden `textarea#subject-0`. Proofly only matched `contenteditable="true"`, so it refused to tag the subject.
- Now matches plaintext-only editors, with `#subject-container [contenteditable]` as a fallback. Verified live on indemo campaign 40551 (tag written, exact restore, nothing saved).
- `test/subjectfield.js` grows to 23 checks with the real Liquid-off layout.

### v1.4.4 (2026-11-16, `4679a5e`)

- **Changed:** the marker is appended as " | IO-xxxxxxxx" because InsiderOne already prefixes test sends with "Test - ". The proxy claim logic is unchanged; the guard recognises both the new and the old "\[Test IO-…\]" format.
- Subject finder no longer depends on the Liquid-on CodeMirror box (labels, plain inputs, textarea, contenteditable, ids containing "subject"; never the preheader). Logs the Subject area's structure (no subject text) when tagging fails.
- New `test/subjectfield.js` (20 checks).

### v1.4.3 (2026-11-16, `c24470e`)

- **Changed:** the tag-guard warning became a red toast (bottom right) instead of a permanent bar: shown once per state, again on any blocked Save or Launch click, hidden after 10 s or with x, removed once the subject is clean. Blocking is unchanged.
- Docs: the "Test - " prefix comes from InsiderOne's test send, not Mailgun (checked live).
- New `test/toast.js` (jsdom, 10 checks).
- **Why:** user feedback that the permanent bar was too intrusive.

### v1.4.2 (2026-11-16, `72acbdd`)

- **Fixed:** proxy tests that failed on v1.4.1. New checks: unique marker per run, no claim without this run's marker, no claim for a pre-marker token (52 proxy checks plus recipients and 16 tag-guard checks).
- **Added:** tag guard on every `/email/{id}/...` screen. It checks the live Subject every 3 s and the saved campaign every 30 s and after each send. While a tag is present, Launch and Schedule are blocked, Save is blocked while the live field is tagged, and Proofly's own test send is never blocked. `beforeunload` restores the subject if a send is interrupted.
- **Why:** the test marker must never reach real customers.

### v1.4.1 (2026-11-16, `3faa944`)

- **Security:** a Mailgun test is claimed only when its subject carries this run's unique marker, so an email sent straight to the shared previews inbox, or another partner's run, can never be claimed as yours. Runs without a marker are refused instead of using loose subject matching.
- The userscript injects the marker into the sent subject and restores the campaign's own subject after the send.
- Note: this release was written in a separate working session and merged through PR #15 on 2026-11-17; its tests were completed in v1.4.2.

### v1.4.0 (2026-11-11, `df26555`)

- **Added:** a **Refresh proof** button on the large preview that re-renders one email client through Mailgun reprocess (`PUT /v1/preview/tests/{id}/results/reprocess`). The tile shows "Re-rendering…" until the new screenshot is ready (60 s fallback, 5 min cap) and shows the refreshes left (about 20 per test).
- Proxy: `POST /api/tests/:id/reprocess`, test token only, clients must belong to the test, max 10 per call, 30 calls per test per hour, logged. `GET /api/tests/:id` returns processing ids.
- 48 checks.
- **Why:** re-check a single client without spending a whole new test.

### v1.3.2 (2026-11-11, `d508a00`)

- **Fixed:** Mailgun could create a share whose public page failed ("error getting test results"). The proxy now loads `GET /v1/preview/sharing/public/<uuid>` before returning a link and returns a clear error instead of a dead link (cached 10 min per link). 43 checks.

### v1.3.1 (2026-11-11, `dea452c`)

- **Fixed:** real share links are `https://public.mailgun.com/email-preview/<uuid>` (the docs showed another host), expire after about 90 days, and a missing share returns 400. Both URL forms are accepted, 400 means "no share yet", and the button tooltip shows the expiry date.
- `check-mailgun-features.sh` improved (lists visible tests, `SKIP_SHARE=1`, re-check after 60 s).

### v1.3.0 (2026-11-11, `2e4d97d`)

- **Added:** a **Public Preview URL** button (opens in a new tab) with a copy icon, shown once proofs load.
- Proxy: `POST /api/tests/:id/share`, test token only, rate limited and logged; reuses an existing Mailgun share or creates one through `/v1/preview/sharing`.
- New `scripts/check-mailgun-features.sh` to verify sharing and reprocess with the real key. 42 checks.
- **Why:** share proofs with people who do not use InsiderOne.

### v1.2.6 (2026-11-11, `3ecdc86`)

- **Added:** before removing recipients, Proofly copies InsiderOne's remembered list (`localStorage["rememberEmailsList"]`) and the addresses it removes, then writes them back after the dialog closes (again at 1 s, 4 s and 10 s in case InsiderOne saves late). Retired Mailgun addresses are dropped.
- `test/recipients.js` (6 checks) joins `npm test`.
- **Why:** nobody loses the addresses they had entered.

### v1.2.5 (2026-11-11, `e076e9c`)

- **Changed:** before ticking "Authorized" and sending, Proofly removes every recipient chip except this run's Mailgun address and sends only when that is the sole recipient (checked again right before Send); otherwise it hands the send to the user.
- Chips are found by InsiderOne's stable test ids (`testingUserEmail-tag-N-text` and `-remove-icon`), verified live.
- Replaces the v1.2.4 text scan, which would have counted the From and Reply-to addresses.

### v1.2.4 (2026-11-11, `75b8141`)

- **Changed:** the automatic tick of "Authorized to send" and the Send click are restored from v1.0.3 (bound label, waits for the checked state, at most 2 Send clicks, manual fallback).
- Guard: auto-send only when the Mailgun address is the sole recipient.
- **Decision:** recorded as an accepted risk in `docs/SECURITY.md` (finding H1 reverted by the owner), since sending a test proof to the Mailgun inbox is the legitimate flow.

### v1.2.3 (2026-11-11, `2150087`)

- **Changed:** the script sends a random per-browser id (Tampermonkey storage; the proxy keeps only a hash). Clicking again replaces your own unsent run or picks up your own sent run instead of queueing behind it. Other people still wait and never receive another browser's run token. 40 checks.
- **Why:** a user reported being told someone else was testing when only they were.

### v1.2.2 (2026-11-10, `227781e`)

- **Changed:** no minimum subject length (short subjects are common). Safety comes from the lock: overlapping fixed text conflicts, a subject with no fixed text conflicts with everything, personalised subjects with under 12 fixed characters conflict too.
- **Fixed:** a send after a lost hold stops both overlapping runs and leaves an absorber that swallows the stray email, so it can never reach a later run (found by the new tests). Emails count only if they arrived after the run started. 35 checks.

### Setup and docs commits (2026-11-10)

- `c7a3de2`: standard release process (Cloud Run builds from GitHub release tags).
- `c3142d1`: health check moved to `/health`, because Cloud Run reserves paths ending in "z" such as `/healthz`.
- `32e0998`: `setup.sh` lets you press Enter to keep the Mailgun key already stored.
- `d6716a8`: `setup.sh` works for accounts that cannot read secrets or manage IAM (falls back to the current service account and warns).
- `c17584d`: `SECRETS_MODE=plaintext` option. Mailgun key, inbox address and signing secret become plain Cloud Run environment variables; recorded as an accepted risk. Default stays Secret Manager.
- `eb93bc1`: clears leftover secret references before a plaintext deploy (fixes "Cannot update environment variable to string literal").

### v1.2.1 (2026-11-10, `1586194`)

- **Added:** login gate. The button shows, and tests run, only when `localStorage["ins-loggedinUser"]` exists and its `data === 1`; the panel closes if that changes.
- The login flag is no longer sent or logged as a user id (it is a flag, not an identifier).
- The Mailgun inbox address lives only on the server and is returned to the browser only inside a successful run. Runbook covers rotating both old addresses found in git history.
- **Why:** owner's choice to validate only users logged in to the InsiderOne panel, instead of per-user tokens.

### v1.2.0 (2026-11-04, `c3fb81a`)

- **Added:** same-subject lock. A second conflicting run gets "busy" and waits in line, so two emails with the same subject are never in flight together and testers never get each other's proofs.
- Open holds need a 30 s heartbeat (lapse after 90 s); closing the panel before sending releases at once; sent holds last until claimed or 10 min.
- Limits tuned for shared office IPs: 300 API calls per minute, 60 new runs per hour. 25 checks, including 10 simulated users on one campaign.

### v1.1.0 (2026-11-04, `79acc50`)

The security hardening release that followed the review of v1.0.3.

- **Proxy:** removed the shared `PROXY_TOKEN` and the public list-tests endpoint. Access is bound to a short-lived run created inside InsiderOne before the test is sent, and each run gets exactly one matching, unclaimed test.
- HMAC run, test and image tokens with domain separation; strict id validation; `trust proxy = 1`; per-IP rate limits; image host allowlist, redirect checks and size cap; 5-minute image links; generic upstream errors; security headers; structured audit logs.
- The proxy serves only the userscript baked into the image (no live pull from GitHub).
- **Userscript:** no token, no inbox address, no proxy override menu, no manual test-id loader; only proxy-signed image URLs reach the page, attribute-escaped. (Auto-tick and auto-send were removed here and restored in v1.2.4.)
- **Build and deploy:** lockfile with `npm ci`, non-root image, dedicated runtime service account, secrets in Secret Manager, max instances 1, CI secret scan and tests, CODEOWNERS, Dependabot.
- **Docs and scripts:** `docs/SECURITY.md`, `docs/SECURITY-RUNBOOK.md`, and admin scripts for key revocation, history purge, GitHub branch protection, GCP audit and alerts.

### v1.0.3 (2026-10-28, `4386642`): baseline

The version reviewed in the "Proofly Security Review". Earlier history: v1.0.0 (`4f383c3`), v1.0.1 (`8f2f731`, `f97423c`) and v1.0.2 (`aa4c3cf`) on 2026-10-28, preceded by v0.24.0 to v0.24.14 in the `TriggerMail/Proofly` repository (2026-10-24 to 10-28), which includes a commit with a Mailgun key that must be rotated.

Main risks found: a shared token shipped in the client script, a public endpoint listing every test, the inbox address in the client, live code pulled from GitHub at request time, and secrets in git history.

## Architecture change over time

&#91;embedded content: Proofly evolution · 7 phases, v1.0.3 to v1.5.2\]

Phases overlap slightly because versions were numbered in release order, not by theme: the login gate (v1.2.1) belongs to hardening, while the lock work started in v1.2.0. The highlighted phase is the current state.

## Deployment and environments

|  | Production | Pre-prod |
| --- | --- | --- |
| Cloud Run service | `mailgun-inspect-proxy` | `mailgun-inspect-proxy-preprod` (from v1.5.0) |
| Channel | `PROOFLY_CHANNEL=prod` | `PROOFLY_CHANNEL=preprod` |
| Userscript name | Proofly | Proofly (pre-prod), own `@namespace` |
| Button | "Preview with Proofly", blue | "Preview with Proofly" with superscript PRE, amber |
| Mailgun inbox | Production inbox, stored on the server | Separate inbox, entered at deploy time, never in the repo |
| Git branch | `main` | `pre-prod` |
| Health check | `/health` returns channel and script hash | Same |

**How a release ships (since v1.5.0):**

1. Change the code on the working branch; `npm test` must pass (all suites).
2. Push to `pre-prod` and deploy the pre-prod service with `PROOFLY_CHANNEL=preprod bash setup.sh` (deploy zip built with `git archive`).
3. Test in InsiderOne with the pre-prod script; Tampermonkey picks up updates from the pre-prod proxy URL.
4. Merge to `main` and deploy production with `setup.sh`. Confirm the new version through `/health` and the script `@version`.

**Configuration history:**

- v1.1.0 moved secrets to Secret Manager with a dedicated service account.
- 2026-11-10: the owner's account could not read secrets or grant IAM, so `SECRETS_MODE=plaintext` was added and chosen. The Mailgun key, inbox address and signing secret are plain Cloud Run environment variables, readable by anyone who can view the service (accepted risk, team-only access).
- The proxy serves only the userscript baked into its image, so a GitHub push changes nothing until the service is redeployed.
- v1.4.6 set `TEST_TTL_SEC=28800` (8 h) for test tokens; image links stay 5 minutes.

## Accepted risks and open items

### Accepted risks (recorded in `docs/SECURITY.md`)

| Risk | Since | Decision |
| --- | --- | --- |
| Automatic tick of "Authorized to send" and Send click | v1.2.4 | Accepted by the owner: sending a test proof to the Mailgun inbox is the legitimate flow. Limited by the Mailgun-only recipient guard (v1.2.5). |
| Secrets as plain Cloud Run environment variables (`SECRETS_MODE=plaintext`) | 2026-11-10 | Accepted: the service is visible to the team only and the owner lacks IAM rights for Secret Manager. Revisit when a project admin can grant secret access. |
| Login gate relies on a browser flag (`ins-loggedinUser`), not a verified identity | v1.2.1 | Accepted in place of per-user tokens; abuse is bounded by per-run tokens and rate limits. |
| Public Preview URLs are reachable by anyone with the link for about 90 days | v1.3.0 | Accepted for sharing; links are only created on request and logged. |

### Open items

- Rotate the Mailgun key leaked in the `TriggerMail/Proofly` history and purge it with `scripts/purge-leaked-key.sh` (needs Mailgun and GitHub admin).
- Merge the Dependabot PR that moves Express from 4 to 5, after a regression run.
- Replace the login flag with a verified InsiderOne identity once an identity API is available.
- The launch screen is not supported for tagging; Proofly runs from the design screen.
- The Liquid-on Subject editor (CodeMirror) depends on InsiderOne's markup and may break if it changes.
- The run queue is mostly redundant now that per-run markers prevent mix-ups; candidate for simplification.
- Minor clean-up: unused `mgTab` variable in the userscript.
- Confirm that v1.4.5 to v1.5.2 are deployed to production and that the pre-prod service is live (check `/health`).

### Future scope

- **Option A, Direct Preview:** upload the saved design HTML straight to Mailgun (`POST /v2/preview/tests`) instead of sending an email, removing the subject marker and the inbox from the flow.
- **Option B, content matching:** match received emails by content with a lock per variation, without changing the subject.
