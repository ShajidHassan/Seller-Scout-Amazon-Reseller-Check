/*
 * content.js — Seller Scout
 * ---------------------------------------------------------------------------
 * Scrapes the current Amazon /dp/ product page, computes the reseller
 * analysis, and renders a small toggleable floating panel (top-right).
 * Re-runs on Amazon's SPA-style partial navigations.
 *
 * Also supports a harmless DEMO shim: when the URL has ?demo=<scene>, the
 * panel is built from hard-coded sample data instead of scraping. This is used
 * ONLY by the marketing screenshot mock pages and is a no-op on any URL that
 * lacks the ?demo parameter, so the real scraping path is unaffected.
 * ---------------------------------------------------------------------------
 */
(function () {
  "use strict";

  var S = window.SellerScout;
  if (!S || !S.calc || !S.storage) return; // dependencies must load first.

  var calc = S.calc;
  var storage = S.storage;
  var PANEL_ID = "seller-scout-panel";
  var DASH = "—";

  var state = {
    settings: null,
    data: null,
    lastUrl: location.href
  };

  /* ===================================================================== *
   * DEMO MODE — sample data for clean screenshots. Harmless on live pages.
   * ===================================================================== */
  var DEMO_PRESETS = {
    rank: {
      asin: "B0SCOUT001",
      title: "Acme Pro Wireless Noise-Cancelling Headphones (Midnight Blue)",
      price: 129.99,
      brand: "Acme",
      rank: 1840,
      amazonOnListing: false,
      offerCount: 7
    },
    amazon: {
      asin: "B0SCOUT002",
      title: "Acme Pro Wireless Noise-Cancelling Headphones (Midnight Blue)",
      price: 129.99,
      brand: "Acme",
      rank: 14200,
      amazonOnListing: true,
      offerCount: 3
    },
    profit: {
      asin: "B0SCOUT003",
      title: "Acme Pro Wireless Noise-Cancelling Headphones (Midnight Blue)",
      price: 129.99,
      brand: "Acme",
      rank: 9800,
      amazonOnListing: false,
      offerCount: 11,
      buyCost: 62.0
    },
    brand: {
      asin: "B0SCOUT004",
      title: "Acme Pro Wireless Noise-Cancelling Headphones (Midnight Blue)",
      price: 129.99,
      brand: "Acme",
      rank: 9800,
      amazonOnListing: false,
      offerCount: 11,
      demoApprovedBrands: ["acme"]
    }
  };

  function getDemoScene() {
    var m = /[?&]demo=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]).toLowerCase() : null;
  }

  /* ===================================================================== *
   * SCRAPING
   * ===================================================================== */
  function firstEl(selectorList) {
    for (var i = 0; i < selectorList.length; i++) {
      try {
        var el = document.querySelector(selectorList[i]);
        if (el) return el;
      } catch (e) {
        /* invalid selector — skip */
      }
    }
    return null;
  }

  function firstText(selectorList) {
    var el = firstEl(selectorList);
    if (!el) return null;
    var t = (el.textContent || "").replace(/\s+/g, " ").trim();
    return t || null;
  }

  function scrapeAsin() {
    var m = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})/i);
    if (m) return m[1].toUpperCase();
    var el = document.querySelector("[data-asin]");
    if (el && el.getAttribute("data-asin")) return el.getAttribute("data-asin").toUpperCase();
    var input = document.querySelector("#ASIN, input[name='ASIN']");
    if (input && input.value) return input.value.toUpperCase();
    return null;
  }

  function scrapeBrand() {
    var raw = firstText(S.SELECTORS.brand);
    if (!raw) return null;
    return raw;
  }

  function scrapeRank() {
    // Find a "Best Sellers Rank" label, then the first number after it.
    var containers = S.SELECTORS.salesRank;
    for (var i = 0; i < containers.length; i++) {
      var el;
      try {
        el = document.querySelector(containers[i]);
      } catch (e) {
        continue;
      }
      if (!el) continue;
      var txt = el.textContent || "";
      var idx = txt.search(/Best Sellers Rank|Bestseller-Rang|Amazon Best ?sellers? Rank/i);
      if (idx === -1) continue;
      var after = txt.slice(idx, idx + 220);
      // First "#1,234" style number.
      var m = after.match(/#?\s*([\d.,]{2,})\s*(?:in|\bin\b)/i) || after.match(/#?\s*([\d.,]{3,})/);
      if (m) {
        var n = calc.parseInt10(m[1]);
        if (n != null) return n;
      }
    }
    return null;
  }

  // Resolve the SELLER (the "Sold by" party), independent of who ships.
  // Returns { sellerName, blockText } — either may be null.
  function scrapeSellerInfo() {
    // 1) Precise seller-name element wins (no shipping text to confuse us).
    var nameEl = firstEl(S.SELECTORS.seller);
    var sellerName = nameEl ? (nameEl.textContent || "").replace(/\s+/g, " ").trim() : null;

    // 2) Otherwise read the broader buy-box block and parse "Sold by …".
    var blockText = firstText(S.SELECTORS.soldBy);
    if (!sellerName && blockText) {
      sellerName = extractSoldByName(blockText);
    }
    return { sellerName: sellerName || null, blockText: blockText || null };
  }

  // Pull just the seller name from a "Ships from … Sold by X" style string.
  // Handles EN ("Sold by") and DE ("Verkauf durch"), and stops before any
  // shipping/fulfilment clause so FBA listings aren't misread.
  function extractSoldByName(text) {
    if (!text) return null;
    var m = /(?:sold by|verkauf durch)\s*:?\s*/i.exec(text);
    if (!m) return null;
    var rest = text.slice(m.index + m[0].length);
    // Cut at the start of a shipping/fulfilment clause, if present.
    rest = rest.split(
      /\s*(?:and\s+)?(?:ships?\s+from|fulfilled\s+by|dispatched|delivered|versand(?:et)?\s+durch)\b/i
    )[0];
    // Cut at sentence/column boundaries.
    rest = rest.split(/[.\n|•]/)[0];
    return rest.trim() || null;
  }

  function isAmazonSeller(info) {
    var name = info && info.sellerName;
    if (!name) return null; // unknown -> panel shows "—"
    var t = name.toLowerCase();
    var tokens = S.AMAZON_SELLER_TOKENS;
    for (var i = 0; i < tokens.length; i++) {
      if (t.indexOf(tokens[i]) !== -1) return true;
    }
    return false;
  }

  function scrapeOfferCount() {
    var raw = firstText(S.SELECTORS.offerCount);
    if (!raw) return null;
    return calc.parseInt10(raw);
  }

  function scrapePrice() {
    var el = firstEl(S.SELECTORS.price);
    if (!el) return null;
    var raw = el.getAttribute("content") || el.textContent;
    return calc.parseMoney(raw);
  }

  function scrape() {
    var seller = scrapeSellerInfo();
    return {
      asin: scrapeAsin(),
      title: firstText(S.SELECTORS.title),
      price: scrapePrice(),
      brand: scrapeBrand(),
      rank: scrapeRank(),
      sellerName: seller.sellerName,
      amazonOnListing: isAmazonSeller(seller),
      offerCount: scrapeOfferCount()
    };
  }

  function isProductPage() {
    return /\/(?:dp|gp\/product|gp\/aw\/d|product)\/[A-Z0-9]{10}/i.test(location.pathname);
  }

  /* ===================================================================== *
   * RENDERING
   * ===================================================================== */
  function currencySymbol() {
    var mk = S.getMarketplace();
    if (state.settings && state.settings.currency && state.settings.currency !== "auto") {
      var map = { USD: "$", GBP: "£", CAD: "$", EUR: "€" };
      return map[state.settings.currency] || mk.symbol;
    }
    return mk.symbol;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function badge(text, kind) {
    var b = el("span", "ss-badge ss-badge--" + kind, text);
    return b;
  }

  function makeAmazonNode(amazonOnListing) {
    if (amazonOnListing === true) return badge("Amazon is selling", "danger");
    if (amazonOnListing === false) return badge("3rd-party seller", "success");
    return el("span", "ss-muted", DASH);
  }

  // Re-read just the Buy Box seller (often lazy-loaded) and patch the badge in
  // place — does NOT rebuild the panel, so a typed buy cost survives.
  function refreshSellerBadge() {
    var panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    var cell = panel.querySelector("#ss-amz-cell");
    if (!cell) return;
    var seller = scrapeSellerInfo();
    var val = isAmazonSeller(seller);
    if (val == null) return; // still unknown — leave the "—" and let a later retry try again
    if (state.data) {
      state.data.amazonOnListing = val;
      state.data.sellerName = seller.sellerName;
    }
    cell.textContent = "";
    cell.appendChild(makeAmazonNode(val));
  }

  function rowEl(label, valueNode) {
    var row = el("div", "ss-row");
    row.appendChild(el("span", "ss-row__label", label));
    var v = el("span", "ss-row__value");
    if (typeof valueNode === "string" || valueNode == null) {
      v.textContent = valueNode == null || valueNode === "" ? DASH : valueNode;
    } else {
      v.appendChild(valueNode);
    }
    row.appendChild(v);
    return row;
  }

  function copyButton(label, getValue) {
    var btn = el("button", "ss-copy", label);
    btn.type = "button";
    btn.addEventListener("click", function () {
      var val = getValue();
      if (val == null || val === "") return;
      var done = function () {
        var prev = btn.textContent;
        btn.textContent = "✓";
        btn.classList.add("ss-copy--ok");
        setTimeout(function () {
          btn.textContent = prev;
          btn.classList.remove("ss-copy--ok");
        }, 1100);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(val)).then(done, function () {
          legacyCopy(String(val));
          done();
        });
      } else {
        legacyCopy(String(val));
        done();
      }
    });
    return btn;
  }

  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {
      /* ignore */
    }
    document.body.removeChild(ta);
  }

  function buildPanel(data) {
    var sym = currencySymbol();
    var settings = state.settings || storage.DEFAULTS;

    var panel = el("div", "ss-panel");
    panel.id = PANEL_ID;

    // --- Header ---------------------------------------------------------
    var header = el("div", "ss-header");
    var titleWrap = el("div", "ss-brandmark");
    titleWrap.appendChild(el("span", "ss-logo", "🔎"));
    titleWrap.appendChild(el("span", "ss-title", "Seller Scout"));
    header.appendChild(titleWrap);

    var actions = el("div", "ss-header__actions");
    var collapseBtn = el("button", "ss-iconbtn", state.settings && state.settings.panelCollapsed ? "+" : "–");
    collapseBtn.type = "button";
    collapseBtn.title = "Collapse / expand";
    actions.appendChild(collapseBtn);
    header.appendChild(actions);
    panel.appendChild(header);

    // --- Body -----------------------------------------------------------
    var body = el("div", "ss-body");

    // Brand gating highlight on the whole panel.
    var brandClass = storage.classifyBrand(data.brand, settings);
    if (brandClass === "approved") panel.classList.add("ss-panel--approved");
    if (brandClass === "blocked") panel.classList.add("ss-panel--blocked");

    // Sales-rank tier badge.
    var tier = calc.rankToTier(data.rank, S.RANK_TIERS);
    var tierNode;
    if (tier) {
      tierNode = badge(tier.label, "tier-" + tier.key);
      tierNode.title = tier.note + (data.rank ? " (#" + data.rank.toLocaleString() + ")" : "");
    } else {
      tierNode = el("span", "ss-muted", DASH);
    }
    body.appendChild(rowEl("Demand (rank)", tierNode));

    // Amazon on listing flag. The value cell is tagged so a late re-scrape can
    // update just this badge without rebuilding the panel (preserving inputs).
    var amzRow = rowEl("Amazon on listing?", makeAmazonNode(data.amazonOnListing));
    var amzCell = amzRow.querySelector(".ss-row__value");
    if (amzCell) amzCell.id = "ss-amz-cell";
    body.appendChild(amzRow);

    // Seller count.
    body.appendChild(
      rowEl("Other offers", data.offerCount != null ? String(data.offerCount) : DASH)
    );

    // Brand row + gating note.
    var brandNode = el("span", "ss-row__value-inner");
    brandNode.textContent = data.brand ? storage.normalizeBrand(data.brand) || data.brand : DASH;
    if (brandClass === "approved") brandNode.appendChild(badge("Approved", "success"));
    if (brandClass === "blocked") brandNode.appendChild(badge("Blocked", "danger"));
    body.appendChild(rowEl("Brand", brandNode));

    // --- Price + copy row ----------------------------------------------
    var priceStr = data.price != null ? calc.formatMoney(data.price, sym) : DASH;
    body.appendChild(rowEl("Sell price", priceStr));

    var copyRow = el("div", "ss-copyrow");
    copyRow.appendChild(copyButton("Copy ASIN", function () { return data.asin; }));
    copyRow.appendChild(copyButton("Copy title", function () { return data.title; }));
    copyRow.appendChild(
      copyButton("Copy price", function () {
        return data.price != null ? data.price.toFixed(2) : "";
      })
    );
    body.appendChild(copyRow);

    // --- Profit calculator ---------------------------------------------
    body.appendChild(el("div", "ss-divider"));
    var calcWrap = el("div", "ss-calc");
    var calcHead = el("div", "ss-calc__head");
    calcHead.appendChild(el("span", "ss-section-title", "Profit estimator"));
    calcHead.appendChild(el("span", "ss-pill", "estimate"));
    calcWrap.appendChild(calcHead);

    var inputRow = el("div", "ss-inputrow");
    var label = el("label", "ss-inputrow__label", "Buy cost");
    label.setAttribute("for", "ss-buycost");
    var input = el("input", "ss-input");
    input.id = "ss-buycost";
    input.type = "number";
    input.min = "0";
    input.step = "0.01";
    input.placeholder = "0.00";
    input.inputMode = "decimal";
    if (data.buyCost != null) input.value = String(data.buyCost);
    var prefix = el("span", "ss-input__prefix", sym);
    var inputBox = el("div", "ss-input__box");
    inputBox.appendChild(prefix);
    inputBox.appendChild(input);
    inputRow.appendChild(label);
    inputRow.appendChild(inputBox);
    calcWrap.appendChild(inputRow);

    // Results.
    var results = el("div", "ss-results");
    var profitEl = el("span", "ss-stat__value", DASH);
    var marginEl = el("span", "ss-stat__value", DASH);
    var roiEl = el("span", "ss-stat__value", DASH);
    var feeEl = el("span", "ss-stat__value", DASH);

    results.appendChild(statBox("Profit", profitEl));
    results.appendChild(statBox("Margin", marginEl));
    results.appendChild(statBox("ROI", roiEl));
    results.appendChild(statBox("Est. fees", feeEl));
    calcWrap.appendChild(results);

    var feeNote = el(
      "div",
      "ss-feenote",
      "Fees are ESTIMATES: " +
        (settings.referralPct != null ? settings.referralPct : 15) +
        "% referral + " +
        S.FEE_TABLE.sizeTierLabels[settings.sizeTier || S.FEE_TABLE.defaultSizeTier] +
        " FBA. Verify in Seller Central."
    );
    calcWrap.appendChild(feeNote);
    body.appendChild(calcWrap);

    function recompute() {
      var mk = S.getMarketplace();
      var tierKey = settings.sizeTier || S.FEE_TABLE.defaultSizeTier;
      var fulfilment =
        (S.FEE_TABLE.fulfilment[mk.code] &&
          S.FEE_TABLE.fulfilment[mk.code][tierKey]) ||
        0;
      var res = calc.analyze({
        buyCost: input.value === "" ? null : parseFloat(input.value),
        sellPrice: data.price,
        referralPct: settings.referralPct,
        fulfilmentFee: fulfilment
      });
      feeEl.textContent = res.fee ? calc.formatMoney(res.fee.totalFee, sym) : DASH;
      if (res.profit) {
        profitEl.textContent = calc.formatMoney(res.profit.profit, sym);
        marginEl.textContent = calc.formatPct(res.profit.marginPct);
        roiEl.textContent = calc.formatPct(res.profit.roiPct);
        paintStat(profitEl, res.profit.profit);
        paintStat(marginEl, res.profit.marginPct);
        paintStat(roiEl, res.profit.roiPct);
      } else {
        profitEl.textContent = DASH;
        marginEl.textContent = DASH;
        roiEl.textContent = DASH;
      }
    }
    input.addEventListener("input", recompute);
    recompute();

    // --- Footer ---------------------------------------------------------
    var footer = el("div", "ss-footer");
    footer.appendChild(el("span", "ss-asin", data.asin ? "ASIN " + data.asin : "ASIN —"));
    footer.appendChild(el("span", "ss-mk", S.getMarketplace().code));
    body.appendChild(footer);

    panel.appendChild(body);

    // Collapse behaviour.
    if (state.settings && state.settings.panelCollapsed) {
      panel.classList.add("ss-panel--collapsed");
    }
    collapseBtn.addEventListener("click", function () {
      var collapsed = panel.classList.toggle("ss-panel--collapsed");
      collapseBtn.textContent = collapsed ? "+" : "–";
      storage.saveSettings({ panelCollapsed: collapsed });
    });

    return panel;
  }

  function statBox(label, valueEl) {
    var box = el("div", "ss-stat");
    box.appendChild(el("span", "ss-stat__label", label));
    box.appendChild(valueEl);
    return box;
  }

  function paintStat(node, value) {
    node.classList.remove("ss-pos", "ss-neg");
    if (value == null || !isFinite(value)) return;
    node.classList.add(value >= 0 ? "ss-pos" : "ss-neg");
  }

  /* ===================================================================== *
   * MOUNT / REFRESH
   * ===================================================================== */
  function mount(data) {
    var existing = document.getElementById(PANEL_ID);
    if (existing) existing.remove();
    var panel = buildPanel(data);
    document.body.appendChild(panel);
  }

  function refresh() {
    var demoScene = getDemoScene();
    if (demoScene) {
      var preset = DEMO_PRESETS[demoScene] || DEMO_PRESETS.profit;
      // Demo brand list overrides for the brand-gating scene.
      if (preset.demoApprovedBrands) {
        state.settings = Object.assign({}, state.settings || storage.DEFAULTS, {
          approvedBrands: preset.demoApprovedBrands
        });
      }
      state.data = preset;
      mount(preset);
      return;
    }
    if (!isProductPage()) {
      var old = document.getElementById(PANEL_ID);
      if (old) old.remove();
      return;
    }
    var data = scrape();
    state.data = data;
    mount(data);

    // The Buy Box seller frequently loads after our first scrape (deal pages,
    // consoles, etc.). Re-check a few times and patch the badge in place.
    if (data.amazonOnListing == null) {
      [900, 1800, 3000, 5000].forEach(function (ms) {
        setTimeout(refreshSellerBadge, ms);
      });
    }
  }

  /* ===================================================================== *
   * SPA NAVIGATION — Amazon partially updates the DOM without a full load.
   * ===================================================================== */
  function watchNavigation() {
    // 1) URL polling (covers pushState/replaceState/hash changes).
    setInterval(function () {
      if (location.href !== state.lastUrl) {
        state.lastUrl = location.href;
        debounceRefresh();
      }
    }, 800);

    // 2) Patch history API for immediate reaction.
    ["pushState", "replaceState"].forEach(function (fn) {
      var orig = history[fn];
      if (typeof orig === "function") {
        history[fn] = function () {
          var r = orig.apply(this, arguments);
          window.dispatchEvent(new Event("ss:locationchange"));
          return r;
        };
      }
    });
    window.addEventListener("ss:locationchange", debounceRefresh);
    window.addEventListener("popstate", debounceRefresh);

    // 3) Observe late-loading Buy Box / price blocks on the same URL.
    var mo = new MutationObserver(function () {
      if (!document.getElementById(PANEL_ID) && (isProductPage() || getDemoScene())) {
        debounceRefresh();
      }
    });
    if (document.body) mo.observe(document.body, { childList: true, subtree: true });
  }

  var refreshTimer = null;
  function debounceRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 500);
  }

  /* ===================================================================== *
   * INIT
   * ===================================================================== */
  function init() {
    storage.getSettings().then(function (settings) {
      state.settings = settings;
      refresh();
      watchNavigation();
      // Live-sync when the popup changes settings.
      storage.onChange(function (next) {
        state.settings = next;
        refresh();
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
