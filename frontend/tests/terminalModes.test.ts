import assert from "node:assert/strict";
import { test } from "node:test";

import { STALE_MODES_RESET } from "../src/terminalModes.ts";

test("STALE_MODES_RESET turns off every mouse tracking mode a remote app may leave on", () => {
  for (const mode of ["9", "1000", "1001", "1002", "1003", "1005", "1006", "1015", "1016"]) {
    assert.ok(STALE_MODES_RESET.includes(`\x1b[?${mode}l`), `missing reset for mouse mode ${mode}`);
  }
});

test("STALE_MODES_RESET turns off focus reporting and bracketed paste", () => {
  assert.ok(STALE_MODES_RESET.includes("\x1b[?1004l"));
  assert.ok(STALE_MODES_RESET.includes("\x1b[?2004l"));
});

test("STALE_MODES_RESET restores normal cursor/keypad keys, visible cursor and main screen", () => {
  assert.ok(STALE_MODES_RESET.includes("\x1b[?1l"));
  assert.ok(STALE_MODES_RESET.includes("\x1b>"));
  assert.ok(STALE_MODES_RESET.includes("\x1b[?25h"));
  assert.ok(STALE_MODES_RESET.includes("\x1b[?1049l"));
  assert.ok(STALE_MODES_RESET.endsWith("\x1b[0m"));
});

test("STALE_MODES_RESET does not clear the screen or scrollback", () => {
  assert.ok(!STALE_MODES_RESET.includes("\x1bc"));
  assert.ok(!/\x1b\[[0-3]?J/.test(STALE_MODES_RESET));
});
