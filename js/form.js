/**
 * form.js
 * Multi-step eligibility form: validation, step navigation, and data collection.
 * Exposes BenefitNavigatorForm.init(onSubmit) which wires the DOM and calls
 * onSubmit(userData) when the final step is successfully submitted.
 */
(function (global) {
  "use strict";

  /** Titles / subtitles shown for each wizard step */
  const STEP_COPY = {
    1: {
      label: "Step 1 of 2",
      title: "About you",
      subtitle: "Basic details help us filter the right programs."
    },
    2: {
      label: "Step 2 of 2",
      title: "Household & needs",
      subtitle: "Income and needs narrow the strongest matches."
    }
  };

  let currentStep = 1;
  const totalSteps = 2;
  let onSubmitCallback = null;

  /** Cached DOM references (filled in init) */
  const els = {};

  /**
   * Caches frequently used form elements for faster access.
   * @returns {void}
   */
  function cacheElements() {
    els.form = document.getElementById("eligibility-form");
    els.progressBar = document.getElementById("form-progress-bar");
    els.stepLabel = document.getElementById("form-step-label");
    els.title = document.getElementById("form-title");
    els.subtitle = document.getElementById("form-subtitle");
    els.btnBack = document.getElementById("btn-back");
    els.btnNext = document.getElementById("btn-next");
    els.btnSubmit = document.getElementById("btn-submit");
    els.steps = Array.from(document.querySelectorAll(".form-step"));
  }

  /**
   * Clears a field’s error message and invalid styling.
   * @param {string} fieldId - Input/select id (or "needs" for chips).
   * @returns {void}
   */
  function clearError(fieldId) {
    const errorEl = document.getElementById(`${fieldId}-error`);
    if (errorEl) errorEl.textContent = "";

    if (fieldId === "needs") {
      document.querySelector(".chip-group")?.classList.remove("is-invalid");
      return;
    }

    const input = document.getElementById(fieldId);
    input?.closest(".field")?.classList.remove("is-invalid");
  }

  /**
   * Shows a validation error for a field and marks it visually.
   * @param {string} fieldId
   * @param {string} message
   * @returns {void}
   */
  function setError(fieldId, message) {
    const errorEl = document.getElementById(`${fieldId}-error`);
    if (errorEl) errorEl.textContent = message;

    if (fieldId === "needs") {
      document.querySelector(".chip-group")?.classList.add("is-invalid");
      return;
    }

    const input = document.getElementById(fieldId);
    input?.closest(".field")?.classList.add("is-invalid");
  }

  /**
   * Validates only the fields belonging to the given wizard step.
   * @param {number} step - 1 or 2.
   * @returns {boolean} True when the step is valid.
   */
  function validateStep(step) {
    let ok = true;

    if (step === 1) {
      clearError("age");
      clearError("status");
      clearError("education");
      clearError("location");

      const age = Number(document.getElementById("age").value);
      if (!age || age < 1 || age > 120) {
        setError("age", "Enter a valid age between 1 and 120.");
        ok = false;
      }

      if (!document.getElementById("status").value) {
        setError("status", "Select your occupation or status.");
        ok = false;
      }

      if (!document.getElementById("education").value) {
        setError("education", "Select your education level.");
        ok = false;
      }

      if (!document.getElementById("location").value) {
        setError("location", "Select your country.");
        ok = false;
      }
    }

    if (step === 2) {
      clearError("income");
      clearError("familySize");
      clearError("needs");

      const incomeRaw = document.getElementById("income").value;
      const income = Number(incomeRaw);
      if (incomeRaw === "" || Number.isNaN(income) || income < 0) {
        setError("income", "Enter your approximate monthly income (0 or more).");
        ok = false;
      }

      const familySize = Number(document.getElementById("familySize").value);
      if (!familySize || familySize < 1 || familySize > 30) {
        setError("familySize", "Enter household size between 1 and 30.");
        ok = false;
      }

      const needs = getSelectedNeeds();
      if (needs.length === 0) {
        setError("needs", "Select at least one need.");
        ok = false;
      }
    }

    return ok;
  }

  /**
   * Reads checked need chips into a string array.
   * @returns {string[]}
   */
  function getSelectedNeeds() {
    return Array.from(document.querySelectorAll('input[name="needs"]:checked')).map(
      (el) => el.value
    );
  }

  /**
   * Collects and normalizes all form fields into a single userData object.
   * @returns {object}
   */
  function collectUserData() {
    return {
      age: Number(document.getElementById("age").value),
      status: document.getElementById("status").value,
      education: document.getElementById("education").value,
      location: document.getElementById("location").value,
      income: Number(document.getElementById("income").value),
      familySize: Number(document.getElementById("familySize").value),
      needs: getSelectedNeeds()
    };
  }

  /**
   * Updates progress bar, labels, visible fieldset, and action buttons for the current step.
   * @returns {void}
   */
  function renderStep() {
    const copy = STEP_COPY[currentStep];
    els.stepLabel.textContent = copy.label;
    els.title.textContent = copy.title;
    els.subtitle.textContent = copy.subtitle;
    els.progressBar.style.width = `${(currentStep / totalSteps) * 100}%`;

    els.steps.forEach((fieldset) => {
      const stepNum = Number(fieldset.dataset.step);
      const active = stepNum === currentStep;
      fieldset.hidden = !active;
      fieldset.classList.toggle("is-active", active);
    });

    els.btnBack.hidden = currentStep === 1;
    els.btnNext.hidden = currentStep === totalSteps;
    els.btnSubmit.hidden = currentStep !== totalSteps;
  }

  /**
   * Moves to the next step after validating the current one.
   * @returns {void}
   */
  function goNext() {
    if (!validateStep(currentStep)) return;
    if (currentStep < totalSteps) {
      currentStep += 1;
      renderStep();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  /**
   * Moves one step backward without re-validating.
   * @returns {void}
   */
  function goBack() {
    if (currentStep > 1) {
      currentStep -= 1;
      renderStep();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  /**
   * Handles final form submission: validates step 2, then invokes the callback.
   * @param {Event} event
   * @returns {void}
   */
  function handleSubmit(event) {
    event.preventDefault();
    if (!validateStep(2)) return;
    const userData = collectUserData();
    if (typeof onSubmitCallback === "function") {
      onSubmitCallback(userData);
    }
  }

  /**
   * Resets the wizard to step 1 and clears values (used for “New search”).
   * @returns {void}
   */
  function resetForm() {
    els.form.reset();
    currentStep = 1;
    ["age", "status", "education", "location", "income", "familySize", "needs"].forEach(clearError);
    renderStep();
  }

  /**
   * Wires event listeners and prepares the multi-step form.
   * @param {function(object): void} onSubmit - Called with userData on successful submit.
   * @returns {void}
   */
  function init(onSubmit) {
    onSubmitCallback = onSubmit;
    cacheElements();
    renderStep();

    els.btnNext.addEventListener("click", goNext);
    els.btnBack.addEventListener("click", goBack);
    els.form.addEventListener("submit", handleSubmit);

    /* Clear field errors as the user corrects them */
    els.form.addEventListener("input", (event) => {
      const target = event.target;
      if (!target || !target.name) return;
      if (target.name === "needs") clearError("needs");
      else clearError(target.id || target.name);
    });
    els.form.addEventListener("change", (event) => {
      const target = event.target;
      if (!target || !target.name) return;
      if (target.name === "needs") clearError("needs");
      else clearError(target.id || target.name);
    });
  }

  global.BenefitNavigatorForm = {
    init,
    resetForm,
    collectUserData,
    validateStep
  };
})(window);
