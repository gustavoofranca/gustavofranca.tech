import { describe, expect, it } from "vitest";
import { Pace, STEPS, isModest } from "@/scripts/gem/pace";

const run = (pace: Pace, ms: number, frames: number) => {
  let changes = 0;
  for (let i = 0; i < frames; i += 1) if (pace.frame(ms)) changes += 1;
  return changes;
};

describe("ritmo do rubi", () => {
  it("começa no topo numa placa boa e mais embaixo numa modesta", () => {
    expect(new Pace(false).step).toBe(0);
    expect(new Pace(true).step).toBeGreaterThan(0);
  });

  it("desce rápido quando os quadros atrasam", () => {
    const pace = new Pace(false);
    expect(run(pace, 40, 20)).toBeGreaterThan(0);
    expect(pace.step).toBeGreaterThan(0);
  });

  it("não desce por um engasgo só", () => {
    const pace = new Pace(false);
    run(pace, 16.7, 60);
    run(pace, 60, 3);
    run(pace, 16.7, 60);
    expect(pace.step).toBe(0);
  });

  it("ignora a volta de uma aba escondida", () => {
    const pace = new Pace(false);
    expect(run(pace, 5000, 40)).toBe(0);
  });

  it("nunca passa do último degrau", () => {
    const pace = new Pace(false);
    run(pace, 60, 2000);
    expect(pace.step).toBe(STEPS.length - 1);
  });

  it("sobe devagar quando sobra folga", () => {
    const pace = new Pace(true);
    const start = pace.step;
    run(pace, 16.7, 60);
    expect(pace.step).toBe(start);
    run(pace, 16.7, 600);
    expect(pace.step).toBeLessThan(start);
  });

  it("não volta a um degrau que já falhou", () => {
    const pace = new Pace(false);
    run(pace, 40, 12);
    expect(pace.step).toBe(1);
    // Um minuto liso: tentaria o topo se ele não estivesse vetado.
    run(pace, 16.7, 3600);
    expect(pace.step).toBe(1);
  });
});

describe("placa de vídeo", () => {
  it.each([
    "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "Adreno (TM) 619",
    "Mali-G57 MC2",
    "PowerVR Rogue GE8320",
  ])("modesta: %s", (name) => expect(isModest(name)).toBe(true));

  it.each([
    "ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0)",
    "ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
    "ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11 vs_5_0 ps_5_0)",
    "Apple GPU",
    "",
  ])("boa ou desconhecida: %s", (name) => expect(isModest(name)).toBe(false));
});
