# ProofSet: Shareable Proof Set Links (Plan)

Nov 21, 2026 · @Aditya Anmol

## Goal

A **Share** button in ProofSet turns the 10 proofs on screen into one link that a stakeholder opens in any browser, with no IO login and no Tampermonkey. The page they see mirrors the ProofSet grid: masked customer, size, subject, Unique / Shared by N tag, and each email full size on click.

In scope:

- A frozen snapshot of the proofs at the moment of sharing (the email can keep changing in IO without breaking the link).
- One link per proof set, with an expiry, that can be revoked.
- Works for every CAM member using the ProofSet extension, and later for any IO user if IO builds it natively.

Out of scope for now: live re-rendering on the share page, stakeholder comments or approvals, and the Bluecore vs IO comparison (Phase 2 of ProofSet).

## Recommended approach

Snapshot, don't re-render: ProofSet already holds each customer's rendered HTML, so sharing sends that output to a small Cloud Run share service that stores it and serves a read-only page. Stakeholders never touch IO, and links keep working after the campaign changes.

&#91;embedded content: share architecture · 6 parts\]

Only the share service is new; in the extension path it is a Cloud Run service of our own, independent of Proofly; in the IO-native path IO's own storage takes its place.

Why not the alternatives:

- **Re-render on open** (store Profile IDs, call IO when the link opens): needs an IO session server-side and exposes customer identifiers; rejected.
- **Proofly's Public Preview URL**: built for one test send per proof via Mailgun, not a 10-customer set; would spend Inspect quota for no gain.
- **A Claude artifact or shared doc**: quick for a one-off, but not automated from ProofSet and harder to expire or revoke.

## Delivery: browser extension or IO-native

Build ProofSet as a Chrome extension now, with its core written so IO can adopt it natively later. Tampermonkey drops out in both paths.

|  | Chrome extension (Manifest V3) | IO-native feature |
| --- | --- | --- |
| Owner | CAM (Aditya) | IO product and engineering |
| How it gets proofs | Script injected into the IO page reads the editor state and calls IO's internal preview and segment requests with the user's session | IO's backend calls its own renderer and segment service directly; no reading of page internals |
| Fragility | Breaks if IO changes its editor or internal requests | Versioned with IO, stable |
| Distribution | Unlisted Chrome Web Store item, or force-installed for the company domain from the Google Workspace admin console; auto-updates | Ships to every IO panel behind a feature flag or role permission |
| Who signs a Share | Google sign-in through the extension (`chrome.identity`), verified by the share service | The IO panel session and its user roles |
| Where shares live | Our Cloud Run service and bucket | IO's own storage and preview-link infrastructure |
| PII rules | Bluecore security sign-off; ProofSet masking | IO's data-protection policy and existing PII permission (already masks data for users without PII access) |
| Time to ship | About 2 to 3 weeks including the share feature | Depends on IO's roadmap |
| Best for | The migration period and the CAM team | Every IO customer, long term |

To keep both doors open:

- Split ProofSet into a **core** (sampling, rendering calls, design grouping, sanitizer, snapshot format) and a thin **adapter** (how it reads the editor and makes requests). The extension ships one adapter; IO would write its own against the same core.
- Define the share snapshot and share-service API as a small spec, so IO could swap our storage for theirs without changing the share page.
- Use the extension pilot as the evidence for asking IO to build it natively (usage, stakeholder feedback, the gap it closes versus Bluecore).

## How a share works

1. The CAM member renders the proof set in ProofSet (extension or IO-native), then clicks **Share**.
2. ProofSet builds a snapshot in the browser: campaign name, segment name, render time, and per proof the masked customer, subject, preheader, size, design group and the rendered HTML. No Profile IDs or full emails are included.
3. ProofSet sanitizes each HTML (next section) and POSTs the snapshot to the share service, identified by the user's Google sign-in (extension) or IO session (IO-native).
4. The share service validates the payload, stores it in a private Cloud Storage bucket under a random 128-bit share ID, and records owner, created and expiry time.
5. The service returns `https://<share-service>/s/<shareId>`. ProofSet shows it with a Copy button and the expiry date.
6. The stakeholder opens the link. The service checks access and expiry, then serves a read-only page with the same grid, tags and full-size view as the ProofSet drawer.
7. The owner can revoke a link from ProofSet ("My shared links"), and expired snapshots are deleted automatically by a bucket lifecycle rule.

## Privacy and email safety

The rendered HTML is a real customer's email, so a public link carries real PII and live tracking. The snapshot must be cleaned before it leaves the browser.

| Risk | Handling |
| --- | --- |
| Customer identity in the card | Only the masked email (j\*\*\*@gmail.com) is stored; no Profile ID, full email or phone |
| Personal data inside the email body (first name, loyalty tier, address) | Option A: share as is, behind company sign-in. Option B: blur a configurable list of attributes before sharing. Needs a decision (below) |
| Tracking pixels fire when a stakeholder opens the page, inflating opens | Strip known pixels with the same rules ProofSet uses for design grouping (1x1 or hidden images, tracker hosts) |
| Clicks on links count as customer clicks and may carry the customer's identifiers | Remove query strings that carry tracking or identity (srccode, promotion, utm\_\*, email), or route every link through a "links are disabled in preview" notice |
| Unsubscribe and view-in-browser links act on the real customer | Replace with an inert placeholder |
| Scripts in HTML | Share page renders each email in a sandboxed iframe with no scripts, same as ProofSet today |
| Link leaks outside the company | Default: Google sign-in restricted to the company domain (IAP). Optional unguessable public link with a short expiry for agency or client reviewers |
| Data kept longer than needed | Default expiry 14 days, max 30; bucket lifecycle deletes snapshots after expiry; owner can revoke any time |

Snapshots never include the IO session, CSRF token or API keys: the share service only receives already-rendered HTML.

## Dependencies

**Needed in both paths** (the share feature itself):

| Dependency | What it is for | Who provides it |
| --- | --- | --- |
| Share snapshot format and share-service API spec | Lets the extension and a future IO-native version share one page and one store | Aditya |
| HTML sanitizer (pixels, tracked links, unsubscribe, scripts) | Makes rendered emails safe to show outside IO | Aditya (part of ProofSet core) |
| Read-only share page (grid, tags, full-size view, expiry notice) | What the stakeholder sees | Aditya |
| Sign-off from Derya / Angie and Bluecore stakeholders | Customer data leaving the IO panel in rendered form | Aditya to request |
| Data handling review with the security / privacy owner | Confirms masking, expiry and access rules | Bluecore security (and IO data protection for the native path) |

**Chrome extension path:**

| Dependency | What it is for | Who provides it |
| --- | --- | --- |
| Manifest V3 extension: content script on `*.inone.useinsider.com`, a main-world script for reading the editor state, a background service worker for calls to the share service | Replaces the Tampermonkey script; page internals (the editor store) are only reachable from the page's own context | Aditya |
| `host_permissions` for the IO panel and the share-service host | Lets the extension make the cross-site Share call without CORS changes on IO | Aditya |
| Google sign-in via `chrome.identity` + an OAuth client ID | Identifies who created a share; replaces per-user signing secrets | Aditya + GCP admin |
| Chrome Web Store developer account (unlisted listing) or Google Workspace admin force-install policy | Distribution and automatic updates to the CAM team | Aditya + Workspace admin |
| Google Cloud project with a Cloud Run share service, a private Storage bucket with a lifecycle rule, and a service account limited to that bucket | Stores and serves shares | Aditya + GCP admin |
| Identity-Aware Proxy on the share page, or Google sign-in in the page | Limits viewers to the company domain | GCP admin |
| Custom domain for links (optional) | A readable share URL | IT / GCP admin |

**IO-native path:**

| Dependency | What it is for | Who provides it |
| --- | --- | --- |
| IO product sponsor and engineering capacity | Owning the feature in IO's roadmap | IO (via Derya / Angie) |
| Backend endpoint to render the email for many users in one call, with a segment sample | Replaces the 10 separate preview calls and the segment record polling | IO engineering |
| Share links on IO's own storage, with IO's sharing and expiry controls | Replaces our Cloud Run service and bucket | IO engineering |
| IO role permission for creating and viewing shares, and IO's PII masking rules | Access control without a separate sign-in | IO engineering + data protection |
| ProofSet core module and spec handed over as the reference | Faster build and the same behaviour CAM already validated | Aditya |

Cost is small: Cloud Run scales to zero, and a 10-proof snapshot is about 0.5 MB, so 1,000 shares a month stay well under 1 GB of storage.

## Rollout

Rough effort, one developer, assuming GCP access and approvals are in place:

| Phase | Scope | Effort |
| --- | --- | --- |
| 0. Extension port | Move ProofSet from Tampermonkey to a Manifest V3 Chrome extension; split into core + IO adapter; same features as 1.0.0 | 3 to 4 days |
| 1. Prototype share | Share service (POST, GET page, expiry), bucket, sanitizer, Share button; internal test proofs only | 2 to 3 days |
| 2. Secure | Google sign-in via the extension, IAP on the share page, revoke, "My shared links", CSP on the share page, lifecycle rule | 2 days |
| 3. Pilot | 2 to 3 CAM members share real proof sets with stakeholders; collect feedback in the shared sheet | 1 week elapsed |
| 4. Release | Extension with Share for the CAM team via the Web Store listing or Workspace force-install; README and demo video | 1 day |
| 5. IO handover (optional) | Share the core module, snapshot spec and pilot results with IO for a native build | Depends on IO |

Phase 1 can start before approvals by using test or seed customers only; Phase 3 waits for the privacy sign-off.

## Risks and open decisions

Decisions needed from you before building:

- [ ] **Who can open a link:** company Google sign-in only (recommended), or also unguessable public links for clients and agencies?
- [ ] **Personal data in the email body:** share as rendered behind sign-in, or blur named attributes (first name, address, loyalty tier) before sharing?
- [ ] **Links inside the shared emails:** strip tracking params only, or disable all clicks with a notice?
- [ ] **Delivery and hosting:** Chrome extension now with IO-native as the long-term target (recommended)? If so, Chrome Web Store unlisted or Workspace force-install, and which GCP project hosts the share service?
- [ ] **Expiry:** 14 days default and 30 max, or different?

Risks:

- **Approval:** sharing real customer renders outside IO may need privacy sign-off; without it, the feature can only use test or seed customers.
- **Tracking hygiene:** a pixel or tracked link the sanitizer misses would fire for a stakeholder; mitigated by sandboxed rendering plus a hard block on known tracker hosts at the share page level (Content-Security-Policy img-src allowlist).
- **Images that expire:** some CDN or personalized image URLs stop working after a while, so older snapshots may show broken images; optional fix is copying images into the bucket at share time.
- **IO changes its preview request (extension path only; gone if IO-native):** shares are built from ProofSet's existing render, so any break shows in ProofSet first, not in old links.
