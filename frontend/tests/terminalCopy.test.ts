import assert from "node:assert/strict";
import { test } from "node:test";

import { movedBeyond, screenLines, visibleText } from "../src/terminalCopy.ts";

test("visibleText trims line ends and drops trailing blank lines", () => {
  assert.equal(visibleText(["a  ", "b", "", " "]), "a\nb");
});

test("visibleText keeps blank lines between text", () => {
  assert.equal(visibleText(["satu", "", "dua"]), "satu\n\ndua");
});

test("visibleText of an empty screen is empty", () => {
  assert.equal(visibleText(["", "   ", ""]), "");
});

test("movedBeyond treats travel within the slop as a click", () => {
  assert.equal(movedBeyond({ x: 10, y: 10 }, { x: 14, y: 6 }, 4), false);
});

test("movedBeyond treats travel past the slop on either axis as a drag", () => {
  assert.equal(movedBeyond({ x: 10, y: 10 }, { x: 15, y: 10 }, 4), true);
  assert.equal(movedBeyond({ x: 10, y: 10 }, { x: 10, y: 5 }, 4), true);
});

test("screenLines joins soft-wrapped rows into one line", () => {
  const rows = [
    { text: "jawaban yang pan", wrapped: false },
    { text: "jang sekali     ", wrapped: true },
    { text: "baris baru      ", wrapped: false },
  ];
  assert.deepEqual(screenLines(rows), ["jawaban yang panjang sekali     ", "baris baru      "]);
});

test("screenLines keeps a wrapped first row (its start scrolled off) as its own line", () => {
  assert.deepEqual(screenLines([{ text: "ekor", wrapped: true }]), ["ekor"]);
});
