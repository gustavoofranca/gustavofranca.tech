import { describe, expect, it } from "vitest";
import { draftTexts, findDraftLeaks, isHideableTodo } from "@/lib/drafts";

const pair = (pt: string) => ({ pt, en: `${pt} (en)` });
const about = {
  principles: [{ title: pair("Título rascunho"), body: pair("Corpo") }],
  principlesTodo: "x",
  manifesto: pair("Frase ainda provisória"),
  manifestoTodo: "x",
  now: {
    studying: [pair("Estudo")],
    building: [pair("Obra")],
    reading: [pair("Livro")],
    todo: "x",
  },
};

describe("draftTexts", () => {
  it("junta os textos PT e EN de cada bloco marcado com TODO", () => {
    expect(draftTexts(about)).toEqual(
      expect.arrayContaining([
        "Título rascunho",
        "Corpo (en)",
        "Frase ainda provisória",
        "Estudo",
        "Obra (en)",
        "Livro",
      ]),
    );
  });

  it("bloco sem TODO já é texto dele: não entra", () => {
    const { principlesTodo, manifestoTodo, ...rest } = about;
    void principlesTodo;
    void manifestoTodo;
    const { todo, ...now } = about.now;
    void todo;
    expect(draftTexts({ ...rest, now })).toEqual([]);
  });
});

describe("findDraftLeaks", () => {
  it("acha o TODO(gustavo) e o rascunho, mesmo quebrado em spans", () => {
    const html =
      '<p><span data-word="Frase">Frase</span> <span>ainda</span>\n<span>provisória</span></p><!-- TODO(gustavo): x -->';
    expect(findDraftLeaks(html, ["Frase ainda provisória"])).toEqual([
      "TODO(gustavo)",
      "Frase ainda provisória",
    ]);
  });

  it("compara com as entidades do HTML decodificadas", () => {
    expect(findDraftLeaks("<p>it&#39;s a &amp; b</p>", ["it's a & b"])).toEqual(
      ["it's a & b"],
    );
  });

  it("página limpa não tem vazamento", () => {
    expect(findDraftLeaks("<p>Texto publicado</p>", ["Rascunho"])).toEqual([]);
  });
});

describe("isHideableTodo", () => {
  it("vale para os campos *Todo que a página esconde", () => {
    const about = "src/content/about.json";
    expect(isHideableTodo(about, '  "principlesTodo": "TODO")')).toBe(true);
    expect(isHideableTodo(about, '  "manifestoTodo": "x",')).toBe(true);
    expect(isHideableTodo(about, '    "todo": "x"')).toBe(true);
    expect(
      isHideableTodo("src/content/projects/lumina.en.mdx", '    todo: "x"'),
    ).toBe(true);
  });

  it("TODO em outro lugar continua derrubando o build", () => {
    expect(isHideableTodo("src/content/about.json", '  "pt": "x",')).toBe(
      false,
    );
    expect(isHideableTodo("src/content/projects/a.pt.mdx", "texto")).toBe(
      false,
    );
    expect(isHideableTodo("src/content/stack.json", '"todo": "x"')).toBe(false);
    // Só o `todo` de um item de métrica: o de fora da lista apareceria sem filtro.
    const mdx = "src/content/projects/a.pt.mdx";
    expect(isHideableTodo(mdx, 'todo: "x"')).toBe(false);
    expect(isHideableTodo(mdx, 'metricsTodo: "x"')).toBe(false);
  });
});
