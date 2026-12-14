# Compact Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (inline, per user's global rules). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shrink every header control in place so more terminal tabs fit, without moving or removing any control.

**Architecture:** One pure helper (`layoutIcon`) picks the icon for the single layout button and is unit-tested. The rest is markup in `TabBar.tsx` / `App.tsx` and CSS in `styles.css`, verified with a Playwright screenshot + width measurement on the real app (throwaway data dir, mocked terminal WebSocket, as in the terminal-copy verification).

**Tech Stack:** React 18, TypeScript, node:test, Playwright (from an existing checkout, not added as a dependency).

**Spec:** `docs/superpowers/specs/2026-12-14-compact-header-design.md`

## Global Constraints

- All controls stay in the header; no feature, tooltip or shortcut removed.
- UI copy in Bahasa Indonesia; icon-only buttons keep `title` and `aria-label`.
- No new dependencies; no `any`; exported functions have explicit return types.
- Mobile (<760px) keeps today's behaviour (labels already hidden there).

## Review Focus

- Active module still identifiable: the active module keeps its text label — checked in the screenshot (Task 3).
- Layout button reflects custom grids (`2x3`) and snap layouts (`win-*`) with a sensible icon — unit test (Task 1).
- Popover from the single layout button still opens Snap and Kustom pickers and closes on outside click/Escape — browser check (Task 3).
- Tab drag onto a page number still works: pager buttons keep their drop handlers, only CSS changes (Task 2).
- Font-size reset by clicking the number still works — browser check (Task 3).

---

### Task 1: `layoutIcon` helper

**Files:** Modify `frontend/src/layout.ts` (ruling: a runtime import between src modules breaks node --test, so it lives beside `layoutDimensions`); Test `frontend/tests/layoutIcon.test.ts`

**Produces:** `layoutIcon(layout: LayoutKind): IconName`

- [ ] Test: `"1"`→`layout1`, `"2h"`→`layout2h`, `"2v"`→`layout2v`, `"3v"`→`layout3v`, `"4"`→`layout4`, `"1x1"`→`layout1`, `"2x1"`→`layout2h`, `"1x2"`→`layout2v`, `"2x2"`→`layout4`, `"2x3"`→`layoutCustom`, `"win-2-left-wide"`→`layoutSnap`.
- [ ] `npm test` → FAIL (module missing). Implement via `layoutDimensions`. → PASS.

### Task 2: Compact markup + CSS

**Files:** Modify `frontend/src/components/TabBar.tsx`, `frontend/src/components/SnapLayoutPicker.tsx`, `frontend/src/App.tsx` (pane "Pindah path"), `frontend/src/styles.css`.

- [ ] Modules: `<span>` label rendered only for the active mode (`workspaceMode === mode`).
- [ ] Layout: replace the three buttons with one `icon-btn` (`layoutIcon(layout)`, title "Tata letak panel", `aria-haspopup="dialog"`, `aria-expanded`) toggling `SnapLayoutPicker`. `SnapLayoutPicker` gains optional `onSelectLayout?: (layout: LayoutKind) => void`; when given it renders a quick row "Satu panel" (`layout1`) and "Atas & bawah" (`layout2h`) above the snap cards, marking the current one active. Remove `MAIN_LAYOUTS`.
- [ ] Font: buttons `−` / `+` (U+2212 / `+`), badge shows `{fontSize}` without `px`; titles unchanged.
- [ ] Palette: drop the `<span>` and `<kbd>`; add `aria-label="Lompat ke proyek"`; CSS square 30×30.
- [ ] Pane header: "Pindah path" → icon only, `aria-label="Pindah path"`, `icon-btn`-sized.
- [ ] CSS (desktop): `.tab` `max-width: 180px`; `.workspace-mode-btn` padding `0 7px`; `.pane-pager-btn` `min-width: 20px; padding: 0 4px`; `.font-size-badge` padding `0 4px`; `.tabbar` gap `6px`.
- [ ] `npx tsc --noEmit`, `npm test`, `npm run build` → all pass.

### Task 3: Browser verification

- [ ] Real app at 1366×768 with two tabs: screenshot; measure header widths before (git stash build) vs after; the tab strip is ≥ 400px wider.
- [ ] Layout popover opens, "Atas & bawah" switches layout, Escape closes; font badge click resets to 14; active module shows its label.
