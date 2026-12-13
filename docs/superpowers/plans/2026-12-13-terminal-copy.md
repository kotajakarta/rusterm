# Terminal Copy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (inline, per user's global rules). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make terminal output (shell output, `claude`/`agy` answers) reliably copyable: fixed copy, plain drag always selects, right-click menu, auto-copy on select, copy button in the pane header.

**Architecture:** Pure logic goes in two small modules tested with `node --test`: `src/clipboard.ts` (copy with an injectable environment) and `src/terminalCopy.ts` (screen text, drag-vs-click). `TerminalView.tsx` wires them to xterm: a capture-phase mousedown that, when the remote app tracks the mouse, turns a drag into a forced (Shift) xterm selection and replays a plain click to the app; a context menu; auto-copy on mouseup; a `copy` method on `TerminalController` that `App.tsx` calls from a header button.

**Tech Stack:** React 18, TypeScript, @xterm/xterm 5.5, node:test.

**Spec:** Design approved in conversation 2026-12-13 (items 1–5). Root cause: over plain HTTP (`--host 0.0.0.0`) `navigator.clipboard` is undefined; the `execCommand` fallback copies but leaves focus on `<body>`, so later typing/Ctrl+V never reach the terminal.

## Global Constraints

- UI copy in Bahasa Indonesia, like the rest of the app.
- No new dependencies.
- No `any`; exported functions have explicit return types.
- After every copy, keyboard focus returns to the terminal.
- Paste item in the menu disabled when `navigator.clipboard?.readText` is unavailable, title "Pakai Ctrl+V untuk menempel".

## Review Focus

- Click (no movement) inside a mouse-tracking app still reaches the app — verified in the Chromium harness (Task 3).
- Ctrl+A command-line selection does not auto-copy (it is not a mouse selection) — auto-copy only runs in the mouseup handler.
- Copy over HTTP keeps focus in the terminal — harness check (Task 3).
- Empty selection + copy button copies the visible screen without trailing blank lines — unit test (Task 1).
- Right-click inside a mouse-tracking app opens our menu instead of sending button 3 — contextmenu handler in capture phase.

---

### Task 1: Pure helpers

**Files:**
- Create: `frontend/src/clipboard.ts`, `frontend/src/terminalCopy.ts`
- Test: `frontend/tests/clipboard.test.ts`, `frontend/tests/terminalCopy.test.ts`

**Interfaces — Produces:**
- `interface ClipboardEnv { writeText?: (text: string) => Promise<void>; fallbackCopy: (text: string) => boolean }`
- `copyWithEnv(text: string, env: ClipboardEnv): Promise<boolean>` — `""` → false; writeText ok → true; writeText missing/rejects → `fallbackCopy(text)`.
- `copyToClipboard(text: string): Promise<boolean>` — browser env (textarea + `execCommand`, restoring the previously focused element).
- `canReadClipboard(): boolean`
- `visibleText(lines: string[]): string` — right-trim each line, drop trailing empty lines, join `\n`.
- `movedBeyond(from: {x:number;y:number}, to: {x:number;y:number}, slop: number): boolean` — either axis `> slop`.

- [ ] Tests: `copyWithEnv` (api ok / api missing / api rejects / empty), `visibleText` (`["a  ","b",""," "]` → `"a\nb"`, all empty → `""`), `movedBeyond` (4px = false, 5px = true at slop 4).
- [ ] Run `npm test` → FAIL (module missing). Implement. Run → PASS. Commit.

### Task 2: Wire into TerminalView + App

**Files:** Modify `frontend/src/components/TerminalView.tsx`, `frontend/src/App.tsx` (header button next to search), `frontend/src/styles.css`.

- [ ] Replace local `copyText` with a `copySelection(text)` helper: `copyToClipboard`, then `term.focus()`, then notice `{kind:"ok", text:"Tersalin ke clipboard"}` or `{kind:"bad", text:"Gagal menyalin…"}`. `Notice.kind` gains `"ok"`; auto-dismiss ok after 1500 ms.
- [ ] Capture-phase `mousedown` on host: if trusted, button 0, no modifiers, `term.modes.mouseTrackingMode !== "none"`, target inside `.xterm-screen` → stop it, remember press. Document `mousemove`: once `movedBeyond(..., CLICK_SLOP_PX)` → dispatch synthetic `mousedown` with `shiftKey: true` at the press point (xterm starts a forced selection). Document `mouseup` without drag → replay plain `mousedown` + `mouseup` to the target so the app gets the click.
- [ ] Auto-copy: on mouseup (button 0) with `term.hasSelection()` and selection length > 1 → `copySelection`.
- [ ] Context menu (capture `contextmenu` on host, `preventDefault`+`stopPropagation`): Salin (disabled without selection), Tempel (disabled unless `canReadClipboard()`), Pilih semua, Salin layar. Closes on outside mousedown / Escape. Reuse `.fm-drop-menu` style.
- [ ] `TerminalController.copy(): void` — selection if any else `visibleText` of viewport rows. App header button `Icon name="copy"` title "Salin teks terpilih / layar".
- [ ] `npx tsc --noEmit`, `npm test`, `npm run build`. Commit.

### Task 3: Browser verification

- [ ] Chromium harness on the built bundle logic (insecure origin `http://192.168.1.254`): copy keeps focus in `xterm-helper-textarea`; with `ESC[?1000h` a drag produces a selection; a click sends a mouse report to `onData`.
