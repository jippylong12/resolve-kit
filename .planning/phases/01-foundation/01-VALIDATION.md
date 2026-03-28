---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-28
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | none — Wave 0 installs |
| **Quick run command** | `npm run test` |
| **Full suite command** | `npm run test -- --run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm run test`
- **After every plan wave:** Run `npm run test -- --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| (populated by planner) | | | | | | | |

---

## Wave 0 Requirements

- [ ] vitest + @testing-library/react installed
- [ ] vitest.config.ts created
- [ ] test/ directory scaffolded

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Theme toggle persists across restarts | POLI-01 | Requires app restart cycle | Toggle theme, quit app, relaunch, verify theme persists |
| `?` shortcut overlay appears | POLI-02 | Keyboard event in webview | Press `?` key, verify modal opens with shortcut list |
| CLI detection on launch | FOUND-01, FOUND-02 | Requires system PATH access | Launch app, verify gh/claude status in Settings |
| Install guidance shown when CLI missing | FOUND-03 | Requires CLI to be absent | Temporarily rename `gh` binary, launch app, verify guidance banner |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
