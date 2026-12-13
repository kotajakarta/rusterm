/**
 * Terminal modes that a remote full-screen app (vim, htop, Claude Code, …) switches on
 * and normally switches off again on exit. When the connection drops mid-session the
 * app never gets that chance, and since the xterm instance survives reconnects the
 * modes would leak into the next shell: mouse tracking, for example, makes every mouse
 * move arrive at bash as text like `35;34;25M`.
 *
 * Written to the terminal when a session ends. It only resets modes; the screen and
 * scrollback stay untouched.
 */
const MOUSE_MODES = ["9", "1000", "1001", "1002", "1003", "1005", "1006", "1015", "1016"];

export const STALE_MODES_RESET: string = [
  ...MOUSE_MODES.map((mode) => `\x1b[?${mode}l`),
  "\x1b[?1004l", // focus in/out reporting
  "\x1b[?2004l", // bracketed paste
  "\x1b[?1l", // application cursor keys
  "\x1b>", // numeric keypad
  "\x1b[?1049l", // leave the alternate screen
  "\x1b[?25h", // show the cursor
  "\x1b[0m", // default text attributes
].join("");
