import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { cases, categories, evaluationToday, type Case } from "./eval/cases";
import { errorMessage } from "../src/services/chat/http";
import { interpretRequest } from "../src/services/chat/interpret";
import { createDefaultRequest, type TourRequest } from "../src/services/chat/schema";

type Mismatch = { field: string; expected: string | number | null; received: string | number | null };
type Attempt = {
  run: number;
  latencyMs: number;
} & (
  | { passed: boolean; received: TourRequest; mismatches: Mismatch[] }
  | { passed: false; error: string }
);
type CaseResult = Case & { current: TourRequest; attempts: Attempt[]; flaky: boolean };

function findMismatches(test: Case, received: TourRequest): Mismatch[] {
  if (test.lenient) {
    return received.from <= received.to ? [] : [
      { field: "date range", expected: "from <= to", received: `${received.from} through ${received.to}` },
    ];
  }
  const mismatches: Mismatch[] = [];
  for (const field of Object.keys(test.expect) as (keyof TourRequest)[]) {
    const expected = test.expect[field];
    if (expected !== undefined && expected !== received[field]) {
      mismatches.push({ field, expected, received: received[field] });
    }
  }
  return mismatches;
}

async function evaluate(test: Case, current: TourRequest, run: number): Promise<Attempt> {
  const start = performance.now();
  try {
    const received = await interpretRequest(test.question, current, undefined, evaluationToday);
    const latencyMs = performance.now() - start;
    const mismatches = findMismatches(test, received);
    return { run, latencyMs, received, mismatches, passed: mismatches.length === 0 };
  } catch (error) {
    return { run, latencyMs: performance.now() - start, passed: false, error: errorMessage(error) };
  }
}

function printAttempt(id: string, attempt: Attempt, runs: number) {
  const status = attempt.passed ? "PASS" : "FAIL";
  const run = runs > 1 ? ` (run ${attempt.run}/${runs})` : "";
  const detail = "error" in attempt ? ` error ${JSON.stringify(attempt.error)}` :
    attempt.mismatches.map(({ field, expected, received }) =>
      ` ${field} expected ${JSON.stringify(expected)}, received ${JSON.stringify(received)}`,
    ).join(";");
  console.log(`${status} ${id}${run} ${attempt.latencyMs.toFixed(0)} ms${detail}`);
}

function summarize(results: CaseResult[]) {
  const attempts = results.flatMap(({ attempts }) => attempts);
  const latencies = attempts.map(({ latencyMs }) => latencyMs).sort((a, b) => a - b);
  const counts = (samples: Attempt[]) => ({
    passed: samples.filter(({ passed }) => passed).length,
    total: samples.length,
  });
  const byCategory = categories.flatMap((category) => {
    const samples = results.filter((test) => test.category === category).flatMap(({ attempts }) => attempts);
    return samples.length ? [{ category, ...counts(samples) }] : [];
  });
  return {
    ...counts(attempts),
    byCategory,
    averageLatencyMs: latencies.reduce((sum, latency) => sum + latency, 0) / latencies.length,
    p95LatencyMs: latencies[Math.ceil(latencies.length * 0.95) - 1],
    casesWithErrors: results.filter(({ attempts }) => attempts.some((attempt) => "error" in attempt)).length,
    flakyCases: results.filter(({ flaky }) => flaky).map(({ id }) => id),
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      runs: { type: "string", default: "1" },
      model: { type: "string" },
      only: { type: "string" },
    },
  });
  const runs = Number(values.runs);
  if (!/^\d+$/.test(values.runs) || !Number.isSafeInteger(runs) || runs < 1) {
    throw new Error("--runs must be a positive integer.");
  }
  if (values.model !== undefined) {
    if (!values.model.trim()) throw new Error("--model must be a non-empty model name.");
    process.env.GEMINI_MODEL = values.model;
  }
  const selected = cases.filter(({ category }) => values.only === undefined || category === values.only);
  if (selected.length === 0) throw new Error(`--only must be one of ${categories.join(", ")}.`);

  const model = process.env.GEMINI_MODEL?.trim() || null;
  const timestamp = new Date().toISOString();
  const today = evaluationToday.toISOString().slice(0, 10);
  const defaultRequest = createDefaultRequest(evaluationToday);
  const results: CaseResult[] = [];
  console.log(`Evaluating ${model ?? "(GEMINI_MODEL unset)"} on ${selected.length} cases, ${runs} run(s) per case, with today set to ${today}.`);
  for (const test of selected) {
    const current = test.current ?? defaultRequest;
    const attempts: Attempt[] = [];
    for (let run = 1; run <= runs; run++) {
      const attempt = await evaluate(test, current, run);
      attempts.push(attempt);
      printAttempt(test.id, attempt, runs);
    }
    const outcomes = attempts.map((attempt) =>
      JSON.stringify("error" in attempt ? { error: attempt.error } : attempt.received),
    );
    const flaky = new Set(outcomes).size > 1;
    if (flaky) console.log(`FLAKY ${test.id}`);
    results.push({ ...test, current, attempts, flaky });
  }

  const summary = summarize(results);
  console.log(`\nScore ${summary.passed}/${summary.total} (${(100 * summary.passed / summary.total).toFixed(1)}%)`);
  for (const { category, passed, total } of summary.byCategory) console.log(`  ${category} ${passed}/${total}`);
  console.log(`Average latency ${summary.averageLatencyMs.toFixed(0)} ms, p95 ${summary.p95LatencyMs.toFixed(0)} ms`);
  console.log(`Cases that threw errors ${summary.casesWithErrors}/${results.length}`);
  if (runs > 1) console.log(`Flaky cases ${summary.flakyCases.join(", ") || "none"}`);

  const filenameModel = (model ?? "unset-model").replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 120);
  const filename = `${filenameModel}-${timestamp}.json`;
  const directory = new URL("./eval/results/", import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL(`./${filename}`, directory), JSON.stringify({ model, timestamp, today, runs, summary, results }, null, 2) + "\n");
  console.log(`Results written to scripts/eval/results/${filename}`);
}

main().catch((error: unknown) => console.error(errorMessage(error)));
