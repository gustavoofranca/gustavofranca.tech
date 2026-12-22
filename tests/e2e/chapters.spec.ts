import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { drawsBySoftware } from "./helpers/renderer";

// Cor por capítulo (src/scripts/motion/chapters.ts e tokens.css). Sem JS cada seção pinta
// o próprio fundo; com movimento o body pinta a página pelo capítulo em vista.

const BG = {
  paper: "rgb(255, 255, 255)",
  ink: "rgb(0, 0, 0)",
  accent: "rgb(208, 12, 80)",
  "surface-2": "rgb(241, 240, 238)",
} as const;
type Chapter = keyof typeof BG;
const WHITE = BG.paper;
const BLACK = BG.ink;
const FG: Record<Chapter, string> = {
  paper: BLACK,
  ink: WHITE,
  accent: WHITE,
  "surface-2": BLACK,
};

function contrast(a: string, b: string): number {
  const luminance = (color: string) => {
    const [r = 0, g = 0, bl = 0] = (color.match(/\d+(\.\d+)?/g) ?? [])
      .slice(0, 3)
      .map((v) => {
        const c = Number(v) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => y - x,
  );
  return (light + 0.05) / (dark + 0.05);
}

const style = (page: Page, selector: string, pseudo?: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, pse) => {
      const s = getComputedStyle(el, pse);
      return { bg: s.backgroundColor, color: s.color };
    }, pseudo);

const chapters = (page: Page) =>
  page
    .locator("[data-chapter]")
    .evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).dataset["chapter"] as Chapter),
    );

async function openWithEngine(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
  // Sem placa de vídeo o carrossel vira lista logo depois do load e a página encolhe.
  if (await drawsBySoftware(page)) {
    await expect(page.locator("[data-carousel]")).toHaveAttribute(
      "data-carousel-flat",
      "",
    );
  }
}

// Põe o topo do capítulo um pouco acima da linha de 55% da janela.
async function scrollToChapter(page: Page, index: number) {
  await page.evaluate((i) => {
    window.__motion?.lenis?.resize();
    const el = document.querySelectorAll("[data-chapter]")[i]!;
    const top = el.getBoundingClientRect().top + scrollY;
    const y = Math.max(0, top - innerHeight * 0.4);
    const lenis = window.__motion?.lenis;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo({ top: y, behavior: "instant" });
  }, index);
}

test.describe("com movimento", () => {
  test.use({ reducedMotion: "no-preference" });

  test("o Lumina deixa a página preta em até 600 ms", async ({ page }) => {
    await openWithEngine(page);
    await expect(page.locator("body")).toHaveCSS("background-color", WHITE);
    const index = (await chapters(page)).indexOf("ink");
    await scrollToChapter(page, index);
    await expect(page.locator("body")).toHaveCSS("background-color", BLACK, {
      timeout: 600,
    });
  });

  for (const path of ["/", "/en/"]) {
    test(`${path}: fundo, texto, cabeçalho e seleção seguem cada capítulo`, async ({
      page,
    }) => {
      test.slow();
      await openWithEngine(page, path);
      const list = await chapters(page);
      expect(list).toContain("surface-2");
      expect(list.at(-1)).toBe("ink");
      for (const [index, chapter] of list.entries()) {
        await scrollToChapter(page, index);
        await expect(page.locator("html")).toHaveAttribute(
          "data-chapter-now",
          chapter,
        );
        await expect(page.locator("body")).toHaveCSS(
          "background-color",
          BG[chapter],
        );
        await expect(page.locator("body")).toHaveCSS("color", FG[chapter]);
        // O cabeçalho copia as cores: opaco, para o texto não passar por trás.
        const header = page.locator("body > header");
        await expect(header).toHaveCSS("background-color", BG[chapter]);
        for (const item of await header.locator("a, button").all()) {
          await expect(item).toHaveCSS("color", FG[chapter]);
        }
        expect(contrast(FG[chapter], BG[chapter])).toBeGreaterThanOrEqual(4.5);
        // A seção fica transparente e o texto secundário dela segue a página.
        const section = page.locator("[data-chapter]").nth(index);
        await expect(section).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        const muted = (await style(page, "body > footer > div")).color;
        expect(contrast(muted, BG[chapter])).toBeGreaterThanOrEqual(4.5);
        const selection = await style(page, "h2", "::selection");
        expect(selection).toEqual(
          FG[chapter] === BLACK
            ? { bg: BG.accent, color: WHITE }
            : { bg: WHITE, color: BLACK },
        );
        const bar = await style(page, "[data-testid=reading-progress]");
        expect(bar.bg).toBe(chapter === "accent" ? WHITE : BG.accent);
      }
    });
  }

  test("a home não pula enquanto é rolada (CLS < 0,05)", async ({ page }) => {
    await page.addInitScript(() => {
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries() as unknown as {
          value: number;
          hadRecentInput: boolean;
        }[]) {
          if (entry.hadRecentInput) continue;
          const root = document.documentElement;
          root.dataset["cls"] = String(
            Number(root.dataset["cls"] ?? 0) + entry.value,
          );
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await openWithEngine(page);
    for (let i = 0; i < (await chapters(page)).length; i++) {
      await scrollToChapter(page, i);
      await page.waitForTimeout(350);
    }
    const cls = await page.evaluate(() =>
      Number(document.documentElement.dataset["cls"] ?? 0),
    );
    expect(cls).toBeLessThan(0.05);
  });

  test("mudar a altura da janela mantém o trecho em leitura", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "no celular nenhuma seção prende");
    await page.setViewportSize({ width: 1280, height: 900 });
    await openWithEngine(page);
    const top = () =>
      page
        .locator("section[aria-labelledby=contact-title]")
        .evaluate((el) => Math.round(el.getBoundingClientRect().top));
    await scrollToChapter(page, (await chapters(page)).length - 1);
    const before = await top();
    // 520: as seções deixam de caber e soltam. 900: prendem de novo.
    for (const height of [520, 900]) {
      await page.setViewportSize({ width: 1280, height });
      // O ScrollTrigger remede 200 ms depois do resize e refaz as presas no quadro seguinte.
      await page.waitForTimeout(900);
      expect(Math.abs((await top()) - before), `${height}px`).toBeLessThan(3);
    }
  });

  test("título do contato e números não aparecem prontos antes de entrar", async ({
    page,
  }) => {
    await openWithEngine(page);
    for (const selector of ["#numeros [data-count]", "#contact-title"]) {
      // Logo abaixo da janela, e daí sobe devagar.
      const flashes = await page.evaluate(async (target) => {
        const el = document.querySelector<HTMLElement>(target)!;
        const lenis = window.__motion!.lenis!;
        const frame = () => new Promise(requestAnimationFrame);
        const topOf = () => el.getBoundingClientRect().top;
        lenis.resize();
        lenis.scrollTo(scrollY + topOf() - innerHeight - 40, {
          immediate: true,
          force: true,
        });
        await frame();
        await frame();
        const text = el.textContent;
        let count = 0;
        while (topOf() > innerHeight * 0.92) {
          lenis.scrollTo(scrollY + 8, { immediate: true, force: true });
          await frame();
          await frame();
          const ready =
            getComputedStyle(el).opacity === "1" && el.textContent === text;
          if (topOf() < innerHeight - 1 && ready) count++;
        }
        return count;
      }, selector);
      expect(flashes, selector).toBe(0);
    }
  });

  test("ligar o movimento reduzido devolve cada seção ao próprio fundo", async ({
    page,
  }) => {
    await openWithEngine(page);
    await scrollToChapter(page, (await chapters(page)).indexOf("ink"));
    await expect(page.locator("body")).toHaveCSS("background-color", BLACK);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator("html")).not.toHaveAttribute("data-chapter-now");
    await expect(page.locator("body")).toHaveCSS("background-color", WHITE);
    await expect(page.locator("[data-chapter=ink]").first()).toHaveCSS(
      "background-color",
      BLACK,
    );
  });
});

// Sem movimento (preferência ou sem JS) a cor é da própria seção.
for (const [name, use] of [
  ["com movimento reduzido", { reducedMotion: "reduce" }],
  ["sem JavaScript", { javaScriptEnabled: false }],
] as const) {
  test.describe(name, () => {
    test.use(use);

    test("cada seção pinta o próprio fundo e a seleção inverte", async ({
      page,
    }) => {
      await page.goto("/");
      for (const [index, chapter] of (await chapters(page)).entries()) {
        const section = page.locator("[data-chapter]").nth(index);
        await expect(section).toHaveCSS(
          "background-color",
          chapter === "paper" ? "rgba(0, 0, 0, 0)" : BG[chapter],
        );
        await expect(section).toHaveCSS("color", FG[chapter]);
        const selection = await section.evaluate((el) => {
          const s = getComputedStyle(
            el.querySelector("h1, h2, p")!,
            "::selection",
          );
          return { bg: s.backgroundColor, color: s.color };
        });
        expect(selection).toEqual(
          FG[chapter] === BLACK
            ? { bg: BG.accent, color: WHITE }
            : { bg: WHITE, color: BLACK },
        );
      }
      await expect(page.locator("body > header")).toHaveCSS(
        "background-color",
        WHITE,
      );
    });
  });
}

test("o contato é preto com França em rubi e passa no axe", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const contact = page.locator("section[aria-labelledby=contact-title]");
  await expect(contact).toHaveCSS("background-color", BLACK);
  await expect(contact.locator("> div[aria-hidden=true]")).toHaveCSS(
    "color",
    BG.accent,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
