import { z } from "astro/zod";
import type { Locale } from "@/lib/i18n";

const bilingual = z.object({ pt: z.string(), en: z.string() });
const nowList = z.array(bilingual).max(3);

// Campos de about.json além da história, dos idiomas e dos cursos. Mora aqui (e não
// em content.config.ts) para o teste unitário validar sem o runtime do Astro.
// Os campos `*Todo` carregam o "TODO(gustavo): ..." do rascunho: o texto real fica
// limpo e o content-todos.mjs ainda acha a pendência.
export const aboutExtrasSchema = z.object({
  // A ficha do topo do Sobre: quem sou, onde moro etc., à vista.
  facts: z.array(z.object({ label: bilingual, value: bilingual })).min(1),
  principles: z
    .array(z.object({ title: bilingual, body: bilingual }))
    .length(4),
  principlesTodo: z.string().optional(),
  manifesto: bilingual,
  manifestoTodo: z.string().optional(),
  now: z.object({
    updated: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM."),
    studying: nowList.min(1),
    // Lista vazia: a página Agora não mostra o bloco.
    building: nowList.default([]),
    reading: nowList.default([]),
    todo: z.string().optional(),
  }),
});

export type AboutExtras = z.infer<typeof aboutExtrasSchema>;

// `hideDrafts` (PUBLIC_HIDE_DRAFTS): o bloco que ainda tem o campo *Todo não vai ao ar.
export function principlesFor(
  about: AboutExtras,
  locale: Locale,
  hideDrafts = false,
) {
  if (hideDrafts && about.principlesTodo) return [];
  return about.principles.map((p) => ({
    title: p.title[locale],
    body: p.body[locale],
  }));
}

export function manifestoFor(
  about: AboutExtras,
  locale: Locale,
  hideDrafts = false,
) {
  if (hideDrafts && about.manifestoTodo) return "";
  return about.manifesto[locale];
}

export function nowFor(about: AboutExtras, locale: Locale, hideDrafts = false) {
  const { now } = about;
  if (hideDrafts && now.todo) return undefined;
  const pick = (list: AboutExtras["now"]["studying"]) =>
    list.map((item) => item[locale]);
  return {
    updated: now.updated,
    studying: pick(now.studying),
    building: pick(now.building),
    reading: pick(now.reading),
  };
}
