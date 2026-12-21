import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aboutExtrasSchema,
  manifestoFor,
  nowFor,
  principlesFor,
} from "@/lib/aboutExtras";

// Valida o about.json de verdade: o schema e os seletores rodam sobre o arquivo
// que o site publica, sem precisar do runtime do Astro.
const about = aboutExtrasSchema.parse(
  JSON.parse(readFileSync("src/content/about.json", "utf8")),
);

describe("principlesFor", () => {
  it.each(["pt", "en"] as const)("devolve 4 princípios em %s", (locale) => {
    const items = principlesFor(about, locale);
    expect(items).toHaveLength(4);
    for (const { title, body } of items) {
      expect(title.trim()).not.toBe("");
      expect(body.trim()).not.toBe("");
    }
  });
});

describe("manifestoFor", () => {
  it.each(["pt", "en"] as const)("não é vazio em %s", (locale) => {
    expect(manifestoFor(about, locale).trim()).not.toBe("");
  });
});

describe("nowFor", () => {
  it.each(["pt", "en"] as const)(
    "tem data YYYY-MM e 1 a 3 itens (%s)",
    (locale) => {
      const now = nowFor(about, locale);
      expect(now.updated).toMatch(/^\d{4}-\d{2}$/);
      for (const list of [now.studying, now.building, now.reading]) {
        expect(list.length).toBeGreaterThanOrEqual(1);
        expect(list.length).toBeLessThanOrEqual(3);
      }
    },
  );
});
