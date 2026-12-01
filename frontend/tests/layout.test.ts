import assert from "node:assert/strict";
import { test } from "node:test";

import {
  activeTabId,
  addPage,
  addTabToPanes,
  currentPage,
  defaultTrackSizes,
  emptyPanes,
  focusSlot,
  goToPage,
  gridTemplateAreasFor,
  layoutDimensions,
  moveOrSwapSlot,
  moveTabToPage,
  pageCount,
  pageSlots,
  placeTabInSlot,
  removeTab,
  resizeTrack,
  setLayout,
  showTab,
  slotPage,
} from "../src/layout.ts";

test("single layout: showing a tab replaces the visible one", () => {
  let s = emptyPanes("1");
  s = showTab(s, "a");
  assert.deepEqual(s.slots, ["a"]);
  s = showTab(s, "b");
  assert.deepEqual(s.slots, ["b"]);
  assert.equal(activeTabId(s), "b");
});

test("showing an already visible tab only moves focus to its pane", () => {
  let s = setLayout(emptyPanes("1"), "2v", []);
  s = showTab(s, "a");
  s = focusSlot(s, 1);
  s = showTab(s, "b");
  assert.deepEqual(s.slots, ["a", "b"]);
  s = showTab(s, "a");
  assert.deepEqual(s.slots, ["a", "b"]);
  assert.equal(s.focused, 0);
  assert.equal(activeTabId(s), "a");
});

test("new tab goes to the focused pane", () => {
  let s = setLayout(emptyPanes("1"), "4", []);
  s = focusSlot(s, 2);
  s = showTab(s, "x");
  assert.deepEqual(s.slots, [null, null, "x", null]);
});

test("growing the layout fills new panes with hidden tabs in order", () => {
  let s = showTab(emptyPanes("1"), "b");
  s = setLayout(s, "4", ["a", "b", "c"]);
  assert.deepEqual(s.slots, ["b", "a", "c", null]);
  assert.equal(s.focused, 0);
});

test("shrinking keeps the focused tab visible", () => {
  let s = setLayout(emptyPanes("1"), "4", []);
  for (const [i, id] of ["a", "b", "c", "d"].entries()) s = showTab(focusSlot(s, i), id);
  s = focusSlot(s, 3);
  s = setLayout(s, "1", ["a", "b", "c", "d"]);
  assert.deepEqual(s.slots, ["d"]);
  assert.equal(s.focused, 0);
  s = setLayout(setLayout(s, "4", ["a", "b", "c", "d"]), "2h", ["a", "b", "c", "d"]);
  assert.deepEqual(pageSlots(s), ["d", "a"]);
  assert.deepEqual(s.slots, ["d", "a", "b", "c"]);
});

test("closing a visible tab shows a hidden neighbour, or leaves the pane empty", () => {
  let s = setLayout(emptyPanes("1"), "2v", []);
  s = showTab(s, "a");
  s = showTab(focusSlot(s, 1), "b");
  s = removeTab(s, "b", ["a", "b", "c"]);
  assert.deepEqual(s.slots, ["a", "c"]);
  s = removeTab(s, "c", ["a", "c"]);
  assert.deepEqual(s.slots, ["a", null]);
  s = removeTab(s, "a", ["a"]);
  assert.deepEqual(s.slots, [null, null]);
  assert.equal(activeTabId(s), null);
});

test("closing a hidden tab changes nothing", () => {
  let s = showTab(emptyPanes("1"), "a");
  s = removeTab(s, "z", ["a", "z"]);
  assert.deepEqual(s.slots, ["a"]);
});

test("layoutDimensions: correctly returns dimensions for preset and custom layouts", () => {
  assert.deepEqual(layoutDimensions("1"), { rows: 1, cols: 1, slots: 1 });
  assert.deepEqual(layoutDimensions("2v"), { rows: 1, cols: 2, slots: 2 });
  assert.deepEqual(layoutDimensions("2h"), { rows: 2, cols: 1, slots: 2 });
  assert.deepEqual(layoutDimensions("3v"), { rows: 1, cols: 3, slots: 3 });
  assert.deepEqual(layoutDimensions("4"), { rows: 2, cols: 2, slots: 4 });
  assert.deepEqual(layoutDimensions("2x3"), { rows: 2, cols: 3, slots: 6 });
  assert.deepEqual(layoutDimensions("3x1"), { rows: 3, cols: 1, slots: 3 });
  // Unknown or invalid falls back to 1
  assert.deepEqual(layoutDimensions("invalid"), { rows: 1, cols: 1, slots: 1 });
});

test("gridTemplateAreasFor: correctly constructs grid template areas string", () => {
  assert.equal(gridTemplateAreasFor(1, 3), '"p0 p1 p2"');
  assert.equal(gridTemplateAreasFor(2, 2), '"p0 p1" "p2 p3"');
  assert.equal(gridTemplateAreasFor(2, 3), '"p0 p1 p2" "p3 p4 p5"');
});

test("defaultTrackSizes and resizeTrack: calculates and enforces constraints", () => {
  assert.deepEqual(defaultTrackSizes(2), [50, 50]);
  const three = defaultTrackSizes(3);
  assert.equal(three.length, 3);
  assert(Math.abs(three[0] + three[1] + three[2] - 100) < 0.001);

  // Resize track 0 with delta +10
  const resized = resizeTrack([50, 50], 0, 10, 10);
  assert.deepEqual(resized, [60, 40]);

  // Enforces minPct clamp
  const clamped = resizeTrack([20, 80], 0, -15, 10);
  assert.deepEqual(clamped, [10, 90]);
});

test("3v preset layout transitions correctly with tabs", () => {
  let s = emptyPanes("3v");
  assert.deepEqual(s.slots, [null, null, null]);
  s = showTab(s, "tab1");
  s = focusSlot(s, 1);
  s = showTab(s, "tab2");
  s = focusSlot(s, 2);
  s = showTab(s, "tab3");
  assert.deepEqual(s.slots, ["tab1", "tab2", "tab3"]);
});

test("custom layout 2x3 expands slots and preserves focused tab", () => {
  let s = showTab(emptyPanes("1"), "a");
  s = setLayout(s, "2x3", ["a", "b", "c", "d"]);
  assert.deepEqual(s.slots, ["a", "b", "c", "d", null, null]);
  assert.equal(s.slots.length, 6);
});

test("Windows Snap Layout definitions: correctly exposes asymmetric and standard presets", async () => {
  const { getLayoutDefinition, SNAP_LAYOUTS } = await import("../src/layout.ts");
  assert.equal(SNAP_LAYOUTS.length, 9);

  const leftTall = getLayoutDefinition("win-3-left-tall");
  assert.equal(leftTall.slots, 3);
  assert.equal(leftTall.cols, 2);
  assert.equal(leftTall.rows, 2);
  assert.equal(leftTall.areas, '"p0 p1" "p0 p2"');
  assert.deepEqual(leftTall.defaultCols, [50, 50]);
  assert.deepEqual(leftTall.defaultRows, [50, 50]);
  assert.equal(leftTall.zones.length, 3);
  assert.deepEqual(leftTall.zones[0], { slotIndex: 0, label: "Kiri Penuh", colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 2 });

  const leftWide = getLayoutDefinition("win-2-left-wide");
  assert.equal(leftWide.slots, 2);
  assert.deepEqual(leftWide.defaultCols, [67, 33]);

  const rightTall = getLayoutDefinition("win-3-right-tall");
  assert.equal(rightTall.areas, '"p0 p2" "p1 p2"');

  const centerFocus = getLayoutDefinition("win-3-center-focus");
  assert.deepEqual(centerFocus.defaultCols, [25, 50, 25]);
});

test("setLayoutWithSlot: puts active tab into specified target slot and updates focus", async () => {
  const { setLayoutWithSlot } = await import("../src/layout.ts");
  // Start with 1 tab 'tabA'
  let s = emptyPanes("1");
  s = showTab(s, "tabA");

  // Snap to win-3-left-tall, clicking slot 1 (top-right zone)
  s = setLayoutWithSlot(s, "win-3-left-tall", 1, ["tabA", "tabB", "tabC"]);
  assert.equal(s.focused, 1);
  assert.equal(s.slots[1], "tabA");
  assert.equal(s.slots[0], "tabB");
  assert.equal(s.slots[2], "tabC");
  assert.equal(s.layout, "win-3-left-tall");

  // Now click slot 0 with tabA focused
  s = setLayoutWithSlot(s, "win-2-left-wide", 0, ["tabA", "tabB", "tabC"]);
  assert.equal(s.focused, 0);
  assert.equal(s.slots[0], "tabA");
  assert.equal(s.slots[1], "tabB");
});

test("clampFontSize and stepFontSize enforce terminal font size bounds (8..28)", async () => {
  const { DEFAULT_FONT_SIZE, MIN_FONT_SIZE, MAX_FONT_SIZE, clampFontSize, stepFontSize } = await import(
    "../src/layout.ts"
  );
  assert.equal(DEFAULT_FONT_SIZE, 14);
  assert.equal(MIN_FONT_SIZE, 8);
  assert.equal(MAX_FONT_SIZE, 28);

  assert.equal(clampFontSize(14), 14);
  assert.equal(clampFontSize(4), 8);
  assert.equal(clampFontSize(40), 28);
  assert.equal(clampFontSize(NaN), 14);

  assert.equal(stepFontSize(14, -1), 13);
  assert.equal(stepFontSize(14, 1), 15);
  assert.equal(stepFontSize(8, -1), 8);
  assert.equal(stepFontSize(28, 1), 28);
});

test("rankFrequentBookmarks sorts bookmarks by usage count descending and preserves fallback order", async () => {
  const { recordBookmarkUse, rankFrequentBookmarks } = await import("../src/layout.ts");
  const bms = [
    { id: 1, server_id: 1, name: "alpha", path: "/var/alpha", startup_cmd: "" },
    { id: 2, server_id: 1, name: "beta", path: "/var/beta", startup_cmd: "" },
    { id: 3, server_id: 1, name: "gamma", path: "/var/gamma", startup_cmd: "" },
  ];

  let usage: Record<number, { count: number; lastUsed: number }> = {};
  usage = recordBookmarkUse(usage, 2, 100);
  usage = recordBookmarkUse(usage, 2, 200);
  usage = recordBookmarkUse(usage, 3, 300);

  const ranked = rankFrequentBookmarks(bms, usage);
  assert.deepEqual(
    ranked.map((b) => b.id),
    [2, 3, 1],
  );
  assert.equal(ranked[0].useCount, 2);
  assert.equal(ranked[1].useCount, 1);
  assert.equal(ranked[2].useCount, 0);
});

test("pagination: adding 5th and 6th tabs in 2x2 layout spills onto page 2", () => {
  let s = emptyPanes("4");
  for (const id of ["t1", "t2", "t3", "t4"]) {
    s = addTabToPanes(s, id);
  }
  assert.equal(pageCount(s), 1);
  assert.equal(currentPage(s), 0);
  assert.deepEqual(pageSlots(s), ["t1", "t2", "t3", "t4"]);

  // 5th tab creates page 2 and focuses it
  s = addTabToPanes(s, "t5");
  assert.equal(pageCount(s), 2);
  assert.equal(currentPage(s), 1);
  assert.equal(s.focused, 4);
  assert.deepEqual(pageSlots(s), ["t5", null, null, null]);

  // 6th tab fills next empty slot on page 2
  s = addTabToPanes(s, "t6");
  assert.equal(pageCount(s), 2);
  assert.equal(currentPage(s), 1);
  assert.equal(s.focused, 5);
  assert.deepEqual(pageSlots(s), ["t5", "t6", null, null]);
  assert.equal(slotPage(s, "t1"), 0);
  assert.equal(slotPage(s, "t6"), 1);

  // Clicking a tab from page 1 jumps back to page 1
  s = showTab(s, "t2");
  assert.equal(currentPage(s), 0);
  assert.equal(s.focused, 1);
});

test("pagination: goToPage, addPage, and trimming trailing empty pages", () => {
  let s = emptyPanes("2v");
  s = addTabToPanes(s, "a");
  s = addTabToPanes(s, "b");
  assert.equal(pageCount(s), 1);

  // Manually adding an empty page keeps it alive while active
  s = addPage(s);
  assert.equal(pageCount(s), 2);
  assert.equal(currentPage(s), 1);
  assert.deepEqual(pageSlots(s), [null, null]);

  // Navigating back to page 0 trims the empty trailing page
  s = goToPage(s, 0);
  assert.equal(pageCount(s), 1);
  assert.equal(currentPage(s), 0);
  assert.equal(activeTabId(s), "a");
});

test("pagination: closing last tab on page 2 returns focus to page 1 and trims page 2", () => {
  let s = emptyPanes("2v");
  s = addTabToPanes(s, "a");
  s = addTabToPanes(s, "b");
  s = addTabToPanes(s, "c");
  assert.equal(pageCount(s), 2);
  assert.equal(currentPage(s), 1);

  s = removeTab(s, "c", ["a", "b", "c"]);
  assert.equal(pageCount(s), 1);
  assert.equal(currentPage(s), 0);
  assert.deepEqual(s.slots, ["a", "b"]);
});

test("relocation: moveOrSwapSlot swaps occupied slots and moves into empty slots", () => {
  let s = emptyPanes("4");
  s = addTabToPanes(s, "t1");
  s = addTabToPanes(s, "t2");
  // Swap t1 (0) and t2 (1)
  s = moveOrSwapSlot(s, 0, 1);
  assert.deepEqual(s.slots, ["t2", "t1", null, null]);
  assert.equal(s.focused, 1);

  // Move t1 (1) into empty slot 3
  s = moveOrSwapSlot(s, 1, 3);
  assert.deepEqual(s.slots, ["t2", null, null, "t1"]);
  assert.equal(s.focused, 3);
});

test("relocation: moveTabToPage moves across pages, creates new page, and swaps when full", () => {
  let s = emptyPanes("2v");
  s = addTabToPanes(s, "t1");
  s = addTabToPanes(s, "t2");
  s = addTabToPanes(s, "t3"); // page 2: ["t3", null]

  // Move t1 from page 0 to page 1 (has empty slot at index 3)
  s = moveTabToPage(s, "t1", 1);
  assert.deepEqual(s.slots, [null, "t2", "t3", "t1"]);
  assert.equal(currentPage(s), 1);
  assert.equal(s.focused, 3);

  // Move t2 from page 0 to page 1 (now full -> swaps with last slot of page 1 = t1)
  s = moveTabToPage(s, "t2", 1);
  assert.deepEqual(s.slots, [null, "t1", "t3", "t2"]);
  assert.equal(currentPage(s), 1);
  assert.equal(s.focused, 3);

  // Move t3 to a brand new page 2
  s = moveTabToPage(s, "t3", 2);
  assert.equal(pageCount(s), 3);
  assert.equal(currentPage(s), 2);
  assert.deepEqual(pageSlots(s), ["t3", null]);
});

test("relocation: placeTabInSlot places an unslotted or existing tab into a specific slot", () => {
  let s = emptyPanes("2v");
  s = addTabToPanes(s, "t1");
  s = addTabToPanes(s, "t2");

  // Existing tab t1 dragged to slot 1 swaps them
  s = placeTabInSlot(s, "t1", 1);
  assert.deepEqual(s.slots, ["t2", "t1"]);
  assert.equal(s.focused, 1);

  // New tab t3 placed at slot 0 displaces t2 into next page
  s = placeTabInSlot(s, "t3", 0);
  assert.equal(s.slots[0], "t3");
  assert.equal(s.slots[1], "t1");
  assert.equal(s.slots[2], "t2");
  assert.equal(s.focused, 0);
});





