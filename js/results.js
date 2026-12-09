/**
 * results.js
 * Renders benefit cards, applies filter/sort, and supports save + download.
 */
(function (global) {
  "use strict";

  /** In-memory copy of the latest analysis for filtering / exporting */
  let state = {
    summary: "",
    benefits: [],
    userData: null,
    source: ""
  };

  const els = {};

  /**
   * Escapes text before inserting into HTML to prevent XSS from model output.
   * @param {string} value
   * @returns {string}
   */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Builds a safe <ul> from an array of strings.
   * @param {string[]} items
   * @returns {string}
   */
  function listHtml(items) {
    if (!items || items.length === 0) {
      return "<p>Not specified.</p>";
    }
    return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  /**
   * Validates that a link is http(s) before rendering an anchor.
   * @param {string} url
   * @returns {boolean}
   */
  function isSafeHttpUrl(url) {
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  /**
   * Caches results-view DOM nodes.
   * @returns {void}
   */
  function cacheElements() {
    els.list = document.getElementById("results-list");
    els.empty = document.getElementById("results-empty");
    els.count = document.getElementById("results-count");
    els.lead = document.getElementById("results-lead");
    els.filter = document.getElementById("filter-category");
    els.sort = document.getElementById("sort-by");
    els.btnSave = document.getElementById("btn-save");
    els.btnDownload = document.getElementById("btn-download");
  }

  /**
   * Returns the currently filtered + sorted benefit list.
   * @returns {object[]}
   */
  function getVisibleBenefits() {
    const category = els.filter.value;
    const sortBy = els.sort.value;

    let list = state.benefits.slice();
    if (category !== "all") {
      list = list.filter((b) => (b.category || "Other") === category);
    }

    if (sortBy === "name") {
      list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    } else if (sortBy === "category") {
      list.sort((a, b) =>
        String(a.category || "").localeCompare(String(b.category || "")) ||
        String(a.name).localeCompare(String(b.name))
      );
    } else {
      list.sort((a, b) => (Number(b.matchScore) || 0) - (Number(a.matchScore) || 0));
    }

    return list;
  }

  /**
   * Creates the HTML for a single benefit result card.
   * @param {object} benefit
   * @returns {string}
   */
  function cardHtml(benefit) {
    const link =
      benefit.officialLink && isSafeHttpUrl(benefit.officialLink)
        ? `<a class="benefit-link" href="${escapeHtml(benefit.officialLink)}" target="_blank" rel="noopener noreferrer">Official information ↗</a>`
        : "";

    const score =
      benefit.matchScore != null
        ? `<span class="match-score">${escapeHtml(String(Math.round(benefit.matchScore)))}% match</span>`
        : "";

    return `
      <article class="benefit-card" role="listitem">
        <div class="benefit-card-top">
          <div>
            <span class="benefit-category">${escapeHtml(benefit.category || "Other")}</span>
            <h3 class="benefit-name">${escapeHtml(benefit.name)}</h3>
          </div>
          ${score}
        </div>
        <p class="benefit-desc">${escapeHtml(benefit.description)}</p>
        <div class="benefit-block">
          <h4>Why you may qualify</h4>
          <p>${escapeHtml(benefit.whyYouQualify)}</p>
        </div>
        <div class="benefit-block">
          <h4>Eligibility criteria matched</h4>
          ${listHtml(benefit.matchedCriteria)}
        </div>
        <div class="benefit-block">
          <h4>Next steps</h4>
          ${listHtml(benefit.nextSteps)}
          ${link}
        </div>
      </article>
    `;
  }

  /**
   * Re-renders the results list from current state + toolbar settings.
   * @returns {void}
   */
  function render() {
    const visible = getVisibleBenefits();
    els.lead.textContent = state.summary || "Based on the details you shared.";
    els.count.textContent =
      visible.length === 1 ? "1 benefit shown" : `${visible.length} benefits shown`;

    if (visible.length === 0) {
      els.list.innerHTML = "";
      els.empty.hidden = false;
      return;
    }

    els.empty.hidden = true;
    els.list.innerHTML = visible.map(cardHtml).join("");
  }

  /**
   * Stores a new analysis in memory and paints the results UI.
   * @param {object} analysis - { summary, benefits, source }
   * @param {object} userData - Original form answers.
   * @returns {void}
   */
  function showResults(analysis, userData) {
    state = {
      summary: analysis.summary || "",
      benefits: Array.isArray(analysis.benefits) ? analysis.benefits.slice() : [],
      userData,
      source: analysis.source || ""
    };
    els.filter.value = "all";
    els.sort.value = "relevance";
    render();
  }

  /**
   * Persists the current results via the storage module and notifies the user.
   * @param {function(string): void} showToast
   * @returns {void}
   */
  function saveCurrent(showToast) {
    if (!state.benefits.length) {
      showToast("Nothing to save yet.");
      return;
    }
    const ok = global.BenefitNavigatorStorage.saveResults({
      summary: state.summary,
      benefits: state.benefits,
      userData: state.userData,
      source: state.source
    });
    showToast(ok ? "Results saved on this device." : "Could not save (storage blocked).");
  }

  /**
   * Builds a plain-text export of the current visible benefits and triggers download.
   * @returns {void}
   */
  function downloadCurrent() {
    const visible = getVisibleBenefits();
    if (!visible.length) return;

    const lines = [
      "Benefit Navigator — Results",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      state.summary,
      ""
    ];

    if (state.userData) {
      lines.push(
        "Your profile",
        `Age: ${state.userData.age}`,
        `Status: ${state.userData.status}`,
        `Education: ${state.userData.education}`,
        `Location: ${state.userData.location}`,
        `Monthly income: ${state.userData.income}`,
        `Household size: ${state.userData.familySize}`,
        `Needs: ${(state.userData.needs || []).join(", ")}`,
        ""
      );
    }

    visible.forEach((benefit, index) => {
      lines.push(
        `${index + 1}. ${benefit.name} (${benefit.category || "Other"})`,
        benefit.description || "",
        `Why you may qualify: ${benefit.whyYouQualify || ""}`,
        `Criteria: ${(benefit.matchedCriteria || []).join("; ")}`,
        `Next steps: ${(benefit.nextSteps || []).join("; ")}`,
        benefit.officialLink ? `Link: ${benefit.officialLink}` : "Link: n/a",
        ""
      );
    });

    lines.push(
      "Disclaimer: Informational only. Confirm eligibility with the official program."
    );

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `benefit-navigator-results-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  /**
   * Initializes toolbar listeners for filter, sort, save, and download.
   * @param {{ showToast: function(string): void }} options
   * @returns {void}
   */
  function init(options) {
    cacheElements();
    const showToast = options.showToast || (() => {});

    els.filter.addEventListener("change", render);
    els.sort.addEventListener("change", render);
    els.btnSave.addEventListener("click", () => saveCurrent(showToast));
    els.btnDownload.addEventListener("click", downloadCurrent);
  }

  /**
   * Returns the in-memory results state (used by app retry / restore).
   * @returns {object}
   */
  function getState() {
    return state;
  }

  global.BenefitNavigatorResults = {
    init,
    showResults,
    getState,
    render
  };
})(window);
