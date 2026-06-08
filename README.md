# 🔎 Seller Scout — Amazon Reseller Check

A Manifest V3 Chrome extension that adds an on-page reseller analysis panel to
Amazon product pages. **Zero external APIs, zero backend, no login** — every
number is computed locally from the page DOM.

Works on **Amazon US, UK, CA, DE** (`amazon.com`, `amazon.co.uk`, `amazon.ca`,
`amazon.de`).

---

## What it does

On any Amazon `/dp/` product page, a small toggleable panel (top-right) shows:

- **Sales-rank tier badge** — reads Best Sellers Rank → demand tier
  (`<5,000` = High demand · `5,000–50,000` = Medium · `50,000–250,000` = Low ·
  `>250,000` = Very low).
- **"Amazon on listing?" flag** — reads the Buy Box "Ships from / Sold by".
  **RED** if Amazon is the seller, **GREEN** for a third-party seller.
- **Seller count** — number of other/new offers.
- **Profit estimator** — enter your buy cost; it auto-reads the sell price,
  estimates the FBA fee (size tier + adjustable referral %), and outputs
  **Profit, Margin %, ROI %**. Fees are clearly labeled **estimates**.
- **Brand gating notes** — maintain local "approved" and "blocked" brand lists;
  the panel highlights green/red when the page brand matches.
- **Copy buttons** — one-click copy of ASIN, title, and price.

Missing data is shown as `—`, never an error.

---

## Project layout

```
manifest.json              MV3 manifest (storage + 4 Amazon hosts only)
src/
  selectors.js             ALL DOM selectors + FBA fee table (single config)
  calc.js                  Pure profit/fee/ROI math (unit-testable)
  storage.js               chrome.storage.local wrappers + brand classifier
  content.js               Scrapes page, builds panel, SPA re-run, demo mode
  popup.html / popup.js    Toolbar settings (currency, referral %, brand lists)
  panel.css                Panel styling + color-coded badges
icons/                     16/32/48/128 + icon-master.png
docs/privacy.html          Standalone privacy policy (GitHub Pages ready)
store-assets/              Store listing copy, promo tile, screenshot scenes
scripts/                   Icon / promo / screenshot / build generators
```

---

## Install (load unpacked)

1. Generate the icons first (see [Asset pipeline](#asset-pipeline)) — or drop
   your own `icon-16/32/48/128.png` into `icons/`.
2. Open `chrome://extensions` in Chrome.
3. Toggle **Developer mode** on (top-right).
4. Click **Load unpacked** and select this project folder.
5. Pin **Seller Scout** from the puzzle-piece menu.

### Test it on a real Amazon page

1. Open any product page, e.g. `https://www.amazon.com/dp/<ASIN>`.
2. The panel appears top-right. Check the rank tier, Amazon flag, and seller
   count populate.
3. Type a **buy cost** — Profit / Margin / ROI update live.
4. Open the toolbar **popup**, add a brand to "approved" or "blocked", save,
   and reload the page — the panel border turns green/red on a match.
5. Use **Copy ASIN / title / price** and paste somewhere to confirm.
6. Navigate to another product (SPA) — the panel refreshes for the new item.

---

## How to update selectors (when Amazon changes layout)

**Everything layout-dependent lives in one file: [`src/selectors.js`](src/selectors.js).**

- Each field (`title`, `price`, `brand`, `salesRank`, `soldBy`, `offerCount`)
  has an **ordered list of fallback selectors**. The scraper tries them
  top-to-bottom and uses the first that matches.
- If a field shows `—` on a page where the data clearly exists:
  1. Inspect the element in DevTools, copy a stable CSS selector.
  2. Add it to the **top** of that field's array in `SELECTORS`.
  3. Reload the extension (`chrome://extensions` → ↻) and the page.
- The **FBA fee table**, **rank tiers**, and **Amazon-seller tokens** also live
  in `selectors.js` — edit the numbers there, no code changes needed.

No other file should need touching for a layout fix.

---

## Asset pipeline

All generators live in `scripts/`. Python scripts need **Pillow**
(`pip install pillow`); the screenshot script needs **Chrome/Chromium**
installed.

| Command | Produces |
|---|---|
| `python3 scripts/generate-icons.py` | `icons/icon-16/32/48/128.png` + `icons/icon-master.png` (1024px) from a single indigo→violet master, downscaled with Lanczos. |
| `python3 scripts/generate-promo-tile.py` | `store-assets/promo-tile-440x280.png` — the Web Store small promo tile (run icons first; it composites the master). |
| `bash scripts/generate-screenshots.sh` | Renders each `store-assets/screenshots/*.html` scene to a `1280×800` PNG with headless Chrome. |
| `bash scripts/build.sh` | `reseller-scan.zip` — runtime files only (manifest + `src/` + `icons/`), excluding dev/store/docs files. Prints size + upload URL. |

```bash
pip install pillow
python3 scripts/generate-icons.py
python3 scripts/generate-promo-tile.py
bash scripts/generate-screenshots.sh
bash scripts/build.sh
```

### Screenshot demo mode

The screenshot scenes are **self-contained HTML mockups** of an Amazon page —
no real Amazon, no trademarks — so they render with zero copyright issues.

The extension also ships a harmless **demo shim**: loading any matching URL with
`?demo=<scene>` (`rank` · `amazon` · `profit` · `brand`) injects the panel with
hard-coded sample data instead of scraping. It activates **only** when the
`?demo` param is present, so the real scraping path on live Amazon pages is
completely unaffected.

---

## Publishing to the Chrome Web Store

The full, field-by-field listing copy, permission justifications, privacy-
practice answers, and a submission checklist are in
[`store-assets/store-listing.md`](store-assets/store-listing.md).

Short version:

1. Generate assets + build the zip (commands above).
2. Host `docs/privacy.html` (e.g. GitHub Pages) and grab the URL.
3. At <https://chrome.google.com/webstore/devconsole/> create a new item.
4. Upload `reseller-scan.zip`, paste the listing copy, upload the promo tile +
   4 screenshots, fill permissions + privacy practices, add the policy URL.
5. Submit for review.

---

## Tests

`src/calc.js` is pure and dual-exported (CommonJS), so you can unit-test it in
Node:

```js
const calc = require('./src/calc.js');
calc.parseMoney('1.234,56 €');          // 1234.56
calc.estimateFbaFee(129.99, { referralPct: 15, fulfilmentFee: 4.75 });
calc.profit({ buyCost: 62, sellPrice: 129.99, fees: 24.25 });
```

---

## Privacy

100% on-device. No external APIs, no backend, no login, no analytics, no
tracking. Only your settings and brand lists are stored, locally, via
`chrome.storage.local`. See [`docs/privacy.html`](docs/privacy.html).

Fees and profit figures are **estimates** for quick triage — confirm in Seller
Central before buying. Seller Scout is independent and not affiliated with
Amazon.
