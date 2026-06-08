/*
 * storage.js — Seller Scout
 * ---------------------------------------------------------------------------
 * Thin promise-based wrappers around chrome.storage.local. Centralises the
 * settings schema, defaults, and the two brand lists so nothing else in the
 * codebase touches chrome.storage directly.
 * ---------------------------------------------------------------------------
 */
(function () {
  "use strict";

  var SellerScout = (window.SellerScout = window.SellerScout || {});

  var KEY = "sellerScoutSettings";

  var DEFAULTS = {
    currency: "auto", // "auto" follows the marketplace, or USD/GBP/CAD/EUR
    referralPct: 15, // default referral fee percentage
    sizeTier: "standard_medium", // default FBA size tier
    panelCollapsed: false, // remember the panel toggle state
    approvedBrands: [], // lower-cased brand names the user is approved to sell
    blockedBrands: [] // lower-cased brand names the user must not sell
  };

  function hasChromeStorage() {
    return (
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    );
  }

  /** Read the full settings object, merged over defaults. */
  function getSettings() {
    return new Promise(function (resolve) {
      if (!hasChromeStorage()) {
        resolve(clone(DEFAULTS));
        return;
      }
      chrome.storage.local.get([KEY], function (res) {
        var stored = (res && res[KEY]) || {};
        resolve(Object.assign(clone(DEFAULTS), stored));
      });
    });
  }

  /** Merge a patch into stored settings and persist. Resolves with the merged object. */
  function saveSettings(patch) {
    return getSettings().then(function (current) {
      var merged = Object.assign({}, current, patch || {});
      return new Promise(function (resolve) {
        if (!hasChromeStorage()) {
          resolve(merged);
          return;
        }
        var payload = {};
        payload[KEY] = merged;
        chrome.storage.local.set(payload, function () {
          resolve(merged);
        });
      });
    });
  }

  /** Subscribe to settings changes (popup ↔ content live sync). */
  function onChange(callback) {
    if (!hasChromeStorage() || !chrome.storage.onChanged) return function () {};
    var handler = function (changes, area) {
      if (area === "local" && changes[KEY]) {
        callback(Object.assign(clone(DEFAULTS), changes[KEY].newValue || {}));
      }
    };
    chrome.storage.onChanged.addListener(handler);
    return function () {
      chrome.storage.onChanged.removeListener(handler);
    };
  }

  /** Normalise a brand string for list comparison. */
  function normalizeBrand(brand) {
    return String(brand || "")
      .toLowerCase()
      .replace(/^visit the\s+/i, "")
      .replace(/\s+store$/i, "")
      .replace(/^brand:\s*/i, "")
      .trim();
  }

  /**
   * Classify a brand against the two lists.
   * @returns {"approved"|"blocked"|"none"}
   */
  function classifyBrand(brand, settings) {
    var b = normalizeBrand(brand);
    if (!b) return "none";
    var approved = (settings.approvedBrands || []).map(normalizeBrand);
    var blocked = (settings.blockedBrands || []).map(normalizeBrand);
    // Blocked takes precedence — safer default for resellers.
    if (blocked.indexOf(b) !== -1) return "blocked";
    if (approved.indexOf(b) !== -1) return "approved";
    return "none";
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  SellerScout.storage = {
    KEY: KEY,
    DEFAULTS: DEFAULTS,
    getSettings: getSettings,
    saveSettings: saveSettings,
    onChange: onChange,
    normalizeBrand: normalizeBrand,
    classifyBrand: classifyBrand
  };
})();
