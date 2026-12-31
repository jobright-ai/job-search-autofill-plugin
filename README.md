# Job Search by Jobright for Claude

[![CI](https://github.com/jobright-ai/job-search-autofill-plugin/actions/workflows/ci.yml/badge.svg)](https://github.com/jobright-ai/job-search-autofill-plugin/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/jobright-ai/job-search-autofill-plugin?label=release)](https://github.com/jobright-ai/job-search-autofill-plugin/releases/latest)
[![License: Proprietary](https://img.shields.io/badge/license-Proprietary-lightgrey.svg)](./LICENSE)

Official Claude plugin for [Jobright.ai](https://jobright.ai). It connects Claude to Jobright's remote MCP server (`https://agent.jobright.ai/mcp`) so you can search active job openings matched to your resume, keep your saved Job Filters and applied history synced with `jobright.ai`, and autofill up to 10 ATS applications in parallel in your local browser.

## Install

### Claude.ai, Claude Desktop, and Cowork (recommended)

Install directly from the **Claude Plugin Marketplace**:

1. Open **Plugins** (Plugin Marketplace / Directory) in Claude.ai, Claude Desktop, or Cowork.
2. Search for **Job Search by Jobright** and click **Install**.
3. Click **Connect** when prompted, then sign in or create a free Jobright account through OAuth 2.1 at `https://jobright.ai`.

If your organization manages a custom plugin catalog, administrators can add `https://github.com/jobright-ai/job-search-autofill-plugin` as a GitHub marketplace source or upload `claude-remote-plugin-v1.0.1.zip` from [GitHub Releases](https://github.com/jobright-ai/job-search-autofill-plugin/releases/latest).

### Claude Code (CLI)

Add the marketplace and install the plugin:

```bash
/plugin marketplace add https://github.com/jobright-ai/job-search-autofill-plugin
/plugin install jobright-job-search@jobright-career-plugins
```

Then authenticate the MCP server inside your Claude Code session:

```text
/mcp  ->  jobright-job-search  ->  Authenticate
```

## Example prompts

- `Find remote Senior Backend Engineer jobs in the US posted in the last 7 days with a $200K+ base.`
- `Find Product Manager roles at Series A or Series B AI startups in San Francisco.`
- `Show my saved Jobright job filters and update my primary filter to include hybrid roles.`
- `Show the jobs I have already applied to on Jobright this month.`
- `Autofill these 5 selected roles in review mode without submitting.`

## Commands and skills

### Slash commands

| Command | Purpose |
| --- | --- |
| `/jobright-job-search:search [criteria]` | Run a structured live job search and open the interactive Job Picker. |
| `/jobright-job-search:autofill [url-1] [url-2 ...]` | Check profile readiness and autofill selected ATS application URLs in your local browser. |

### Included skills

| Skill | Responsibility |
| --- | --- |
| `jobright-job-search` | Maps natural-language criteria into Jobright search filters (`job_functions`, `locations`, `company_stages`, 89 parent `industries`, `min_salary_usd`, `visa_sponsorship_only`, exclusions) and queries applied job history. |
| `jobright-onboarding` | Guides new users from an initial job search into PDF resume import and profile completion. |
| `jobright-autofill` | Runs profile preflight, parallel local browser form filling (up to 10 roles per batch), missing-question prompts in chat, and user-chosen submission modes. |
| `jobright-chrome-setup` | Detects and wakes the local Jobright Autofill extension (`v1.29.0+`) in Google Chrome or another local desktop Chromium browser. |

## Local browser Autofill setup

Job search, saved filters, and applied history work anywhere Claude runs. Parallel ATS form filling runs locally in your desktop browser and needs two things:

1. Install and enable the official [Jobright Autofill Chrome Extension](https://chromewebstore.google.com/detail/jobright-autofill/odcnpipkhjegpefkfplmedhmkmmhmoko) (`v1.29.0` or later) in Google Chrome (preferred when installed) or another local desktop Chromium browser.
2. Sign in to `https://jobright.ai` in that same browser profile with the same account connected to Claude.

On your first Autofill run, choose and save how you want applications submitted:

- `fill_only_review` (fill and review manually). The extension fills forms across Greenhouse, Lever, Ashby, Workday, iCIMS, SmartRecruiters, and other portals, then leaves completed tabs open for you to review and click Submit yourself.
- `authorized_submit` (fill via extension, submit via host browser control). The extension fills each form to ready-to-submit without clicking Submit. If your host provides local browser control, it verifies clean forms and clicks Submit; otherwise tabs stay open for manual review.

Local helper scripts in `skills/*/scripts/` require Node.js 20 or later and have zero third-party npm dependencies.

## Repository layout

```text
.
├── .claude-plugin/
│   ├── plugin.json          # Claude plugin manifest
│   └── marketplace.json     # Claude Code / Desktop marketplace catalog
├── .github/workflows/
│   ├── ci.yml               # Manifest, frontmatter, and packaging checks
│   └── release.yml          # Builds ZIP + SHA256SUMS on v* tags
├── .mcp.json                # Remote HTTPS MCP server declaration
├── assets/logo.svg          # Plugin icon
├── commands/                # Slash commands (search, autofill)
├── scripts/
│   └── validate-and-package.mjs
├── skills/                  # Bundled skills, references, and local helpers
├── LICENSE
└── README.md
```

## Validate and build locally

Requires Node.js 20+ and `zip` (no `npm install` needed):

```bash
node scripts/validate-and-package.mjs --package
```

This validates all manifests, checks YAML frontmatter and character limits on every `SKILL.md`, and writes `dist/claude-remote-plugin-v<version>.zip` along with `dist/SHA256SUMS.txt`.

## Privacy and security

- **Authentication**: All MCP requests go to `https://agent.jobright.ai/mcp` over HTTPS using OAuth 2.1 with PKCE and Dynamic Client Registration.
- **No password or OTP collection**: The plugin never asks for, reads, or sends employer portal passwords, MFA/OTP codes, or SSNs in chat, and never bypasses CAPTCHAs or login walls. For employer portals that require candidate accounts (such as MyWorkday), store credentials locally inside the **Sign-up Information** panel of the Jobright Autofill extension.
- **Privacy Policy**: [https://jobright.ai/legal/privacy](https://jobright.ai/legal/privacy)
- **Terms of Service**: [https://jobright.ai/legal/service](https://jobright.ai/legal/service)
- **Support**: [https://jobright.ai/about](https://jobright.ai/about) or [support@jobright.ai](mailto:support@jobright.ai)

## License

Proprietary. Copyright (c) 2026 Jobright.ai. All rights reserved. Use of this plugin is governed by the [Jobright Terms of Service](https://jobright.ai/legal/service). See [LICENSE](./LICENSE) for details.
