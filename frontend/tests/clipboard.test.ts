import assert from "node:assert/strict";
import { test } from "node:test";

import { copyWithEnv } from "../src/clipboard.ts";

test("copyWithEnv uses the async clipboard API when it works", async () => {
  const written: string[] = [];
  let fallbackUsed = false;
  const ok = await copyWithEnv("halo", {
    writeText: async (text) => {
      written.push(text);
    },
    fallbackCopy: () => {
      fallbackUsed = true;
      return true;
    },
  });
  assert.equal(ok, true);
  assert.deepEqual(written, ["halo"]);
  assert.equal(fallbackUsed, false);
});

test("copyWithEnv falls back when the API is missing (plain HTTP)", async () => {
  const copied: string[] = [];
  const ok = await copyWithEnv("jawaban agen", {
    fallbackCopy: (text) => {
      copied.push(text);
      return true;
    },
  });
  assert.equal(ok, true);
  assert.deepEqual(copied, ["jawaban agen"]);
});

test("copyWithEnv falls back when the API rejects, and reports the fallback result", async () => {
  const ok = await copyWithEnv("x", {
    writeText: () => Promise.reject(new Error("NotAllowedError")),
    fallbackCopy: () => false,
  });
  assert.equal(ok, false);
});

test("copyWithEnv refuses empty text", async () => {
  let called = false;
  const ok = await copyWithEnv("", {
    writeText: async () => {
      called = true;
    },
    fallbackCopy: () => {
      called = true;
      return true;
    },
  });
  assert.equal(ok, false);
  assert.equal(called, false);
});
