import { expect, it } from "vitest";

import { isBibcode } from "./links";

it("accepts ADS bibcodes", () => {
  expect(isBibcode("2024AJ....167...31O")).toBe(true);
  expect(isBibcode("2014A&A...570A..13M")).toBe(true);
  expect(isBibcode("2024arXiv240411942F")).toBe(true);
});

it("rejects internal bibliography names", () => {
  expect(isBibcode("LEDA notes")).toBe(false);
  expect(isBibcode("internal communication")).toBe(false);
  expect(isBibcode("123456")).toBe(false);
  expect(isBibcode("")).toBe(false);
});
