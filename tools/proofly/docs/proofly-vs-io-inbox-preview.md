# Proofly vs IO Inbox Preview : **Comparison**

Nov 25, 2026 · @Aditya Anmol

## Summary

Proofly can replace IO Inbox Preview for migration QA, but not the Spam Test as of now. IO Inbox Preview has three main limitations: it is gated and credit-based, it does not render or handle custom HTML/Liquid templates properly, and it has no shareable public URL.

## How Proofly works

Proofly is a preview layer, not a sending tool. It reuses two things that already exist, IO's standard test send and Mailgun Inspect's rendering, and brings the results into the IO panel.

1. The user clicks "**Preview with Proofly**" on the IO email design screen.
2. Proofly fills IO's own test-send form with the Mailgun Inspect inbox address and IO sends the test email, as it would to any test recipient.
3. Behind the curtain, Mailgun Inspect renders that email across \~50+ email clients and devices.
4. All the rendered screenshots are fetched and Proofly shows them in the IO panel and can generate a Public Preview URL.

Proofly renders the email exactly as IO produced it, so even a heavily customized HTML-Liquid template appears as recipients receive them. IO is unchanged: no IO backend access or API key is needed.

## IO limitations and how Proofly overcomes them

| **IO Inbox Preview limitation** | **Impact on migration** | **How Proofly overcomes it** |
| --- | --- | --- |
| 1. Gated and credit-based | Not every team member or partner can run it; each test spends IO credits, and testing stops at 0 credits | Anyone with IO access installs it in \~2 min and starts using it. |
| 2. Does not render custom HTML/Liquid templates properly | Our most complex migrated templates, the ones most likely to break, cannot be QA'd across the email clients | Mailgun Inspect renders the test email IO itself sends, with Liquid already resolved by IO, so custom templates render as recipients see them |
| 3. No shareable public URL | Partner and stakeholder sign-off need proofs to validate rendering across the email clients. | One click creates a signed mailgun hosted Public Preview URL that reviewers can open without an IO login |

### Other differences

|  | IO Inbox Preview | Proofly |
| --- | --- | --- |
| Re-running a test | Blocked until any new change within template&#32; | New proof any time; reopening shows cached proofs without a new preview request |
| Spam and deliverability test | Yes (B2B, B2C and overall inbox placement) | No; stays with IO's Spam Test |
| Re-render one email client's proof, if broken | Not available | Re-process or re-render a single proof without a whole new send |

*Sources: [IO Academy: Email Spam Test and Email Preview](https://academy.insiderone.com/docs/email-spam-test-and-email-preview), [Proofly: Overview](overview.html), [Proofly Technical Documentation](technical-documentation.html).*

## Impact on the CAM QA process

In Bluecore, CAM and partners used the built-in "Test Across Email Clients" on every campaign; in IO, Proofly fills that step today. Moving to IO Inbox Preview would need access and credits for every CAM member, and custom HTML/Liquid templates would still need manual test sends.

## Key questions answered

1. **Is Proofly better than IO Inbox Preview?** For client rendering, yes, on all three limitations above.&#32;
2. **Does QA use Proofly?** Yes. The CAM team uses Proofly as its "Test Across Email Clients" step in IO.
3. **Does it help with heavy HTML/Liquid customization?** Yes, Proofly shows the final rendered output after IO resolves the Liquid, per client.
