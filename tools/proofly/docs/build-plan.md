# Email Client Preview for InsiderOne: Build Plan

Oct 8, 2026 · @Aditya Anmol

## Goal and scope

Add a "Test Across Email Clients" panel to the InsiderOne email editor, matching what Bluecore has today, delivered as a Tampermonkey userscript plus a small backend.

In scope for v1:

- A **Preview and Test** button injected into the InsiderOne email editor (design and Liquid/HTML views).
- Pull the rendered HTML and subject line of the current template, start a render test, and show a thumbnail grid grouped by Mobile, Desktop and Web clients, including dark mode variants.
- A detail pane with the full-size screenshot, prev/next navigation and a link to open the full image.
- A **URL Validation** tab that lists every link in the email with its HTTP status and redirect chain.

Out of scope for v1: spam testing, accessibility checks, test history across users, and a native InsiderOne integration (that is a later product ask once the userscript proves the value).

## Key finding: use Mailgun Inspect, not Mailgun Send

The screenshots come from **Mailgun Inspect's Email Preview API**, not the regular Mailgun sending API. Mailgun's send API only delivers mail; it does not render across clients. Mailgun Inspect is the successor to Email on Acid, and the Bluecore panel in the screenshot is the Email on Acid UI (same "Test Across Email Clients" and "URL Validation" tabs), so this is the same engine behind the tool we want to copy.

| Need | Mailgun Inspect endpoint |
| --- | --- |
| List supported clients (Gmail App Pixel 7, iPhone 15 dark, etc.) | `GET /v1/preview/tests/clients` |
| Start a render test with HTML + subject + chosen clients | `POST /v2/preview/tests` |
| Poll status and get all screenshots | `GET /v1/preview/tests/{id}/results` |
| Get one client's result (detail pane) | `GET /v2/preview/tests/{id}/results/{client_id}` |
| Retry failed clients (the blank tiles) | `PUT /v1/preview/tests/{id}/results/reprocess` |
| Link validation (URL Validation tab) | `content_checking` object on test creation |
| Clean up | `DELETE /v2/preview/tests/{id}` |

Base URL is `https://api.mailgun.net` (US) or `https://api.eu.mailgun.net` (EU). Auth is HTTP Basic with username `api` and the API key as password. Test creation requires a `content_checking` object; setting all flags to false gives a plain preview.

Implication: we need a **Mailgun Inspect plan** with Email Preview credits, not only a Mailgun sending account. Confirm with Bluecore whether its existing Email on Acid / Inspect contract can be reused.

Sources: [Create preview test (v2)](https://documentation.mailgun.com/docs/inspect/api-reference/openapi-final/email-preview/post-v2-preview-tests), [Email on Acid to Mailgun Inspect API migration](https://help.mailgun.com/hc/en-us/articles/43568687796763-Email-on-Acid-to-Mailgun-Inspect-API-Migration-Plan).

## Architecture

Three parts: the userscript in the browser, a thin proxy we host, and Mailgun Inspect doing the rendering.

&#91;embedded content: architecture · 3 parts, 4 steps\]

The userscript never talks to Mailgun directly; everything goes through the proxy so the key, auth and credit limits live in one place.

## Userscript design

The userscript only does UI and HTML capture; it never holds the Mailgun key.

**Metadata block**

- `@match` the InsiderOne panel email editor routes (exact host and path to confirm).
- `@grant GM_xmlhttpRequest, GM_getValue, GM_setValue` and `@connect <our-backend-host>` so calls bypass the panel's CORS and CSP `connect-src`.
- `@run-at document-idle`, plus `@updateURL` / `@downloadURL` pointing at the internal repo so fixes roll out automatically.

**Injection**

1. The panel is a single-page app, so hook `history.pushState` / `popstate` and run a `MutationObserver` to detect when the email editor toolbar appears.
2. Insert a **Preview and Test** button next to the existing preview/save controls. Re-insert if the toolbar re-renders.
3. Mount all UI inside a Shadow DOM root so panel CSS and our CSS never collide.

**Capturing the HTML and subject** (try in this order)

1. Intercept the panel's own preview or save request by wrapping `fetch` / `XMLHttpRequest` through `unsafeWindow`, and keep the latest compiled HTML.
2. Read the editor's preview iframe document (`iframe.contentDocument.documentElement.outerHTML`).
3. Fall back to a paste box for raw HTML.

Liquid must be rendered before sending, otherwise screenshots show `{{ user.name }}`. Prefer InsiderOne's "preview as user" output; else render with a sample profile using LiquidJS in the backend. Send the subject as a UTF-8 JSON string with `charset: utf-8` to avoid the garbled subject seen in the Bluecore test.

**UI (mirrors the Bluecore screenshot)**

- Modal with two tabs: **Test Across Email Clients** and **URL Validation**, plus Close.
- Left: thumbnail grid grouped by Mobile, Desktop and Web clients, with a Show Filters toggle (platform, dark mode only).
- Each tile has three states: processing (spinner), complete (thumbnail), failed (grey tile with Retry).
- Right: full screenshot for the selected client, client name and OS, prev/next arrows and keyboard arrows, open-full-size link.
- Progress line such as "18 of 42 clients ready"; poll every 5 seconds, stop when all are final or after 5 minutes.
- Remember the selected client preset with `GM_setValue`.

## Backend proxy design

A small proxy is required because a key inside a userscript is readable by anyone who installs it. A single Node or Python service on Cloud Run or Lambda is enough.

| Endpoint | Does | Calls Mailgun |
| --- | --- | --- |
| `GET /clients` | Returns the client list grouped into Mobile, Desktop, Web; cached 24 hours | `GET /v1/preview/tests/clients` |
| `POST /tests` | Accepts `{html, subject, clients}`, renders Liquid if needed, enables link validation, returns test id | `POST /v2/preview/tests` |
| `GET /tests/:id` | Returns normalised per-client status, thumbnail and full screenshot URLs | `GET /v1/preview/tests/{id}/results` |
| `POST /tests/:id/reprocess` | Retries failed clients | `PUT /v1/preview/tests/{id}/results/reprocess` |
| `GET /tests/:id/links` | Returns link validation rows for the URL Validation tab | test info / content checking result |

Controls:

- **Auth:** Google SSO ID token or a per-user token issued by the team; reject anything else.
- **Budget:** per-user daily cap on tests, since each test consumes Inspect credits; log user, template id and client count.
- **Data hygiene:** send seed or sample profile data only, never real customer PII; delete tests after 30 days with `DELETE /v2/preview/tests/{id}`.
- **Screenshots:** if Inspect URLs need auth or expire, proxy them through `GET /tests/:id/image/:client` and cache briefly.

## Phased delivery

Four phases, each ending in something usable; rough effort assumes one developer.

1. **Spike (2 to 3 days):** get Inspect credentials, call the API from Postman or curl with a sample Teleflora HTML, confirm the results JSON shape (status values, thumbnail and full URLs) and whether screenshot URLs are public.
2. **Backend MVP (3 to 4 days):** the five proxy endpoints, SSO auth, usage logging, deploy to Cloud Run.
3. **Userscript MVP (4 to 5 days):** button injection, HTML capture via iframe plus paste fallback, grid and detail pane, polling, retry.
4. **Parity and hardening (3 to 5 days):** request interception for compiled HTML, Liquid rendering, URL Validation tab, filters, client presets, auto-update URL, rollout to Campaign Services.

Exit check for each phase: run the same template through Bluecore's tool and ours and compare five clients side by side.

## Risks and open questions

| Risk | Mitigation |
| --- | --- |
| Panel CSP `img-src` blocks Inspect screenshot domain | Fetch images through `GM_xmlhttpRequest` as blobs, or serve them via the proxy |
| InsiderOne panel DOM changes break the button | Anchor on stable attributes or text, not class names; show a floating fallback button |
| Liquid not rendered, screenshots show raw tags | Use InsiderOne preview output or render with LiquidJS and a sample profile |
| Credit spend grows with 40+ clients per test | Default preset of about 15 key clients; full set on demand; per-user caps |
| Security review for a userscript on an admin panel and data sent to a third party | Sample data only, SSO-gated proxy, get sign-off from InsiderOne security early |

Open questions:

- [ ] Do we have, or can we reuse, a Mailgun Inspect / Email on Acid plan with preview credits?
- [ ] Exact InsiderOne panel URL and which editor the email builder uses (affects HTML capture).
- [ ] Which client list to mirror from Bluecore as the default preset?
- [ ] Where to host the proxy (Insider infra vs a team GCP project)?
- [ ] Is a Tampermonkey userscript acceptable to InsiderOne security, or should v2 be a Chrome extension (Manifest V3) for managed deployment?
