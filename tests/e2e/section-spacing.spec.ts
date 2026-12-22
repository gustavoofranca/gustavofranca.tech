import { expect, test, type Page } from "@playwright/test";

// Respiro entre seções (global.css, `section-y`): entre duas seções brancas o espaço é um
// só (a segunda perde o padding-top), e depois de um bloco de cor própria (preto do Lumina)
// o respiro continua inteiro. Medido em 1280 px, nos dois idiomas.
// O projeto mobile (Pixel 7) herdaria os mesmos 1280 px e repetiria a medida do chromium:
// só o chromium roda este arquivo (o caso de 360 px abaixo cobre a tela estreita).
test.skip(({ isMobile }) => isMobile, "mesma medida do projeto chromium");
test.use({ viewport: { width: 1280, height: 900 } });

const TOLERANCE = 1.5;

async function sectionY(page: Page): Promise<number> {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.setProperty("padding-top", "clamp(4rem, 9vw, 8rem)");
    document.body.append(probe);
    const value = parseFloat(getComputedStyle(probe).paddingTop);
    probe.remove();
    return value;
  });
}

const box = async (page: Page, selector: string) => {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`sem caixa: ${selector}`);
  return found;
};
const padding = (page: Page, selector: string, side: "Top" | "Bottom") =>
  page
    .locator(selector)
    .first()
    .evaluate(
      (el, key) => parseFloat(getComputedStyle(el)[key]),
      `padding${side}` as "paddingTop" | "paddingBottom",
    );

for (const [locale, home, about] of [
  ["pt", "/", "/sobre"],
  ["en", "/en/", "/en/about"],
] as const) {
  test(`${locale}: depois do bloco preto o título de "Como eu trabalho" tem o respiro inteiro`, async ({
    page,
  }) => {
    await page.goto(home);
    const unit = await sectionY(page);
    expect(unit).toBeGreaterThan(0);
    const ink = await box(page, "section.on-ink");
    const title = await box(page, "#how-i-work-title");
    const gap = title.y - (ink.y + ink.height);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeGreaterThanOrEqual(unit - TOLERANCE);
    expect(await padding(page, "section#como-eu-trabalho", "Top")).toBeCloseTo(
      unit,
      0,
    );
  });

  test(`${locale}: home, entre a stack (cinza) e a trajetória o respiro é inteiro`, async ({
    page,
  }) => {
    await page.goto(home);
    const unit = await sectionY(page);
    // Numa medida só: o motor pode ligar entre duas e empurrar a página (seções presas).
    const gap = await page.evaluate(() => {
      const rect = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      return (
        rect("section[aria-labelledby=timeline-title]").top -
        rect("section#stack").bottom
      );
    });
    expect(gap).toBeCloseTo(0, 0);
    // Seção de cor própria não divide o respiro com a vizinha.
    expect(await padding(page, "section#stack", "Bottom")).toBeCloseTo(unit, 0);
    expect(
      await padding(page, "section[aria-labelledby=timeline-title]", "Top"),
    ).toBeCloseTo(unit, 0);
  });

  test(`${locale}: sobre, trajetória, idiomas/cursos e stack não dobram o espaço`, async ({
    page,
  }) => {
    await page.goto(about);
    const unit = await sectionY(page);
    const timeline = "section[aria-labelledby=timeline-title]";
    const group = "section[aria-labelledby=languages-title] >> xpath=..";
    const stack = "section#stack";
    const between = async (above: string, below: string) =>
      (await padding(page, above, "Bottom")) +
      (await padding(page, below, "Top"));
    expect(await between(timeline, group)).toBeCloseTo(unit, 0);
    expect(await between(group, stack)).toBeCloseTo(unit, 0);
    const a = await box(page, timeline);
    const g = await box(page, group);
    const s = await box(page, stack);
    expect(g.y - (a.y + a.height)).toBeCloseTo(0, 0);
    expect(s.y - (g.y + g.height)).toBeCloseTo(0, 0);
  });
}

// Em uma coluna (< 640 px) o espaço entre Idiomas e Cursos é o `gap-y` da grade: uma unidade
// de respiro, nem somada com padding de seção nem colada.
for (const [locale, about] of [
  ["pt", "/sobre"],
  ["en", "/en/about"],
] as const) {
  test(`${locale}: sobre em 360 px, idiomas e cursos separados por um respiro só`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(about);
    const unit = await sectionY(page);
    const languages = await box(
      page,
      "section[aria-labelledby=languages-title]",
    );
    const courses = await box(page, "section[aria-labelledby=courses-title]");
    expect(courses.y - (languages.y + languages.height)).toBeCloseTo(unit, 0);
  });
}
