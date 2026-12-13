// Small pure helpers for copying text out of the terminal.

export interface Point {
  x: number;
  y: number;
}

/**
 * Text of the visible screen rows, as a user would want it pasted: no padding at line
 * ends and no blank rows below the last line of output.
 */
export function visibleText(lines: string[]): string {
  const trimmed = lines.map((line) => line.replace(/\s+$/, ""));
  while (trimmed.length > 0 && trimmed[trimmed.length - 1] === "") trimmed.pop();
  return trimmed.join("\n");
}

/** Whether the pointer travelled further than `slop` px on either axis (a drag, not a click). */
export function movedBeyond(from: Point, to: Point, slop: number): boolean {
  return Math.abs(to.x - from.x) > slop || Math.abs(to.y - from.y) > slop;
}

export interface ScreenRow {
  /** The row's text, not trimmed: a soft wrap can split a line right after a space. */
  text: string;
  /** xterm's isWrapped: this row continues the previous one. */
  wrapped: boolean;
}

/** Joins rows that xterm soft-wrapped back into the lines the program wrote. */
export function screenLines(rows: ScreenRow[]): string[] {
  const lines: string[] = [];
  for (const row of rows) {
    if (row.wrapped && lines.length > 0) lines[lines.length - 1] += row.text;
    else lines.push(row.text);
  }
  return lines;
}
