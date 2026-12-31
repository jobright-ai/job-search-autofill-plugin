# Pre-Search Web Company Discovery Reference

Consult this reference when a job-search request depends on an **external company set** that cannot be expressed natively through Jobright's structured database filters (such as VC/accelerator portfolios, niche technical verticals, recent funding rounds, or curated industry rankings).

---

## When to Use This Reference

### Positive Triggers (Run Pre-Search Company Discovery First)
- **Investor / accelerator portfolios**: *"Find PM jobs at startups funded by a16z this year"*, *"YC W25 companies hiring SWE"*, *"Sequoia AI portfolio roles"*.
- **Niche technical verticals or product shapes**: *"Find jobs at Voice ASR startups"*, *"AI coding agent startups"*, *"browser-use automation startups"*, *"inference kernel startups"* (Jobright's 89 parent industry tags are broad categories like `"Artificial Intelligence (AI)"` and do not isolate narrow technical verticals; generic PM/Backend postings at those companies often omit niche keywords).
- **Recent funding, awards, or rankings**: *"Companies that raised Series A/B in the last 6 months"*, *"Forbes AI 50 companies hiring remote MLE"*, *"newly minted 2026 unicorns"*.
- **Founder / ecosystem cohorts**: *"Startups founded by ex-Stripe / ex-OpenAI alumni"*.
- **Negative employer exclusions**: *"Avoid companies with recent layoffs"*, *"exclude companies with hiring freezes or strict RTO mandates"*.

### Negative Triggers (Stay on DB-Native `search_jobs` — Do NOT Web Search)
- **Named employers already given**: *"Open roles at Anthropic, Stripe, and Cursor"* -> pass `companies` directly.
- **Sector examples rather than a fixed cohort**: *"Fintech companies like Stripe or Plaid"* -> use `industries: ["FinTech", "Payments"]`.
- **Broad parent sectors or funding stages**: *"AI startups in Series A"* -> use `industries: ["Artificial Intelligence (AI)"]` + `company_stages: ["early_stage"]`.
- **Role sub-specialties rather than company cohorts**: *"ML roles working on LLM post-training"* -> use `job_functions: ["Machine Learning Engineer"]` + `role_summary: "LLM post-training and RLHF"`.

---

## 1. Host Web Search Capability & Offline Fallback

- Use whichever web search / browsing capability the current host provides (for example, built-in web search or fetch tools). Do not assume a single host-specific tool name.
- **Offline or restricted-network fallback (CRITICAL)**:
  - If the host has no web search tool, or web requests are blocked/fail: **NEVER fabricate or guess time-bound lists** (such as *"startups funded this year"* or *"latest YC batch"*) from stale model memory.
  - State clearly that real-time web lookup is unavailable in this environment, and offer two immediate options:
    1. Invite the user to paste or name the target companies so `search_jobs` can query them directly via `companies`.
    2. Offer to run an immediate DB-native fallback search using `industries`, `company_stages`, `job_functions`, and `role_summary`.

---

## 2. Discover, Verify, Deduplicate & Normalize Target Companies

1. **Run 1–3 high-signal searches**:
   - Prefer authoritative primary sources: official VC/accelerator portfolio directories, official funding announcements, reputable tech press (e.g., TechCrunch, VentureBeat), or official published rankings.
   - **Time-window verification**: Whenever the request includes a time bound (e.g., *"this year"*, *"last 6 months"*, *"2026"*), include the explicit year/timeframe in the search query and verify each announcement/investment date before keeping a company. If the timeframe is vague (*"recently"*), default to the past 6–12 months and state that window in your summary.
2. **Clean & normalize company names**:
   - Use clean official English brand names without legal suffixes (`Inc.`, `LLC`, `Ltd.`, `Corp.`, `PBC`) or parenthetical notes (e.g., `"Cursor"`, `"Deepgram"`, `"AssemblyAI"`, `"Cartesia"`).
   - Deduplicate case-insensitively and remove defunct, acquired/shut-down, or non-relevant entities.
   - When geographic scope is restricted (e.g., US-only or one of Jobright's 6 supported countries: `US`, `CA`, `GB`, `AU`, `IE`, `NZ`), deprioritize companies with no presence in the requested country so limited slots go to viable employers.
3. **Control list size cleanly**:
   - **Hard cap**: `search_jobs` accepts at most **100** companies per call.
   - **Recommended sweet spot**: Target **15–50** high-confidence, actively hiring companies sorted by recency and relevance.
   - If discovery yields more than **100** companies (or more than **50** for a focused view), prioritize the top tier up to 100, note the total discovered count and selection criteria, and offer to search the next batch on a follow-up turn if requested.

---

## 3. Execute `search_jobs` Without Filter Pollution

- **Never mutate saved presets**: Do **NOT** call `update_job_filters` to store a one-off discovered company list (unless the user explicitly asks to save that company list as a persistent Job Filter).
- **Standalone ad-hoc call (default)**:
  - Pass `search_jobs(mode="auto", filters={ companies: [...], ... }, limit=100)` (for signed-in unonboarded preview accounts with `onboardingCompleted: false`, the server automatically caps at **20** per call and **50** total).
  - Setting `limit: 100` (signed-in) prevents a few larger startups with many openings from crowding out smaller startups with 1–2 matching roles.
  - **Mutual exclusion**: Whenever `companies` is set, **omit `industries` and `excluded_industries`** so category tags do not silently drop valid companies from the discovered list.
  - Usually omit `company_stages` when querying a curated startup list unless the user explicitly asks to narrow a broad discovered list by stage (e.g., *"only Series A from that list"*).
- **Combining with a user's saved preset (only when explicitly requested)**:
  - If the user asks to filter those discovered companies through their saved Jobright filter (e.g., *"check which of those match my saved filter"*), call `search_jobs(use_primary_filter=true, overrides={ companies: [...] }, limit=100)` (or `filter_id` + `overrides`) so overrides apply in memory only without modifying the saved preset.
- **Role mapping discipline**:
  - **Single role requested** (e.g., *"PM roles"*): set `job_functions: ["Product Manager"]` in 1 `search_jobs` call.
  - **No role specified** (e.g., *"open roles at Voice ASR startups"*): omit `job_functions`, `job_titles`, and `query` so `search_jobs` retrieves all open functions at those companies.
  - **Multiple distinct roles explicitly requested**: issue separate `search_jobs` calls (1 Job Function per call; keep to 2–3 core functions to avoid flooding chat with widgets).
- **Strict post-search stop rule**:
  - Once `search_jobs` returns results, **stop searching**—do **NOT** run additional web searches to scrape external job boards/ATS pages or append external job listings outside `search_jobs` results.

---

## 4. Report Company Coverage & Zero-Result Fallbacks

Treat the interactive **Job Picker widget** as the sole display for individual job postings—**NEVER** recap, list, or render a Markdown table of job rows. Instead, pair the widget with a concise **3–6 line Company Coverage Summary** grounded in `companyCoverage` (`requestedCount`, `resolvedCount`, `matchedCompanies`, `zeroMatchCompanies`, `unresolvedCompanies`) and `unsupportedConstraints`:

1. **Discovery scope & matched openings**: State how many companies were identified (plus the timeframe/source) and how many have matching open roles displayed in the Job Picker widget. Note if `returnedCount === limit` so the user knows additional roles may be loaded or narrowed.
2. **Directory-matched companies with 0 matching openings (`zeroMatchCompanies`)**: List companies that exist in Jobright's directory but currently show 0 roles matching the requested role/location filters, and offer concrete next steps (e.g., dropping role/location constraints to inspect all openings at those companies, or checking their careers pages).
3. **Unresolved companies (`unresolvedCompanies` / `unsupportedConstraints`)**: List early-stage or stealth startups not yet matched in Jobright's company directory. If an official website or careers homepage URL was already observed during pre-search discovery, you may include that homepage link so the user can check directly—without scraping or listing external job postings.

---

## 5. Negative Employer Exclusion Discovery (e.g., Avoid Recent Layoffs)

When a user asks to avoid employers with dynamic real-world events that have no direct database flag (such as **recent layoffs**, **hiring freezes**, or **strict return-to-office mandates**):

1. **Check web search availability first**: If web search is unavailable or blocked, **never** invent a recent layoff list from stale model memory. Explain clearly that real-time lookup is unavailable, ask the user for any specific companies to exclude, or proceed with the normal search and note the caveat.
2. **Run 1–2 high-signal searches**:
   - Default time window when unspecified: **past 6–12 months** (state that window clearly in the final note).
   - Prefer reputable news sources and official WARN/layoff trackers; focus on **15–50** major, actively hiring employers relevant to the user's industry/country (hard cap **100**).
   - Strip legal suffixes (`Inc.`, `LLC`, `Ltd.`, `Corp.`) and deduplicate case-insensitively.
3. **Call `search_jobs` once with `excluded_companies` & `limit: 20–30`**:
   - Pass the clean list in `filters.excluded_companies` (never mutate saved presets with `update_job_filters`).
   - Keep `limit` at **`20–30`** (do **not** pass `limit: 100` just to cherry-pick 5 example roles).
   - Note that the server applies both directory ID matching (including multiple exact entities) and normalized company-name fallback filtering.
4. **Use State 2 reply (do NOT cherry-pick 5 example roles)**:
   - Because the widget already reflects the excluded employer list, **do NOT** hand-pick 5 example roles to list in chat.
   - Instead, write **2–3 concise sentences** stating the timeframe, roughly how many employers were excluded (naming a few representative ones), and reminding the user that smaller or unannounced workforce changes should be checked before applying.
