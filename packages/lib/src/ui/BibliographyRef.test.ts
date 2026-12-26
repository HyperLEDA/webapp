import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { BibliographyRef } from "./BibliographyRef";

function render(code: string): string {
  return renderToStaticMarkup(createElement(BibliographyRef, { code }));
}

it("links ADS bibcodes to the publication abstract", () => {
  const html = render("2024AJ....167...31O");
  expect(html).toContain(
    'href="https://scixplorer.org/abs/2024AJ....167...31O/abstract"',
  );
  expect(html).toContain("2024AJ....167...31O");
});

it("renders non-bibcode bibliography names as plain text", () => {
  const html = render("internal communication");
  expect(html).toBe("<span>internal communication</span>");
  expect(html).not.toContain("href=");
});
