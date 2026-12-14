import assert from "node:assert/strict";
import { test } from "node:test";

import { layoutIcon } from "../src/layout.ts";

test("layoutIcon: named layouts use their own icon", () => {
  assert.equal(layoutIcon("1"), "layout1");
  assert.equal(layoutIcon("2h"), "layout2h");
  assert.equal(layoutIcon("2v"), "layout2v");
  assert.equal(layoutIcon("3v"), "layout3v");
  assert.equal(layoutIcon("4"), "layout4");
});

test("layoutIcon: custom grids matching a named shape reuse its icon", () => {
  assert.equal(layoutIcon("1x1"), "layout1");
  assert.equal(layoutIcon("2x1"), "layout2h");
  assert.equal(layoutIcon("1x2"), "layout2v");
  assert.equal(layoutIcon("1x3"), "layout3v");
  assert.equal(layoutIcon("2x2"), "layout4");
});

test("layoutIcon: other grids and snap layouts", () => {
  assert.equal(layoutIcon("2x3"), "layoutCustom");
  assert.equal(layoutIcon("win-2-left-wide"), "layoutSnap");
  assert.equal(layoutIcon("win-3-center-focus"), "layoutSnap");
});
