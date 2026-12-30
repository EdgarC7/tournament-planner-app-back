import { createDefaultRequest, type TourRequest } from "../../src/services/chat/schema";

export const evaluationToday = new Date("2026-12-29T00:00:00Z");
const defaultRequest = createDefaultRequest(evaluationToday);

export const categories = [
  "dates", "count", "add-filter", "keep-state", "clear-filter", "change-dates", "noise", "lenient",
] as const;

export type Case = {
  id: string;
  category: (typeof categories)[number];
  question: string;
  current?: TourRequest;
  expect: Partial<TourRequest>;
  lenient?: boolean;
};

export const cases: Case[] = [
  { id: "d1", category: "dates", question: "plan a tour from June to August in Europe", expect: { from: "2027-06-01", to: "2027-08-31", continent: "Europe" } },
  { id: "d2", category: "dates", question: "plan a tour from March to May", expect: { from: "2027-03-01", to: "2027-05-31" } },
  { id: "d3", category: "dates", question: "tour from June 15 to July 15", expect: { from: "2027-06-15", to: "2027-07-15" } },
  { id: "d4", category: "dates", question: "tournaments in February", expect: { from: "2027-02-01", to: "2027-02-28" } },
  { id: "d5", category: "dates", question: "all of 2027", expect: { from: "2027-01-01", to: "2027-12-31" } },
  { id: "c1", category: "count", question: "I want 6 tournaments", expect: { count: 6, from: "2026-12-29", to: "2027-12-29" } },
  { id: "c2", category: "count", question: "now just 2 tournaments", expect: { count: 2 } },
  { id: "c3", category: "count", question: "three tournaments please", expect: { count: 3 } },
  { id: "a1", category: "add-filter", question: "clay court tournaments", expect: { surface: "Clay" } },
  { id: "a2", category: "add-filter", question: "only hard court tournaments", expect: { surface: "Hard" } },
  { id: "a3", category: "add-filter", question: "M25 tournaments", expect: { level: "M25" } },
  { id: "a4", category: "add-filter", question: "tournaments in Asia", expect: { continent: "Asia" } },
  { id: "a5", category: "add-filter", question: "clay tournaments in Europe in June", expect: { surface: "Clay", continent: "Europe", from: "2027-06-01", to: "2027-06-30" } },
  {
    id: "k1", category: "keep-state", question: "now in Europe",
    current: { ...defaultRequest, surface: "Clay" }, expect: { surface: "Clay", continent: "Europe" },
  },
  {
    id: "k2", category: "keep-state", question: "now 5 tournaments",
    current: { ...defaultRequest, surface: "Clay" }, expect: { surface: "Clay", count: 5 },
  },
  {
    id: "k3", category: "keep-state", question: "search again",
    current: { ...defaultRequest, surface: "Clay", continent: "Europe" }, expect: { surface: "Clay", continent: "Europe", count: 4 },
  },
  {
    id: "x1", category: "clear-filter", question: "remove the surface filter",
    current: { ...defaultRequest, surface: "Clay", continent: "Europe" }, expect: { surface: null, continent: "Europe" },
  },
  {
    id: "x2", category: "clear-filter", question: "any surface is fine",
    current: { ...defaultRequest, surface: "Clay" }, expect: { surface: null },
  },
  {
    id: "x3", category: "clear-filter", question: "any continent",
    current: { ...defaultRequest, continent: "Europe" }, expect: { continent: null },
  },
  {
    id: "x4", category: "clear-filter", question: "clear all filters",
    current: { ...defaultRequest, level: "M15", surface: "Clay", continent: "Europe" },
    expect: { level: null, surface: null, continent: null },
  },
  {
    id: "x5", category: "clear-filter", question: "switch to carpet",
    current: { ...defaultRequest, surface: "Clay" }, expect: { surface: "Carpet" },
  },
  {
    id: "m1", category: "change-dates", question: "actually, May to July",
    current: { ...defaultRequest, surface: "Clay", continent: "Europe" },
    expect: { from: "2027-05-01", to: "2027-07-31", surface: "Clay", continent: "Europe" },
  },
  {
    id: "n1", category: "noise", question: "pls put together a tour, 3 tournaments in eoropa in june",
    expect: { count: 3, continent: "Europe", from: "2027-06-01", to: "2027-06-30" },
  },
  { id: "n2", category: "noise", question: "TOURNAMENTS ON CLAY", expect: { surface: "Clay" } },
  { id: "l1", category: "lenient", question: "something in summer", expect: {}, lenient: true },
];
