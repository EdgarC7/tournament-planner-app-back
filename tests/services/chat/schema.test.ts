import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { tourRequest } from "../../../src/services/chat/schema";
import { savedTourRequest } from "../../fixtures/tour-request";

describe("tourRequest", () => {
  it("accepts counts from 1 to 200 inclusive", () => {
    for (const [count, valid] of [[0, false], [1, true], [200, true], [201, false]] as const) {
      assert.equal(tourRequest.safeParse({ ...savedTourRequest, count }).success, valid, `count=${count}`);
    }
  });

  it("rejects non-ISO dates and impossible calendar dates", () => {
    for (const field of ["from", "to"] as const) {
      for (const date of ["02/01/2027", "2027-02-29"]) {
        assert.equal(tourRequest.safeParse({ ...savedTourRequest, [field]: date }).success, false, field + "=" + date);
      }
    }
  });

  it("rejects empty dates and empty or whitespace-only filters", () => {
    for (const field of ["from", "to", "level", "surface", "continent"] as const) {
      for (const value of ["", "   "]) {
        assert.equal(
          tourRequest.safeParse({ ...savedTourRequest, [field]: value }).success,
          false,
          `${field}=${JSON.stringify(value)}`,
        );
      }
    }
  });
});
