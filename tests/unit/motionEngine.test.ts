import { beforeEach, describe, expect, test, vi } from "vitest";

// O motor com GSAP, Lenis e efeitos falsos: o que importa é a limpeza quando algo quebra.
const fake = vi.hoisted(() => ({
  lenisDestroy: vi.fn(),
  tickerRemove: vi.fn(),
  kill: vi.fn(),
  stopEffects: vi.fn(),
  startEffects: vi.fn(),
  startChapters: vi.fn(),
}));

vi.mock("gsap", () => ({
  gsap: {
    registerPlugin: vi.fn(),
    ticker: {
      add: vi.fn(),
      remove: fake.tickerRemove,
      lagSmoothing: vi.fn(),
    },
  },
}));
vi.mock("gsap/ScrollTrigger", () => ({
  ScrollTrigger: {
    update: vi.fn(),
    refresh: vi.fn(),
    getAll: () => [{ kill: fake.kill }],
  },
}));
vi.mock("lenis", () => ({
  default: class {
    on = vi.fn();
    resize = vi.fn();
    destroy = fake.lenisDestroy;
  },
}));
vi.mock("@/scripts/motion/anchors", () => ({
  isAtInitialHash: () => false,
  startAnchors: () => vi.fn(),
}));
vi.mock("@/scripts/motion/reading", () => ({
  holdReading: () => vi.fn(),
  keepReading: () => vi.fn(),
}));
vi.mock("@/scripts/motion/chapters", () => ({
  startChapters: fake.startChapters,
}));
vi.mock("@/scripts/motion/cursor", () => ({ startCursor: () => vi.fn() }));
vi.mock("@/scripts/motion/effects", () => ({
  startEffects: fake.startEffects,
}));

import { start } from "@/scripts/motion/engine";

const classes = new Set<string>();

beforeEach(() => {
  vi.clearAllMocks();
  classes.clear();
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", {
    documentElement: {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
      },
    },
  });
  fake.startEffects.mockReturnValue(fake.stopEffects);
  fake.startChapters.mockReturnValue(vi.fn());
});

describe("start", () => {
  test("erro no meio desfaz o que subiu e tira o motion-on", () => {
    fake.startChapters.mockImplementation(() => {
      throw new Error("quebrou");
    });
    expect(() => start()).toThrow("quebrou");
    expect(classes.has("motion-on")).toBe(false);
    expect((window as Window).__motion).toBeUndefined();
    expect(fake.stopEffects).toHaveBeenCalledOnce();
    expect(fake.kill).toHaveBeenCalled();
    expect(fake.tickerRemove).toHaveBeenCalled();
    expect(fake.lenisDestroy).toHaveBeenCalledOnce();
  });

  test("destroy pode ser chamado antes de tudo subir", () => {
    fake.startEffects.mockImplementation(() => {
      (window as Window).__motion!.destroy();
      return fake.stopEffects;
    });
    expect(() => start()).not.toThrow();
  });

  test("destroy duas vezes limpa uma vez só", () => {
    start();
    const motion = (window as Window).__motion!;
    motion.destroy();
    motion.destroy();
    expect(fake.stopEffects).toHaveBeenCalledOnce();
    expect(fake.lenisDestroy).toHaveBeenCalledOnce();
    expect(classes.has("motion-on")).toBe(false);
  });
});
