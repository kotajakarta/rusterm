import assert from "node:assert/strict";
import { test } from "node:test";

import { scrollAnchorPoint, scrollStepEvents, scrollWheelDelta } from "../src/terminalScroll.ts";

test("scrollStepEvents returns 1 event when the remote app tracks mouse (e.g. tmux)", () => {
  assert.equal(scrollStepEvents(24, true), 1);
  assert.equal(scrollStepEvents(60, true), 1);
  assert.equal(scrollStepEvents(0, true), 1);
});

test("scrollStepEvents scales with terminal height and clamps between 3 and 8 in normal mode", () => {
  assert.equal(scrollStepEvents(0, false), 3);
  assert.equal(scrollStepEvents(8, false), 3);
  assert.equal(scrollStepEvents(20, false), 5);
  assert.equal(scrollStepEvents(24, false), 6);
  assert.equal(scrollStepEvents(60, false), 8);
});

test("scrollWheelDelta uses negative deltaY for up and positive deltaY for down", () => {
  assert.equal(scrollWheelDelta("up", 18), -18);
  assert.equal(scrollWheelDelta("down", 18), 18);
  assert.equal(scrollWheelDelta("up", -18), -18);
  assert.equal(scrollWheelDelta("down", -18), 18);
});

test("scrollAnchorPoint targets the center of the terminal screen rect", () => {
  assert.deepEqual(scrollAnchorPoint({ left: 100, top: 50, width: 800, height: 400 }), {
    clientX: 500,
    clientY: 250,
  });
});
