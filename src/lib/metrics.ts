import { projectSlug } from "@/lib/contentRules";

// Com PUBLIC_HIDE_DRAFTS, o número ainda não medido (item com `todo`) não vai ao HTML.
export function visibleMetrics<T extends { todo?: string | undefined }>(
  metrics: readonly T[] | undefined,
  hideDrafts: boolean,
): T[] {
  return (metrics ?? []).filter((metric) => !hideDrafts || !metric.todo);
}

// Os números de "Em números": os itens marcados, na ordem dos projetos (um idioma).
export function highlightMetrics<M extends { highlight?: boolean | undefined }>(
  projects: readonly {
    id: string;
    data: { order: number; metrics?: readonly M[] | undefined };
  }[],
): (M & { slug: string })[] {
  return [...projects]
    .sort((a, b) => a.data.order - b.data.order)
    .flatMap((project) =>
      (project.data.metrics ?? [])
        .filter((metric) => metric.highlight)
        .map((metric) => ({ ...metric, slug: projectSlug(project.id) })),
    );
}
