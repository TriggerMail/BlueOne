# Proofly documentation

The source of truth for Proofly: what it is, how it works, how it was built and the decisions behind it.

Proofly shows an InsiderOne email rendered across real email clients (Gmail, Outlook, Apple Mail and more), inside the IO email design screen. It is the IO counterpart of Bluecore's "Test Across Email Clients".

**Install:** <https://triggermail.github.io/BlueOne/tools/proofly/installation/>

## Overview and how-to

| Document | What it covers |
|---|---|
| [Overview](overview.html) | The main overview page: what Proofly does, features, cost, install and FAQ |
| [One-pager and install guide](one-pager-and-install-guide.md) | Short summary for new users, with install and usage steps |
| [How to install](how-to-install.md) | Original install steps |
| [Proofly vs IO Inbox Preview](proofly-vs-io-inbox-preview.md) | Gap comparison with IO's built-in Inbox Preview |
| [Cost breakdown](cost-breakdown.md) | Mailgun Inspect preview cost per test, campaign and partner |

## Technical

| Document | What it covers |
|---|---|
| [Technical documentation](technical-documentation.html) | Architecture, proof flow, components, security model, operations |
| [Technical documentation (v1.4 doc)](technical-documentation-v1.4.md) | Earlier written version of the technical documentation |
| [Version history](version-history.md) | Every release from v1.0.3 to v1.5.2 with what changed and why |
| [Security review](security-review.md) | Security findings, remediation status and remaining risks |
| [Build plan](build-plan.md) | The original plan for building an email client preview inside IO |

## Demos

| Demo | |
|---|---|
| [Proofly demo](demos/proofly-demo.html) | v1 walkthrough video |
| [Proofly v1.4 demo](demos/proofly-v1.4-demo.html) | What is new in v1.4 |

## Notes

- These are exact copies of the Proofly Claude artifacts and docs. The only changes are links between these documents, which now point to the copies in this folder.
- Older documents may show earlier install links (for example the Cloud Run proxy address). The current install link is the one at the top of this page.
- Proofly's code lives in the private `adityanmol/Proofly` repo; see [`../installation`](../installation) for how BlueOne serves the install files.
