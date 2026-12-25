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
    "tem data YYYY-MM, algum estudo e até 3 itens por lista (%s)",
    (locale) => {
      const now = nowFor(about, locale);
      if (!now) throw new Error("sem o modo de esconder, o bloco sempre vem");
      expect(now.updated).toMatch(/^\d{4}-\d{2}$/);
      expect(now.studying.length).toBeGreaterThanOrEqual(1);
      for (const list of [now.studying, now.building, now.reading]) {
        expect(list.length).toBeLessThanOrEqual(3);
      }
    },
  );

  it("Construindo e Lendo podem faltar", () => {
    const { updated, studying } = about.now;
    const partial = aboutExtrasSchema.parse({
      ...about,
      now: { updated, studying },
    });
    expect(nowFor(partial, "pt")).toMatchObject({ building: [], reading: [] });
  });
});

describe("rascunhos escondidos", () => {
  const draft = {
    ...about,
    principlesTodo: "x",
    manifestoTodo: "x",
    now: { ...about.now, todo: "x" },
  };

  it("bloco com TODO some", () => {
    expect(principlesFor(draft, "pt", true)).toEqual([]);
    expect(manifestoFor(draft, "pt", true)).toBe("");
    expect(nowFor(draft, "pt", true)).toBeUndefined();
  });

  it("bloco sem TODO aparece mesmo com o modo ligado", () => {
    const done = aboutExtrasSchema.parse({
      facts: about.facts,
      principles: about.principles,
      manifesto: about.manifesto,
      now: { ...about.now, todo: undefined },
    });
    expect(principlesFor(done, "pt", true)).toHaveLength(4);
    expect(manifestoFor(done, "pt", true)).not.toBe("");
    expect(nowFor(done, "pt", true)).toBeDefined();
  });
});
