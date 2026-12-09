/**
 * ai.js
 * AI benefit matching for Benefit Navigator.
 *
 * Primary path: Google Gemini generateContent via fetch.
 * Fallback path: local rule-based matcher (demo catalog) when no API key is set
 * or the network/API call fails — keeps the product fully functional for judges.
 *
 * Public API: analyzeUserSituation(userData) → Promise<{ summary, benefits[] }>
 */
(function (global) {
  "use strict";

  const CONFIG = global.BenefitNavigatorConfig;
  const hasValidApiKey = global.BenefitNavigatorHasApiKey;

  /**
   * Curated demo catalog used when Gemini is unavailable.
   * Each entry includes filters so the local matcher can score relevance.
   */
  const DEMO_CATALOG = [
    {
      id: "pell",
      name: "Federal Pell Grant",
      category: "Education",
      description:
        "Need-based federal grant for undergraduates that does not need to be repaid when eligibility rules are met.",
      officialLink: "https://studentaid.gov/understand-aid/types/grants/pell",
      matchStatuses: ["Student"],
      needTags: ["Education"],
      maxMonthlyIncomePerPerson: 2500,
      minEducationHint: "High school",
      whyTemplate:
        "Your student status and household income suggest you may meet need-based undergraduate grant criteria.",
      criteria: [
        "Undergraduate student at an eligible school",
        "Demonstrated financial need",
        "Valid FAFSA on file"
      ],
      nextSteps: [
        "Complete the Free Application for Federal Student Aid (FAFSA)",
        "Confirm your school’s financial aid office received your FAFSA",
        "Respond to any verification requests promptly"
      ]
    },
    {
      id: "state-tuition",
      name: "State Need-Based Tuition Assistance",
      category: "Education",
      description:
        "Many states offer tuition grants or fee waivers for residents with limited income enrolled in public colleges.",
      officialLink: "https://www.nasfaa.org/State_Financial_Aid_Programs",
      matchStatuses: ["Student"],
      needTags: ["Education"],
      maxMonthlyIncomePerPerson: 3000,
      whyTemplate:
        "As a student with constrained income in your location, state tuition aid is worth checking through your school and state agency.",
      criteria: [
        "State residency requirements",
        "Enrollment in an eligible institution",
        "Income within program limits"
      ],
      nextSteps: [
        "Ask your financial aid office which state grants apply to your campus",
        "File FAFSA early — many states use it as the application",
        "Check your state higher-education website for extra forms and deadlines"
      ]
    },
    {
      id: "snap",
      name: "SNAP (Supplemental Nutrition Assistance)",
      category: "Food",
      description:
        "Monthly benefits that help low-income households buy groceries through an EBT card.",
      officialLink: "https://www.fns.usda.gov/snap/supplemental-nutrition-assistance-program",
      matchStatuses: ["Student", "Unemployed", "Parent", "Employed", "Other"],
      needTags: ["Food"],
      maxMonthlyIncomePerPerson: 2200,
      whyTemplate:
        "Your household size and reported income fall near typical screening ranges for nutrition assistance.",
      criteria: [
        "Income and resource limits based on household size",
        "Citizenship / immigration eligibility rules",
        "State-specific work or student rules may apply"
      ],
      nextSteps: [
        "Apply through your state SNAP office or benefits portal",
        "Gather ID, proof of income, and household information",
        "Complete any interview your state schedules"
      ]
    },
    {
      id: "wic",
      name: "WIC (Women, Infants, and Children)",
      category: "Food",
      description:
        "Nutrition support, education, and healthy foods for pregnant people, new parents, and young children.",
      officialLink: "https://www.fns.usda.gov/wic",
      matchStatuses: ["Parent"],
      needTags: ["Food", "Health", "Childcare"],
      maxMonthlyIncomePerPerson: 2800,
      whyTemplate:
        "As a parent/caregiver with limited income, WIC may help with food and nutrition services for eligible family members.",
      criteria: [
        "Pregnant, postpartum, or caring for a child under 5",
        "Income within WIC guidelines",
        "Nutritional risk determination by a WIC clinic"
      ],
      nextSteps: [
        "Find a local WIC clinic via your state health department",
        "Bring proof of identity, residency, and income",
        "Complete the clinic’s eligibility and nutrition assessment"
      ]
    },
    {
      id: "medicaid",
      name: "Medicaid / CHIP Coverage",
      category: "Health",
      description:
        "Public health coverage for eligible low-income adults, children, pregnant people, and people with disabilities.",
      officialLink: "https://www.medicaid.gov/",
      matchStatuses: ["Student", "Unemployed", "Parent", "Employed", "Other"],
      needTags: ["Health"],
      maxMonthlyIncomePerPerson: 2600,
      whyTemplate:
        "Your income level and interest in health support make Medicaid or CHIP a strong option to verify for your household.",
      criteria: [
        "Income relative to federal poverty guidelines (varies by state)",
        "Household composition and age of dependents",
        "State expansion / CHIP rules"
      ],
      nextSteps: [
        "Apply at HealthCare.gov or your state Medicaid agency",
        "Compare Medicaid vs Marketplace options for your income band",
        "Keep documents for identity, income, and dependents ready"
      ]
    },
    {
      id: "section8",
      name: "Housing Choice Voucher (Section 8)",
      category: "Housing",
      description:
        "Rental assistance that helps eligible low-income families afford private-market housing.",
      officialLink: "https://www.hud.gov/program_offices/public_indian_housing/programs/hcv/about",
      matchStatuses: ["Unemployed", "Parent", "Employed", "Other", "Student"],
      needTags: ["Housing"],
      maxMonthlyIncomePerPerson: 2000,
      whyTemplate:
        "Housing need combined with limited income suggests checking local public housing authority waitlists.",
      criteria: [
        "Income limits set by local housing authority",
        "Citizenship / eligible immigration status",
        "Open waitlist or lottery in your area"
      ],
      nextSteps: [
        "Contact your city/county Public Housing Authority",
        "Check whether the Housing Choice Voucher waitlist is open",
        "Prepare household and income documentation for screening"
      ]
    },
    {
      id: "liheap",
      name: "LIHEAP Energy Assistance",
      category: "Other",
      description:
        "Helps eligible households pay heating and cooling bills and sometimes weatherization costs.",
      officialLink: "https://www.acf.hhs.gov/ocs/programs/liheap",
      matchStatuses: ["Unemployed", "Parent", "Employed", "Other", "Student"],
      needTags: ["Utilities", "Housing"],
      maxMonthlyIncomePerPerson: 2400,
      whyTemplate:
        "Utility and housing pressures with limited income often align with LIHEAP screening criteria in many states.",
      criteria: [
        "Income within state LIHEAP limits",
        "Responsibility for home energy costs",
        "Application during open seasonal windows"
      ],
      nextSteps: [
        "Find your local LIHEAP office via your state human services site",
        "Apply during the heating or cooling season window",
        "Bring recent utility bills and proof of income"
      ]
    },
    {
      id: "ui",
      name: "Unemployment Insurance",
      category: "Employment",
      description:
        "Temporary wage replacement for workers who lost a job through no fault of their own and meet work-history rules.",
      officialLink: "https://www.usa.gov/unemployment-benefits",
      matchStatuses: ["Unemployed"],
      needTags: ["Employment", "Income support"],
      maxMonthlyIncomePerPerson: 10000,
      whyTemplate:
        "Your unemployed status is the primary signal to check state unemployment benefits immediately.",
      criteria: [
        "Recent covered employment history",
        "Able and available to work / seeking work (state rules)",
        "Separation reason that qualifies under state law"
      ],
      nextSteps: [
        "File a claim on your state unemployment website as soon as possible",
        "Certify weekly or biweekly as required",
        "Keep a job-search log if your state audits work search"
      ]
    },
    {
      id: "workforce",
      name: "WIOA Workforce Training & Career Services",
      category: "Employment",
      description:
        "American Job Centers offer job search help, training funds, and career counseling for eligible adults and dislocated workers.",
      officialLink: "https://www.careeronestop.org/LocalHelp/AmericanJobCenters/american-job-centers.aspx",
      matchStatuses: ["Unemployed", "Employed", "Student", "Other"],
      needTags: ["Employment", "Education"],
      maxMonthlyIncomePerPerson: 4000,
      whyTemplate:
        "Your status and employment/education needs map well to free workforce services and possible training support.",
      criteria: [
        "Eligibility determined at an American Job Center",
        "Priority often given to dislocated or low-income workers",
        "Training must align with in-demand occupations"
      ],
      nextSteps: [
        "Locate a nearby American Job Center",
        "Schedule an intake appointment",
        "Ask about Individual Training Accounts and supportive services"
      ]
    },
    {
      id: "childcare",
      name: "Child Care Subsidy (CCDF)",
      category: "Childcare",
      description:
        "State-administered subsidies that reduce childcare costs for eligible working or training parents.",
      officialLink: "https://www.acf.hhs.gov/occ",
      matchStatuses: ["Parent", "Employed", "Student", "Unemployed"],
      needTags: ["Childcare", "Employment", "Education"],
      maxMonthlyIncomePerPerson: 3200,
      whyTemplate:
        "As a parent needing childcare support, state CCDF subsidies may offset daycare or after-school costs while you work or study.",
      criteria: [
        "Parent/guardian of an eligible child",
        "Income within state subsidy limits",
        "Work, training, or education activity requirements"
      ],
      nextSteps: [
        "Apply through your state or county childcare agency",
        "List preferred licensed providers",
        "Report schedule and income changes promptly after approval"
      ]
    },
    {
      id: "eitc",
      name: "Earned Income Tax Credit (EITC)",
      category: "Income support",
      description:
        "Refundable federal tax credit for working people with low to moderate earnings, especially those with children.",
      officialLink: "https://www.irs.gov/credits-deductions/individuals/earned-income-tax-credit-eitc",
      matchStatuses: ["Employed", "Parent"],
      needTags: ["Income support", "Childcare"],
      maxMonthlyIncomePerPerson: 4500,
      whyTemplate:
        "Earned income in a lower/moderate range often qualifies households for EITC when filing taxes.",
      criteria: [
        "Earned income and AGI within IRS yearly limits",
        "Valid SSN and filing requirements",
        "Qualifying children rules if claiming child-related amounts"
      ],
      nextSteps: [
        "Check current-year EITC income tables on IRS.gov",
        "File a federal return even if you owe $0 — free VITA sites can help",
        "Use IRS tools to estimate your credit before filing"
      ]
    },
    {
      id: "scholarship-general",
      name: "Institutional & Community Scholarships",
      category: "Education",
      description:
        "College, foundation, and local scholarships that stack with federal aid for tuition, books, and living costs.",
      officialLink: "https://studentaid.gov/understand-aid/types/scholarships",
      matchStatuses: ["Student"],
      needTags: ["Education"],
      maxMonthlyIncomePerPerson: 5000,
      whyTemplate:
        "Student status plus a clear education need makes institutional and community scholarships a high-value next step.",
      criteria: [
        "Enrollment or acceptance at a participating school",
        "Scholarship-specific academic or need criteria",
        "Application essays / recommendations as required"
      ],
      nextSteps: [
        "Check your school’s scholarship portal weekly",
        "Search community foundations and employers for local awards",
        "Set calendar reminders for priority deadlines"
      ]
    }
  ];

  /**
   * Builds the system-style instruction that tells Gemini how to behave and
   * exactly which JSON shape to return.
   * @returns {string}
   */
  function buildSystemPrompt() {
    return [
      "You are Benefit Navigator, an expert public-benefits advisor.",
      "Given a user's profile, recommend realistic government schemes, scholarships, grants, and aid programs.",
      "Prefer well-known programs that commonly exist in the user's country/region; if the country is unclear, use widely recognized programs and note locality.",
      "Be honest: only include programs that plausibly fit. Do not invent fake agency URLs.",
      "Return ONLY valid JSON (no markdown fences) with this exact shape:",
      '{',
      '  "summary": "1-2 sentence overview tailored to the user",',
      '  "benefits": [',
      "    {",
      '      "name": "Program name",',
      '      "category": "Education|Housing|Health|Food|Employment|Childcare|Income support|Other",',
      '      "description": "Short plain-language description",',
      '      "whyYouQualify": "Why THIS user may qualify",',
      '      "matchedCriteria": ["criterion 1", "criterion 2"],',
      '      "nextSteps": ["step 1", "step 2", "step 3"],',
      '      "officialLink": "https://official-or-empty-string",',
      '      "matchScore": 1-100',
      "    }",
      "  ]",
      "}",
      "Return 4 to 8 benefits ordered by matchScore descending."
    ].join("\n");
  }

  /**
   * Formats the structured user form data into a clear prompt for the model.
   * @param {object} userData - Normalized eligibility form values.
   * @returns {string}
   */
  function buildUserPrompt(userData) {
    return [
      "User profile:",
      `- Age: ${userData.age}`,
      `- Occupation/Status: ${userData.status}`,
      `- Education: ${userData.education}`,
      `- Country: ${userData.location}`,
      `- Approximate monthly income (USD): ${userData.income}`,
      `- Family/household size: ${userData.familySize}`,
      `- Specific needs: ${userData.needs.join(", ")}`,
      "",
      "Analyze eligibility and return the JSON object only."
    ].join("\n");
  }

  /**
   * Computes approximate income per household member for local scoring.
   * @param {object} userData
   * @returns {number}
   */
  function incomePerPerson(userData) {
    const size = Math.max(1, Number(userData.familySize) || 1);
    return Number(userData.income) / size;
  }

  /**
   * Scores a catalog entry against the user profile (higher = better match).
   * @param {object} entry - Catalog benefit definition.
   * @param {object} userData - User answers.
   * @returns {number} Score from 0–100.
   */
  function scoreCatalogEntry(entry, userData) {
    let score = 0;
    const ipp = incomePerPerson(userData);
    const needs = userData.needs || [];

    if (entry.matchStatuses.includes(userData.status)) score += 35;
    else score += 5;

    const needHits = entry.needTags.filter((tag) => needs.includes(tag)).length;
    score += Math.min(30, needHits * 15);

    if (ipp <= entry.maxMonthlyIncomePerPerson) {
      score += 25;
    } else if (ipp <= entry.maxMonthlyIncomePerPerson * 1.25) {
      score += 10;
    }

    /* Soft boosts from selected needs and education status */
    if (needs.includes("Education") && entry.category === "Education") score += 6;
    if (needs.includes("Housing") && entry.category === "Housing") score += 6;
    if (userData.status === "Student" && entry.category === "Education") score += 4;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Local demo matcher used when Gemini is not configured or fails.
   * Produces the same JSON shape as the live AI path.
   * @param {object} userData
   * @returns {{ summary: string, benefits: object[], source: string }}
   */
  function analyzeLocally(userData) {
    const ranked = DEMO_CATALOG.map((entry) => {
      const matchScore = scoreCatalogEntry(entry, userData);
      return {
        name: entry.name,
        category: entry.category,
        description: entry.description,
        whyYouQualify: entry.whyTemplate,
        matchedCriteria: entry.criteria.slice(),
        nextSteps: entry.nextSteps.slice(),
        officialLink: entry.officialLink,
        matchScore
      };
    })
      .filter((b) => b.matchScore >= 40)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 7);

    /* Always return at least a few helpful options */
    const benefits =
      ranked.length >= 3
        ? ranked
        : DEMO_CATALOG.map((entry) => ({
            name: entry.name,
            category: entry.category,
            description: entry.description,
            whyYouQualify: entry.whyTemplate,
            matchedCriteria: entry.criteria.slice(),
            nextSteps: entry.nextSteps.slice(),
            officialLink: entry.officialLink,
            matchScore: scoreCatalogEntry(entry, userData)
          }))
            .sort((a, b) => b.matchScore - a.matchScore)
            .slice(0, 5);

    const summary = `Based on your profile as a ${userData.status.toLowerCase()} in ${userData.location}, we found ${benefits.length} programs that may fit your needs around ${userData.needs.join(", ").toLowerCase()}.`;

    return { summary, benefits, source: "local-demo" };
  }

  /**
   * Strips accidental markdown fences and parses the model JSON response.
   * @param {string} text - Raw model text.
   * @returns {object}
   */
  function parseModelJson(text) {
    let cleaned = (text || "").trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    }
    const parsed = JSON.parse(cleaned);
    if (!parsed || !Array.isArray(parsed.benefits)) {
      throw new Error("Model response missing a benefits array.");
    }
    return {
      summary: parsed.summary || "Here are benefits that may match your situation.",
      benefits: parsed.benefits.map((item, index) => ({
        name: item.name || `Benefit ${index + 1}`,
        category: item.category || "Other",
        description: item.description || "",
        whyYouQualify: item.whyYouQualify || item.why || "",
        matchedCriteria: Array.isArray(item.matchedCriteria)
          ? item.matchedCriteria
          : Array.isArray(item.eligibilityCriteriaMatched)
            ? item.eligibilityCriteriaMatched
            : [],
        nextSteps: Array.isArray(item.nextSteps) ? item.nextSteps : [],
        officialLink: item.officialLink || "",
        matchScore: Number(item.matchScore) || 50
      })),
      source: "gemini"
    };
  }

  /**
   * Calls Google Gemini generateContent with the user profile.
   * @param {object} userData
   * @returns {Promise<{ summary: string, benefits: object[], source: string }>}
   */
  async function analyzeWithGemini(userData) {
    const model = CONFIG.GEMINI_MODEL;
    const key = CONFIG.GEMINI_API_KEY.trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

    const body = {
      contents: [
        {
          role: "user",
          parts: [{ text: `${buildSystemPrompt()}\n\n${buildUserPrompt(userData)}` }]
        }
      ],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: "application/json"
      }
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CONFIG.AI_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(`Gemini HTTP ${response.status}: ${errText.slice(0, 200)}`);
      }

      const data = await response.json();
      const text =
        data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }

      return parseModelJson(text);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Main entry: analyze the user's situation and return structured benefit matches.
   * Uses Gemini when a real API key is present; otherwise (or on failure) uses local matching.
   *
   * @param {object} userData - Validated form data from the eligibility form.
   * @returns {Promise<{ summary: string, benefits: object[], source: string }>}
   */
  async function analyzeUserSituation(userData) {
    if (!userData || typeof userData !== "object") {
      throw new Error("analyzeUserSituation requires a userData object.");
    }

    /* Live AI path */
    if (hasValidApiKey()) {
      try {
        return await analyzeWithGemini(userData);
      } catch (error) {
        console.warn("Benefit Navigator: Gemini failed, using local matcher.", error);
        if (!CONFIG.USE_DEMO_WHEN_NO_KEY) {
          throw error;
        }
        const local = analyzeLocally(userData);
        local.source = "local-fallback";
        local.summary = `${local.summary} (Shown from the built-in matcher because the live AI request failed.)`;
        return local;
      }
    }

    /* Demo path — no API key configured */
    if (CONFIG.USE_DEMO_WHEN_NO_KEY) {
      /* Small delay so the loading UI feels intentional during demos */
      await new Promise((resolve) => setTimeout(resolve, 1400));
      return analyzeLocally(userData);
    }

    throw new Error(
      "No Gemini API key configured. Set GEMINI_API_KEY in js/config.js."
    );
  }

  global.analyzeUserSituation = analyzeUserSituation;
  global.BenefitNavigatorAI = {
    analyzeUserSituation,
    analyzeLocally
  };
})(window);
