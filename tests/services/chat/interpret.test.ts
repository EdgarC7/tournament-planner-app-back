import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ZodError } from "zod";

import { interpretRequest } from "../../../src/services/chat/interpret";
import type { TourRequest } from "../../../src/services/chat/schema";
import { savedTourRequest } from "../../fixtures/tour-request";

describe("interpretRequest", () => {
  it("returns the tour request from valid JSON", async () => {
    const expected: TourRequest = { ...savedTourRequest, count: 2, surface: "Clay" };

    const result = await interpretRequest("Find two clay tournaments", savedTourRequest, async () =>
      JSON.stringify(expected),
    );

    assert.deepEqual(result, expected);
  });

  it("rejects malformed JSON with a SyntaxError", async () => {
    await assert.rejects(
      interpretRequest("Find a tour", savedTourRequest, async () => "{"),
      SyntaxError,
    );
  });

  it("rejects valid JSON that violates the schema with a ZodError", async () => {
    await assert.rejects(
      interpretRequest("Find a tour", savedTourRequest, async () =>
        JSON.stringify({ ...savedTourRequest, count: 0 }),
      ),
      ZodError,
    );
  });
});
