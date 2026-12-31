import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectExpectedLabel } from "./helpers/period";

test("/sobre mostra formação, previsão e idiomas", async ({ page }) => {
  await page.goto("/sobre");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const main = page.locator("main");
  await expect(main).toContainText("Engenharia de Software");
  await expect(main).toContainText("Campo Real");
  await expect(main).toContainText("2026");
  await expect(main).toContainText("Inglês");
  await expect(main).toContainText("Espanhol");
});

test("/en/about mostra os mesmos fatos em inglês", async ({ page }) => {
  await page.goto("/en/about");
  const main = page.locator("main");
  await expect(main).toContainText("Software Engineering");
  await expect(main).toContainText("Campo Real");
  await expect(main).toContainText("2026");
  await expect(main).toContainText("English");
  await expect(main).toContainText("Spanish");
  // A organização também é traduzida (antes saía "incubadora da Campo Real" aqui).
  await expect(main).toContainText("Evolve, Campo Real's incubator");
  await expect(main).not.toContainText("incubadora");
});

// Quem sou e onde moro ficam à vista, sem procurar no meio do texto.
for (const [path, facts] of [
  [
    "/sobre",
    [
      ["Quem sou", "Gustavo França"],
      ["Onde moro", "Guarapuava, Paraná"],
      ["Trabalho", "K13 Web"],
      ["Estudo", "Engenharia de Software"],
    ],
  ],
  [
    "/en/about",
    [
      ["Who I am", "Gustavo França"],
      ["Based in", "Guarapuava, Paraná, Brazil"],
      ["Work", "K13 Web"],
      ["Studies", "Software Engineering"],
    ],
  ],
] as const) {
  test(`${path}: a ficha traz quem sou e onde moro antes do texto`, async ({
    page,
  }) => {
    await page.goto(path);
    const rows = page.getByTestId("about-facts").locator("div");
    for (const [label, value] of facts) {
      const row = rows.filter({
        has: page.getByRole("term").filter({ hasText: label }),
      });
      await expect(row.getByRole("definition")).toContainText(value);
    }
  });
}

for (const path of ["/sobre", "/en/about"]) {
  test(`${path}: a linha do tempo vem do início mais recente para o mais antigo`, async ({
    page,
  }) => {
    await page.goto(path);
    const items = page.getByTestId("timeline-item");
    expect(await items.count()).toBeGreaterThanOrEqual(2);
    const starts = await items
      .locator("time")
      .evaluateAll((times) =>
        times
          .filter((time) => time.dataset["role"] === "start")
          .map((time) => time.getAttribute("datetime") ?? ""),
      );
    expect(starts.length).toBe(await items.count());
    expect(starts).toEqual([...starts].sort().reverse());
  });
}

// Escopo na linha da graduação: "expected" e "prevista" já aparecem nos textos.
// A expectativa sai do próprio término e do mês corrente (isFutureMonth), não de uma
// data fixa: depois de 12/2026 o rótulo some e o teste continua valendo.
for (const [path, label] of [
  ["/sobre", "(previsão)"],
  ["/en/about", "(expected)"],
] as const) {
  test(`${path}: término futuro da graduação é marcado como previsão`, async ({
    page,
  }) => {
    await page.goto(path);
    await expectExpectedLabel(
      page
        .getByTestId("timeline-item")
        .filter({ hasText: "Centro Universitário Campo Real" }),
      label,
    );
    // Fim já passado (Evolve) não leva o rótulo.
    const incubator = page
      .getByTestId("timeline-item")
      .filter({ hasText: "Evolve" });
    await expect(incubator).not.toContainText(label);
  });
}

test('o Sobre mostra a mesma stack da home, sem "usado em" na lista', async ({
  page,
}) => {
  const stack = page.getByRole("region", { name: "Com o que eu trabalho" });
  await page.goto("/sobre");
  await expect(stack).not.toContainText("usado em");
  const names = await stack.getByTestId("stack-name").allTextContents();
  expect(names).toHaveLength(35);
  await page.goto("/");
  for (const name of names) await expect(stack).toContainText(name);
});

test("o botão de baixar o CV leva a um PDF que existe", async ({ page }) => {
  // O caso "sem CV" fica no teste unit de hasCv: o e2e roda contra o build pronto.
  for (const path of ["/sobre", "/en/about"]) {
    await page.goto(path);
    const link = page.getByRole("link", { name: /Baixar CV|Download CV/ });
    await expect(link).toHaveAttribute("download", "");
    await expect(link).toHaveAttribute("href", "/cv-gustavo-franca.pdf");
  }
  const pdf = await page.request.get("/cv-gustavo-franca.pdf");
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
});

test("JSON-LD ProfilePage e hreflang entre /sobre e /en/about", async ({
  page,
}) => {
  await page.goto("/sobre");
  const ld = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  expect(JSON.parse(ld ?? "{}")).toMatchObject({
    "@type": "ProfilePage",
    mainEntity: { "@type": "Person" },
  });
  await expect(
    page.locator('link[rel="alternate"][hreflang="en"]'),
  ).toHaveAttribute("href", "https://gustavofranca.tech/en/about");
});

test.describe("em 360 px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  for (const path of ["/sobre", "/en/about"]) {
    test(`${path} não tem rolagem horizontal`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

for (const path of ["/sobre", "/en/about"]) {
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

for (const [path, title, steps, line] of [
  [
    "/sobre",
    "Como eu trabalho",
    [
      "Entendo sua ideia",
      "Construo sua ideia",
      "Confiro se é o que você queria",
      "Finalizo e entrego",
    ],
    "Gosto de construir coisas que funcionam de verdade",
  ],
  [
    "/en/about",
    "How I work",
    [
      "I understand your idea",
      "I build your idea",
      "I check it's what you wanted",
      "I finish and deliver",
    ],
    "I like building things that really work",
  ],
] as const) {
  test(`${path}: os quatro passos em ordem e a frase`, async ({ page }) => {
    await page.goto(path);
    const section = page.getByRole("region", { name: title });
    await expect(section.getByRole("heading", { level: 3 })).toHaveText([
      ...steps,
    ]);
    await expect(section).toContainText(line);
  });
}
