# First-Search Discovery Playbook & Resume Import Paths

Reference material for `jobright-onboarding`. Load when composing a first-time career-assistant search proposal or importing a resume across different MCP host environments.

## 1. First-Time & Broad-Request Career-Assistant Search Proposal (No Criteria Yet)

When a signed-in user asks for general setup, getting started, or broad job recommendations without specifying explicit criteria (e.g., *"find 10 suitable jobs for my background"*) and `search_jobs(mode="auto")` returns `NO_SAVED_FILTER` (for example, right after OAuth sign-in/registration before onboarding is completed):

1. **Synthesize a concrete starting direction silently** from conversation context, host memory, and project/workspace clues:
   - **Job Function & focus**: primary Job Function (`job_functions`, e.g., `["Backend Engineer"]`, `["Machine Learning Engineer"]`, `["Product Manager"]`, `["Data Scientist"]`, `["Frontend Software Engineer"]` — `search_jobs` supports **1 Job Function per call**, so pick the single best-fit starting Job Function or run separate `search_jobs` calls per distinct Job Function if confirmed; never stuff extra Job Functions into `job_titles` and never express role direction by filling a list of `skills`), optional niche title pair (`job_titles`), and specialty focus (`role_summary` only when a specific sub-specialty is clear). Keep job-requirement `skills` empty by default.
   - **Seniority**: inferred career stage (`experience_levels`: `intern_new_grad`, `entry_level`, `mid_level`, `senior`, `lead_staff`, or `director_executive`).
   - **Location & work model**: `country` (default `US`), specific `locations` when known, and `preferred_work_models` / `work_models` (prefer soft ranking via `preferred_work_models` unless strict remote/onsite is clear).
   - **Job type & high-confidence constraints**: `job_types` (e.g., `full_time`, `internship`, or `intern_new_grad` + `full_time` for New Grad roles) and clearly stated constraints (such as visa sponsorship).
   - Leave uncertain dimensions broad (e.g., US nationwide / remote-friendly) rather than inventing facts.

2. **Deliver a warm, perceptive response (never robotic)**:
   - Briefly introduce what the Jobright plugin can do (1–2 sentences): discovering high-fit roles, unlocking personalized Match Scores once a resume is shared, and autofilling applications in the user's browser (with the user's choice of manual review before submitting or authorized auto-submit).
   - Reflect understanding naturally **without awkward "memory" phrasing** (avoid *"According to my host memory..."*, *"I checked your chat history..."*, or *"My memory shows..."*). Bridge naturally (e.g., *"From the kind of work you've been focusing on..."*).
   - Present 3–4 scannable bullets in plain career language (never expose raw MCP parameter names), covering Function & Target Roles, Seniority, and Location & Work Style.
   - End with a low-friction confirmation to run the search as-is or tweak any dimension.

3. **Tone reference** *(adapt to the user's language and context — never copy verbatim)*:

> *"Welcome to **Job Search by Jobright**! I can act as your job-search copilot—helping uncover high-fit roles, unlock personalized Match Scores against your resume, and autofill application forms in your browser using whichever submission mode you prefer.*
>
> *From the work you've been focusing on around distributed backend systems and AI tooling, here is a starting direction that looks like a strong fit:*
> - ***Function & Target Roles:** Backend / AI Infrastructure Engineering (e.g., Senior Backend Engineer, AI Platform Engineer)*
> - ***Seniority:** Senior / Staff*
> - ***Location & Work Style:** San Francisco Bay Area or Remote (US)*
>
> *Want to run a first search with this direction, or adjust the level, location, or focus area?"*

4. **Strict boundary**: Use context clues only to propose this trial search. Never write unconfirmed facts into `initialize_profile` or `update_profile` without explicit confirmation.

5. **Zero-context cold start**: When no context clues exist, briefly introduce what Job Search by Jobright can do and ask one lightweight question about target function/roles, seniority, and preferred location/work model (or invite sharing a resume anytime). Do not ask for full name, visa status, or multi-field profile details upfront.

## 2. Multi-Host Resume Import Paths (`initialize_profile`)

**Wait-time heads-up (mandatory before uploading/parsing any PDF resume)**: Whenever the user provides a PDF resume and you are about to upload and parse it (via hosted `resume_file`, `request_upload_url=true` + `upload-resume.mjs`, or local `file_path`), **send one brief heads-up message first** so the user knows parsing takes time—suggested English phrasing *(adapt to the user's language)*: `I’m reviewing your resume. This can take up to 2 minutes.`

Choose the path matching the active MCP host (**always prefer uploading the user's original `.pdf` file whenever one is available**, so Jobright's resume parser builds the profile and stores the original PDF directly for Resume List and Autofill):

1. **Hosted PDF upload via `resume_file` (ChatGPT / hosts supporting file upload params)**:
   - Pass the host-provided object `{ download_url, file_id, mime_type?, file_name? }` directly in `resume_file`.
   - Never pass sandbox or local filesystem paths (`/mnt/data/...`, `/Users/...`) into `resume_file`, and never pass `file_path` to a remote MCP server that cannot read local disks.
2. **Local PDF on a remote MCP host with local shell/script access (e.g., Codex Desktop/CLI, Claude Code, Antigravity)**:
   - **Preferred path (original PDF direct upload)**:
     1. Send the wait-time heads-up (`I’m reviewing your resume. This can take up to 2 minutes.`, adapted to the user's language) before waiting on upload/parsing, then call `initialize_profile(request_upload_url=true, file_name="<basename>.pdf")` (plus `set_as_primary=true` / `complete_onboarding` as appropriate) to obtain a short-lived one-time HTTPS `uploadUrl`.
     2. Immediately upload the user's original local PDF using the bundled script (resolve `<plugin_root>` to `${CLAUDE_PLUGIN_ROOT}` on Claude Code, or this skill's parent plugin root directory on Codex / other local hosts), **configuring a command wait timeout of at least 90–120 seconds** (e.g., `yield_time_ms` >= 90000–120000 on Codex) because uploading and server-side PDF resume parsing can take ~90 seconds (up to ~2 minutes on slower connections):
        `node <plugin_root>/skills/jobright-onboarding/scripts/upload-resume.mjs --url "<uploadUrl>" --file "<local_pdf_path>"`
        (or `curl -fsS --max-time 120 -X POST -F "file=@<local_pdf_path>" -F "file_name=<basename>.pdf" "<uploadUrl>"`).
        If the host's first wait poll returns before the command exits, keep waiting for the running process or call `get_profile(intent="onboarding")` to confirm whether `primaryResume.parseStatus` is already `"parsed"` before treating it as a failure.
     3. The upload response returns the initialized profile, original PDF resume reference, `missingFields`, and `autofillConfirmation` directly—do **not** fall back to `resume_data` or ask the user to re-upload the PDF on the website.
   - **Fallback only when local upload is unavailable or blocked** (e.g., no shell execution or restricted network):
     - Extract **all** verified resume content completely into `resume_data`—never summarize down to a single entry or omit sections—and call `initialize_profile(resume_data=...)`.
     - Include every available top-level field (`full_name`, `email`, `phone`, `location`, `summary`, `skills`, `linkedin_url`, `github_url`, `portfolio_url`, `certifications`, `awards`, `languages`, and stated preferences) and full arrays using exact field names:
       - `work_experience[*]`: `{ company, title, location?, start_date?, end_date?, current?, highlights? }` (extract **every** role and all bullet points in `highlights`)
       - `education[*]`: `{ school, degree?, field_of_study?, start_date?, end_date?, graduation_year?, gpa? }` (extract **every** degree/institution)
       - `projects[*]`: `{ name, role?, url?, start_date?, end_date?, highlights? }`
     - Note that Jobright still generates a usable resume PDF on the platform; only mention `https://jobright.ai/jobs/resume` if the user explicitly wants their own custom-formatted original PDF stored instead.
3. **Direct local `file_path` (when connected to a local MCP server on the same machine)**:
   - Pass the absolute local `.pdf` path in `file_path`.
4. **Pasted resume text / structured details (no PDF file provided)**:
   - Organize **all** confirmed details completely into `resume_data` using the exact field names above (`full_name`, `email`, `phone`, `location`, `summary`, `skills`, profile links, full `work_experience`, full `education`, `projects`, `certifications`, `awards`, `languages`, and stated preferences) and call `initialize_profile`. Jobright's backend persists both the profile and a generated PDF resume automatically.
