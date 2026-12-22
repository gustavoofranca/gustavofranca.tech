import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { aboutExtrasSchema } from "@/lib/aboutExtras";
import { stackSchema } from "@/lib/stack";

// Só o ano também vale ("2022"): quando o Gustavo informou só o ano (formação,
// Evolve, loja, Conexão), um mês inventado seria um fato falso no site.
const monthOrYear = z
  .string()
  .regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, "Use o formato YYYY-MM ou YYYY.");
const bilingual = z.object({ pt: z.string(), en: z.string() });

const projects = defineCollection({
  // O id é o nome do arquivo sem extensão ("lumina.pt"). O gerador padrão faria
  // slug do caminho e engoliria o ponto ("luminapt"), perdendo o idioma.
  loader: glob({
    base: "./src/content/projects",
    pattern: "*.mdx",
    generateId: ({ entry }) => entry.replace(/\.mdx$/, ""),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string().max(160),
      locale: z.enum(["pt", "en"]),
      kind: z.enum(["web", "api", "mobile"]),
      role: z.enum(["solo", "team"]),
      roleNote: z.string().optional(),
      period: z.object({ start: monthOrYear, end: monthOrYear.optional() }),
      stack: z.array(z.string()),
      status: z.enum(["live", "offline", "archived"]),
      featured: z.boolean(),
      order: z.number(),
      // Números do projeto. `todo` leva o TODO(gustavo) do número ainda não medido;
      // `highlight` leva o número para "Em números", na home.
      metrics: z
        .array(
          z.object({
            value: z.string(),
            label: z.string(),
            note: z.string().optional(),
            todo: z.string().optional(),
            highlight: z.boolean().optional(),
          }),
        )
        .optional(),
      links: z.object({
        // `app`: sistema em produção que o público usa; `demo`: ambiente de demonstração.
        app: z.url().optional(),
        demo: z.url().optional(),
        repo: z.array(z.url()).optional(),
      }),
      cover: image(),
      coverAlt: z.string(),
      // Capa em arte (nome e stack, sem tela do projeto): aparece só no cartão. Ao
      // trocar por imagem real, tire o campo e a página volta a mostrar a capa.
      coverIsArt: z.boolean().default(false),
    }),
});

const experience = defineCollection({
  loader: glob({ base: "./src/content/experience", pattern: "*.json" }),
  schema: z.object({
    kind: z.enum(["work", "education", "incubator", "venture"]),
    // Bilíngue: nome próprio se repete, mas descrição junto do nome ("incubadora
    // da Campo Real") precisa de tradução.
    org: bilingual,
    role: bilingual,
    start: monthOrYear,
    end: monthOrYear.nullable(),
    description: bilingual,
    stack: z.array(z.string()),
  }),
});

// O loader `file` exige array com `id` ou objeto indexado por id. Os JSONs de
// stack e archive têm o formato natural do conteúdo ({ areas } e lista de
// repositórios), então o `parser` os adapta ao que o loader espera.
const stack = defineCollection({
  loader: file("src/content/stack.json", {
    parser: (text) => [{ id: "stack", ...JSON.parse(text) }],
  }),
  // Regras (showInStack, frase obrigatória da área visível) em src/lib/stack.ts, com teste.
  schema: stackSchema,
});

// Texto do Sobre que não é linha do tempo: história, idiomas e cursos. Os nomes de
// idioma e curso moram aqui (e não no dicionário) por serem fatos sobre ele.
const about = defineCollection({
  loader: file("src/content/about.json", {
    parser: (text) => [{ id: "about", ...JSON.parse(text) }],
  }),
  schema: z
    .object({
      story: z.array(bilingual),
      languages: z.array(z.object({ name: bilingual, level: bilingual })),
      courses: z.array(bilingual),
    })
    .extend(aboutExtrasSchema.shape),
});

const archive = defineCollection({
  loader: file("src/content/archive.json", {
    parser: (text) =>
      (JSON.parse(text) as Record<string, unknown>[]).map((repo) => ({
        id: String(repo["name"]),
        ...repo,
      })),
  }),
  schema: z.object({
    name: z.string(),
    repo: z.url(),
    stack: z.array(z.string()),
    year: z.number().int(),
  }),
});

export const collections = { projects, experience, stack, about, archive };
