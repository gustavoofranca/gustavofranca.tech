import { describe, expect, it } from "vitest";
import { STORY_LENGTH, storyAt } from "@/lib/storyline";

const walk = Array.from({ length: 401 }, (_, i) =>
  storyAt(-1 + ((STORY_LENGTH + 2) * i) / 400),
);

describe("linha do tempo da história", () => {
  it("começa na ideia, com a caixa fechada e a pedra escondida", () => {
    expect(storyAt(-5)).toMatchObject({
      panel: 0,
      drop: 0,
      lid: 0,
      show: 0,
      cut: 0,
    });
    expect(storyAt(0.5)).toMatchObject({ panel: 0, drop: 1, lid: 0, show: 0 });
  });

  it("termina na pedra pronta, sem caixa", () => {
    expect(storyAt(STORY_LENGTH)).toMatchObject({
      panel: 3,
      show: 1,
      cut: 1,
    });
    expect(storyAt(99)).toEqual(storyAt(STORY_LENGTH));
  });

  it("nada volta atrás nem pula enquanto se rola", () => {
    for (const key of ["panel", "drop", "lid", "rise", "cut"] as const) {
      walk.slice(1).forEach((now, i) => {
        const step = now[key] - walk[i]![key];
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThan(0.12);
      });
    }
  });

  it("cada quadro fica parado tempo de ler", () => {
    for (const panel of [0, 1, 2, 3]) {
      const still = walk.filter((now) => now.panel === panel).length;
      expect(still / walk.length).toBeGreaterThan(0.08);
    }
  });

  it("a pedra só aparece com a caixa aberta e só é cortada fora dela", () => {
    for (const now of walk) {
      if (now.show > 0) expect(now.lid).toBeGreaterThan(0.3);
      if (now.cut > 0) expect(now.rise).toBe(1);
      // O corte inteiro acontece no quadro dele.
      if (now.cut > 0 && now.cut < 1) expect(now.panel).toBe(2);
    }
  });
});
