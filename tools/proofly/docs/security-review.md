# Proofly Security Review

Nov 2, 2026 · @Aditya Anmol

## Verdict

**Do not scale Proofly beyond the current pilot until the 4 critical findings are fixed.** As built, Proofly is a well-intentioned single-developer tool whose "server-side key" design is undone by three things: the real Mailgun API key is committed to the org GitHub repo, the proxy "secret" token is shipped to anyone who opens a public URL, and every user's InsiderOne session runs whatever lands on one personal GitHub branch.

At scale across Bluecore and InsiderOne, the realistic worst cases are:

- **Cross-client data exposure.** Anyone holding the public token can list and view rendered screenshots of every email sent to the shared Mailgun Inspect account, across all partners. Even honest users can be shown another user's partner's email because tests are matched only by time.
- **Supply-chain takeover of InsiderOne sessions.** A compromised personal GitHub account, a leaked GitHub token, or a bad push turns into script execution inside every installed user's logged-in InsiderOne panel, for every partner they can access.
- **Compliance-control bypass.** The script programmatically ticks InsiderOne's "Authorized to send to the added email addresses" consent box and clicks Send.
- **Credential exposure already in effect.** The Mailgun key in git history must be treated as compromised today, regardless of what happens next.

| Severity | Count | Examples |
| --- | --- | --- |
| Critical | 4 | Mailgun key in repo, public proxy token, personal-repo auto-update channel, cross-tenant test matching |
| High | 6 | Consent auto-tick, shared Mailgun inbox address, unescaped image URLs in innerHTML, default compute service account, no per-user auth or audit, personal ownership of infra |
| Medium | 7 | Spoofable rate limit, image fetch without host or size limits, 1-hour bearer image links, unpinned deps, overridable proxy URL, data residency and DPA, no logging |
| Low | 5 | Path-segment normalisation, signature delimiter ambiguity, Host header in signed URLs, TTL doc drift, error detail echo |

Evidence below comes from reading the local clones (`Proofly-personal` = adityanmol/Proofly v1.0.3, `Proofly-triggeredmail` = TriggerMail/Proofly v0.24.14) and their git history. The live Cloud Run URL was not reachable from this session, so runtime behaviour is inferred from code and should be confirmed in step 1 of the scrutiny plan.

## Remediation status

v1.1.0 and v1.2.0 fix 18 of the 22 findings in code, on branch `security-hardening` (commits 79acc50 and c3fb81a, local, not pushed yet). The other 4 need admin access and are covered by `docs/SECURITY-RUNBOOK.md` and the scripts in `scripts/`.

| Finding | Status | How |
| --- | --- | --- |
| C1 Mailgun key in repo | Runbook | Revoke in Mailgun, then `scripts/purge-leaked-key.sh TriggerMail/Proofly` |
| C2 Public proxy token | Fixed in code | No secrets in the script; access via short-lived per-run and per-test tokens |
| C3 Personal auto-update channel | Fixed in code + runbook | No live GitHub pull; release = reviewed merge + deploy; `scripts/harden-github.sh`, repo transfer |
| C4 Cross-tenant test matching | Fixed in code | One test per run (arrived after the run, subject match, unclaimed), plus a same-subject lock in v1.2.0: a second person testing the same subject waits in line, so two same-subject emails are never in flight together |
| H1 Consent auto-tick | Accepted risk | Reverted by decision in v1.2.4 (accepted risk, 2026-11-12): auto-tick is back, but only sends when the Mailgun test address is the sole recipient |
| H2 Public inbox address | Fixed in code + runbook | Address is in Secret Manager, given per run; rotate the old one |
| H3 innerHTML image URLs | Fixed in code | Only proxy-signed `/img` URLs, escaped |
| H4 Default compute SA | Fixed in setup.sh | Dedicated `proofly-proxy` SA, 3 secrets only |
| H5 No identity or audit | Partly fixed | Structured audit log per run/claim/read; real InsiderOne identity needs an InsiderOne API |
| H6 Personal ownership | Runbook | Transfer repo and GCP project to company orgs |
| M1 to M5, M7, L1 to L5 | Fixed in code | Proxy hop trust, image host allowlist and size cap, 5-min links, lockfile and non-root image, override menu removed, alerts script, id validation, signed JSON payloads, fixed base URL, generic errors |
| M6 Vendor and privacy | Runbook | DPA and residency review, synthetic test data |

One limit remains: the proxy can't verify an InsiderOne login, because InsiderOne has no identity API for outside services. People outside InsiderOne can still create runs, but they can't see anyone else's tests. All proxy security tests pass (`npm test`).

## Remaining compliance and infrastructure risks

After v1.2.0, 14 risks remain that code alone can't close. 5 of them should be settled before Proofly goes beyond the CAM pilot (marked Before scale).

| # | Risk | Type | Why it matters | Next step | When |
| --- | --- | --- | --- | --- | --- |
| R1 | Leaked Mailgun key still valid until revoked | Compliance | Anyone with TriggerMail repo access holds it today; Bluecore's incident process may require reporting | Revoke now, review Mailgun logs since 2026-10-27, tell Bluecore security | Today |
| R2 | No vendor or privacy review of Mailgun/Sinch and Email on Acid | Compliance | Partner email content, and any real customer data in test sends, now goes to 2 new sub-processors; customer contracts may require DPAs, sub-processor notice and EU data residency | Security/legal vendor review; use synthetic test profiles only; confirm Inspect retention | Before scale |
| R3 | No InsiderOne approval to automate their UI and call their internal endpoints | Compliance | Script drives the Test Message dialog and reads `/newsletter/.../saved-email-localization-design`; may breach InsiderOne terms | Written approval from InsiderOne product/security | Before scale |
| R4 | No verified user identity, so no access review or offboarding evidence | Compliance | Fails typical SOC 2 / ISO 27001 access-control expectations; logs show an InsiderOne user id the script reports, not a verified one | Ask InsiderOne for an identity check (OAuth or signed token) | Before scale |
| R5 | Personal ownership: GitHub repo, possibly GCP project, Mailgun key issued to one person | Infra + compliance | Outside company IAM, change management and offboarding; bus factor of one | Transfer repo and project to company orgs; second owner; branch protection | Before scale |
| R6 | Unauthenticated run creation can burn Mailgun Inspect credits | Infra (cost) | Anyone with the proxy URL can get the inbox address and send emails to it; limits are per IP only | Cloud Armor, GCP budget alerts, Mailgun credit alerts, `ALLOWED_PARTNERS` | Before scale |
| R7 | Spoofed proofs: someone who knows a subject could send their own email during your run | Security | You would see their render in your panel (misleading proofs, phishing in a trusted frame); can't see your data | Accepted for now; fixed by verified identity (R4) or a unique per-run marker | Later |
| R8 | Proxy deploy rights = code in every user's InsiderOne session | Infra | Anyone who can deploy the Cloud Run service can change the served script | Limit `run.developer` / Cloud Build roles to 2 named owners; require the tagged-release deploy | Week 1-2 |
| R9 | Single instance, in-memory state | Infra (availability) | A restart drops holds and claims; `max-instances 1` is easy to overload; no HA | Accept for the pilot; move state to Firestore/Memorystore before scaling out | Later |
| R10 | Screenshot fetch presents as a browser with a Mailgun referrer | Compliance (vendor terms) | Works around the Email on Acid CDN's hotlink protection, which may breach vendor terms | Ask Mailgun for a supported image download method | Week 2-4 |
| R11 | Shared office IPs share rate limits | Infra | A large team behind one NAT can hit 300 calls a minute or 60 runs an hour | Monitor `run_rate_limited`; raise limits per office if needed | Ongoing |
| R12 | Logs hold employee and partner identifiers with no retention policy | Compliance | Employee personal data in Cloud Logging | Set 90-day retention, restrict log viewer access | Week 2-4 |
| R13 | Tampermonkey is an unmanaged browser extension | Compliance (IT policy) | May conflict with IT's extension policy; it can run any script on any site the user allows | IT approval now; managed Chrome extension later | Week 2-4 |
| R14 | No named owner, on-call contact or incident runbook owner yet | Governance | Nobody is accountable for rotations, alerts or a vendor breach notice | Name owner and backup in CODEOWNERS and the runbook | Week 1-2 |

## Scope and trust boundaries

Proofly has five trust boundaries, and the review found a weakness at each one.

| Component | What it is | Trust it holds |
| --- | --- | --- |
| `proofly.user.js` (1,263 lines) | Tampermonkey userscript on `https://*.inone.useinsider.com/*`, grants `unsafeWindow`, `GM_xmlhttpRequest`, storage | Runs inside the user's authenticated InsiderOne session for every partner subdomain |
| `server.js` (337 lines, Express 4) | Cloud Run service `mailgun-inspect-proxy`, project 624938529985, us-central1, `--allow-unauthenticated` | Holds the Mailgun API key, proxy token, HMAC signing secret, optional GitHub token |
| Update channel | Proxy serves `/proofly.user.js`, pulled live from `adityanmol/Proofly@main` (60 s cache), Tampermonkey auto-updates from it | Whoever can push to that branch controls code in every user's InsiderOne tab |
| Mailgun Inspect account | Shared team account; fixed `@previews.mailgun.net` inbox; screenshots on the Email on Acid CDN | Every partner's test email and its rendered screenshots |
| `setup.sh` | One-shot Cloud Shell deploy | Creates secrets, IAM bindings, public service |

Out of scope: InsiderOne's own platform security, Mailgun/Sinch internal controls, and the Campaign-Services-claude repo. Repos reviewed: `TriggerMail/Proofly` (org, branches main and pre-prod), `adityanmol/Proofly` (personal, main and pre-prod), and a `Claude outputs` scratch copy.

## Critical and high findings

### C1. Live Mailgun API key committed to the org repo (Critical)

- **Evidence:** commit `704b940` ("update fix v 0.24.5", 2026-10-27) replaced the placeholder in `.env.example` with a real key in Mailgun's private-key format (`12659fc8...`, 32-8-8 hex). It is present today on `origin/main` and `origin/pre-prod` of `TriggerMail/Proofly`. `.gitignore` excludes `.env` but not `.env.example`.
- **Impact:** everyone with read access to the TriggerMail org, any forks, CI caches and backups now holds the Mailgun key. "Read-only" is a label, not verified: Mailgun account keys carry a role (Analyst, Support, Developer, Admin), and even Analyst can read logs and recipient addresses across sending domains.
- **Fix:** revoke the key in Mailgun now, issue a new one, confirm its role is the minimum that can read `/v2/preview`, store it only in Secret Manager. Purge history (`git filter-repo`), force-push, ask GitHub Support to drop cached views, add secret scanning and push protection on the org.

### C2. The proxy token is public, so the proxy is effectively open (Critical)

- **Evidence:** `PROXY_TOKEN` is hardcoded in `proofly.user.js` (single value across all history). The proxy serves that file at `/proofly.user.js` and `/proofly.meta.js` with no authentication, and the install URL is printed in the README.
- **Impact:** anyone with the URL gets the token and can call `/api/tests?sent_after=1&subject=<guess>` to page through every test in the shared Mailgun Inspect account, then `/api/tests/{id}/clients` for signed links to every screenshot. Those screenshots are the full rendered emails of every partner, including any real customer data used in test personalisation. The "scoped, revocable" token is the only gate, and it is published by design.
- **Fix:** put real identity in front of the proxy: Google IAP or Cloud Run IAM with Google Workspace SSO for Bluecore, and an equivalent IdP federation for InsiderOne users. Serve the userscript only to authenticated users. Replace the shared token with short-lived per-user tokens.

### C3. Personal GitHub branch is a live code-push channel into InsiderOne sessions (Critical)

- **Evidence:** `server.js` fetches `proofly.user.js` from `adityanmol/Proofly@main` with `GITHUB_TOKEN`, caches 60 s, and Tampermonkey auto-updates from it. The script runs on every `*.inone.useinsider.com` page with `unsafeWindow` and same-origin `fetch(..., credentials: "include")`. Git log shows 5 self-merged PRs in one day, no reviewer.
- **Impact:** a phished personal GitHub account, a stolen `GITHUB_TOKEN`, a compromised laptop, or one bad commit becomes script execution with each user's InsiderOne session: read any partner's campaigns and audiences, change content, or send. There is no signing, no review gate and no rollback beyond another push. If Aditya leaves, the channel stays live under a personal account.
- **Fix:** move the repo into a company org with branch protection (required review from a second engineer, signed commits, no self-merge), CODEOWNERS, and a release tag rather than `main`. Ship versioned, pinned builds; ideally distribute through a managed browser-extension channel (Chrome Enterprise policy) instead of Tampermonkey.

### C4. Tests are matched by time only, so users can see each other's partners (Critical at scale)

- **Evidence:** the script calls `/api/tests?sent_after=<send time>` with no subject; the proxy returns the newest test in a window that starts 120 s before that time and accepts tests up to 90 s earlier.
- **Impact:** with many users sending to the same Mailgun inbox, user A routinely gets user B's test. A Bluecore CSM on partner X can be shown partner Y's email, or an InsiderOne user another customer's. This is a cross-tenant data leak caused by normal use, not an attack.
- **Fix:** tag each send with an unguessable nonce (a per-run recipient alias like `qa-...+<nonce>@` if Mailgun supports it, or a nonce in a hidden header/subject suffix) and require an exact match on the server, bound to the requesting user and partner.

### H1. Script auto-ticks InsiderOne's "Authorized to send" consent (High)

- **Evidence:** `clickAuthorize()` and `waitForAuthThenSend()` click the consent label and then "Save and Send" up to twice. The CONFIG comment still says "a script cannot tick it, by design".
- **Impact:** circumvents a control InsiderOne added deliberately, which is a policy and contractual issue for InsiderOne as platform owner and weakens audit evidence that a human authorised the send. It also makes an accidental send to the wrong recipient list a scripted event.
- **Fix:** remove the auto-tick; keep one human click. Get InsiderOne product sign-off for any automation of their send dialog.

### H2. Shared Mailgun inbox address is public (High)

- **Evidence:** `MAILGUN_ADDRESS` (`qa-...@previews.mailgun.net`) is hardcoded in the public script.
- **Impact:** anyone can mail that address to burn paid Inspect credits, flood the list with junk that breaks C4 matching, or plant crafted HTML whose rendered screenshot shows up in a user's panel (phishing in a trusted frame).
- **Fix:** rotate the address, keep it server-side, hand it to the client only per run after auth, and monitor credit usage.

### H3. Unescaped proxy data written with innerHTML (High)

- **Evidence:** tile and detail views build `'<img src="' + c.thumb + '">'` and `c.dataUrl` without `esc()`, inside an open shadow root on the InsiderOne page.
- **Impact:** if the proxy (or a user-set proxy URL) returns a value containing `" onerror=...`, it runs in the InsiderOne origin. Turns any proxy compromise into account takeover.
- **Fix:** build elements with `createElement` and set `img.src` only after validating the URL starts with the proxy origin; add the same check on `W.open`.

### H4. Cloud Run uses the default compute service account (High)

- **Evidence:** `setup.sh` grants secrets to `<project>-compute@developer.gserviceaccount.com` and deploys with no `--service-account`.
- **Impact:** the default account usually holds project Editor. Any RCE in the Node service becomes project-wide access.
- **Fix:** dedicated service account with only `secretAccessor` on the three secrets; no other roles.

### H5. No per-user identity, authorisation or audit trail (High)

- **Evidence:** one shared token, no user claim, no logs beyond Cloud Run defaults.
- **Impact:** cannot tell who viewed which partner's screenshots, cannot offboard one person, cannot meet SOC 2 access-review expectations.
- **Fix:** SSO identity on every request, structured access logs (user, partner, test id), retention policy, quarterly access review.

### H6. Personal ownership of production infrastructure (High)

- **Evidence:** repo `adityanmol/Proofly`, GCP project 624938529985 (owner and org not confirmed), Mailgun key issued to an individual.
- **Impact:** outside company IAM, offboarding, backup, incident response and vendor management. Bus factor of one.
- **Fix:** move repo, GCP project and secrets under Bluecore/InsiderOne org ownership with named secondary owners before rollout.

## Medium and low findings

None of these is exploitable on its own today, but each gets worse as user count grows.

| ID | Severity | Finding | Where | Fix |
| --- | --- | --- | --- | --- |
| M1 | Medium | `app.set("trust proxy", true)` trusts any `X-Forwarded-For`, so the per-IP rate limit is bypassed by rotating that header; limiter is also in-memory per instance | server.js L40, L106 | Trust only Cloud Run's hop count (`trust proxy: 1`); rate-limit per authenticated user; Cloud Armor in front |
| M2 | Medium | `/img` fetches whatever URL Mailgun returns (`firstUrlIn` falls back to any http URL in the object), follows redirects, buffers the whole body with no size cap | server.js L138, L327-332 | Allowlist `images.emailonacid.com` (and Mailgun CDN), `redirect: "error"`, stream with a byte cap, timeout |
| M3 | Medium | Signed image links are bearer URLs valid for 1 hour (code default 3600 s, docs say 900), served with no auth; they leak via screenshots pasted in Slack, browser history, proxies | server.js L49, L307 | 5-minute TTL, bind signature to user id, require session cookie as well |
| M4 | Medium | Unpinned build: `node:20-slim` tag, `express ^4.21.2`, no lockfile, `npm install` not `npm ci`, no dependency scanning | Dockerfile, package.json | Pin image digest, commit lockfile, `npm ci`, Dependabot or Renovate, container scanning |
| M5 | Medium | "Set Mailgun proxy" menu lets a user paste any URL and token (social-engineering lever; `@connect` limits damage but Tampermonkey will prompt to allow a new host) | proofly.user.js L692-710 | Remove the override in production builds |
| M6 | Medium | Partner email content goes to Mailgun/Sinch and Email on Acid; no recorded DPA review, data residency check (EU partners would land in US Inspect) or retention setting for screenshots | Architecture | Vendor risk review, confirm DPA coverage, set Inspect retention, use test profiles with synthetic data only |
| M7 | Medium | No security logging, alerting or uptime checks; no incident runbook for rotating the token, key or inbox address | Ops | Cloud Logging sinks, alerts on 401/429 spikes and Inspect credit burn, written rotation runbook |
| L1 | Low | Test and client ids are only `encodeURIComponent`-ed; `..` passes and is normalised by `fetch`, reaching `/v2/preview/...` siblings | server.js L150, L249 | Validate ids against `^[A-Za-z0-9_-]{1,64}$` |
| L2 | Low | HMAC payload joins fields with `.`; ids containing dots could collide | server.js L171 | Sign a JSON array or length-prefixed fields |
| L3 | Low | Signed URL base built from `Host` and `X-Forwarded-Proto` headers | server.js L173 | Always set `PUBLIC_BASE_URL` |
| L4 | Low | Mailgun error status echoed to the client (`detail: "mailgun 401"`), helps attackers fingerprint key state | server.js L243 | Return a generic error; log detail server-side |
| L5 | Low | Security-relevant comments are stale (TTL 900 vs 3600; "script cannot tick consent" vs code that does), which misleads reviewers | Both files | Keep the threat model in a reviewed SECURITY.md |

What is done well, and should be kept: the Mailgun key never reaches the browser in the current build, token comparison is timing-safe, `/img` resolves URLs from Mailgun rather than caller input, CORS reflects only allowlisted origins, output from Mailgun text fields is escaped in most views, and storage keys are namespaced by partner, campaign and variation.

## Scrutiny plan

This review covered code and git history; the plan below covers the eight perspectives a security team should check before sign-off, with what to test and what passes.

| # | Perspective | What to test | Pass criteria |
| --- | --- | --- | --- |
| 1 | Live attack surface | From an unauthenticated network: GET `/proofly.user.js`, `/api/tests` with the published token, `/img` with expired and tampered signatures, `X-Forwarded-For` rotation against the limiter | Script and API unreachable without SSO; 401/403 on every tamper; limiter holds |
| 2 | Secrets and credentials | Mailgun key role and domain scope in the Mailgun console; gitleaks/trufflehog across both repos, forks and all branches; Secret Manager IAM; where `GITHUB_TOKEN` lives and its scope; token rotation dry run | No secret in any ref; key is least-privilege and rotated after C1; rotation takes under 15 min |
| 3 | Supply chain and change control | Branch protection, required reviewers, signed commits, who can push to main, how Tampermonkey update is triggered, rollback procedure | Two-person review on every release; tagged builds; rollback tested |
| 4 | Client-side code (userscript) | Static review for innerHTML sinks, `unsafeWindow` use, same-origin calls with `credentials: include`; dynamic test with a malicious proxy response and a crafted email render | No unescaped sink; a hostile proxy response cannot execute in the InsiderOne origin |
| 5 | Multi-tenant data isolation | Two users on two partners send within the same minute; attempt to fetch another partner's test id with a valid user session | Each user only ever sees their own run; cross-partner fetch is denied and logged |
| 6 | Cloud and infrastructure | GCP project owner and org, service account roles, ingress settings, Cloud Armor, logging retention, `--max-instances` cost guard | Company-owned project, dedicated least-privilege SA, logs retained 90+ days |
| 7 | Third parties and privacy | DPA and sub-processor list for Mailgun/Sinch and Email on Acid, data residency for EU partners, screenshot retention, whether test sends contain real customer PII | Legal and privacy sign-off recorded; synthetic test data only |
| 8 | Governance and operations | InsiderOne product approval for UI automation, ownership and on-call, offboarding, incident runbook, user count and access reviews | Named owners on both sides; written runbook; access reviewed quarterly |

Suggested order: 2 first (C1 is already an incident), then 1 and 5 to size real exposure, then 3, 4 and 6 as the fixes land, and 7 and 8 in parallel as paperwork.

## Remediation roadmap

Phase 0 is incident response, not a backlog item: the Mailgun key in C1 is already exposed and should be rotated today.

&#91;embedded content: remediation roadmap · 4 phases, 3 gates\]

Each gate is pass/fail; Proofly stays limited to the current CAM pilot until Gate 2, and reaches InsiderOne users only after Gate 3.

### Do today

- [ ] Revoke the Mailgun key from commit 704b940 and issue a least-privilege replacement in Secret Manager
- [ ] Remove `.env.example` key from TriggerMail/Proofly main and pre-prod, then purge history
- [ ] Rotate `PROXY_TOKEN` and the `previews.mailgun.net` inbox address
- [ ] Check Mailgun Inspect usage and API logs since 2026-10-27 for unknown activity
- [ ] Tell users not to share screenshot links outside the team until M3 is fixed
