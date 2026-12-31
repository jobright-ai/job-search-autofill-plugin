# Browser-Use Fallback & Employer Portal Sign-In Handoff Reference

Detailed operational procedures for `jobright-autofill`. Consult when handling browser-use fallback cases or login-required employer portals.

## 1. Three Browser-Use Fallback Cases (Always Non-Blocking)

Run the **Jobright Autofill** extension (`odcnpipkhjegpefkfplmedhmkmmhmoko`) first on all supported roles. Switch to local **browser control (browser-use)** on that **same Bridge-managed tab** only in these three cases — always informing the user concisely **without pausing or asking for confirmation**:

1. **Case A — Site outside the Autofill extension's supported list (`autofillSupported: false` / `fillMode === "browser_fallback"` / Autofill button does not appear)**:
   - Confirm the Jobright Autofill extension is installed, enabled, and signed in.
   - Inform the user concisely without interrupting that this role is continuing via browser control (browser-use).
   - Continue directly on that same Bridge-managed tab via `get_autofill_status(include_questions=true)` + `answer_autofill_questions` and/or host browser-use tools using confirmed Jobright profile data and local Q&A memory, asking the user only for unknown fields. Keeping execution on the same Bridge-managed tab keeps the live Autofill dashboard accurate.

2. **Case B — Jobright Autofill is unavailable or does not take effect**:
   - Triggered when `sidebarHints` / the on-page sidebar indicates Autofill cannot proceed on the page, or when Autofill stays idle with 0 filled fields, errors, or remains unavailable after setup.
   - Inform the user concisely without interrupting that Jobright Autofill could not run on this tab, so filling is continuing via **browser control (browser-use)** on that same Bridge-managed tab.

3. **Case C — Remaining missing fields after first pass (`waiting_answers`, including intermediate pages of a multi-page ATS)**:
   - Auto-fill known profile/session/`qa-memory` answers first via `answer_autofill_questions`. For remaining unknown `pendingQuestionGroups`, never wait for `all_done`: use **Tier 1** (`ask_autofill_questions` when `elicitationSupported === true`), else **Tier 2** (host structured question tool such as `request_user_input_async` / `request_user_input` / `AskUserQuestion` / `ask_question`), else **Tier 3** (pause polling immediately and ask concisely in chat while other tabs keep filling).
   - If the role is on a multi-page ATS (`isMultiPage: true`) and `ask_autofill_questions` / `answer_autofill_questions` returns `stateAfter === "ready_to_next_page"` (`nextPageReadyAfter: true`), do **not** treat it as ready to submit and do **not** call `start_autofill` again—let the extension advance to the next page (or call `control_autofill(action="next_page", batch_id="<batchId>", application_ids=["<applicationId>"])` if stalled) and automatically trigger Autofill on the newly loaded page, while continuing to poll `get_autofill_status` until the final page reaches `ready_to_submit`.
   - **Per-page Extension-First rule (never keep using browser-use across a page turn)**: Even if you used local browser-use on the previous page (for example, to fill one stubborn custom widget or click `Next`/`Continue`), **immediately stop filling fields via browser-use as soon as a new page loads**. Call `control_autofill(action="trigger_autofill", batch_id="<batchId>", application_ids=["<applicationId>"])` if the extension has not already entered `running`/`autofillBusy` on the new page, then poll `get_autofill_status` so the Jobright Autofill extension runs its full first pass on that new page before falling back on any individual remaining field.
   - If any non-sensitive custom controls or multi-step widgets on the current page fail to commit via `answer_autofill_questions` (or when operating inside an in-app browser), fall back to host browser-use capabilities on that same tab for only those remaining fields, briefly noting the fallback without interrupting.

**Safety invariants across all cases**:
- The Jobright Autofill extension never clicks Submit—it advances intermediate steps (`ready_to_next_page`) on multi-page ATS forms and stops at `ready_to_submit` on the final page. Respect the user's persisted submission mode: never click Submit when `fill_only_review` is active (or before a mode has been selected), and never treat `ready_to_next_page` (`navigationStation === "continue"`) as final submission readiness; in `authorized_submit`, final submission is executed strictly via host local browser-use after the final page reaches `ready_to_submit` with all required fields complete and no validation errors (or left open for manual submission if the host lacks local browser tools).
- Never fabricate personal facts, and never bypass CAPTCHAs or login walls.

## 2. Host Browser-Use Submission Handoff (`authorized_submit`)

Because the Jobright Autofill extension handles form filling (and multi-page `Next`/`Continue` transitions) only and never clicks Submit, `authorized_submit` delegates final submission to the host's local browser control (browser-use) tools once `get_autofill_status` returns `hostSubmitHandoff` (`readyApplications`) or `answer_autofill_questions` returns `hostSubmitRequired: true` (never while `state === "ready_to_next_page"` or `navigationStation === "continue"`):

1. **Check host capability first**:
   - If the current host has **no** local browser control tools (e.g., remote web chat), do **not** claim the application was submitted. Leave the filled tab open and tell the user clearly that the form is filled and ready in their local browser tab for manual submission.
2. **Focus and verify before clicking Submit** (local browser-use hosts):
   - If needed, bring the target tab to focus via `control_autofill(action="focus_tab", application_ids=["<applicationId>"], open_extension_signup_settings=false)`.
   - Inspect the rendered page via local browser-use to verify there are **no** unfilled required fields, inline validation errors, employer login walls, or CAPTCHAs.
   - Distinguish intermediate step buttons (`Next`, `Continue`, `Save & Continue`) from the **final** submission button (`Submit Application`, `Apply Now`, `Submit`). If the form advances to another step with newly revealed required questions, ask the user for unknown questions before submitting.
3. **Click once & verify confirmation**:
   - Click the final Submit button at most once per application and wait for clear confirmation signals (confirmation page, confirmation URL/banner, or disabled submitted state).
   - Once submission is confirmed, call `control_autofill(action="report_status", batch_id="<batchId>", application_ids=["<applicationId>"], state="submitted", status_message="Submission confirmed")` so the live Autofill Dashboard transitions in place to **Submitted** and releases the completed tab cleanly.
   - If the page shows a validation error, CAPTCHA, or unclear outcome, **do not retry blindly**—report `state="waiting_user"` or `state="submission_unknown"` with `blocker_reason` via `control_autofill(action="report_status", ...)`, then report the exact tab and ask the user to verify directly in their browser.

### 2a. Milestone Progress Reporting During Browser-Use Execution

When browser-use drives filling (either on a Bridge-managed fallback tab or a standalone `start_autofill(..., execution_backend="browser_use")` batch—strictly reserved for pure `autofillSupported: false` batches or verified last-resort fallback when no local desktop Chromium extension can be installed/connected; NEVER pass `execution_backend="browser_use"` when any target job has `autofillSupported: true` or on multi-page ATS turns), report milestones via `control_autofill(action="report_status", batch_id="<batchId>", ...)` so the mounted Autofill Dashboard updates in place without spawning duplicate widgets:
- **Coarse milestones only** (avoid calling per individual field): report when starting a major section or turning a page (`state="running"` / `"ready_to_next_page"`, `progress={ filled, required, percent }`, `step_info`, `status_message`), when blocked (`state="waiting_answers"` / `"waiting_user"`, `has_captcha` / `has_login_wall`, `blocker_reason`), and on terminal states (`ready_to_submit`, `submitted`, or `failed`).
- **Never regress existing progress on takeover**: When taking over an already-partially-filled tab, **NEVER** pass `progress: { filled: 0, required: 0, percent: 0 }` or a lower same-page percentage—omit `progress` on the initial handoff update (updating only `status_message` to preserve existing progress) or increment monotonically from the existing filled count and percentage. Only reset current-page progress after a multi-page ATS advances to a new step.
- **Completed forms vs mid-form blockers**: In `fill_only_review` mode, once all required fields are filled and the tab is parked at the final Submit button waiting for the user to review and submit, **ALWAYS report `state="ready_to_submit"`** (rendering green **`Ready to submit`** at `100%` on the dashboard) and **NEVER report `state="waiting_user"`**. Use `state="waiting_user"` exclusively when filling is blocked mid-form on a specific step (CAPTCHA, login wall, validation error, or manual upload/custom widget), always passing a concrete `blocker_reason` / `status_message` stating what is blocked.
- Use `application_updates: [{ application_id, state, progress, status_message, ... }, ...]` to update multiple roles in a single call.

## 3. Employer Portals Requiring Candidate Sign-In (e.g., MyWorkday, Taleo, iCIMS, SmartRecruiters)

When `start_autofill` or `get_autofill_status` returns `browserAccountHandoff` (`browserAccountHandoff.required: true`) or a tab hits `hasLoginWall: true`:

1. **Explain per-company candidate accounts**: Briefly explain that employer portals such as MyWorkday, Taleo, and iCIMS require a separate candidate account per company, so registration and sign-in happen directly inside the user's local browser.
2. **When `browserAccountHandoff.extensionConfigured` is `false`**:
   - Invite clicking **Open Sign-up Settings in Browser** on the Autofill dashboard card (or call `control_autofill(action="focus_tab", open_extension_signup_settings=true)` when asked to jump there).
   - Reassure the user that **Open Sign-up Settings in Browser** is a built-in Jobright Autofill extension feature for automating employer account/password entry: it focuses the browser tab and opens the extension's **Sign-up Information** panel so sign-up email and password stay strictly inside the **local browser's Jobright Autofill extension storage** (never shared with chat, AI, or Jobright servers).
3. **When `browserAccountHandoff.extensionConfigured` is `true` (or manual sign-in / email verification is needed)**:
   - Invite clicking **Open Tab in Browser** on the dashboard card (or call `control_autofill(action="focus_tab", application_ids=[...])`) to finish sign-in or inbox verification directly in that browser tab.
4. **Auto-resume**: Note that once Sign-up Information is saved or sign-in finishes in the browser, Autofill resumes automatically while `get_autofill_status` continues polling.

## 4. Wake-Up & Connection Recovery

- **`BRIDGE_OFFLINE` or `status === "waiting_browser_wake"` (silent background wake — prefer a supported job URL over `/bridge/wake`, never open `jobright.ai` home or `/profile`, bring browser to foreground ONLY when `start_autofill` begins)**:
  - Local-capable hosts (Codex CLI / Claude Code): launch/wake the user's preferred local desktop Chromium browser (preferring Google Chrome when installed, or the ready / OS default Chromium browser matching OAuth sign-in) **silently in the background** immediately via `node <plugin_root>/skills/jobright-chrome-setup/scripts/ensure-autofill-extension.mjs ensure --wake --job-url "<supported_job_url>" --wait --timeout 60` whenever any target job supports Autofill (`autofillSupported: true` / `applyMethod: "autofill"`, or `supportedWakeJobUrl` from `start_autofill`), so the extension wakes directly on that real application URL without opening the self-built `/bridge/wake` page or stealing foreground focus from chat. Fall back to `--wake-url "<wakeUrl>"` (`/bridge/wake`, still opened silently in the background) only when no target job supports Autofill (or once if a job-URL wake still stays `BRIDGE_OFFLINE`). Immediately retry `start_autofill` (which brings the browser window to the foreground once ready via `focus_window: true`) or poll `get_autofill_status(batch_id="<batchId>", wait_seconds=20)`. Only prompt the user to sign in inside that same browser (citing `accountEmail`, never `profile.email`) if wake reports not signed in / account mismatch or the retry remains offline (if their OS default browser is non-Chromium such as Safari/Firefox, note briefly to sign in inside the local desktop Chromium browser).
  - Cloud-only hosts (ChatGPT Web / Claude.ai): invite clicking **Start in Browser** on the dashboard (or opening `wakeUrl`) once — never expose internal sync mechanics — and keep polling `get_autofill_status`.
- **Profile completeness boundary**: Never open `https://jobright.ai` or `https://jobright.ai/profile` to inspect profile completeness; always read readiness and missing fields exclusively from `get_profile(intent="autofill")` / `get_profile(intent="onboarding")`.
- **`waiting_focus`**: Call `control_autofill(action="toggle_focus_emulation", application_ids=[...], focus_emulation=true)` to lift background tab throttling without stealing focus.
- **`waiting_connection`**: After browser reconnect, call `control_autofill(action="recover", application_ids=[...])` only for genuinely disconnected active tabs to restore them without replaying Autofill—**never** call `recover` on tabs that transitioned to `user_detached` or were manually closed by the user.
- **Stop / Clear batch**: Use `control_autofill(action="cancel")` only when the user explicitly asks to stop or clear the entire batch. Whenever `Ready to Submit` tabs are open or the user only wants to free room / skip stuck applications, prefer the fine-grained `control_autofill(action="close", ...)` options in Section 5 below.

## 5. Chrome Tab Group Lifecycle, Anti-Stuck Governance & Fine-Grained Cleanup

- **4 Browser Status Tab Groups**:
  - 🔴 **`Need Action`**: Genuine manual browser blockers (CAPTCHA, employer login wall, navigation blocker with no inspectable unfilled fields, or a prolonged unresponsive observer).
  - 🟡 **`Answer in Chat`**: Pending required questions or inline field validation errors waiting on chat Q&A.
  - 🟢 **`Ready to Submit`**: Forms filled and ready for manual review or host browser-use submission.
  - 🔵 **`Autofilling`**: Actively filling, loading, or advancing through multi-page forms.
- **Automatic Detach & Concurrency Release (`submitted` & `user_detached`)**:
  - **Confirmed submission (`submitted`)**: Once an ATS submission is confirmed in the browser, the tab automatically exits its Autofill tab group and immediately frees its capacity in the 10-tab concurrency limit.
  - **User manual detach (`user_detached`)**: When the user manually drags/ungroups a tab out of an Autofill tab group in Chrome, the extension immediately stops managing that tab, removes the read-only Autofill banner/title prefix, leaves the browser tab open, and frees its 10-tab concurrency slot. Do **NOT** treat `user_detached` or user-closed tabs as abnormal disconnects, and **NEVER** call `control_autofill(action="recover")` on them. If the user closes and restarts the entire browser (losing in-page form progress), any session-restored Autofill tab groups are automatically ungrouped.
- **Cross-Batch Idle Detachment (`detachedIdleTabs` & `evictableIdleTabCount`)**:
  - During preflight (`get_profile(intent="autofill")`), if `remainingTabCapacity <= 0` but `autofillPreflight.evictableIdleTabCount > 0` (or `effectiveAvailableCapacity > 0`), do **NOT** block in preflight or ask the user to manually close tabs first—call `start_autofill` directly so the server automatically soft-detaches older idle tabs (`closeTabs: false`, ungrouping them while keeping them open in the browser) and launches the new batch cleanly.
  - Whenever `start_autofill` returns `detachedIdleTabs` with `count > 0`, tell the user naturally in one concise sentence that idle tabs from the previous batch were automatically ungrouped from the Autofill tab group and left open in their browser so the new batch could start.
- **Fine-Grained 10-Tab Limit & Stuck-Tab Cleanup (`MAX_OPEN_TABS_EXCEEDED` / `openTabBreakdown`)**:
  - If `start_autofill` still returns `MAX_OPEN_TABS_EXCEEDED` (including `openTabBreakdown`) because 10 recently active tabs are open (with `evictableIdleTabCount === 0`), or when the user wants to skip stuck roles, **avoid blanket `control_autofill(action="cancel")`** that would accidentally close filled `Ready to Submit` tabs. Always pass `batch_id="<batchId>"` (or `<oldBatchId>`) to avoid affecting other batches in the same session:
    1. **Close only browser-stuck tabs (preferred for login walls, CAPTCHAs, or disconnected tabs — preserves 🟡 `Answer in Chat` / `waiting_answers` and 🟢 `Ready to Submit`)**:
       `control_autofill(action="close", batch_id="<batchId>", filter_state="stuck", close_tabs=true)` (or exact `application_ids=[...]`; strictly matches `waiting_user` / `waiting_connection`).
    2. **Close all paused/blocked tabs (broadly matches `waiting_user`, `waiting_answers`, `waiting_focus`, `waiting_connection`)**:
       `control_autofill(action="close", batch_id="<batchId>", filter_state="blocked", close_tabs=true)` (or `only_blocked=true`).
    3. **Ungroup/detach an older batch while keeping browser tabs open** for later manual review/submission:
       `control_autofill(action="close", batch_id="<oldBatchId>", close_tabs=false)`.
    4. **Close completed (`ready_to_submit` / `submitted`) tabs only after explicit user confirmation**:
       `control_autofill(action="close", batch_id="<batchId>", filter_state="completed", close_tabs=true)` (or `only_completed=true`).
