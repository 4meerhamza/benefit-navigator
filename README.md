# Benefit Navigator

A complete, production-ready website that helps students, unemployed people, parents, and low-income households discover government schemes, scholarships, grants, and financial aid they may qualify for.

**Flow:** Landing → Eligibility form → AI analysis → Results (save / download)

---

## Features

- Clean, trustworthy, mobile-first UI
- Multi-step eligibility form with validation
- AI benefit matching via **Google Gemini** (`analyzeUserSituation`)
- Built-in **demo matcher** so the site works without an API key
- Filter / sort results, save to LocalStorage, download as `.txt`
- How It Works + About sections with a clear disclaimer
- Modular, heavily commented JavaScript for easy review

---

## Project structure

```
project 1/
├── index.html          # All pages/views in one app shell
├── css/
│   └── styles.css      # Design system + responsive layout
├── js/
│   ├── config.js       # API key placeholder + app settings
│   ├── storage.js      # LocalStorage save / load
│   ├── ai.js           # analyzeUserSituation (Gemini + demo)
│   ├── form.js         # Multi-step form + validation
│   ├── results.js      # Cards, filter/sort, save, download
│   └── app.js          # Router, loading, orchestration
└── README.md
```

---

## Quick start (no build tools)

1. Open the project folder.
2. Serve the files with any static server, **or** open `index.html` directly in a modern browser.

### Option A — Open the file

Double-click `index.html` (or drag it into Chrome / Edge / Firefox).

> Note: Some browsers restrict `fetch` from `file://`. The **demo matcher still works**. For live Gemini calls, use Option B.

### Option B — Local static server (recommended)

**Python:**

```bash
cd "c:\cursor Apps\project 1"
python -m http.server 8080
```

Then visit: [http://localhost:8080](http://localhost:8080)

**Node (if installed):**

```bash
npx serve .
```

---

## Gemini API setup

1. Create a free API key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Open `js/config.js`.
3. Replace the placeholder:

```js
GEMINI_API_KEY: "YOUR_GEMINI_API_KEY_HERE",
```

with:

```js
GEMINI_API_KEY: "AIzaSy............................",
```

4. Reload the site and submit the form again.

### Behavior

| API key status | What happens |
|----------------|--------------|
| Placeholder / empty | Local demo catalog matcher (fully functional) |
| Valid key | Live Gemini analysis returning structured JSON |
| Valid key but request fails | Automatic fallback to local matcher + toast notice |

---

## Using the site

1. Click **Check My Eligibility**.
2. Complete the 2-step form (profile + country → household/needs).
3. Wait for the loading state while matches are prepared.
4. Review benefit cards: description, why you qualify, criteria, next steps, official links.
5. Filter by category, sort by match/name/category.
6. **Save results** (LocalStorage) or **Download** a text summary.
7. Revisit `#results` later to restore the last saved search.

---

## Key function: `analyzeUserSituation(userData)`

Defined in `js/ai.js` and available globally:

```js
const result = await analyzeUserSituation({
  age: 22,
  status: "Student",
  education: "Some college",
  location: "United States",
  income: 1200,
  familySize: 3,
  needs: ["Education", "Food"]
});
```

Returns:

```js
{
  summary: "…",
  benefits: [
    {
      name: "…",
      category: "Education",
      description: "…",
      whyYouQualify: "…",
      matchedCriteria: ["…"],
      nextSteps: ["…"],
      officialLink: "https://…",
      matchScore: 86
    }
  ],
  source: "gemini" | "local-demo" | "local-fallback"
}
```

---

## Important disclaimer

Benefit Navigator is an **informational guide**. Final eligibility is always decided by the issuing agency. Users should verify details on official government or institutional websites before applying.

---

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari). No build step or framework required.
