# Chrome Web Store — Listing Copy
**Seller Scout — Amazon Reseller Check**

Copy-paste the fields below straight into the Web Store dashboard. Anything in
**[bold brackets]** is user-specific — fill it in before submitting.

---

## Publisher display name
**Shajid Hassan**

---

## Item name  *(≤ 45 chars)*
```
Seller Scout — Amazon Reseller Check
```
*(36 characters)*

---

## Summary / short description  *(≤ 132 chars)*
```
On-page Amazon reseller check: sales-rank tier, Buy Box & Amazon flag, seller count, FBA profit estimate, brand gating.
```
*(118 characters — under the 132 limit)*

---

## Category
**Shopping**  *(alternative: Productivity)*

---

## Language
**English**

---

## Detailed description

```
Seller Scout adds a fast, on-page reseller check to every Amazon product
page — so you can size up a deal in seconds without spreadsheets, logins, or
copy-pasting into another tool.

────────────────────────────────────────
THE PROBLEM IT SOLVES
────────────────────────────────────────
Sourcing on Amazon means asking the same questions on every listing: Is there
demand? Is Amazon itself on the listing? How many sellers am I up against?
What's my profit after FBA fees? Am I even allowed to sell this brand?
Answering those one tab at a time is slow. Seller Scout answers all of them in
a single floating panel, right on the page.

────────────────────────────────────────
WHAT YOU CAN DO
────────────────────────────────────────
• Sales-rank tier badge — reads the Best Sellers Rank and maps it to a clear
  demand tier: High demand, Medium, Low, or Very low.
• "Amazon on listing?" flag — reads the Buy Box "Ships from / Sold by" and
  shows a RED badge when Amazon is the seller, GREEN for a third-party seller.
• Seller count — surfaces how many other offers are on the listing.
• Profit estimator — type your buy cost; Seller Scout auto-reads the on-page
  sell price, estimates the FBA fee (size tier + adjustable referral %), and
  shows Profit, Margin %, and ROI %. Fees are clearly labeled ESTIMATES.
• Brand gating notes — keep your own "approved" and "blocked" brand lists.
  The panel turns green or red the moment a listing's brand matches.
• One-click copy — copy the ASIN, title, or price instantly.

────────────────────────────────────────
WHO IT'S FOR
────────────────────────────────────────
Amazon resellers, arbitrage and wholesale sourcers, and FBA sellers working
across the US, UK, Canada, and Germany marketplaces who want a quick, private,
on-page gut-check before buying inventory.

────────────────────────────────────────
PRIVACY — BUILT IN, NOT BOLTED ON
────────────────────────────────────────
• ZERO external APIs. ZERO backend. NO login.
• All computation happens on your device, in your browser.
• The only thing stored is your own settings and brand lists (locally, via
  chrome.storage.local). Nothing is ever transmitted.
• No analytics, no ads, no tracking, no remote code.

────────────────────────────────────────
A NOTE ON FEES
────────────────────────────────────────
Profit, margin, ROI, and FBA fees are ESTIMATES from a built-in fee table for
quick triage — not official Amazon quotes. Always confirm in Seller Central
before purchasing. Seller Scout is an independent tool and is not affiliated
with or endorsed by Amazon.
```

---

## Single-purpose statement  *(Chrome requires exactly one)*

```
Seller Scout has a single purpose: to read the current Amazon product page and
display an on-page reseller analysis (sales-rank demand tier, whether Amazon is
on the listing, seller count, an estimated FBA profit/margin/ROI, and brand
gating status), entirely on the user's device.
```

---

## Permission justifications

| Permission | Justification |
|---|---|
| `storage` | Saves the user's local settings (currency, default referral %, FBA size tier, panel state) and their two brand lists. Data is stored on-device with `chrome.storage.local` and is never transmitted. |
| `host_permissions` → `https://www.amazon.com/*` | Required so the content script can read the product-page DOM on Amazon US to compute the analysis. No data leaves the device. |
| `host_permissions` → `https://www.amazon.co.uk/*` | Same as above, for Amazon UK. |
| `host_permissions` → `https://www.amazon.ca/*` | Same as above, for Amazon Canada. |
| `host_permissions` → `https://www.amazon.de/*` | Same as above, for Amazon Germany. |

The extension declares no other permissions, runs on no other sites, and makes
no network requests.

---

## Privacy practices — dashboard checkboxes

In **Privacy practices**, set the following:

- **Single purpose** → paste the single-purpose statement above.
- **Data usage → For each data category, select "I do not collect or use…"**:
  - Personally identifiable information — **not collected**
  - Health information — **not collected**
  - Financial and payment information — **not collected**
  - Authentication information — **not collected**
  - Personal communications — **not collected**
  - Location — **not collected**
  - Web history — **not collected**
  - User activity — **not collected**
  - Website content — **not collected** *(the page DOM is read transiently and
    only to render the on-page panel; nothing is stored or transmitted)*
- **Certifications** (check all three):
  - ☑ I do not sell or transfer user data to third parties (outside approved use cases).
  - ☑ I do not use or transfer user data for purposes unrelated to my item's single purpose.
  - ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes.
- **Remote code** → **No, I am not using remote code.** (All JS is bundled in the package.)
- **Host of privacy policy** → paste your hosted privacy URL (see below).

---

## Privacy policy URL

Host `docs/privacy.html` (e.g. on GitHub Pages) and paste the URL here:

```
https://shajidhassan.github.io/Seller-Scout-Amazon-Reseller-Check/privacy.html
```

### Privacy policy text (for reference / inline use)

```
Seller Scout — Amazon Reseller Check — Privacy Policy
Effective date: 2026-06-08

Seller Scout does not collect, transmit, sell, or share any data. All of its
work happens locally in your browser. There are no servers, no accounts, no
analytics, and no tracking.

What it does: On Amazon product pages (amazon.com, .co.uk, .ca, .de) the
extension reads the page's existing content (title, price, brand, Best Sellers
Rank, Buy Box seller, offer count) to compute an on-screen analysis. This
reading happens entirely within your browser tab.

What it stores: Only your own settings — currency, default referral %, FBA size
tier, panel state, and your "approved" and "blocked" brand lists — saved on
your device via chrome.storage.local. These are never uploaded.

What it does NOT do: No network requests, no remote code, no cookies, no
analytics, no advertising, no fingerprinting, no tracking. It does not collect
personal information, browsing history, or Amazon account data, and it does not
sell or share data with anyone.

Permissions: "storage" saves your settings locally. The four Amazon
host permissions let the content script read the product-page DOM to compute
the analysis; no data leaves your device.

Data deletion: Clear the fields in the popup, or remove the extension from
Chrome to delete all locally stored data.

Fee estimates: Profit, margin, ROI, and FBA fees are estimates for quick
triage, not official Amazon figures. Confirm in Seller Central.

Contact: shajidhassan4@gmail.com
```

---

## Assets to upload

| Asset | Path | Size / spec |
|---|---|---|
| Extension package (zip) | `reseller-scan.zip` | built by `scripts/build.sh` |
| Store icon | `icons/icon-128.png` | 128×128 PNG |
| Small promo tile | `store-assets/promo-tile-440x280.png` | 440×280 PNG |
| Screenshot 1 | `store-assets/screenshots/01-sales-rank-tier.png` | 1280×800 PNG |
| Screenshot 2 | `store-assets/screenshots/02-amazon-on-listing.png` | 1280×800 PNG |
| Screenshot 3 | `store-assets/screenshots/03-profit-calculator.png` | 1280×800 PNG |
| Screenshot 4 | `store-assets/screenshots/04-brand-gating.png` | 1280×800 PNG |

*(At least one screenshot is required; 1280×800 is the recommended size. The
PNGs are produced by `scripts/generate-screenshots.sh`.)*

---

## Submission checklist

- [ ] Pay the one-time Chrome Web Store **developer registration fee** ($5) and verify your developer identity.
- [ ] Host the **privacy policy** (`docs/privacy.html`) at a public URL and fill in `[bracketed]` fields (date, email, repo).
- [ ] Run `python3 scripts/generate-icons.py` (icons + master).
- [ ] Run `python3 scripts/generate-promo-tile.py` (promo tile).
- [ ] Run `bash scripts/generate-screenshots.sh` (4 screenshots).
- [ ] Run `bash scripts/build.sh` to produce **`reseller-scan.zip`**.
- [ ] In the dashboard: **upload the zip**.
- [ ] **Paste** item name, summary, detailed description, single-purpose statement.
- [ ] **Upload** the promo tile and the 4 screenshots.
- [ ] Fill the **permission justifications** and **privacy practices** sections.
- [ ] Add the **privacy policy URL**.
- [ ] Choose category **Shopping**, language **English**.
- [ ] **Submit for review.**
```
