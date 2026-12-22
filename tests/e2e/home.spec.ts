import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectExpectedLabel } from "./helpers/period";
import { projectsOf } from "./helpers/projects";

for (const [path, cta, locale] of [
  ["/", "Ver projetos", "pt"],
  ["/en/", "View projects", "en"],
] as const) {
  test(`home ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Gustavo França",
    );
    await expect(page.getByRole("link", { name: cta })).toBeVisible();
    await expect(page.getByRole("link", { name: cta }).first()).toHaveAttribute(
      "href",
      "#projetos",
    );
    // Todos os projetos do conteúdo, não só os destaques.
    await expect(page.locator("[data-carousel-item]")).toHaveCount(
      projectsOf(locale).length,
    );
  });
}

// "Por dentro do Lumina": a lista diz tudo em HTML, a cena 3D é só decoração.
for (const [path, title, link, href] of [
  [
    "/",
    "por dentro do Lumina",
    "Ver o estudo de caso do Lumina",
    "/projetos/lumina",
  ],
  [
    "/en/",
    "inside Lumina",
    "Read the Lumina case study",
    "/en/projects/lumina",
  ],
] as const) {
  test(`home ${path}: camadas do Lumina`, async ({ page }) => {
    await page.goto(path);
    const section = page.getByRole("region", { name: title });
    await expect(section.getByRole("listitem")).toHaveText([
      /^React/,
      /^Caddy/,
      /^Flask/,
      /^PostgreSQL/,
    ]);
    await expect(section.getByRole("link", { name: link })).toHaveAttribute(
      "href",
      href,
    );
    await expect(page.getByTestId("layers-scene")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(page.getByTestId("layer")).toHaveText([
      "React",
      "Caddy",
      "Flask",
      "PostgreSQL",
    ]);
  });
}

// Resto da home: Lumina e contato em blocos pretos de ponta a ponta (contato com "França"
// em rubi) e nenhum título com o "//" do visual antigo. Sem JS cada seção pinta o próprio
// fundo; com movimento ela fica transparente e o body toma a cor do capítulo em vista
// (chapters.spec.ts cobre todos os capítulos).
const BLACK = "rgb(0, 0, 0)";
for (const [path, lumina, contactName, talk, talkHref] of [
  ["/", "por dentro do Lumina", "Vamos conversar", "Falar comigo", "/contato"],
  ["/en/", "inside Lumina", "Let's talk", "Get in touch", "/en/contact"],
] as const) {
  test.describe(`home ${path}, sem JavaScript`, () => {
    test.use({ javaScriptEnabled: false });

    test("Lumina e contato pretos, França rubi e títulos sem //", async ({
      page,
    }) => {
      await page.goto(path);
      const width = await page.evaluate(
        () => document.documentElement.clientWidth,
      );

      const section = page.getByRole("region", { name: lumina });
      await expect(section).toHaveCSS("background-color", BLACK);
      const box = (await section.boundingBox())!;
      expect(box.x).toBe(0);
      expect(box.width).toBe(width);

      const contact = page.getByRole("region", { name: contactName });
      await expect(contact).toHaveCSS("background-color", BLACK);
      await expect(contact.getByRole("link", { name: talk })).toHaveAttribute(
        "href",
        talkHref,
      );
      await expect(contact.locator("a[href^='mailto:']")).toHaveCount(1);
      // "França" gigante: desenho, fora da árvore de acessibilidade.
      const word = contact.locator("[aria-hidden=true]", { hasText: "França" });
      await expect(word).toHaveCount(1);
      await expect(word).toHaveCSS("color", "rgb(208, 12, 80)");

      const headings = await page
        .locator("main :is(h1, h2, h3)")
        .evaluateAll((els) =>
          els
            .filter((el) => el.checkVisibility())
            .map((el) => (el.textContent ?? "").trim()),
        );
      expect(headings.filter((text) => text.startsWith("//"))).toEqual([]);
    });
  });

  test(`home ${path}: com movimento, o Lumina e o contato pintam a página de preto`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(path);
    await expect(page.locator("html")).toHaveClass(/\bmotion-on\b/);
    const body = page.locator("body");
    await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
    for (const name of [lumina, contactName]) {
      const section = page.getByRole("region", { name });
      // Reposiciona a cada tentativa: o carrossel pode virar lista depois do load.
      await expect(async () => {
        await section.evaluate((el) => {
          window.__motion?.lenis?.resize();
          const y =
            el.getBoundingClientRect().top + scrollY - innerHeight * 0.4;
          window.__motion?.lenis?.scrollTo(y, {
            immediate: true,
            force: true,
          });
        });
        await expect(body).toHaveCSS("background-color", BLACK, {
          timeout: 1000,
        });
      }).toPass();
      await expect(section).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(section).toHaveCSS("color", "rgb(255, 255, 255)");
    }
  });
}

// A mini linha do tempo da home usa o mesmo período do Sobre: formatura no futuro
// não pode aparecer como data fechada.
for (const [path, label] of [
  ["/", "(previsão)"],
  ["/en/", "(expected)"],
] as const) {
  test(`home ${path}: término futuro da graduação é marcado como previsão`, async ({
    page,
  }) => {
    await page.goto(path);
    await expectExpectedLabel(
      page
        .locator("main li")
        .filter({ hasText: "Centro Universitário Campo Real" }),
      label,
    );
  });
}

// Sem public/cv-gustavo-franca.pdf no repositório, o botão não pode aparecer
// (o caso "com CV" fica no teste unit de hasCv: o e2e roda contra o build pronto).
test("sem o PDF do CV, não há botão de baixar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Baixar CV" })).toHaveCount(0);
});

test.describe("em 360 px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  for (const path of ["/", "/en/"]) {
    test(`${path} não tem rolagem horizontal`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

// Movimento reduzido: o axe mede o estado final. O site tem um tema só.
for (const path of ["/", "/en/"]) {
  test(`axe sem violações sérias em ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`),
    ).toEqual([]);
  });
}

// Topo: o nome gigante é desenho; o h1 diz o nome inteiro uma vez, e o texto visível
// aparece sem JavaScript.
for (const [path, name, first, second] of [
  ["/", "Gustavo França", "Ver projetos", "Falar comigo"],
  ["/en/", "Gustavo França", "View projects", "Get in touch"],
] as const) {
  test(`topo ${path}: um h1, dois botões e o nome visível`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    const hero = page.getByTestId("hero");
    await expect(hero.getByRole("link", { name: first })).toBeVisible();
    await expect(hero.getByRole("link", { name: second })).toBeVisible();
    // Só o h1 carrega o nome na árvore de acessibilidade: as letras são aria-hidden.
    const tree = await page.getByTestId("hero").ariaSnapshot();
    expect(tree).toContain('heading "Gustavo França"');
    expect(tree.match(/Gustavo(?! França)/g)).toBeNull();
  });
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("o nome gigante já está desenhado, inteiro e dentro da tela", async ({
    page,
  }) => {
    await page.goto("/");
    const letters = page.locator("[data-hero-name] > span");
    await expect(letters).toHaveCount(7);
    await expect(letters.first()).toBeVisible();
    const box = await page.locator("[data-hero-name]").boundingBox();
    const first = await letters.first().boundingBox();
    const last = await letters.last().boundingBox();
    expect(first!.x).toBeGreaterThanOrEqual(0);
    expect(last!.x + last!.width).toBeLessThanOrEqual(box!.x + box!.width);
  });
});

// O nome cabe em qualquer largura, em qualquer posição do bloco, sem cortar o G.
for (const width of [360, 768, 1280, 1920]) {
  test(`o nome não estoura nem é cortado em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const hero = page.getByTestId("hero");
    const heroBox = (await hero.boundingBox())!;
    const letters = page.locator("[data-hero-name] > span");
    const first = (await letters.first().boundingBox())!;
    const last = (await letters.last().boundingBox())!;
    expect(first.x).toBeGreaterThanOrEqual(heroBox.x);
    expect(last.x + last.width).toBeLessThanOrEqual(heroBox.x + heroBox.width);
    // Altura do topo inteira: a letra de cima não passa do topo da caixa.
    expect(first.y).toBeGreaterThanOrEqual(heroBox.y);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

// "Como eu trabalho" e a frase-manifesto (rascunhos do about.json).
for (const [path, title, manifestoTitle] of [
  ["/", "Como eu trabalho", "Manifesto"],
  ["/en/", "How I work", "Manifesto"],
] as const) {
  test(`home ${path}: Como eu trabalho tem quatro princípios`, async ({
    page,
  }) => {
    await page.goto(path);
    const section = page.getByRole("region", { name: title });
    await expect(
      section.getByRole("heading", { level: 2, name: title }),
    ).toBeVisible();
    await expect(section.getByTestId("principle")).toHaveCount(4);
  });

  test(`home ${path}: o manifesto aparece uma vez para o leitor de tela`, async ({
    page,
  }) => {
    await page.goto(path);
    const section = page.getByRole("region", { name: manifestoTitle });
    await expect(
      section.getByRole("heading", { level: 2, name: manifestoTitle }),
    ).toHaveCount(1);
    const phrase = section.getByTestId("manifesto");
    // innerText sem tirar nada: a frase aparece uma única vez (cópia e Ctrl+F).
    const text = (await phrase.innerText()).replace(/\s+/g, " ").trim();
    const words = await phrase.locator(".manifesto-word").count();
    expect(words).toBeGreaterThan(3);
    expect(text.split(" ").length).toBe(words);
  });
}

for (const path of ["/", "/en"]) {
  test(`${path}: a faixa de números do Lumina mostra 3 itens`, async ({
    page,
  }) => {
    await page.goto(path);
    const items = page.getByTestId("lumina-metric");
    await expect(items).toHaveCount(3);
    await expect(page.getByTestId("lumina-metrics").locator("dd")).toHaveCount(
      3,
    );
    await expect(page.locator("main")).not.toContainText("TODO(gustavo)");
  });
}
