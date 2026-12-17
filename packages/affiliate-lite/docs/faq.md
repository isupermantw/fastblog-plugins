# Frequently Asked Questions

### Does Affiliate Lite require external network access or third-party cookies?
No. It declares zero capabilities (`capabilities: []`) and zero external hosts (`allowedHosts: []`). All partner data stays inside EmDash's isolated Sandbox KV, and referral attribution uses a first-party cookie (`em_aff_ref`).

### How does the Taiwan Tax Calculator work?
It implements Taiwan's official withholding rules for affiliate payouts:
- **Taiwan Individual (9A)**: `10%` income tax when `floor(gross * 0.10) > 2,000` (gross `> NT$ 20,000`); `2.11%` NHI supplementary premium when gross `>= NT$ 20,000` (exempt when occupational union proof is enabled).
- **Taiwan Company (3-Part Invoice)**: `0%` income tax and `0%` NHI.
- **Non-Resident**: flat `20%` income tax, `0%` NHI.

### What is included in FastBlog Pro Affiliate Superman?
FastBlog Pro adds Buyer-Only Auto-Join, automatic Commerce checkout/refund/subscription commission sync, white-label 8-locale `/affiliate` Portal, private R2 union certificate review, printable Electronic Labor Receipts, annual tax CSV export, and 10 native MCP tools.
