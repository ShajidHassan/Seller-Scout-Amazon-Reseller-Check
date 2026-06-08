/*
 * popup.js — Seller Scout settings UI
 * Reads/writes via window.SellerScout.storage. Changes are picked up live by
 * the content script through storage.onChange.
 */
(function () {
  "use strict";

  var storage = window.SellerScout.storage;
  var FEE_TABLE = window.SellerScout.FEE_TABLE;

  var els = {
    currency: document.getElementById("currency"),
    referralPct: document.getElementById("referralPct"),
    sizeTier: document.getElementById("sizeTier"),
    approvedBrands: document.getElementById("approvedBrands"),
    blockedBrands: document.getElementById("blockedBrands"),
    save: document.getElementById("save"),
    saved: document.getElementById("saved")
  };

  // Populate size-tier dropdown from the fee table.
  Object.keys(FEE_TABLE.sizeTierLabels).forEach(function (key) {
    var opt = document.createElement("option");
    opt.value = key;
    opt.textContent = FEE_TABLE.sizeTierLabels[key];
    els.sizeTier.appendChild(opt);
  });

  function listToText(list) {
    return (list || []).join("\n");
  }
  function textToList(text) {
    return String(text || "")
      .split("\n")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
  }

  function load() {
    storage.getSettings().then(function (s) {
      els.currency.value = s.currency || "auto";
      els.referralPct.value = s.referralPct != null ? s.referralPct : 15;
      els.sizeTier.value = s.sizeTier || FEE_TABLE.defaultSizeTier;
      els.approvedBrands.value = listToText(s.approvedBrands);
      els.blockedBrands.value = listToText(s.blockedBrands);
    });
  }

  function save() {
    var referral = parseFloat(els.referralPct.value);
    if (!isFinite(referral) || referral < 0) referral = 15;
    storage
      .saveSettings({
        currency: els.currency.value,
        referralPct: referral,
        sizeTier: els.sizeTier.value,
        approvedBrands: textToList(els.approvedBrands.value),
        blockedBrands: textToList(els.blockedBrands.value)
      })
      .then(function () {
        els.saved.classList.add("show");
        setTimeout(function () {
          els.saved.classList.remove("show");
        }, 1400);
      });
  }

  els.save.addEventListener("click", save);
  load();
})();
