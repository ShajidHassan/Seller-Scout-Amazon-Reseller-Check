/*
 * selectors.js — Seller Scout
 * ---------------------------------------------------------------------------
 * THE SINGLE SOURCE OF TRUTH for everything that depends on Amazon's page
 * layout. If Amazon changes its DOM, you should only ever need to edit THIS
 * file. Every scraped field has an ordered list of fallback selectors; the
 * scraper tries them top-to-bottom and uses the first that yields a value.
 *
 * Content scripts are not ES modules, so we publish onto a single global
 * namespace shared by all of the extension's scripts.
 * ---------------------------------------------------------------------------
 */
(function () {
  "use strict";

  var SellerScout = (window.SellerScout = window.SellerScout || {});

  /* ----------------------------------------------------------------------- *
   * Marketplace map — currency symbol + locale are inferred from the host.
   * ----------------------------------------------------------------------- */
  var MARKETPLACES = {
    "www.amazon.com": { code: "US", currency: "USD", symbol: "$", locale: "en-US" },
    "www.amazon.co.uk": { code: "UK", currency: "GBP", symbol: "£", locale: "en-GB" },
    "www.amazon.ca": { code: "CA", currency: "CAD", symbol: "$", locale: "en-CA" },
    "www.amazon.de": { code: "DE", currency: "EUR", symbol: "€", locale: "de-DE" }
  };

  /* ----------------------------------------------------------------------- *
   * DOM selectors. Each entry is an ordered fallback list.
   * `text` selectors are read via textContent; price selectors are parsed by
   * calc.parseMoney(). The scraper (content.js) knows how to consume these.
   * ----------------------------------------------------------------------- */
  var SELECTORS = {
    // Product title
    title: [
      "#productTitle",
      "#title #productTitle",
      "h1#title span",
      "h1.product-title-word-break"
    ],

    // On-page sell price (Buy Box / apex price block)
    price: [
      "#corePrice_feature_div .a-price .a-offscreen",
      "#corePriceDisplay_desktop_feature_div .a-price .a-offscreen",
      "#corePrice_desktop .a-price .a-offscreen",
      "#price_inside_buybox",
      "#priceblock_ourprice",
      "#priceblock_dealprice",
      "#sns-base-price .a-price .a-offscreen",
      ".apexPriceToPay .a-offscreen",
      ".a-price .a-offscreen"
    ],

    // Brand name (the "Visit the X Store" / byline / detail rows)
    brand: [
      "#bylineInfo",
      "#brand",
      'a#brand',
      "#bylineInfo_feature_div a",
      'tr.po-brand td.a-span9 span',
      'tr.po-brand td:last-child span'
    ],

    // Best Sellers Rank — the text block that contains "Best Sellers Rank"
    salesRank: [
      "#productDetails_detailBullets_sections1",
      "#prodDetails",
      "#detailBulletsWrapper_feature_div",
      "#detailBullets_feature_div",
      "#SalesRank",
      "#productDetails_db_sections"
    ],

    // Precise "Sold by" SELLER NAME only (most reliable — name with no
    // shipping text, so it can't be confused by "Ships from Amazon" on FBA).
    seller: [
      "#sellerProfileTriggerId",
      "#merchantInfoFeature_feature_div #sellerProfileTriggerId",
      "#merchant-info #sellerProfileTriggerId",
      "[offer-display-feature-name='desktop-merchant-info'] .offer-display-feature-text-message",
      "#aod-offer-soldBy #aod-offer-soldBy-text",
      "#aod-offer-soldBy .a-link-normal"
    ],

    // Broader Buy Box "Ships from / Sold by" text block (parsed for the
    // "Sold by" clause when the precise seller element is absent).
    soldBy: [
      "#merchantInfoFeature_feature_div",
      "#merchant-info",
      "#tabular-buybox .tabular-buybox-container",
      "#tabular-buybox",
      "#offer-display-features",
      "#fulfillerInfoFeature_feature_div",
      ".buybox-tabular-column",
      "#desktop_buybox #buybox",
      "#aod-offer-soldBy"
    ],

    // "Other sellers / new offers" count
    offerCount: [
      "#olpLinkWidget_feature_div",
      "#buybox-see-all-buying-choices",
      "#aod-total-offer-count",
      'a[href*="/gp/offer-listing/"]',
      "#dynamic-aod-ingress-box .a-size-base",
      "#olp_feature_div"
    ]
  };

  /* ----------------------------------------------------------------------- *
   * Sales-rank tiers. First matching range (by ascending `max`) wins.
   * ----------------------------------------------------------------------- */
  var RANK_TIERS = [
    { max: 5000, label: "High demand", key: "high", note: "Rank under 5,000" },
    { max: 50000, label: "Medium", key: "medium", note: "Rank 5,000–50,000" },
    { max: 250000, label: "Low", key: "low", note: "Rank 50,000–250,000" },
    { max: Infinity, label: "Very low", key: "verylow", note: "Rank over 250,000" }
  ];

  /* ----------------------------------------------------------------------- *
   * Tokens that identify Amazon itself as the seller/shipper in the Buy Box.
   * Lower-cased substring match across the marketplaces we support.
   * ----------------------------------------------------------------------- */
  var AMAZON_SELLER_TOKENS = [
    "amazon.com",
    "amazon.co.uk",
    "amazon.ca",
    "amazon.de",
    "amazon eu",
    "amazon us",
    "amazon.com services",
    "amazon warehouse",
    "amazon resale",
    "sold by amazon",
    "ships from amazon",
    "amazon"
  ];

  /* ----------------------------------------------------------------------- *
   * Built-in FBA fee table (ESTIMATES — clearly labelled in the UI).
   *
   * `referralPct` is the default referral fee rate (15%). `sizeTiers` give a
   * flat fulfilment fee per tier in the marketplace currency. These are
   * deliberately conservative round numbers; resellers can override the
   * referral % in the popup. Values are approximate and meant for quick
   * triage, NOT official Amazon quotes.
   * ----------------------------------------------------------------------- */
  var FEE_TABLE = {
    defaultReferralPct: 15,
    defaultSizeTier: "standard_medium",
    // Per-marketplace flat FBA fulfilment fee estimates, keyed by size tier.
    fulfilment: {
      US: {
        small_standard: 3.22,
        standard_medium: 4.75,
        standard_large: 6.05,
        small_oversize: 9.95,
        large_oversize: 19.05
      },
      UK: {
        small_standard: 2.10,
        standard_medium: 2.90,
        standard_large: 3.65,
        small_oversize: 5.40,
        large_oversize: 12.00
      },
      CA: {
        small_standard: 4.10,
        standard_medium: 5.45,
        standard_large: 7.20,
        small_oversize: 11.50,
        large_oversize: 22.00
      },
      DE: {
        small_standard: 2.30,
        standard_medium: 3.20,
        standard_large: 4.10,
        small_oversize: 5.95,
        large_oversize: 13.50
      }
    },
    // Human-readable labels for the size-tier dropdown.
    sizeTierLabels: {
      small_standard: "Small standard",
      standard_medium: "Standard (medium)",
      standard_large: "Standard (large)",
      small_oversize: "Small oversize",
      large_oversize: "Large oversize"
    }
  };

  SellerScout.MARKETPLACES = MARKETPLACES;
  SellerScout.SELECTORS = SELECTORS;
  SellerScout.RANK_TIERS = RANK_TIERS;
  SellerScout.AMAZON_SELLER_TOKENS = AMAZON_SELLER_TOKENS;
  SellerScout.FEE_TABLE = FEE_TABLE;

  /* Convenience: resolve the active marketplace from the current host. */
  SellerScout.getMarketplace = function (host) {
    host = host || (typeof location !== "undefined" ? location.hostname : "");
    return MARKETPLACES[host] || MARKETPLACES["www.amazon.com"];
  };
})();
