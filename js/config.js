/**
 * config.js
 * Central configuration for Benefit Navigator.
 * Place your Google Gemini API key below before going live.
 * Until a real key is set, the AI module uses a high-quality local demo matcher
 * so the site remains fully usable for demos and judging.
 */
(function (global) {
  "use strict";

  /**
   * Application configuration object.
   * GEMINI_API_KEY — replace the placeholder with a key from Google AI Studio.
   * GEMINI_MODEL   — Gemini model id used for structured benefit matching.
   * STORAGE_KEY    — LocalStorage key for saved search results.
   * USE_DEMO_WHEN_NO_KEY — if true, fall back to local matching when the key is missing.
   */
  const CONFIG = {
    /* =========================================================
       PASTE YOUR GOOGLE GEMINI API KEY HERE
       Get one free at: https://aistudio.google.com/apikey
       Example: "AIzaSy............................"
       ========================================================= */
    GEMINI_API_KEY: "AQ.Ab8RN6IU9LK9slrla_B9Ux2lsJWrNEkNnFrYyqOpJhqUbjXAfQ",

    /* Model used for generateContent (stable, widely available) */
    GEMINI_MODEL: "gemini-2.0-flash",

    /* LocalStorage key for persisting the last successful results */
    STORAGE_KEY: "benefitNavigator_savedResults_v1",

    /* Allow the app to work without a live API key */
    USE_DEMO_WHEN_NO_KEY: true,

    /* Soft timeout (ms) so the UI never hangs forever on a network call */
    AI_TIMEOUT_MS: 45000
  };

  /**
   * Returns true when a non-placeholder Gemini API key has been configured.
   * @returns {boolean}
   */
  function hasValidApiKey() {
    const key = (CONFIG.GEMINI_API_KEY || "").trim();
    return Boolean(key) && key !== "YOUR_GEMINI_API_KEY_HERE";
  }

  global.BenefitNavigatorConfig = CONFIG;
  global.BenefitNavigatorHasApiKey = hasValidApiKey;
})(window);
