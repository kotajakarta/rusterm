export type ScrollDirection = "up" | "down";

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ScreenPoint {
  clientX: number;
  clientY: number;
}

/**
 * Number of single-row wheel events per button step.
 * Mouse-tracking apps (tmux, htop) already scroll multiple lines per wheel event,
 * so one event per step feels consistent with normal scrollback.
 */
export function scrollStepEvents(rows: number, tracksMouse: boolean): number {
  if (tracksMouse) return 1;
  const safeRows = Number.isFinite(rows) ? Math.max(0, rows) : 0;
  return Math.max(3, Math.min(8, Math.round(safeRows / 4)));
}

/** Pixel deltaY for a single wheel event in the requested direction. */
export function scrollWheelDelta(direction: ScrollDirection, rowHeight: number): number {
  const magnitude = Math.abs(rowHeight);
  return direction === "up" ? -magnitude : magnitude;
}

/** Center of the terminal screen, used as pointer coordinates for wheel reports. */
export function scrollAnchorPoint(rect: ScreenRect): ScreenPoint {
  return {
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  };
}
