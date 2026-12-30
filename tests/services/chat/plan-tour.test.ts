import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PlanTourError, planTour } from "../../../src/services/chat/plan-tour";
import type { Chat } from "../../../src/services/chat/llm";
import { catalogLimit, tourRequest, type TourRequest } from "../../../src/services/chat/schema";
import { savedTourRequest } from "../../fixtures/tour-request";
// Type-only imports: they disappear at runtime, so the tests never open a database connection.
import type { CatalogQuery, CatalogTournament } from "../../../src/services/tournament-catalog";

// ---------- Helpers ----------

const request = (overrides: Partial<TourRequest> = {}): TourRequest => ({ ...savedTourRequest, ...overrides });

// A fake tournament. Only the id and the dates matter for these tests.
const tournament = (id: string, startDate: string, endDate: string): CatalogTournament => ({
  id,
  name: `Tournament ${id}`,
  level: "M15",
  surface: "Clay",
  city: "City",
  countryCode: "ESP",
  countryName: "Spain",
  continent: "Europe",
  startDate,
  endDate,
  registrationDeadline: null,
  isActive: true,
});

// Builds fake dependencies and records how they were called.
function setup(options: { interpreted?: TourRequest; tournaments?: CatalogTournament[] } = {}) {
  const interpretCalls: { question: string; current: TourRequest; chat?: Chat }[] = [];
  const queries: CatalogQuery[] = [];

  const deps = {
    interpret: async (question: string, current: TourRequest, chat?: Chat) => {
      interpretCalls.push({ question, current, chat });
      return options.interpreted ?? request();
    },
    findTournaments: async (query: CatalogQuery) => {
      queries.push(query);
      return options.tournaments ?? [];
    },
  };

  return { deps, interpretCalls, queries };
}

const ids = (events: { id: string }[]) => events.map((e) => e.id);

// The saved request fixture covers this range, so most messages end with it.
const range = "between 2027-02-01 and 2027-04-30";

// ---------- Tests ----------

describe("planTour", () => {
  describe("successful plan", () => {
    it("returns the interpreted request, the selected tournaments and a summary message", async () => {
      const interpreted = request({ from: "2027-03-01", to: "2027-04-30", count: 2, surface: "Clay" });
      const { deps } = setup({
        interpreted,
        tournaments: [
          tournament("A", "2027-03-02", "2027-03-06"),
          tournament("B", "2027-03-10", "2027-03-14"),
          tournament("C", "2027-03-20", "2027-03-24"),
        ],
      });

      const result = await planTour({ message: "2 clay tournaments in March and April" }, deps);

      assert.deepEqual(result.request, interpreted);
      assert.deepEqual(ids(result.tournaments), ["A", "B"]);
      assert.equal(result.candidateCount, 3);
      assert.equal(result.message, "2 tournaments between 2027-03-01 and 2027-04-30 (Clay).");
    });

    it("sends the date range and the filters to the catalog", async () => {
      const { deps, queries } = setup({
        interpreted: request({
          from: "2027-06-01", to: "2027-08-31", level: "M25", surface: "Clay", continent: "Europe",
        }),
      });

      await planTour({ message: "anything" }, deps);

      assert.deepEqual(queries, [{
        from: "2027-06-01",
        to: "2027-08-31",
        level: "M25",
        surface: "Clay",
        continent: "Europe",
        limit: catalogLimit,
      }]);
    });

    it("lists the active filters in the message", async () => {
      const { deps } = setup({
        interpreted: request({ count: 2, level: "M15", surface: "Clay", continent: "Europe" }),
        tournaments: [
          tournament("A", "2027-03-02", "2027-03-06"),
          tournament("B", "2027-03-10", "2027-03-14"),
        ],
      });

      const result = await planTour({ message: "anything" }, deps);

      assert.equal(result.message, `2 tournaments ${range} (M15, Clay, Europe).`);
    });
  });

  describe("how the previous request is used", () => {
    it("uses the injected date for the prompt and the one-year default range", async () => {
      const today = new Date("2028-02-29T12:00:00Z");
      const expected = request({ from: "2028-02-29", to: "2029-02-28" });

      const result = await planTour({ message: "find tournaments" }, {
        now: () => today,
        chat: async (system, input) => {
          assert.match(system, /Today's date is 2028-02-29\./);
          assert.deepEqual(input, { question: "find tournaments", current: expected });
          return JSON.stringify(expected);
        },
        findTournaments: async () => [],
      });

      assert.deepEqual(result.request, expected);
    });

    it("gives the previous request to the interpreter as context", async () => {
      const previous = request({ surface: "Clay", continent: "Europe" });
      const { deps, interpretCalls } = setup();

      await planTour({ message: "now 6 tournaments", request: previous }, deps);

      assert.deepEqual(interpretCalls[0].current, previous);
    });

    it("forwards the chat function to the interpreter", async () => {
      const fakeChat: Chat = async () => "{}";
      const { deps, interpretCalls } = setup();

      await planTour({ message: "anything" }, { ...deps, chat: fakeChat });

      assert.equal(interpretCalls[0].chat, fakeChat);
    });
  });

  describe("summary messages", () => {
    it("explains that nothing matched and still returns the request", async () => {
      const interpreted = request({ surface: "Grass" });
      const { deps } = setup({ interpreted, tournaments: [] });

      const result = await planTour({ message: "grass tournaments" }, deps);

      assert.deepEqual(result.tournaments, []);
      assert.equal(result.candidateCount, 0);
      assert.deepEqual(result.request, interpreted); // the app can keep it so the user can adjust
      assert.equal(
        result.message,
        `No tournaments match ${range} (Grass). Try a wider date range or fewer filters.`,
      );
    });

    it("uses the singular when exactly one tournament was requested and found", async () => {
      const { deps } = setup({
        interpreted: request({ count: 1 }),
        tournaments: [tournament("A", "2027-03-02", "2027-03-06")],
      });

      const result = await planTour({ message: "anything" }, deps);

      assert.equal(result.message, `1 tournament ${range}.`);
    });

    describe("when fewer tournaments than requested are returned", () => {
      it("blames the catalog when it has fewer matches than requested", async () => {
        const { deps } = setup({
          interpreted: request({ count: 4 }),
          tournaments: [
            tournament("A", "2027-03-02", "2027-03-06"),
            tournament("B", "2027-03-10", "2027-03-14"),
          ],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.deepEqual(ids(result.tournaments), ["A", "B"]);
        assert.equal(result.candidateCount, 2);
        assert.equal(result.message, `Only 2 tournaments found ${range}. Try a wider date range or fewer filters.`);
      });

      it("uses the singular when the catalog has a single match", async () => {
        const { deps } = setup({
          interpreted: request({ count: 4 }),
          tournaments: [tournament("A", "2027-03-02", "2027-03-06")],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.equal(result.message, `Only 1 tournament found ${range}. Try a wider date range or fewer filters.`);
      });

      it("blames both when the catalog is short and some of its matches overlap", async () => {
        const { deps } = setup({
          interpreted: request({ count: 4 }),
          tournaments: [
            tournament("A", "2027-03-01", "2027-03-07"),
            tournament("B", "2027-03-05", "2027-03-10"), // overlaps A
            tournament("C", "2027-03-20", "2027-03-24"),
          ],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.deepEqual(ids(result.tournaments), ["A", "C"]);
        assert.equal(result.candidateCount, 3);
        assert.equal(result.message, `Only 3 tournaments found ${range}, and 2 of them fit without overlapping dates.`);
      });

      it("blames overlapping dates when the catalog has enough matches", async () => {
        const { deps } = setup({
          interpreted: request({ count: 3 }),
          tournaments: [
            tournament("A", "2027-03-01", "2027-03-07"),
            tournament("B", "2027-03-05", "2027-03-10"), // overlaps A
            tournament("C", "2027-03-20", "2027-03-24"),
            tournament("D", "2027-03-22", "2027-03-26"), // overlaps C
          ],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.deepEqual(ids(result.tournaments), ["A", "C"]);
        assert.equal(result.candidateCount, 4);
        assert.equal(result.message, `2 of 3 requested tournaments fit without overlapping dates ${range}.`);
      });

      it("blames overlapping dates when the catalog has exactly as many matches as requested", async () => {
        const { deps } = setup({
          interpreted: request({ count: 2 }),
          tournaments: [
            tournament("A", "2027-03-01", "2027-03-07"),
            tournament("B", "2027-03-05", "2027-03-10"), // overlaps A
          ],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.deepEqual(ids(result.tournaments), ["A"]);
        assert.equal(result.message, `1 of 2 requested tournaments fit without overlapping dates ${range}.`);
      });

      it("keeps the active filters in these messages", async () => {
        const { deps } = setup({
          interpreted: request({ count: 4, surface: "Clay", continent: "Europe" }),
          tournaments: [tournament("A", "2027-03-02", "2027-03-06")],
        });

        const result = await planTour({ message: "anything" }, deps);

        assert.equal(
          result.message,
          `Only 1 tournament found ${range} (Clay, Europe). Try a wider date range or fewer filters.`,
        );
      });
    });
  });

  describe("errors", () => {
    it("rejects with invalid_range when the end date is before the start date", async () => {
      const { deps, queries } = setup({ interpreted: request({ from: "2027-05-01", to: "2027-04-01" }) });

      await assert.rejects(planTour({ message: "anything" }, deps), (error: unknown) => {
        assert.ok(error instanceof PlanTourError);
        assert.equal(error.code, "invalid_range");
        return true;
      });
      assert.equal(queries.length, 0); // it never reached the database
    });

    it("rejects with interpretation_failed when the model returns invalid JSON", async () => {
      const { deps, queries } = setup();
      const syntaxError = new SyntaxError("Unexpected token");
      deps.interpret = async () => { throw syntaxError; };

      await assert.rejects(planTour({ message: "anything" }, deps), (error: unknown) => {
        assert.ok(error instanceof PlanTourError);
        assert.equal(error.code, "interpretation_failed");
        assert.equal(error.cause, syntaxError);
        return true;
      });
      assert.equal(queries.length, 0);
    });

    it("rejects with interpretation_failed when the model's JSON does not match the schema", async () => {
      const parsed = tourRequest.safeParse({ from: "not a date" });
      assert.equal(parsed.success, false);
      const { deps } = setup();
      deps.interpret = async () => { throw parsed.error; };

      await assert.rejects(planTour({ message: "anything" }, deps), (error: unknown) => {
        assert.ok(error instanceof PlanTourError);
        assert.equal(error.code, "interpretation_failed");
        return true;
      });
    });

    it("lets model provider errors through without wrapping them", async () => {
      const providerError = new Error("Gemini request failed: 429");
      const { deps, queries } = setup();
      deps.interpret = async () => { throw providerError; };

      await assert.rejects(planTour({ message: "anything" }, deps), (error: unknown) => {
        assert.equal(error, providerError);
        assert.ok(!(error instanceof PlanTourError));
        return true;
      });
      assert.equal(queries.length, 0);
    });

    it("lets database errors through without wrapping them", async () => {
      const databaseError = new Error("connection refused");
      const { deps } = setup();
      deps.findTournaments = async () => { throw databaseError; };

      await assert.rejects(planTour({ message: "anything" }, deps), (error: unknown) => {
        assert.equal(error, databaseError);
        return true;
      });
    });
  });
});
