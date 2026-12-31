# Canonical Filter Formatting Reference

Consult these canonical values when translating natural-language requests into `search_jobs` or `update_job_filters`.

---

## 1. Canonical Job Functions (`job_functions`) & Title Pairs (`job_titles`)

Use `job_functions` for matching canonical roles. For a specific title without a matching function, use `job_titles` alone for the role. Do not infer a neighboring function.
- **`search_jobs` single-function rule**: Jobright search supports **ONLY 1 Job Function per `search_jobs` call** (e.g., `job_functions: ["Backend Engineer"]` or `job_function: "Backend Engineer"`). If the user asks to search multiple distinct Job Functions, issue **separate `search_jobs` calls (1 Job Function per call)**—**never** pass multiple Job Functions in one `search_jobs` call and **never** stuff extra Job Functions into `job_titles`. *(Saved presets via `update_job_filters` may still store multiple long-term `job_functions`.)*

### Software, AI, Data & Infrastructure
> **Note on generic `"Software Engineer"` / `"SWE"`**: Jobright's official L3 taxonomy does **not** include a generic `"Software Engineer"` node. Pick the single closest canonical L3 `job_function` below that best matches the user's context, domain, or background (e.g., `"Full Stack Engineer"` or `"Backend Engineer"` for general/startup SWE, `"AI Engineer"` / `"Machine Learning Engineer"` for AI SWE, `"Frontend Software Engineer"` for web/UI SWE) rather than inventing `"Software Engineer"` or falling back to `job_titles: ["Software Engineer"]`.
- **Backend & General Software**: `"Backend Engineer"`, `"Full Stack Engineer"`, `"Python Engineer"`, `"Java Engineer"`, `"Golang Engineer"`, `"C/C++ Engineer"`, `".Net Engineer"`, `"Blockchain Engineer"`, `"Salesforce Developer"`
- **Frontend, Mobile & Game**: `"Frontend Software Engineer"`, `"React Developer"`, `"UI/UX Developer"`, `"iOS/Swift Developer"`, `"Android Developer"`, `"Flutter Developer"`, `"Game Developer"`, `"Unity Developer"`, `"Unreal Engine Developer"`, `"AR/VR Developer"`
- **Machine Learning & AI**: `"Machine Learning Engineer"`, `"AI Engineer"`, `"LLM Engineer"`, `"Machine Learning/AI Researcher"`, `"Machine Learning, Deep Learning"`, `"Machine Learning, Model Training and Inference"`, `"Machine Learning, Computer Vision"`, `"Machine Learning, Operations (ML Ops)"`, `"Machine Learning, Infrastructure"`, `"Machine Learning, Search System"`, `"Machine Learning, Ads"`
- **Data & Analytics**: `"Data Scientist"`, `"Data Engineer"`, `"Data Analyst"`, `"Business/BI Analyst"`, `"ETL Developer"`, `"Data Warehouse Engineer"`, `"Power BI Developer"`
- **DevOps, SRE, Cloud & Security**: `"Site Reliability Engineer (SRE)"`, `"DevOps"`, `"Systems Engineer"`, `"Cyber Security Engineer"`, `"Cyber Security Analyst"`, `"Cloud Security Engineer"`, `"Network Security Engineer"`, `"Network Engineer"`, `"SoC Analyst"`
- **QA, Technical Sales & Solutions**: `"Software Testing/Quality Assurance Engineer"`, `"Automation Test Engineer"`, `"QA Manager"`, `"Solutions Architect"`, `"Sales Engineer"`, `"Developer Relations"`, `"Technical Account Manager"`, `"Technical Writing"`
- **Engineering Leadership & Program Management**: `"Engineering Manager"`, `"Software Architect"`, `"Engineering Director/VP"`, `"CTO"`, `"Technical Project Manager"`, `"Project/Program Manager"`, `"Scrum Master"`

### Hardware, Robotics, Manufacturing & Energy Engineering
- **Electronics, Silicon & Embedded**: `"Embedded Software Engineer"`, `"Hardware Engineer"`, `"Electronics Engineer"`, `"ASIC Engineer"`, `"FPGA Engineer"`, `"PCB Engineer"`, `"RF (Radio Frequency) Engineer"`, `"Systems Integration Engineer"`
- **Robotics, Electrical & Automotive**: `"Robotics Engineer"`, `"Autonomous Driving System Engineer"`, `"Automotive Engineer"`, `"Electrical Engineer"`, `"Automation Engineer"`, `"Controls Engineer"`, `"Electromechanical Engineer"`, `"Powertrain Engineer"`
- **Mechanical, Industrial & Energy**: `"Mechanical Engineer"`, `"Manufacturing Engineer"`, `"Process Engineer"`, `"Industrial Engineer"`, `"Mechatronics Engineer"`, `"Renewable Energy Engineer"`, `"Energy Engineer"`, `"Power Systems Engineer"`, `"Environmental Engineer"`, `"Civil Engineer"`, `"Structural Engineer"`

### Product, Design, Business, Finance & Operations
- **Product Management**: `"Product Manager"`, `"AI Product Manager"`, `"Technical Product Manager"`, `"Product Manager, B2B/SaaS"`, `"Product Manager, Consumer Software"`, `"Product Analyst"`
- **Design & User Research**: `"UX Designer"`, `"UI Designer"`, `"UX Researcher"`, `"Graphic Designer"`, `"Industrial Designer"`, `"Motion Designer"`, `"3D Designer"`, `"Creative/Art Director"`
- **Marketing & Growth**: `"Product Marketing"`, `"Growth Marketing"`, `"Performance Marketing"`, `"Content Marketing/Strategy"`, `"Brand Manager"`, `"Social Media Management"`, `"SEO"`, `"Public Relations"`, `"Community Manager"`
- **Sales, BD & Customer Success**: `"Enterprise Sales"`, `"Account Executive, SMB"`, `"Sales Development Representative"`, `"Inside Sales Representative"`, `"Sales Manager"`, `"Sales Operations Specialist"`, `"Business Development"`, `"Partnership"`, `"Customer Success"`, `"Customer Support"`
- **Finance, Quant & Accounting**: `"Financial Analyst"`, `"Quantitative Analyst/Researcher"`, `"Risk Analyst"`, `"Equity Analyst"`, `"Investment Banker"`, `"Investment Analyst/Associate"`, `"Portfolio Manager"`, `"Corporate Finance Analyst"`, `"Accountant"`, `"Auditor"`, `"Controller"`, `"Tax Specialist"`
- **Consulting, Supply Chain, HR & Legal**: `"Business Analyst"`, `"Business Strategy Consultant"`, `"Operations Consultant"`, `"IT Consultant"`, `"Operations Manager/Director"`, `"Supply Chain Manager"`, `"Logistics Manager"`, `"Procurement Manager"`, `"Recruiter/Sourcer"`, `"HR Business Partner"`, `"Human Resource Specialist"`, `"Chief of Staff"`, `"Executive Assistant"`, `"Corporate Counsel"`, `"Paralegal"`

### Specific titles and acronyms

When a specific title has no exact canonical Job Function, use `job_titles` and omit both `job_functions` and `job_function`. Preserve the requested role without adding a broader or related function.

Include the full title and its common acronym when both clearly refer to the same role.

- `["Forward Deployed Engineer", "FDE"]`
- `["Technical Program Manager", "TPM"]`
- `["Business Intelligence Analyst", "BI Analyst"]`

---

## 2. Mapping User Sector Phrases to the 89 Simplified Parent Industries (`industries` & `excluded_industries`)

Always pass **exact parent category names** from the 89-item candidate list in `SKILL.md` Section 4:

| User Mention / Sub-Sector | Select From the 89 Parent `industries` (Include) | Select From `excluded_industries` / Dedicated Flag (Exclude) |
| --- | --- | --- |
| AI / GenAI / LLM / Machine Learning / Computer Vision / NLP | `["Artificial Intelligence (AI)"]` | `["Artificial Intelligence (AI)"]` |
| FinTech / Digital Banking / Payment Tech | `["FinTech", "Payments"]` (or `["FinTech"]`) | `["FinTech"]` or `["Payments"]` |
| Traditional Finance / Quant / Hedge Funds / Asset Mgmt | `["Finance", "Banking", "Venture Capital"]` | `["Finance"]` or `["Banking"]` |
| Venture Capital / Private Equity | `["Venture Capital", "Finance"]` | `["Venture Capital"]` |
| Insurance / InsurTech | `["Property & Casualty Insurance", "Health Insurance"]` | `["Property & Casualty Insurance"]` or `["Health Insurance"]` |
| Cloud / DevOps / Cloud Infra | `["Cloud Computing", "SaaS"]` | `["Cloud Computing"]` |
| B2B SaaS / Enterprise Apps / ERP / CRM | `["SaaS", "Enterprise Software"]` | `["SaaS"]` or `["Enterprise Software"]` |
| Cybersecurity / InfoSec / Cloud Security | `["Cyber Security"]` | `["Cyber Security"]` |
| Data Platforms / Analytics / Business Intelligence | `["Big Data"]` | `["Big Data"]` |
| Healthcare / Digital Health / Telehealth / EHR | `["Healthcare", "Hospital"]` | `["Healthcare"]` or `["Hospital"]` |
| MedTech / Medical Devices | `["Medical Device", "Healthcare"]` | `["Medical Device"]` |
| Biotech / Genomics / Life Sciences | `["Biotechnology", "Life Science"]` | `["Biotechnology"]` or `["Life Science"]` (keep distinct from Pharma) |
| Pharma / Drug Discovery / Clinical Trials | `["Pharmaceutical", "Biotechnology"]` | `["Pharmaceutical"]` |
| E-Commerce / Online Marketplace / D2C Retail | `["E-Commerce", "Marketplace", "Retail"]` | `["E-Commerce"]` or `["Retail"]` |
| Semiconductors / Chips / GPU / EDA / Hardware | `["Semiconductor", "Hardware", "Electronics"]` | `["Semiconductor"]` or `["Hardware"]` |
| Embedded Systems / IoT | `["Embedded Software", "Internet of Things"]` | `["Embedded Software"]` or `["Internet of Things"]` |
| Autonomous Driving / Self-Driving / Robotaxi | `["Transportation", "Automotive", "Robotics"]` | `["Automotive"]` or `["Transportation"]` |
| Robotics / Humanoid / Drones / UAV | `["Robotics", "Drones"]` | `["Robotics"]` or `["Drones"]` |
| Electric Vehicles (EV) / Battery / Charging | `["Electric Vehicle", "Automotive"]` | `["Electric Vehicle"]` |
| CleanTech / Clean Energy / Solar / ClimateTech | `["Renewable Energy", "Sustainability", "Energy"]` | `["Renewable Energy"]` or `["Energy"]` |
| Gaming / Video Games / Esports | `["Gaming"]` | `["Gaming"]` *(never use `"Gaming"` to exclude Gambling/Casino)* |
| Crypto / Web3 / Blockchain / DeFi | `["Crypto & Web3"]` | `["Crypto & Web3"]` |
| EdTech / Online Learning / Higher Ed | `["Education"]` | `["Education"]` |
| Real Estate / PropTech | `["Real Estate"]` | `["Real Estate"]` |
| AdTech / MarTech / Digital Advertising | `["AdTech", "Advertising", "Marketing"]` | `["AdTech"]` or `["Advertising"]` |
| Streaming / Creator Economy / Media / Social | `["Media and Entertainment", "Digital Media", "Video", "Social Media"]` | `["Social Media"]` or `["Media and Entertainment"]` |
| Supply Chain / Freight / Warehousing / Logistics | `["Logistics"]` | `["Logistics"]` |
| Aerospace / SpaceTech / Defense Tech | `["Aerospace", "National Defense"]` | `["Aerospace"]` or `["National Defense"]` |
| Management Consulting / IT Consulting | `["Consulting", "Professional Services"]` | `["Consulting"]` |
| Staffing / Recruiting Agencies / Headhunters | `["Human Resources"]` *(only when seeking HR/Recruiting employers)* | **`exclude_staffing_agency: true`** *(do NOT exclude `"Human Resources"`)* |
| Telecom / Wireless / 5G | `["Telecom & Communications"]` | `["Telecom & Communications"]` |

---

## 3. Geographic Formatting (`country` & `locations`)

Jobright supports **6 countries** (`US`, `CA`, `GB`, `AU`, `IE`, `NZ`) and **exactly one country per `search_jobs` call**. Always emit canonical forms with explicit state/province/region/county suffixes so cities and whole administrative units never collide:

| Country | `country` Code | Canonical City Format & Examples (`locations`) | Whole State / Province / Region / County Format & Examples (`locations`) |
| --- | --- | --- | --- |
| United States | `US` | `"City, ST"` — `"San Francisco, CA"`, `"San Jose, CA"`, `"New York, NY"`, `"Seattle, WA"`, `"Austin, TX"`, `"Boston, MA"`, `"Chicago, IL"`, `"Los Angeles, CA"`, `"Washington, DC"` | `"<StateName> state"` — `"California state"`, `"Texas state"`, `"New York state"`, `"Washington state"`, `"Massachusetts state"` |
| Canada | `CA` | `"City, PR"` — `"Toronto, ON"`, `"Vancouver, BC"`, `"Montreal, QC"`, `"Ottawa, ON"`, `"Calgary, AB"`, `"Waterloo, ON"` | `"<ProvinceName> province"` — `"Ontario province"`, `"British Columbia province"`, `"Quebec province"`, `"Alberta province"` |
| United Kingdom | `GB` | `"City, RegionFullName"` — `"London, England"`, `"Manchester, England"`, `"Birmingham, England"`, `"Cambridge, England"`, `"Oxford, England"`, `"Bristol, England"`, `"Edinburgh, Scotland"`, `"Glasgow, Scotland"`, `"Belfast, Northern Ireland"` | `"<RegionName> region"` — `"England region"`, `"Scotland region"`, `"Wales region"`, `"Northern Ireland region"` |
| Australia | `AU` | `"City, ST"` — `"Sydney, NSW"`, `"Melbourne, VIC"`, `"Brisbane, QLD"`, `"Perth, WA"`, `"Canberra, ACT"`, `"Adelaide, SA"` | `"<StateName> state"` — `"New South Wales state"`, `"Victoria state"`, `"Queensland state"`, `"Western Australia state"` |
| Ireland | `IE` | `"City, CountyFullName"` — `"Dublin, County Dublin"`, `"Cork, County Cork"`, `"Galway, County Galway"`, `"Limerick, County Limerick"` | `"<CountyName> county"` — `"Dublin county"`, `"Cork county"`, `"Galway county"`, `"Limerick county"` |
| New Zealand | `NZ` | `"City, RegionFullName"` — `"Auckland, Auckland"`, `"Wellington, Wellington"`, `"Christchurch, Canterbury"`, `"Hamilton, Waikato"`, `"Dunedin, Otago"` | `"<RegionName> region"` — `"Auckland region"`, `"Wellington region"`, `"Canterbury region"`, `"Waikato region"` |

### Common Metro Expansions & Correct vs Wrong Examples
- **SF Bay Area** → `locations: ["San Francisco, CA", "San Jose, CA"]` *(wrong: `["Bay Area"]`, `["SF"]`)*
- **Silicon Valley** → `locations: ["San Jose, CA", "Palo Alto, CA", "Mountain View, CA", "Sunnyvale, CA"]` *(wrong: `["Silicon Valley"]`)*
- **NYC (city)** → `locations: ["New York, NY"]` vs **New York State (whole state)** → `locations: ["New York state"]` *(wrong: `["NY"]`, `["New York"]`)*
- **DC (city)** → `locations: ["Washington, DC"]` vs **Washington State (whole state)** → `locations: ["Washington state"]` *(wrong: `["WA"]`, `["Washington"]`)*
- **California (whole state)** → `locations: ["California state"]` *(wrong: `["CA"]`, `["California"]` — bare `"California"` collides with small towns like California, KY)*
- **London (UK)** → `locations: ["London, England"]` *(wrong: `["London"]`, `["London, UK"]`, `["London, ENG"]`)*
- **Dublin (Ireland)** → `locations: ["Dublin, County Dublin"]` *(wrong: `["Dublin"]`, `["Dublin, IE"]`)*
- **Auckland (New Zealand)** → `locations: ["Auckland, Auckland"]` (city) vs `["Auckland region"]` (whole region) *(wrong: `["Auckland"]`)*
- **GTA / Greater Toronto Area** → `locations: ["Toronto, ON", "Mississauga, ON", "Markham, ON"]`
- **Nationwide (e.g., "anywhere in the US", "Canada remote")** → set `country` (`"US"`, `"CA"`, etc.) and **omit `locations`** *(wrong: `locations: ["United States"]`, `locations: ["Remote"]`, `locations: ["Anywhere"]`)*.
- **Local onsite/hybrid + nationwide remote** (e.g., *"Seattle or Remote"*) → `locations: ["Seattle, WA"]`, `work_models: ["onsite", "hybrid", "remote"]` *(do NOT drop `locations`; `locations` scopes onsite/hybrid while remote matches nationwide)*.

### Default ~25-Mile (~40 km) Radius, Transit Corridors & `excluded_locations`
- **Default city radius**: Every city entry in `locations` matches within a **~25-mile (~40 km) default bounding radius** (which may include neighboring or cross-bridge/cross-bay cities—e.g., `San Mateo, CA` can pull in `Berkeley, CA` or `Oakland, CA`). Keep default `strict_locations` unset/`false` for ordinary city searches.
- **Transit-corridor / strict city-boundary searches** (e.g., *"commuting from San Mateo near Caltrain"*, *"Peninsula only, no East Bay"*): Expand the corridor's canonical cities explicitly and pass **`strict_locations: true`** (search-only parameter; remote roles are preserved when remote is allowed). Example for the Caltrain Peninsula corridor:
  - `locations: ["San Francisco, CA", "South San Francisco, CA", "San Bruno, CA", "Millbrae, CA", "Burlingame, CA", "San Mateo, CA", "Belmont, CA", "San Carlos, CA", "Redwood City, CA", "Menlo Park, CA", "Palo Alto, CA", "Mountain View, CA", "Sunnyvale, CA", "Santa Clara, CA", "San Jose, CA"]`
  - `strict_locations: true`
  - Put only non-city constraints (such as *"walking distance to a Caltrain station"*) in `unsupported_constraints`, and keep `limit: 20–30`.
- **Excluding specific cities or states/provinces/regions** (`excluded_locations`, search-only parameter):
  - *"Anywhere in the US except California"* → omit `locations`, set `country: "US"`, `excluded_locations: ["California state"]`.
  - *"San Mateo area excluding East Bay"* → `locations: ["San Mateo, CA"]`, `excluded_locations: ["Berkeley, CA", "Oakland, CA", "Emeryville, CA", "Fremont, CA"]` (multi-office roles retaining at least one non-excluded office are kept).

---

## 4. Job-Requirement Skills (`skills` & `excluded_skills`) — When Explicitly Requested Only

Leave `skills` **empty by default**. Only when the user explicitly insists on hard-filtering by a specific job-requirement skill (and after warning them that results will shrink), use exact canonical English spellings:

- **Languages**: `"Python"`, `"TypeScript"`, `"JavaScript"`, `"Go"`, `"Rust"`, `"Java"`, `"C++"`, `"C#"`, `"C"`, `"Kotlin"`, `"Swift"`, `"SQL"`, `"Scala"`, `"R"`
- **AI / ML / Data**: `"PyTorch"`, `"TensorFlow"`, `"CUDA"`, `"LangChain"`, `"Apache Spark"`, `"Apache Kafka"`, `"Apache Airflow"`, `"Snowflake"`, `"Databricks"`, `"dbt"`, `"Tableau"`
- **Web & Backend**: `"React"`, `"Next.js"`, `"Vue.js"`, `"Node.js"`, `"Spring Boot"`, `"FastAPI"`, `"Django"`, `"GraphQL"`, `"gRPC"`, `"PostgreSQL"`, `"Redis"`, `"MongoDB"`
- **Cloud & Infra**: `"Kubernetes"`, `"Docker"`, `"Terraform"`, `"AWS"`, `"Google Cloud Platform (GCP)"`, `"Microsoft Azure"`, `"Linux"`
- **Certifications & Domain Tools**: `"CPA"`, `"CFA"`, `"PMP"`, `"Salesforce"`, `"Figma"`, `"AutoCAD"`, `"SolidWorks"`

Never put soft skills (`"communication"`, `"leadership"`), generic architectural phrases (`"distributed systems"`, `"microservices"` — place specialty focus in `role_summary`), or resume skill lists into `skills`.

---

## 5. Company Stages (`company_stages`)

Filter by employer funding/maturity stage using the **4 canonical tokens** below (multi-select OR match; omit when unspecified; pass `[]` to clear on `update_job_filters` / `overrides`):

| Canonical Token | Display Label | Common Natural-Language & Funding-Round Mappings |
| --- | --- | --- |
| `early_stage` | `Early Stage` | `"early stage"`, `"early"`, `"seed"`, `"pre-seed"`, `"angel"`, `"series a"`, `"early-stage startup"` |
| `growth_stage` | `Growth Stage` | `"growth stage"`, `"growth"`, `"series b"`, `"series c"`, `"scale-up"`, `"scaleup"`, `"mid-stage"` |
| `late_stage` | `Late Stage` | `"late stage"`, `"late"`, `"series d"`, `"series e"`, `"series f"`, `"pre-ipo"`, `"mature"` |
| `public_company` | `Public` | `"public"`, `"public company"`, `"publicly traded"`, `"ipo"`, `"listed"` |

Unrecognized stage labels (e.g., `"acquired"`) are omitted from `company_stages` and recorded in `unsupported_constraints`.

---

## 6. Recency (`posted_within_days`) & Default Best Match Sorting

- **Always use default Best Match (Relevance) sorting**: Do **NOT** parse or pass `sort_by` (never request recency sorting).
- **Express recency via `filters.posted_within_days`**:
  - Allowed values: `1` (Past 24 hours), `3` (Past 3 days), `7` (Past week), `14` (Past 2 weeks), `30` (Past month).
  - Omit when recency is not requested.
  - When the user asks for *"newest"*, *"latest"*, *"recent"*, *"just posted"*, *"today"*, or *"past 24 hours"* roles without specifying a longer window, default to **`posted_within_days: 1`** (Past 24 hours); map explicit longer windows (*"last 3 days"*, *"past week"*, *"past 2 weeks"*, *"this month"*) to `3`, `7`, `14`, or `30`.

---

## 7. Salary Matching (`min_salary_usd` & `salary_match_mode`)

| User Intent | Parameters | Behavior |
| --- | --- | --- |
| General salary target (e.g., *"around $180K+"*, *"targeting $200K"*), or total compensation (*"$250K TC"*) | `min_salary_usd: 180000` (leave `salary_match_mode` unset / `"range_overlaps"`) | Keeps ranges whose upper bound is `>= min_salary_usd` and allows postings without disclosed salary so valid TC/equity roles are not dropped. |
| **Hard base salary floor** (e.g., *"$200K+ base"*, *"minimum $200K base salary"*, *"at least $200K base"*) | `min_salary_usd: 200000`, `salary_match_mode: "min_at_least"` | Automatically excludes undisclosed salaries and keeps only roles whose disclosed base minimum is `>= 200000` (drops `"$180K–$235K"`). |

- Use `exclude_undisclosed_salary: true` independently only when the user explicitly asks to hide jobs without posted compensation.
