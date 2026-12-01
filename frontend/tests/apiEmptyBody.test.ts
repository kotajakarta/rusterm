import assert from "node:assert/strict";
import { test } from "node:test";
import { api } from "../src/api.ts";

test("dbCreateDatabase resolves when server returns 201 with empty body", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (): Promise<Response> => new Response(null, { status: 201 });
  try {
    await assert.doesNotReject(api.dbCreateDatabase(1, "newdb"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
