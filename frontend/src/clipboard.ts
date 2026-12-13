// Copying to the system clipboard. The async Clipboard API exists only in secure
// contexts (HTTPS or localhost); RusTerm opened over plain HTTP from another device
// (`--host 0.0.0.0`) has to fall back to a hidden textarea and execCommand("copy").

export interface ClipboardEnv {
  /** navigator.clipboard.writeText, when the page may use it. */
  writeText?: (text: string) => Promise<void>;
  /** Synchronous copy that works without the Clipboard API; returns whether it copied. */
  fallbackCopy: (text: string) => boolean;
}

/** Copies `text`, trying the Clipboard API first. Resolves to whether anything was copied. */
export async function copyWithEnv(text: string, env: ClipboardEnv): Promise<boolean> {
  if (!text) return false;
  if (env.writeText) {
    try {
      await env.writeText(text);
      return true;
    } catch {
      // Denied or unavailable (e.g. no user gesture left): try the fallback.
    }
  }
  return env.fallbackCopy(text);
}

/**
 * Copies through an off-screen textarea. Selecting it steals keyboard focus, so the
 * element that had focus (the terminal's input) gets it back afterwards; without that,
 * every key typed after a copy, Ctrl+V included, went nowhere.
 */
function textareaCopy(text: string): boolean {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "-9999px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  previous?.focus({ preventScroll: true });
  return copied;
}

function browserEnv(): ClipboardEnv {
  const clipboard: Clipboard | undefined = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  return {
    writeText: clipboard?.writeText ? (text) => clipboard.writeText(text) : undefined,
    fallbackCopy: textareaCopy,
  };
}

/** Copies `text` to the system clipboard; resolves to whether it worked. */
export function copyToClipboard(text: string): Promise<boolean> {
  return copyWithEnv(text, browserEnv());
}

/** Whether the page may read the clipboard (a menu "Paste" needs it; Ctrl+V does not). */
export function canReadClipboard(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function";
}
