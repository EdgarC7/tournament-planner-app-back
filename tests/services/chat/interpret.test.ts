import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ZodError } from "zod";

import { interpretRequest } from "../../../src/services/chat/interpret";
import { defaultRequest, type TourRequest } from "../../../src/services/chat/schema";

describe("interpretRequest", () => {
  it("returns the tour request from valid JSON", async () => {
    const expected: TourRequest = { ...defaultRequest, count: 2, surface: "Clay" };

    const result = await interpretRequest("Find two clay tournaments", defaultRequest, async () =>
      JSON.stringify(expected),
    );

    assert.deepEqual(result, expected);
  });

  it("rejects malformed JSON with a SyntaxError", async () => {
    await assert.rejects(
      interpretRequest("Find a tour", defaultRequest, async () => "{"),
      SyntaxError,
    );
  });

  it("rejects valid JSON that violates the schema with a ZodError", async () => {
    await assert.rejects(
      interpretRequest("Find a tour", defaultRequest, async () =>
        JSON.stringify({ ...defaultRequest, count: 0 }),
      ),
      ZodError,
    );
  });
});
