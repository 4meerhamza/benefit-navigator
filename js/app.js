/**
 * app.js
 * Application bootstrap and view router for Benefit Navigator.
 *
 * Responsibilities:
 * - Show/hide views (landing, form, loading, results, error)
 * - Wire navigation (header, CTAs, in-page anchors)
 * - Orchestrate form submit → AI analysis → results
 * - Toast notifications and mobile menu
 */
(function (global) {
  "use strict";

  /** Named view ids corresponding to #view-* sections in index.html */
  const VIEWS = ["landing", "form", "loading", "results", "error"];

  /** Holds the last submitted profile so “Try again” can re-run analysis */
  let lastUserData = null;

  /** Loading checklist animation timer handles */
  let loadingTimers = [];

  /**
   * Displays a short toast message at the bottom of the screen.
   * @param {string} message
   * @returns {void}
   */
  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
      window.setTimeout(() => {
        toast.hidden = true;
      }, 250);
    }, 2800);
  }

  /**
   * Closes the mobile navigation drawer.
   * @returns {void}
   */
  function closeMobileNav() {
    const toggle = document.getElementById("menu-toggle");
    const drawer = document.getElementById("mobile-nav");
    if (!toggle || !drawer) return;
    toggle.setAttribute("aria-expanded", "false");
    drawer.hidden = true;
  }

  /**
   * Toggles the mobile navigation drawer open/closed.
   * @returns {void}
   */
  function toggleMobileNav() {
    const toggle = document.getElementById("menu-toggle");
    const drawer = document.getElementById("mobile-nav");
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", open ? "false" : "true");
    drawer.hidden = open;
  }

  /**
   * Clears any pending loading checklist animations.
   * @returns {void}
   */
  function clearLoadingTimers() {
    loadingTimers.forEach((id) => window.clearTimeout(id));
    loadingTimers = [];
  }

  /**
   * Animates the loading checklist items so the wait feels purposeful.
   * @returns {void}
   */
  function startLoadingChecklist() {
    clearLoadingTimers();
    const items = Array.from(document.querySelectorAll(".loading-check"));
    const text = document.getElementById("loading-text");
    const messages = [
      "Reviewing your profile against common aid programs.",
      "Comparing income, country, and household details to typical thresholds.",
      "Drafting clear next steps for each strong match."
    ];

    items.forEach((item, index) => {
      item.classList.toggle("is-on", index === 0);
    });
    if (text) text.textContent = messages[0];

    messages.forEach((message, index) => {
      if (index === 0) return;
      const timer = window.setTimeout(() => {
        items.forEach((item, i) => item.classList.toggle("is-on", i <= index));
        if (text) text.textContent = message;
      }, index * 900);
      loadingTimers.push(timer);
    });
  }

  /**
   * Switches the visible app view and updates URL hash for basic deep-linking.
   * @param {string} viewName - One of VIEWS, or "how-it-works" / "about" (landing sections).
   * @param {{ scrollTo?: string }} [options]
   * @returns {void}
   */
  function showView(viewName, options = {}) {
    closeMobileNav();

    /* Section anchors live on the landing view */
    if (viewName === "how-it-works" || viewName === "about") {
      VIEWS.forEach((name) => {
        const view = document.getElementById(`view-${name}`);
        if (!view) return;
        const active = name === "landing";
        view.hidden = !active;
        view.classList.toggle("is-active", active);
      });
      const target = document.getElementById(viewName);
      if (target) {
        window.setTimeout(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 50);
      }
      history.replaceState(null, "", `#${viewName}`);
      return;
    }

    if (!VIEWS.includes(viewName)) viewName = "landing";

    VIEWS.forEach((name) => {
      const view = document.getElementById(`view-${name}`);
      if (!view) return;
      const active = name === viewName;
      view.hidden = !active;
      view.classList.toggle("is-active", active);
    });

    if (viewName === "loading") {
      startLoadingChecklist();
    } else {
      clearLoadingTimers();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });

    if (options.scrollTo) {
      const el = document.getElementById(options.scrollTo);
      if (el) {
        window.setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 80);
      }
    }

    const hash = viewName === "landing" ? "" : `#${viewName}`;
    history.replaceState(null, "", hash || " ");
  }

  /**
   * Runs AI analysis for the given profile and routes to results or error.
   * @param {object} userData
   * @returns {Promise<void>}
   */
  async function runAnalysis(userData) {
    lastUserData = userData;
    showView("loading");

    try {
      const analysis = await global.analyzeUserSituation(userData);

      if (!analysis || !Array.isArray(analysis.benefits) || analysis.benefits.length === 0) {
        throw new Error("No matching benefits were returned. Try adding more detail.");
      }

      global.BenefitNavigatorResults.showResults(analysis, userData);
      showView("results");

      if (analysis.source === "local-demo") {
        showToast("Demo mode: add a Gemini API key in js/config.js for live AI.");
      } else if (analysis.source === "local-fallback") {
        showToast("Live AI unavailable — showing built-in matches instead.");
      }
    } catch (error) {
      console.error(error);
      const errorText = document.getElementById("error-text");
      if (errorText) {
        errorText.textContent =
          error?.message ||
          "Something went wrong while analyzing your situation. Please try again.";
      }
      showView("error");
    }
  }

  /**
   * Handles clicks on any element with data-nav="viewName".
   * @param {Event} event
   * @returns {void}
   */
  function handleNavClick(event) {
    const trigger = event.target.closest("[data-nav]");
    if (!trigger) return;
    event.preventDefault();
    const target = trigger.getAttribute("data-nav");
    if (target === "form") {
      showView("form");
      return;
    }
    showView(target);
  }

  /**
   * Restores the view from the URL hash on first load (optional deep link).
   * @returns {void}
   */
  function restoreFromHash() {
    const hash = (location.hash || "").replace("#", "");
    if (!hash || hash === "landing") {
      showView("landing");
      return;
    }
    if (hash === "results") {
      const saved = global.BenefitNavigatorStorage.loadResults();
      if (saved) {
        global.BenefitNavigatorResults.showResults(saved, saved.userData);
        showView("results");
        showToast("Restored your last saved results.");
        return;
      }
    }
    showView(hash);
  }

  /**
   * Boots the application once the DOM is ready.
   * @returns {void}
   */
  function init() {
    global.BenefitNavigatorForm.init(runAnalysis);
    global.BenefitNavigatorResults.init({ showToast });

    document.addEventListener("click", handleNavClick);

    document.getElementById("menu-toggle")?.addEventListener("click", toggleMobileNav);

    document.getElementById("btn-retry")?.addEventListener("click", () => {
      if (lastUserData) runAnalysis(lastUserData);
      else showView("form");
    });

    document.getElementById("btn-new-search")?.addEventListener("click", () => {
      global.BenefitNavigatorForm.resetForm();
      showView("form");
    });

    /* Logo always returns home */
    document.querySelector(".logo")?.addEventListener("click", (event) => {
      event.preventDefault();
      showView("landing");
    });

    restoreFromHash();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  /* Expose a tiny debug surface for judges / developers */
  global.BenefitNavigatorApp = {
    showView,
    runAnalysis,
    showToast
  };
})(window);
