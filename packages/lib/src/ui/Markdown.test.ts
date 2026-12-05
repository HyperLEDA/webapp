import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Markdown } from "./Markdown";

const katexCss = readFileSync(
  createRequire(import.meta.url).resolve("katex/dist/katex.css"),
  "utf8",
);

function render(source: string, blocks = false): string {
  return renderToStaticMarkup(
    createElement(Markdown, { blocks, children: source }),
  );
}

it("renders inline code without fence characters", () => {
  const html = render("use `pgc` here");
  expect(html).toContain("<code>pgc</code>");
  expect(html).not.toContain("`");
});

it("leaves untagged fences unhighlighted", () => {
  const html = render("```\nACRONYM identifier\n```", true);
  expect(html).toContain("<pre");
  expect(html).toContain("ACRONYM identifier");
  expect(html).not.toContain("hljs");
});

it("highlights fenced code when a language is set", () => {
  const html = render("```sql\nSELECT 1\n```", true);
  expect(html).toContain("hljs");
  expect(html).toContain("SELECT");
  expect(html).not.toContain("```");
});

it("renders inline and display math with katex", () => {
  const inline = render("$E = mc^2$", true);
  expect(inline).toContain("katex");
  expect(inline).not.toContain("$E");

  const block = render("$$\na^2+b^2\n$$", true);
  expect(block).toContain("katex-display");
});

it("loads a KaTeX stylesheet that matches the rendered classes", () => {
  const html = render(
    String.raw`$\sigma_{\mathrm{RA}}\cos(\mathrm{Dec})$`,
    true,
  );
  const classes = [...html.matchAll(/class="([^"]+)"/g)].flatMap((match) =>
    match[1].split(/\s+/),
  );
  const layoutClasses = classes.filter((name) =>
    ["base", "strut", "katex-base", "katex-strut"].includes(name),
  );
  expect(layoutClasses.length).toBeGreaterThan(0);
  for (const name of layoutClasses) {
    expect(katexCss).toContain(`.${name}`);
  }
});
