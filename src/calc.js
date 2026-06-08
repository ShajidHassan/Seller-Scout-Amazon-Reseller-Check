/*
 * calc.js — Seller Scout
 * ---------------------------------------------------------------------------
 * Pure, side-effect-free math: money parsing, FBA fee estimation, profit /
 * margin / ROI, and sales-rank → tier mapping. No DOM, no chrome APIs, so the
 * whole file is trivially unit-testable in Node.
 *
 * Loaded as a content-script global (window.SellerScout.calc) AND exported via
 * CommonJS (module.exports) when run under a test runner.
 * ---------------------------------------------------------------------------
 */
(function (root) {
  "use strict";

  var calc = {};

  /**
   * Parse a money string into a Number. Handles "$1,234.56", "1.234,56 €"
   * (European grouping), stray currency words, and ranges ("$10 - $20" → 10).
   * Returns null when no number can be found.
   */
  calc.parseMoney = function (raw) {
    if (raw == null) return null;
    var s = String(raw).trim();
    if (!s) return null;

    // If a range, keep only the first price.
    s = s.split(/[-–—]| to /)[0];

    // Strip everything except digits, separators and sign.
    var cleaned = s.replace(/[^0-9.,-]/g, "");
    if (!cleaned) return null;

    var hasComma = cleaned.indexOf(",") !== -1;
    var hasDot = cleaned.indexOf(".") !== -1;

    if (hasComma && hasDot) {
      // The right-most separator is the decimal separator.
      if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
        // European: 1.234,56 -> remove dots, comma -> dot
        cleaned = cleaned.replace(/\./g, "").replace(",", ".");
      } else {
        // US: 1,234.56 -> remove commas
        cleaned = cleaned.replace(/,/g, "");
      }
    } else if (hasComma) {
      // Only commas. Treat as decimal if it looks like 2 trailing digits,
      // otherwise as thousands grouping.
      var parts = cleaned.split(",");
      if (parts[parts.length - 1].length === 2) {
        cleaned = parts.slice(0, -1).join("") + "." + parts[parts.length - 1];
      } else {
        cleaned = cleaned.replace(/,/g, "");
      }
    }
    // Only dots, or now normalised — parseFloat handles it.

    var n = parseFloat(cleaned);
    return isNaN(n) ? null : n;
  };

  /**
   * Parse the first integer out of a string ("12 used & new offers" → 12).
   * Returns null when none found.
   */
  calc.parseInt10 = function (raw) {
    if (raw == null) return null;
    var m = String(raw).replace(/[,.](?=\d{3}\b)/g, "").match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  };

  /**
   * Map a numeric Best Sellers Rank to a demand tier object from the supplied
   * tiers list (defaults are injected by the caller to keep calc DOM-free).
   * Returns null if rank is not a finite positive number.
   */
  calc.rankToTier = function (rank, tiers) {
    if (rank == null || !isFinite(rank) || rank <= 0) return null;
    for (var i = 0; i < tiers.length; i++) {
      if (rank <= tiers[i].max) return tiers[i];
    }
    return tiers[tiers.length - 1];
  };

  /**
   * Estimate the FBA fee for a given sell price.
   *
   * @param {number} sellPrice   on-page price
   * @param {object} opts
   *   - referralPct {number}    referral fee percentage (e.g. 15)
   *   - fulfilmentFee {number}  flat per-unit FBA fulfilment fee estimate
   * @returns {object} { referralFee, fulfilmentFee, totalFee } (all numbers)
   *          or null when sellPrice is invalid.
   */
  calc.estimateFbaFee = function (sellPrice, opts) {
    if (sellPrice == null || !isFinite(sellPrice) || sellPrice < 0) return null;
    opts = opts || {};
    var referralPct = isFinite(opts.referralPct) ? opts.referralPct : 15;
    var fulfilmentFee = isFinite(opts.fulfilmentFee) ? opts.fulfilmentFee : 0;

    var referralFee = round2((sellPrice * referralPct) / 100);
    fulfilmentFee = round2(fulfilmentFee);
    return {
      referralFee: referralFee,
      fulfilmentFee: fulfilmentFee,
      totalFee: round2(referralFee + fulfilmentFee)
    };
  };

  /**
   * Full profit breakdown.
   *
   * @param {object} p
   *   - buyCost {number}     reseller's cost
   *   - sellPrice {number}   on-page price
   *   - fees {number}        total estimated fees (referral + fulfilment)
   * @returns {object} { profit, marginPct, roiPct } or null when inputs
   *          are insufficient. marginPct/roiPct are null when undefined
   *          (e.g. ROI when buyCost is 0).
   */
  calc.profit = function (p) {
    p = p || {};
    var buyCost = num(p.buyCost);
    var sellPrice = num(p.sellPrice);
    var fees = num(p.fees) || 0;
    if (sellPrice == null) return null;
    if (buyCost == null) return null;

    var profit = round2(sellPrice - buyCost - fees);
    var marginPct = sellPrice > 0 ? round1((profit / sellPrice) * 100) : null;
    var roiPct = buyCost > 0 ? round1((profit / buyCost) * 100) : null;

    return { profit: profit, marginPct: marginPct, roiPct: roiPct };
  };

  /** Convenience: estimate fees AND profit in one call. */
  calc.analyze = function (input) {
    input = input || {};
    var fee = calc.estimateFbaFee(input.sellPrice, {
      referralPct: input.referralPct,
      fulfilmentFee: input.fulfilmentFee
    });
    var totalFee = fee ? fee.totalFee : 0;
    var prof = calc.profit({
      buyCost: input.buyCost,
      sellPrice: input.sellPrice,
      fees: totalFee
    });
    return { fee: fee, profit: prof };
  };

  /** Format a number as currency for display. */
  calc.formatMoney = function (value, symbol) {
    if (value == null || !isFinite(value)) return "—";
    var sign = value < 0 ? "-" : "";
    var abs = Math.abs(value).toFixed(2);
    return sign + (symbol || "") + abs.replace(/\B(?=(\d{3})+(?!\d))/, ",");
  };

  calc.formatPct = function (value) {
    if (value == null || !isFinite(value)) return "—";
    return (value > 0 ? "" : "") + value.toFixed(1) + "%";
  };

  /* ---- internal helpers -------------------------------------------------- */
  function num(v) {
    if (v === "" || v == null) return null;
    var n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : null;
  }
  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }
  function round1(n) {
    return Math.round((n + Number.EPSILON) * 10) / 10;
  }

  // Publish: browser global + CommonJS for tests.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = calc;
  }
  root.SellerScout = root.SellerScout || {};
  root.SellerScout.calc = calc;
})(typeof window !== "undefined" ? window : this);
