# Compact Header — Design

**Date:** 2026-12-14 · **Size:** small change · **Status:** approved in conversation

## Intent

The workspace header (`TabBar.tsx`) feels cramped: seven control groups share one row and the
terminal tabs — the most used part — get the least room (about two tabs visible on a
1366px screen). The user wants every control to stay in the header, just smaller ("mini"),
so more tabs fit.

## Goals

- More terminal tabs visible in the header (~450px more room on desktop).
- Every existing control stays in the header and keeps working, including shortcuts,
  tooltips and tab drag-to-page.

## Non-goals / anti-goals

- Nothing moves to the sidebar; nothing is hidden in a generic "View" menu.
- No feature or shortcut is removed. Mobile (<760px) behaviour is unchanged.

## Approaches considered

- **A. Module switcher in the sidebar** (activity-bar style): most room, but touches
  normal/mini sidebar and the mobile drawer (one more tap to switch module). Rejected by
  the user: everything stays in the header.
- **B. Compact everything in place** — chosen.

## Design (decided)

| Part | Change |
|---|---|
| Module switcher | Icon only; the active module keeps its label. Tooltips stay. |
| Terminal tabs | Smaller max width, long titles ellipsised. |
| Pane pager | Tighter buttons/gaps; drag-to-page still works. |
| Font size | `A− 14px A+` → `− 14 +`; clicking the number still resets. |
| Layout | 3 buttons → 1 button showing the current layout's icon; click opens a popover with "Satu panel", "Atas & bawah", Snap layouts and Kustom. Alt+S still opens Snap. |
| Jump to project | Icon-only search button, tooltip "Lompat ke proyek (Alt+P)". |
| Pane header | "Pindah path" becomes icon-only (title/aria-label kept). |

Builder's calls (stated to the user): broadcast button and update button unchanged.

## Left to the builder

Exact pixel sizes, popover styling (reuse existing popover/menu styles), accessible names.
