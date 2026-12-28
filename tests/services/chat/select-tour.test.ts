import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectTour } from "../../../src/services/chat/select-tour";

// Helper: builds a minimal tournament. Only the dates and an id to identify it matter.
const event = (id: string, startDate: string, endDate: string) => ({ id, startDate, endDate });
const ids = (events: { id: string }[]) => events.map((e) => e.id);

describe("selectTour", () => {
  describe("basic cases", () => {
    it("returns an empty list when there are no candidates", () => {
      assert.deepEqual(selectTour([], 4), []);
    });

    it("returns the only candidate", () => {
      const a = event("A", "2027-03-01", "2027-03-05");
      assert.deepEqual(selectTour([a], 4), [a]);
    });

    it("sorts chronologically even when the input is out of order", () => {
      const a = event("A", "2027-03-01", "2027-03-05");
      const b = event("B", "2027-03-10", "2027-03-14");
      const c = event("C", "2027-03-20", "2027-03-24");
      assert.deepEqual(ids(selectTour([c, a, b], 10)), ["A", "B", "C"]);
    });
  });

  describe("overlaps", () => {
    it("skips a tournament that overlaps the previous one", () => {
      const a = event("A", "2027-03-01", "2027-03-07");
      const b = event("B", "2027-03-05", "2027-03-10");
      assert.deepEqual(ids(selectTour([a, b], 10)), ["A"]);
    });

    it("treats a start on the same day the other ends as an overlap", () => {
      const a = event("A", "2027-03-01", "2027-03-07");
      const b = event("B", "2027-03-07", "2027-03-10");
      assert.deepEqual(ids(selectTour([a, b], 10)), ["A"]);
    });

    it("accepts a tournament that starts the day after the previous one ends", () => {
      const a = event("A", "2027-03-01", "2027-03-07");
      const b = event("B", "2027-03-08", "2027-03-10");
      assert.deepEqual(ids(selectTour([a, b], 10)), ["A", "B"]);
    });

    it("compares dates correctly across a year boundary", () => {
      const a = event("A", "2027-12-28", "2028-01-02");
      const overlaps = event("B", "2028-01-02", "2028-01-05");
      const fits = event("C", "2028-01-03", "2028-01-06");
      assert.deepEqual(ids(selectTour([a, overlaps, fits], 10)), ["A", "C"]);
    });
  });

  describe("strategy: earliest finish first", () => {
    it("prefers several short tournaments over one long tournament that blocks them", () => {
      const long = event("LONG", "2027-03-01", "2027-03-31");
      const s1 = event("S1", "2027-03-02", "2027-03-05");
      const s2 = event("S2", "2027-03-10", "2027-03-14");
      const s3 = event("S3", "2027-03-20", "2027-03-24");
      assert.deepEqual(ids(selectTour([long, s1, s2, s3], 10)), ["S1", "S2", "S3"]);
    });

    it("picks the one that starts earlier when two end on the same day", () => {
      const early = event("EARLY", "2027-03-01", "2027-03-10");
      const late = event("LATE", "2027-03-08", "2027-03-10");
      assert.deepEqual(ids(selectTour([late, early], 10)), ["EARLY"]);
    });
  });

  describe("requested count", () => {
    const five = [
      event("A", "2027-03-01", "2027-03-03"),
      event("B", "2027-03-05", "2027-03-07"),
      event("C", "2027-03-09", "2027-03-11"),
      event("D", "2027-03-13", "2027-03-15"),
      event("E", "2027-03-17", "2027-03-19"),
    ];

    it("returns only `count` tournaments", () => {
      assert.deepEqual(ids(selectTour(five, 2)), ["A", "B"]);
    });

    it("returns every tournament that fits when `count` is larger", () => {
      assert.equal(selectTour(five, 100).length, 5);
    });

    it("returns exactly `count` when that many are available", () => {
      assert.equal(selectTour(five, 5).length, 5);
    });
  });

  describe("function properties", () => {
    it("does not modify the original list", () => {
      const input = [
        event("B", "2027-03-10", "2027-03-14"),
        event("A", "2027-03-01", "2027-03-05"),
      ];
      const copy = structuredClone(input);
      selectTour(input, 10);
      assert.deepEqual(input, copy);
    });

    it("keeps the other fields of each tournament", () => {
      const rich = { id: "A", name: "Heilbronn Open", city: "Heilbronn", startDate: "2027-06-16", endDate: "2027-06-20" };
      const [selected] = selectTour([rich], 1);
      assert.equal(selected.name, "Heilbronn Open");
      assert.equal(selected.city, "Heilbronn");
    });
  });
});