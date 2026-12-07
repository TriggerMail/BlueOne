# How to Install Proofly

Oct 28, 2026 · @Aditya Anmol

## What is Proofly?

## What is Proofly?

Proofly shows your InsiderOne email rendered across real email clients - Gmail, Outlook, Apple Mail and Yahoo, on desktop, web and mobile - in one click, right inside the InsiderOne panel. It sends a test through Mailgun and shows the actual screenshots, so you can catch client-specific breakage before you send.

## Setup (one-time, \~2 minutes)

## Setup (one-time, about 2 minutes)

1. Install the **Tampermonkey** browser extension: [Tampermonkey on the Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo), then click **Add to Chrome**.
2. Turn on **Developer mode**: open `chrome://extensions` and flip the **Developer mode** toggle (top-right) on. Chrome requires this for Tampermonkey to run scripts - without it, Proofly installs but silently will not work.
3. Open the install link and click **Install** on the screen Tampermonkey shows: `https://mailgun-inspect-proxy-preprod-edljlv445q-uc.a.run.app/proofly.user.js`
4. Done - no accounts, API keys or other setup.

## Using Proofly

## Using Proofly

1. Open any InsiderOne email on its **Design** page (the `/design?variation=` URL) or the **Launch** page.
2. Click **Preview with Proofly** - it sits just left of "Preview and Test Message".
3. The first time, Tampermonkey may ask once to allow the script on `inone.useinsider.com`. Click allow.
4. Proofly ticks the consent box, sends the test, and loads the client proofs. Click any client to see it full size, filter by device / OS / client, or use **View in browser** to open a render in a new tab.

## Updates & help

## Updates & help

- **Updates are automatic** - you never reinstall. New versions roll out on their own. To grab the latest right away, open the Tampermonkey dashboard, right-click **Proofly**, and choose **Check for userscript updates**.
- **Edge** works the same way (install Tampermonkey from the Edge Add-ons store; Developer mode lives in `edge://extensions`). Firefox and Safari differ slightly.
- **Something broken or a question?** Ping Aditya or the Campaign Services team.
