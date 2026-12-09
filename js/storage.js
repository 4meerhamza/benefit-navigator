/**
 * storage.js
 * Thin LocalStorage helpers for saving and restoring Benefit Navigator results.
 * Failures are swallowed so private-mode / blocked-storage browsers still work.
 */
(function (global) {
  "use strict";

  const CONFIG = global.BenefitNavigatorConfig;

  /**
   * Saves a results payload (user profile + benefits list + timestamp) to LocalStorage.
   * @param {object} payload - Object with userData, benefits, summary, savedAt.
   * @returns {boolean} True if the write succeeded.
   */
  function saveResults(payload) {
    try {
      const record = {
        ...payload,
        savedAt: payload.savedAt || new Date().toISOString()
      };
      localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(record));
      return true;
    } catch (error) {
      console.warn("Benefit Navigator: could not save results.", error);
      return false;
    }
  }

  /**
   * Loads the most recently saved results from LocalStorage.
   * @returns {object|null} Parsed payload, or null if missing / invalid.
   */
  function loadResults() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.benefits)) return null;
      return parsed;
    } catch (error) {
      console.warn("Benefit Navigator: could not load results.", error);
      return null;
    }
  }

  /**
   * Removes saved results from LocalStorage.
   * @returns {void}
   */
  function clearResults() {
    try {
      localStorage.removeItem(CONFIG.STORAGE_KEY);
    } catch (error) {
      console.warn("Benefit Navigator: could not clear results.", error);
    }
  }

  global.BenefitNavigatorStorage = {
    saveResults,
    loadResults,
    clearResults
  };
})(window);
