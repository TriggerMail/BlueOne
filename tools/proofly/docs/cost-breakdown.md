# Proofly: Cost Breakdown

Nov 17, 2026 · @Aditya Anmol

Proofly runs on Bluecore's existing Mailgun Inspect plan (1.2M previews a year), so it needs no new budget.

## Cost breakdown

Mailgun counts one preview per email client rendered. Currently, each Proofly test renders \~50+ email clients, about 50 previews, but the client list can be customized as needed, for example down to \~40 or up to \~100 (about $1.80 or $4.50 per test within plan).

| Unit | Formula | Within plan | Overage |
| --- | --- | --- | --- |
| Per preview | $0.045 | $0.045 | $0.09 |
| Per test (\~50 previews) | $0.045 x 50 | $2.25 | $4.50 |
| Per campaign (avg 3 tests) | $0.045 x 50 x 3 | $6.75 | $13.50 |
| Per partner (X campaigns) | $0.045 x 50 x 3 x X | $6.75 x X | $13.50 x X |

## Cost of adding an InsiderOne user

$0. There is no per-user fee; cost depends only on the tests sent.

Rates as per the current plan with 1.2M previews; overage $0.09 per preview.
