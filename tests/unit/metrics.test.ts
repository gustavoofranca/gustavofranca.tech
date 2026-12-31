import { describe, expect, it } from "vitest";
import { highlightMetrics, visibleMetrics } from "@/lib/metrics";

const real: { value: string; label: string; todo?: string } = {
  value: "441",
  label: "testes",
};
const draft = { value: "XX", label: "APIs", todo: "TODO(gustavo): medir" };

describe("visibleMetrics", () => {
  it("com rascunhos escondidos, tira só os itens com todo", () => {
    expect(visibleMetrics([draft, real], true)).toEqual([real]);
  });

  it("sem esconder rascunhos, mantém todos na ordem", () => {
    expect(visibleMetrics([draft, real], false)).toEqual([draft, real]);
  });

  it("projeto sem métricas vira lista vazia", () => {
    expect(visibleMetrics(undefined, true)).toEqual([]);
  });
});

describe("highlightMetrics", () => {
  const project = (
    id: string,
    order: number,
    metrics?: { value: string; label: string; highlight?: boolean }[],
  ) => ({ id, data: { order, metrics } });

  it("junta os destaques na ordem de `order`, cada um com o slug", () => {
    const projects = [
      project("checkpoint.pt", 3, [
        { value: "381", label: "testes", highlight: true },
        { value: "3,5 ms", label: "p95", highlight: true },
      ]),
      project("sem-numeros.pt", 2),
      project("lumina.pt", 1, [
        { value: "7", label: "fora do destaque" },
        { value: "441", label: "testes", highlight: true },
      ]),
    ];
    expect(highlightMetrics(projects).map((m) => [m.slug, m.value])).toEqual([
      ["lumina", "441"],
      ["checkpoint", "381"],
      ["checkpoint", "3,5 ms"],
    ]);
    expect(projects[0]?.id).toBe("checkpoint.pt");
  });

  it("sem destaque, lista vazia", () => {
    expect(highlightMetrics([project("a.pt", 1)])).toEqual([]);
  });
});
