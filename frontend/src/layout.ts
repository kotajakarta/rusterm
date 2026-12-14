// Which open tabs are shown in which pane of the split view. Pure functions so
// the rules are easy to test; App keeps a PaneState in React state.

import type { IconName } from "./components/Icon";

export type LayoutKind =
  | "1"
  | "2v"
  | "2h"
  | "3v"
  | "4"
  | "win-2-left-wide"
  | "win-2-right-wide"
  | "win-3-left-tall"
  | "win-3-right-tall"
  | "win-3-center-focus"
  | `${number}x${number}`
  | string;

export interface LayoutZone {
  slotIndex: number;
  label: string;
  colStart: number;
  colSpan: number;
  rowStart: number;
  rowSpan: number;
}

export interface LayoutDefinition {
  kind: LayoutKind;
  label: string;
  slots: number;
  rows: number;
  cols: number;
  areas: string;
  defaultCols: number[];
  defaultRows: number[];
  zones: LayoutZone[];
}

export const SNAP_LAYOUTS: LayoutDefinition[] = [
  // 1. Dua kolom seimbang 50/50
  {
    kind: "2v",
    label: "Dua kolom seimbang",
    slots: 2,
    cols: 2,
    rows: 1,
    areas: '"p0 p1"',
    defaultCols: [50, 50],
    defaultRows: [100],
    zones: [
      { slotIndex: 0, label: "Kiri (50%)", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kanan (50%)", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ],
  },
  // 2. Kiri penuh, kanan terbagi atas & bawah
  {
    kind: "win-3-left-tall",
    label: "Kiri penuh, kanan atas & bawah",
    slots: 3,
    cols: 2,
    rows: 2,
    areas: '"p0 p1" "p0 p2"',
    defaultCols: [50, 50],
    defaultRows: [50, 50],
    zones: [
      { slotIndex: 0, label: "Kiri Penuh", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 2 },
      { slotIndex: 1, label: "Kanan Atas", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 2, label: "Kanan Bawah", colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ],
  },
  // 3. Empat kuadran 2x2
  {
    kind: "4",
    label: "Empat kuadran",
    slots: 4,
    cols: 2,
    rows: 2,
    areas: '"p0 p1" "p2 p3"',
    defaultCols: [50, 50],
    defaultRows: [50, 50],
    zones: [
      { slotIndex: 0, label: "Kiri Atas", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kanan Atas", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 2, label: "Kiri Bawah", colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { slotIndex: 3, label: "Kanan Bawah", colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ],
  },
  // 4. Dua kolom (kanan lebar 67%)
  {
    kind: "win-2-right-wide",
    label: "Dua kolom (kanan lebar)",
    slots: 2,
    cols: 2,
    rows: 1,
    areas: '"p0 p1"',
    defaultCols: [33, 67],
    defaultRows: [100],
    zones: [
      { slotIndex: 0, label: "Kiri Sempit (33%)", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kanan Lebar (67%)", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ],
  },
  // 5. Dua kolom (kiri lebar 67%)
  {
    kind: "win-2-left-wide",
    label: "Dua kolom (kiri lebar)",
    slots: 2,
    cols: 2,
    rows: 1,
    areas: '"p0 p1"',
    defaultCols: [67, 33],
    defaultRows: [100],
    zones: [
      { slotIndex: 0, label: "Kiri Lebar (67%)", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kanan Sempit (33%)", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ],
  },
  // 6. Tiga kolom seimbang 33/33/33
  {
    kind: "3v",
    label: "Tiga kolom seimbang",
    slots: 3,
    cols: 3,
    rows: 1,
    areas: '"p0 p1 p2"',
    defaultCols: [33.333, 33.333, 33.334],
    defaultRows: [100],
    zones: [
      { slotIndex: 0, label: "Kolom Kiri", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kolom Tengah", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 2, label: "Kolom Kanan", colStart: 3, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ],
  },
  // 7. Kanan penuh, kiri terbagi atas & bawah
  {
    kind: "win-3-right-tall",
    label: "Kanan penuh, kiri atas & bawah",
    slots: 3,
    cols: 2,
    rows: 2,
    areas: '"p0 p2" "p1 p2"',
    defaultCols: [50, 50],
    defaultRows: [50, 50],
    zones: [
      { slotIndex: 0, label: "Kiri Atas", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Kiri Bawah", colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
      { slotIndex: 2, label: "Kanan Penuh", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 2 },
    ],
  },
  // 8. Tiga kolom fokus tengah 25/50/25
  {
    kind: "win-3-center-focus",
    label: "Tiga kolom fokus tengah",
    slots: 3,
    cols: 3,
    rows: 1,
    areas: '"p0 p1 p2"',
    defaultCols: [25, 50, 25],
    defaultRows: [100],
    zones: [
      { slotIndex: 0, label: "Samping Kiri (25%)", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Fokus Tengah (50%)", colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 2, label: "Samping Kanan (25%)", colStart: 3, colSpan: 1, rowStart: 1, rowSpan: 1 },
    ],
  },
  // 9. Dua baris seimbang 50/50
  {
    kind: "2h",
    label: "Dua baris seimbang",
    slots: 2,
    cols: 1,
    rows: 2,
    areas: '"p0" "p1"',
    defaultCols: [100],
    defaultRows: [50, 50],
    zones: [
      { slotIndex: 0, label: "Baris Atas", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
      { slotIndex: 1, label: "Baris Bawah", colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
    ],
  },
];

export const LAYOUTS: { kind: LayoutKind; label: string; slots: number }[] = [
  { kind: "1", label: "Satu panel", slots: 1 },
  { kind: "2v", label: "Dua kolom", slots: 2 },
  { kind: "3v", label: "Tiga kolom", slots: 3 },
  { kind: "2h", label: "Dua baris", slots: 2 },
  { kind: "4", label: "Empat panel", slots: 4 },
];

export function getLayoutDefinition(layout: LayoutKind): LayoutDefinition {
  const preset = SNAP_LAYOUTS.find((l) => l.kind === layout);
  if (preset) return preset;

  if (layout === "1") {
    return {
      kind: "1",
      label: "Satu panel",
      slots: 1,
      rows: 1,
      cols: 1,
      areas: '"p0"',
      defaultCols: [100],
      defaultRows: [100],
      zones: [{ slotIndex: 0, label: "Layar Penuh", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 }],
    };
  }

  const match = /^(\d+)x(\d+)$/.exec(layout.trim());
  if (match) {
    const rows = Math.max(1, Math.min(10, parseInt(match[1], 10)));
    const cols = Math.max(1, Math.min(10, parseInt(match[2], 10)));
    const slots = rows * cols;
    const zones: LayoutZone[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const slotIndex = r * cols + c;
        zones.push({
          slotIndex,
          label: `Panel ${slotIndex + 1}`,
          colStart: c + 1,
          colSpan: 1,
          rowStart: r + 1,
          rowSpan: 1,
        });
      }
    }
    return {
      kind: layout,
      label: `${rows}×${cols} panel`,
      slots,
      rows,
      cols,
      areas: gridTemplateAreasFor(rows, cols),
      defaultCols: defaultTrackSizes(cols),
      defaultRows: defaultTrackSizes(rows),
      zones,
    };
  }

  // Fallback ke 1 panel jika tidak dikenal
  return {
    kind: "1",
    label: "Satu panel",
    slots: 1,
    rows: 1,
    cols: 1,
    areas: '"p0"',
    defaultCols: [100],
    defaultRows: [100],
    zones: [{ slotIndex: 0, label: "Layar Penuh", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 }],
  };
}

export function layoutDimensions(layout: LayoutKind): {
  rows: number;
  cols: number;
  slots: number;
} {
  const def = getLayoutDefinition(layout);
  return {
    rows: def.rows,
    cols: def.cols,
    slots: def.slots,
  };
}

/** Icon for the header's single layout button: the shape of the current split. */
export function layoutIcon(layout: LayoutKind): IconName {
  if (layout.startsWith("win-")) return "layoutSnap";
  const { rows, cols } = layoutDimensions(layout);
  if (rows === 1 && cols === 1) return "layout1";
  if (rows === 2 && cols === 1) return "layout2h";
  if (rows === 1 && cols === 2) return "layout2v";
  if (rows === 1 && cols === 3) return "layout3v";
  if (rows === 2 && cols === 2) return "layout4";
  return "layoutCustom";
}

export function gridTemplateAreasFor(rows: number, cols: number): string {
  const rowStrings: string[] = [];
  for (let r = 0; r < rows; r++) {
    const rowSlots: string[] = [];
    for (let c = 0; c < cols; c++) {
      rowSlots.push(`p${r * cols + c}`);
    }
    rowStrings.push(`"${rowSlots.join(" ")}"`);
  }
  return rowStrings.join(" ");
}

export function defaultTrackSizes(count: number): number[] {
  if (count <= 0) return [];
  const pct = 100 / count;
  return Array(count).fill(pct);
}

export function resizeTrack(sizes: number[], index: number, deltaPct: number, minPct = 10): number[] {
  if (index < 0 || index >= sizes.length - 1) return sizes;
  const currentLeft = sizes[index];
  const currentRight = sizes[index + 1];
  const totalPair = currentLeft + currentRight;

  let newLeft = currentLeft + deltaPct;
  let newRight = currentRight - deltaPct;

  if (newLeft < minPct) {
    newLeft = minPct;
    newRight = totalPair - minPct;
  } else if (newRight < minPct) {
    newRight = minPct;
    newLeft = totalPair - minPct;
  }

  const result = [...sizes];
  result[index] = newLeft;
  result[index + 1] = newRight;
  return result;
}

export interface PaneState {
  layout: LayoutKind;
  /** Tab id shown in each pane, null for an empty pane. */
  slots: (string | null)[];
  /** Index of the pane that receives new tabs, snippets and shortcuts. */
  focused: number;
}

export function slotCount(layout: LayoutKind): number {
  return layoutDimensions(layout).slots;
}

export function pageSize(layout: LayoutKind): number {
  return slotCount(layout);
}

export function pageCount(state: PaneState): number {
  const perPage = pageSize(state.layout);
  return Math.max(1, Math.ceil(state.slots.length / perPage));
}

export function currentPage(state: PaneState): number {
  const perPage = pageSize(state.layout);
  const total = pageCount(state);
  return Math.max(0, Math.min(total - 1, Math.floor(state.focused / perPage)));
}

export function pageSlots(state: PaneState, page: number = currentPage(state)): (string | null)[] {
  const perPage = pageSize(state.layout);
  const start = Math.max(0, page) * perPage;
  const slice = state.slots.slice(start, start + perPage);
  while (slice.length < perPage) slice.push(null);
  return slice;
}

export function slotPage(state: PaneState, tabId: string): number {
  const idx = state.slots.indexOf(tabId);
  if (idx === -1) return -1;
  return Math.floor(idx / pageSize(state.layout));
}

export function emptyPanes(layout: LayoutKind): PaneState {
  return { layout, slots: Array<string | null>(slotCount(layout)).fill(null), focused: 0 };
}

export function activeTabId(state: PaneState): string | null {
  return state.slots[state.focused] ?? null;
}

export function trimTrailingEmptyPages(state: PaneState): PaneState {
  const perPage = pageSize(state.layout);
  if (perPage <= 1 || state.slots.length <= perPage) return state;

  let slots = state.slots;
  const activePage = currentPage(state);
  while (slots.length > perPage) {
    const lastPage = Math.floor((slots.length - 1) / perPage);
    if (lastPage === activePage) break;
    const start = lastPage * perPage;
    const isEmpty = slots.slice(start, start + perPage).every((id) => id === null);
    if (!isEmpty) break;
    slots = slots.slice(0, start);
  }
  if (slots === state.slots) return state;
  const focused = Math.min(state.focused, slots.length - 1);
  return { ...state, slots, focused };
}

export function focusSlot(state: PaneState, index: number): PaneState {
  if (index < 0 || index >= state.slots.length || index === state.focused) return state;
  return trimTrailingEmptyPages({ ...state, focused: index });
}

export function goToPage(state: PaneState, page: number): PaneState {
  const perPage = pageSize(state.layout);
  if (perPage <= 1) return state;
  const total = pageCount(state);
  const clamped = Math.max(0, Math.min(total - 1, page));
  const start = clamped * perPage;
  const end = Math.min(state.slots.length, start + perPage);
  let target = start;
  for (let i = start; i < end; i += 1) {
    if (state.slots[i] !== null) {
      target = i;
      break;
    }
  }
  return trimTrailingEmptyPages({ ...state, focused: target });
}

export function addPage(state: PaneState): PaneState {
  const perPage = pageSize(state.layout);
  if (perPage <= 1) return state;
  const newStart = pageCount(state) * perPage;
  const slots = [...state.slots];
  while (slots.length < newStart + perPage) slots.push(null);
  return { ...state, slots, focused: newStart };
}

/**
 * Place a newly opened (or unslotted) tab into panes:
 * - Single layout: replaces slot 0.
 * - Multi-pane: if already in slots, focuses it; else fills focused slot if empty,
 *   else first empty slot on current page, else first empty slot on any page,
 *   else appends a new page and focuses its first slot.
 */
export function addTabToPanes(state: PaneState, tabId: string): PaneState {
  const existing = state.slots.indexOf(tabId);
  if (existing !== -1) return trimTrailingEmptyPages({ ...state, focused: existing });

  const perPage = pageSize(state.layout);
  if (perPage <= 1) {
    return { ...state, slots: [tabId], focused: 0 };
  }

  const slots = [...state.slots];
  if (slots[state.focused] === null) {
    slots[state.focused] = tabId;
    return { ...state, slots };
  }

  const page = currentPage(state);
  const pageStart = page * perPage;
  const pageEnd = Math.min(slots.length, pageStart + perPage);
  for (let i = pageStart; i < pageEnd; i += 1) {
    if (slots[i] === null) {
      slots[i] = tabId;
      return { ...state, slots, focused: i };
    }
  }

  const anyEmpty = slots.indexOf(null);
  if (anyEmpty !== -1) {
    slots[anyEmpty] = tabId;
    return trimTrailingEmptyPages({ ...state, slots, focused: anyEmpty });
  }

  const newStart = pageCount(state) * perPage;
  while (slots.length < newStart + perPage) slots.push(null);
  slots[newStart] = tabId;
  return { ...state, slots, focused: newStart };
}

/** Focus the pane already showing the tab, or put the tab into panes. */
export function showTab(state: PaneState, tabId: string): PaneState {
  const existing = state.slots.indexOf(tabId);
  if (existing !== -1) return trimTrailingEmptyPages({ ...state, focused: existing });
  const perPage = pageSize(state.layout);
  if (perPage <= 1) {
    return { ...state, slots: [tabId], focused: 0 };
  }
  return addTabToPanes(state, tabId);
}

/** Swap two slots (or move into an empty slot) by global slot index. */
export function moveOrSwapSlot(state: PaneState, fromIndex: number, toIndex: number): PaneState {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.slots.length ||
    toIndex >= state.slots.length
  ) {
    return state;
  }
  const slots = [...state.slots];
  const temp = slots[toIndex];
  slots[toIndex] = slots[fromIndex];
  slots[fromIndex] = temp;
  return trimTrailingEmptyPages({ ...state, slots, focused: toIndex });
}

/**
 * Move a tab onto targetPage (creating a new page if targetPage >= pageCount).
 * Places into the first empty slot on targetPage, or swaps with its last slot if full.
 */
export function moveTabToPage(state: PaneState, tabId: string, targetPage: number): PaneState {
  const perPage = pageSize(state.layout);
  if (perPage <= 1 || targetPage < 0) return state;

  const fromIndex = state.slots.indexOf(tabId);
  if (fromIndex === -1) return state;

  const fromPage = Math.floor(fromIndex / perPage);
  if (fromPage === targetPage) return state;

  const slots = [...state.slots];
  const neededLen = (targetPage + 1) * perPage;
  while (slots.length < neededLen) slots.push(null);

  const pageStart = targetPage * perPage;
  const pageEnd = pageStart + perPage;
  let targetIndex = -1;
  for (let i = pageStart; i < pageEnd; i += 1) {
    if (slots[i] === null) {
      targetIndex = i;
      break;
    }
  }

  if (targetIndex !== -1) {
    slots[targetIndex] = tabId;
    slots[fromIndex] = null;
  } else {
    targetIndex = pageEnd - 1;
    const displaced = slots[targetIndex];
    slots[targetIndex] = tabId;
    slots[fromIndex] = displaced;
  }

  return trimTrailingEmptyPages({ ...state, slots, focused: targetIndex });
}

/** Place any tab (already slotted or not) into a specific global slot index. */
export function placeTabInSlot(state: PaneState, tabId: string, toIndex: number): PaneState {
  if (toIndex < 0 || toIndex >= state.slots.length) return state;
  const existing = state.slots.indexOf(tabId);
  if (existing !== -1) {
    return moveOrSwapSlot(state, existing, toIndex);
  }
  const perPage = pageSize(state.layout);
  if (perPage <= 1) {
    return { ...state, slots: [tabId], focused: 0 };
  }

  const slots = [...state.slots];
  const displaced = slots[toIndex];
  slots[toIndex] = tabId;
  let next: PaneState = { ...state, slots, focused: toIndex };
  if (displaced !== null) {
    const emptyIdx = next.slots.indexOf(null);
    if (emptyIdx !== -1) {
      const updated = [...next.slots];
      updated[emptyIdx] = displaced;
      next = { ...next, slots: updated };
    } else {
      const newStart = pageCount(next) * perPage;
      const updated = [...next.slots];
      while (updated.length < newStart + perPage) updated.push(null);
      updated[newStart] = displaced;
      next = { ...next, slots: updated };
    }
  }
  return trimTrailingEmptyPages(next);
}

/** Change the split; the focused tab stays visible and tabs distribute across pages. */
export function setLayout(state: PaneState, layout: LayoutKind, tabIds: string[]): PaneState {
  const perPage = slotCount(layout);
  const activeTab = activeTabId(state);

  if (perPage <= 1) {
    return { layout, slots: [activeTab ?? tabIds[0] ?? null], focused: 0 };
  }

  // Preserve current page's visible tabs first, then other slotted tabs, then remaining tabIds.
  const ordered: string[] = [];
  const pushUnique = (id: string | null) => {
    if (id !== null && !ordered.includes(id)) ordered.push(id);
  };

  if (activeTab !== null && state.focused >= perPage) {
    pushUnique(activeTab);
  }
  for (const id of pageSlots(state)) pushUnique(id);
  for (const id of state.slots) pushUnique(id);
  for (const id of tabIds) pushUnique(id);

  // If current focused slot was within the new single-page size and had empty slots before it,
  // keep the existing slot positions when there is only 1 page of tabs.
  if (ordered.length <= perPage && state.slots.length <= perPage) {
    const slots = state.slots.slice(0, perPage);
    while (slots.length < perPage) slots.push(null);
    let focused = state.focused;
    if (focused >= perPage) {
      slots[perPage - 1] = state.slots[focused] ?? null;
      focused = perPage - 1;
    }
    const hidden = tabIds.filter((id) => !slots.includes(id));
    for (let i = 0; i < slots.length && hidden.length > 0; i += 1) {
      if (slots[i] === null) slots[i] = hidden.shift() ?? null;
    }
    return { layout, slots, focused };
  }

  const totalPages = Math.max(1, Math.ceil(ordered.length / perPage));
  const slots: (string | null)[] = Array(totalPages * perPage).fill(null);
  for (let i = 0; i < ordered.length; i += 1) {
    slots[i] = ordered[i];
  }

  const focused = activeTab !== null ? Math.max(0, slots.indexOf(activeTab)) : 0;
  return { layout, slots, focused };
}

/**
 * Change layout specifically assigning the active tab to targetSlot on page 1.
 * Remaining slots (and extra pages if needed) are filled with previously visible tabs, then hidden tabs.
 */
export function setLayoutWithSlot(
  state: PaneState,
  layout: LayoutKind,
  targetSlot: number,
  allTabIds: string[],
): PaneState {
  const perPage = slotCount(layout);
  const clampedTarget = Math.max(0, Math.min(perPage - 1, targetSlot));
  const activeTab = activeTabId(state);

  if (perPage <= 1) {
    return { layout, slots: [activeTab ?? allTabIds[0] ?? null], focused: 0 };
  }

  const otherPrevVisible = state.slots.filter(
    (id): id is string => id !== null && id !== activeTab,
  );
  const hiddenTabs = allTabIds.filter(
    (id) => id !== activeTab && !otherPrevVisible.includes(id),
  );
  const pool = [...otherPrevVisible, ...hiddenTabs];

  const totalTabs = (activeTab !== null ? 1 : 0) + pool.length;
  const totalPages = Math.max(1, Math.ceil(totalTabs / perPage));
  const slots: (string | null)[] = Array(totalPages * perPage).fill(null);
  slots[clampedTarget] = activeTab;

  for (let i = 0; i < slots.length && pool.length > 0; i += 1) {
    if (i !== clampedTarget) {
      slots[i] = pool.shift() ?? null;
    }
  }

  return {
    layout,
    slots,
    focused: clampedTarget,
  };
}

/** Called before a tab closes. `allTabIds` is the tab order including the closing tab. */
export function removeTab(state: PaneState, tabId: string, allTabIds: string[]): PaneState {
  if (!state.slots.includes(tabId)) return state;
  const index = allTabIds.indexOf(tabId);
  const hidden = allTabIds.filter((id) => id !== tabId && !state.slots.includes(id));
  // Prefer the right-hand neighbour in the tab bar, then the left one.
  const replacement =
    hidden.find((id) => allTabIds.indexOf(id) > index) ?? hidden[hidden.length - 1] ?? null;
  const slots = state.slots.map((id) => (id === tabId ? replacement : id));
  let next: PaneState = { ...state, slots };

  const perPage = pageSize(state.layout);
  if (perPage > 1 && pageCount(next) > 1) {
    const page = currentPage(next);
    const currentEmpty = pageSlots(next, page).every((id) => id === null);
    if (currentEmpty) {
      // Jump to the nearest earlier (or later) non-empty page
      let fallbackSlot = -1;
      for (let i = page * perPage - 1; i >= 0; i -= 1) {
        if (slots[i] !== null) {
          fallbackSlot = i;
          break;
        }
      }
      if (fallbackSlot === -1) {
        fallbackSlot = slots.findIndex((id) => id !== null);
      }
      next = { ...next, focused: fallbackSlot !== -1 ? fallbackSlot : 0 };
    }
    next = trimTrailingEmptyPages(next);
  }
  return next;
}

export const DEFAULT_FONT_SIZE = 14;
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 28;

export function clampFontSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_FONT_SIZE;
  return Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round(size)));
}

export function stepFontSize(current: number, delta: number): number {
  return clampFontSize(clampFontSize(current) + delta);
}

export interface BookmarkUsageEntry {
  count: number;
  lastUsed: number;
}

export type BookmarkUsageMap = Record<number, BookmarkUsageEntry>;

export interface PresetPath {
  name: string;
  path: string;
  description: string;
}

export const COMMON_SERVER_PATHS: PresetPath[] = [
  { name: "Home (~)", path: "~", description: "Folder utama user" },
  { name: "Web Root (/var/www)", path: "/var/www", description: "Folder aplikasi web" },
  { name: "Public HTML (/var/www/html)", path: "/var/www/html", description: "Document root standar" },
  { name: "Docker & Opt (/opt)", path: "/opt", description: "Aplikasi & container" },
  { name: "Services (/srv)", path: "/srv", description: "Data layanan server" },
  { name: "Konfigurasi (/etc)", path: "/etc", description: "Konfigurasi sistem & aplikasi" },
  { name: "Nginx Config (/etc/nginx)", path: "/etc/nginx", description: "Virtual host & proxy" },
  { name: "System Logs (/var/log)", path: "/var/log", description: "Log sistem & layanan" },
];

export function recordBookmarkUse(
  usage: BookmarkUsageMap,
  bookmarkId: number,
  now: number = Date.now(),
): BookmarkUsageMap {
  const prev = usage[bookmarkId];
  return {
    ...usage,
    [bookmarkId]: {
      count: (prev?.count ?? 0) + 1,
      lastUsed: now,
    },
  };
}

export function rankFrequentBookmarks<T extends { id: number; name: string }>(
  bookmarks: T[],
  usage: BookmarkUsageMap,
): (T & { useCount: number; lastUsed: number })[] {
  return bookmarks
    .map((bm) => ({
      ...bm,
      useCount: usage[bm.id]?.count ?? 0,
      lastUsed: usage[bm.id]?.lastUsed ?? 0,
    }))
    .sort((a, b) => {
      if (b.useCount !== a.useCount) return b.useCount - a.useCount;
      if (b.lastUsed !== a.lastUsed) return b.lastUsed - a.lastUsed;
      return a.name.localeCompare(b.name);
    });
}


