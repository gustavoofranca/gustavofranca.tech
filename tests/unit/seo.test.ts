import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/i18n/en";
import pt from "@/i18n/pt";
import {
  buildSeo,
  personJsonLd,
  profileJsonLd,
  projectJsonLd,
} from "@/lib/seo";
import { GITHUB_URL, LINKEDIN_URL, SITE_URL } from "@/lib/site";

describe("buildSeo", () => {
  it("monta título, canonical e hreflang de uma página PT", () => {
    const s = buildSeo({
      locale: "pt",
      title: "Sobre",
      description: "d",
      path: "/sobre",
    });
    expect(s.title).toBe("Sobre — Gustavo França");
    expect(s.canonical).toBe("https://gustavofranca.tech/sobre");
    expect(s.alternates).toContainEqual({
      hreflang: "pt-BR",
      href: "https://gustavofranca.tech/sobre",
    });
    expect(s.alternates).toContainEqual({
      hreflang: "en",
      href: "https://gustavofranca.tech/en/about",
    });
    expect(s.alternates).toContainEqual({
      hreflang: "x-default",
      href: "https://gustavofranca.tech/sobre",
    });
  });

  it("aponta o x-default para a versão em português mesmo na página EN", () => {
    const s = buildSeo({
      locale: "en",
      title: "About",
      description: "d",
      path: "/en/about",
    });
    expect(s.canonical).toBe("https://gustavofranca.tech/en/about");
    expect(s.alternates).toContainEqual({
      hreflang: "x-default",
      href: "https://gustavofranca.tech/sobre",
    });
    expect(s.alternates).toContainEqual({
      hreflang: "pt-BR",
      href: "https://gustavofranca.tech/sobre",
    });
  });

  it("normaliza a barra final: /sobre/ e /sobre dão o mesmo canonical", () => {
    const canonical = (path: string, locale: "pt" | "en" = "pt") =>
      buildSeo({ locale, title: "x", description: "d", path }).canonical;
    expect(canonical("/sobre/")).toBe("https://gustavofranca.tech/sobre");
    expect(canonical("/sobre")).toBe("https://gustavofranca.tech/sobre");
    expect(canonical("/en/about/", "en")).toBe(
      "https://gustavofranca.tech/en/about",
    );
    expect(canonical("/projetos/lumina/")).toBe(
      "https://gustavofranca.tech/projetos/lumina",
    );
  });

  it("mantém a barra nas duas homes", () => {
    const canonical = (path: string, locale: "pt" | "en") =>
      buildSeo({ locale, title: "", description: "d", path }).canonical;
    expect(canonical("/", "pt")).toBe("https://gustavofranca.tech/");
    expect(canonical("/en/", "en")).toBe("https://gustavofranca.tech/en/");
    expect(canonical("/en", "en")).toBe("https://gustavofranca.tech/en/");
  });

  it("normaliza também os hreflang", () => {
    const s = buildSeo({
      locale: "pt",
      title: "Sobre",
      description: "d",
      path: "/sobre/",
    });
    expect(s.alternates).toContainEqual({
      hreflang: "en",
      href: "https://gustavofranca.tech/en/about",
    });
  });

  it("usa o título da home quando o título vem vazio", () => {
    expect(
      buildSeo({ locale: "pt", title: "", description: "d", path: "/" }).title,
    ).toBe("Gustavo França — Desenvolvedor full-stack em Guarapuava, PR");
    expect(
      buildSeo({ locale: "en", title: "", description: "d", path: "/en/" })
        .title,
    ).toBe("Gustavo França — Full-stack Developer in Guarapuava, Brazil");
  });

  it("traduz o caminho de projeto entre os idiomas", () => {
    const s = buildSeo({
      locale: "pt",
      title: "Lumina",
      description: "d",
      path: "/projetos/lumina",
    });
    expect(s.alternates).toContainEqual({
      hreflang: "en",
      href: "https://gustavofranca.tech/en/projects/lumina",
    });
  });

  it("não inventa alternativas para caminho que não é rota (404)", () => {
    const s = buildSeo({
      locale: "pt",
      title: "404",
      description: "d",
      path: "/404",
    });
    expect(s.alternates).toEqual([]);
  });

  it("preenche Open Graph e deixa a imagem absoluta", () => {
    const s = buildSeo({
      locale: "pt",
      title: "Sobre",
      description: "desc",
      path: "/sobre",
      ogImage: "/og/sobre.png",
    });
    expect(s.og).toMatchObject({
      "og:title": "Sobre — Gustavo França",
      "og:description": "desc",
      "og:url": "https://gustavofranca.tech/sobre",
      "og:type": "website",
      "og:locale": "pt_BR",
      "og:site_name": "Gustavo França",
      "og:image": "https://gustavofranca.tech/og/sobre.png",
      "og:image:width": "1200",
      "og:image:height": "630",
      "og:image:alt": "Cartão de compartilhamento: Sobre — Gustavo França",
      "twitter:card": "summary_large_image",
    });
  });

  it("descreve a imagem no idioma da página", () => {
    const s = buildSeo({
      locale: "en",
      title: "",
      description: "d",
      path: "/en/",
    });
    expect(s.og["og:image:alt"]).toBe(
      "Share card: Gustavo França — Full-stack Developer in Guarapuava, Brazil",
    );
  });

  it("rota conhecida usa a imagem gerada para a própria página", () => {
    const s = buildSeo({
      locale: "en",
      title: "Lumina",
      description: "d",
      path: "/en/projects/lumina",
    });
    expect(s.og["og:image"]).toBe(
      "https://gustavofranca.tech/og/en/projects/lumina.png",
    );
    expect(s.og["twitter:card"]).toBe("summary_large_image");
  });

  it("sem imagem (rota desconhecida), omite og:image e usa o cartão simples", () => {
    const s = buildSeo({
      locale: "en",
      title: "404",
      description: "d",
      path: "/en/nao-existe",
    });
    expect(s.og).not.toHaveProperty("og:image");
    expect(s.og).not.toHaveProperty("og:image:alt");
    expect(s.og["twitter:card"]).toBe("summary");
    expect(s.og["og:locale"]).toBe("en_US");
  });
});

describe("personJsonLd", () => {
  it("aponta para os perfis dele", () => {
    const ld = personJsonLd("pt");
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Gustavo Henrique França",
      url: `${SITE_URL}/`,
      sameAs: [GITHUB_URL, LINKEDIN_URL],
    });
    expect(personJsonLd("en")).toMatchObject({ url: `${SITE_URL}/en/` });
  });

  it("traduz o cargo", () => {
    expect(personJsonLd("pt")).toMatchObject({
      jobTitle: "Desenvolvedor full-stack",
    });
    expect(personJsonLd("en")).toMatchObject({
      jobTitle: "Full-stack Developer",
    });
  });

  it("diz a cidade, sem rua nem telefone", () => {
    const ld = personJsonLd("pt");
    expect(ld.address).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Guarapuava",
      addressRegion: "PR",
      addressCountry: "BR",
    });
    expect(ld).not.toHaveProperty("telephone");
  });

  it("aponta para uma imagem que existe no site", () => {
    const { pathname, origin } = new URL(personJsonLd("pt").image);
    expect(origin).toBe(SITE_URL);
    expect(existsSync(`public${pathname}`)).toBe(true);
  });

  it("lista os assuntos no idioma da página", () => {
    expect(personJsonLd("pt").knowsAbout).toContain("Desenvolvimento web");
    expect(personJsonLd("en").knowsAbout).toContain("Web development");
  });
});

describe("profileJsonLd", () => {
  it("põe a pessoa como assunto da página Sobre", () => {
    const { "@context": context, ...person } = personJsonLd("en");
    expect(profileJsonLd("en")).toEqual({
      "@context": context,
      "@type": "ProfilePage",
      url: `${SITE_URL}/en/about`,
      inLanguage: "en",
      mainEntity: person,
    });
  });
});

describe("busca local", () => {
  it("as descrições da home, do Sobre e do contato dizem a cidade e cabem no resultado", () => {
    for (const { meta } of [pt, en]) {
      for (const text of [
        meta.homeDescription,
        meta.aboutDescription,
        meta.contactDescription,
        meta.contactDescriptionNoForm,
      ]) {
        expect(text.match(/Guarapuava/g), text).toHaveLength(1);
        expect(text.length, text).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe("projectJsonLd", () => {
  const project = {
    slug: "lumina",
    title: "Lumina",
    summary: "Resumo.",
    period: { start: "2026-05" },
  };

  it("monta um CreativeWork com autor e URL do estudo de caso", () => {
    expect(projectJsonLd(project, "pt")).toMatchObject({
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: "Lumina",
      description: "Resumo.",
      url: "https://gustavofranca.tech/projetos/lumina",
      inLanguage: "pt-BR",
      dateCreated: "2026-05",
      author: { "@type": "Person", name: "Gustavo Henrique França" },
    });
  });

  it("usa a URL em inglês no idioma EN", () => {
    expect(projectJsonLd(project, "en")).toMatchObject({
      url: "https://gustavofranca.tech/en/projects/lumina",
      inLanguage: "en",
    });
  });
});
