# Proofly: One-Pager and Install Guide

Nov 17, 2026 · @Aditya Anmol

## What Proofly is

Proofly adds email client rendering previews to the InsiderOne (IO) panel, so you can see how a campaign looks in Gmail, Outlook, Apple Mail and other clients without leaving IO. Bluecore already has this built-in as "Test Across Email Clients"; InsiderOne does not, which left partners and the CAM team without a way to QA renders during the Bluecore to IO migration.

Proofly closes that gap. It is a browser userscript that puts a Proofly CTA inside IO's email editor and launch screen. One click sends a real test email from IO to a Mailgun Inspect preview inbox, and the rendered screenshots from each email client come back into a panel inside IO.

Current release: **v1.4**. Scope: rendering across email clients only

## Key features (v1.4)

| Feature | What it does |
| --- | --- |
| One-click proof | Sends a real IO test email to the Mailgun preview inbox; no copy-pasting HTML |
| Multi-client renders | Screenshots from real email clients and devices via Mailgun Inspect |
| Works where you QA | Runs in the IO email design editor and on the launch screen (`/email/{id}/launch`) |
| Public Preview URL | A shareable link to the renders for partners or reviewers without IO access |
| Per-proof re-render | Re-runs a proof's renders without rebuilding the campaign |
| Auto-updates | Every user gets the latest version automatically when a new release ships |

## How it works behind the scenes

&#91;embedded content: How Proofly works · release path, 10-step proof flow and tech stack per system\]

IO sends a real test email to Mailgun's preview inbox; the userscript then fetches the client renders through the Cloud Run proxy, the only place the Mailgun key lives. Updates ship by pushing to GitHub: the proxy serves the latest script and Tampermonkey updates every user automatically. Full details are in the [technical documentation](technical-documentation-v1.4.md).

## Who it is for and why it matters

- **CAM team:** The team would be able to QA campaigns during migration builds without leaving IO panel or sending test emails explicitly to mailgun inbox.
- **Partners migrating from Bluecore:** keep the "Test Across Email Clients" workflow they relied on within Bluecore, along with a shareable link for sign-off.
- **InsiderOne team:** a working prototype of a feature IO lacks, and a candidate full replacement for Inbox Preview (not the Spam Test).

The value is speed and confidence: render issues get caught before launch, inside the tool where the campaign is built.

## Cost

Currently, Proofly runs on Bluecore's existing Mailgun Inspect plan.

As per current plan, Mailgun counts one preview per email client rendered. Currently, each Proofly test renders \~50+ email clients, about 50 previews, but the client list can be customized as needed, for example down to \~40 or up to \~100 (about $1.80 or $4.50 per test within plan).

| Unit | Within plan | Overage |
| --- | --- | --- |
| Per preview | $0.045 | $0.09 |
| Per test (\~50 previews) | $2.25 | $4.50 |
| Per campaign (avg 3 tests) | $6.75 | $13.50 |
| Per partner (X campaigns) | $6.75 x X | $13.50 x X |

Adding an InsiderOne user costs $0. There is no per-user fee; cost depends only on the tests done.

Rates as per the current plan with 1.2M previews; overage $0.09 per preview.

## Installation (about 5 minutes, one time)

You need Google Chrome (or another Chromium browser) and access to the InsiderOne panel.

1. **Install Tampermonkey.** Add the Tampermonkey extension from the Chrome Web Store and pin it to your toolbar.
2. **Allow user scripts.** Go to `chrome://extensions`, open Tampermonkey's **Details**, and turn on **Allow User Scripts** (on older Chrome versions, turn on **Developer mode** at the top right instead).
3. **Open the Proofly install link.** Open <https://mailgun-inspect-proxy-preprod-edljlv445q-uc.a.run.app/proofly.user.js>. Tampermonkey opens an install page showing the Proofly script.
4. **Click Install.** Proofly now appears in Tampermonkey's dashboard as enabled.
5. **Reload InsiderOne.** Open or refresh any IO email campaign. The Proofly button appears in the email editor and on the launch screen.

Updates are automatic: Tampermonkey checks for new versions and pulls them in, so there is nothing to reinstall when a new release ships.

## Using Proofly

1. **Open a campaign in IO.** Go to the email design editor, or to the launch screen of a campaign that is ready to review.
2. **Click the Proofly button.** Proofly sends a test email from IO to the Mailgun preview inbox. It ticks IO's **Authorized to send** box for you, so the test goes through.
3. **Wait for renders.** Client screenshots fill in as Mailgun generates them, usually within a few minutes.
4. **Review each client.** Click a thumbnail to see the full render. Check layout, images, fonts, buttons and dark mode where shown.
5. **Re-render if needed.** If a client render looks broken or stale, use re-render on that proof instead of sending a new one.
6. **Share for sign-off.** Copy the **Public Preview URL** and send it to the partner or reviewer. They can view renders without IO access.
7. **Fix and re-proof.** After editing the campaign, click Proofly again to send a fresh proof.

Tip: every new proof uses Mailgun preview credits (one per email client). Re-render a proof when you only need to refresh screenshots, and send a new proof only after the email itself changes.

## FAQ and limitations

- **The Proofly button does not appear.** Check that Tampermonkey and Proofly are both enabled, that Allow User Scripts is on, then hard-refresh the IO page.
- **Does it check links or spam scores?** No. v1 covers rendering across email clients only.
- **Do partners need to install anything?** No. Partners review through the Public Preview URL.
- **Is my data safe?** Proofly never exposes the Mailgun key in the browser; all Mailgun calls go through a team-only proxy.
- **Feedback and bugs:** log them in the shared Proofly feedback sheet or message Aditya.

## Future scope

- **IO browser extension:** Proofly would be available as an InsiderOne browser extension, so users install it in one step without Tampermonkey or user script settings.

* **Complete HTML instead of tags:** today each proof is matched by a tag in the subject line, because the final rendered HTML cannot be passed. Once it scoped, Proofly would submit the complete HTML to Mailgun directly, removing the need for tag-based identification.
