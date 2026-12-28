import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cleanSchema } from "../../../src/services/chat/gemini";

describe("cleanSchema", () => {
  it("removes $schema and pattern recursively while preserving other values", () => {
    const date = { type: "string", format: "date", pattern: "^test$" };
    const schema = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        date: { anyOf: [date, { type: "null" }] },
        count: { type: "integer", minimum: 1 },
      },
      required: ["date"],
      additionalProperties: false,
    };

    assert.deepEqual(cleanSchema(schema), {
      type: "object",
      properties: {
        date: { anyOf: [{ type: "string", format: "date" }, { type: "null" }] },
        count: { type: "integer", minimum: 1 },
      },
      required: ["date"],
      additionalProperties: false,
    });
    assert.equal(date.pattern, "^test$");
  });
});
