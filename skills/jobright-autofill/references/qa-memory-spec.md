# Custom Application Q&A Self-Improvement Memory Specification

This local memory mechanism runs **100% inside the Agent Skill layer** (no new MCP Server tools or server-side features). It prevents repeatedly asking the user for the same custom ATS form answers while strictly enforcing expiration (TTL), scope isolation, and secret exclusion.

## Storage Location & Permissions

- Default file path: `~/.jobright/qa-memory.json` (permissions `0600`, parent directory `0700`; override via `JOBRIGHT_QA_MEMORY_PATH` for testing).
- Human-readable JSON format so the user can inspect, edit, or delete entries at any time.

## Compact TTL Tiers (Short & Mid-Term Job Search Horizon)

Stable core facts (name, email, work history, education) already belong in the Jobright Profile. This local Q&A memory only caches **custom form answers** for active job-search cycles, with compact expiration windows (hard maximum: **90 days**):

| Tier | Category (`category`) | Typical Examples | Default Scope (`scope`) | TTL (`ttlDays`) | Reuse Behavior |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **L0** | `company_specific` | "Why do you want to join Benchling?", referrer name, role motivation | `company_specific` | **14 days** | **Never reuse across companies**; same-company reuse only while fresh |
| **L1** | `volatile` | Earliest start date, notice period, current interview status | `global` | **14 days** | Reuse directly while fresh; ask for 1-tap confirmation once expired |
| **L2** | `preference` / `compensation` / `open_ended` | Expected salary, relocation/travel preference, "What AI tools do you use?" | `country_currency` (for salary) or `global` | **30 days** | Reuse directly while fresh and context matches; confirm once expired or country/currency differs |
| **L3** | `background` / `eeo` | Work authorization follow-ups, 18+ confirmation, voluntary EEO preferences (only if user consents) | `country_specific` or `global` | **60 days** | Reuse directly while fresh; ask for quick confirmation once expired |
| **L4** | `never_store` | Email/SMS OTP codes, CAPTCHA, passwords, SSN, passport/ID, bank details | `never_store` | **0 (blocked)** | **Strictly forbidden from storage** |

## Expiration, Self-Improvement & Pruning Rules

1. **Fresh Hit (`now <= expiresAt` & matching scope/context)**:
   - Fill directly via `answer_autofill_questions` without asking the user again.
   - Update `lastUsedAt` and increment `useCount`.
2. **Expired Hit (`now > expiresAt`)**:
   - **Never silently autofill an expired answer.**
   - Present the previous answer and its recorded date for quick confirmation (e.g., *"You answered `2 weeks notice` on Dec 1 (expired). Still the same, or would you like to update it?"*).
   - On confirmation, renew `updatedAt` and `expiresAt`; on change, overwrite `answer` and reset timestamps.
3. **Scope Mismatch**:
   - `company_specific` entries only match when normalized `company` matches identically.
   - `country_currency` entries only match when both `country` and `currency` match (never apply US/USD salary to UK/GBP roles).
   - `country_specific` entries only match when `country` matches.
4. **Write-After-Verify**:
   - Record or update memory **only after** `answer_autofill_questions` confirms the answer was written and verified (or when the user explicitly corrects a stored preference in chat).
5. **Automatic Pruning**:
   - On every write, automatically prune entries expired for more than **30 days** (`now > expiresAt + 30d`) to keep memory lean and current.

## Helper CLI Script

Use `${CLAUDE_PLUGIN_ROOT}/skills/jobright-autofill/scripts/qa-memory.mjs` (or `<plugin_root>/skills/jobright-autofill/scripts/qa-memory.mjs`) for deterministic lookup, TTL calculation, sensitive-field rejection, atomic writes, and pruning:

```bash
# Lookup before asking the user
node <plugin_root>/skills/jobright-autofill/scripts/qa-memory.mjs lookup \
  --question "What is your expected annual salary?" --country US --currency USD

# Record or renew after answer_autofill_questions succeeds
node <plugin_root>/skills/jobright-autofill/scripts/qa-memory.mjs record \
  --question "What is your expected annual salary?" \
  --answer "220000" --category compensation --country US --currency USD

# List or forget entries when requested by the user
node <plugin_root>/skills/jobright-autofill/scripts/qa-memory.mjs list
node <plugin_root>/skills/jobright-autofill/scripts/qa-memory.mjs forget --id <entry-id>
```
