// Rascunhos que o modo estático esconde, e a conferência de que nenhum foi publicado.
// Sem imports e só sintaxe "apagável": o Node 24 roda este arquivo direto (scripts/).

type Text = { pt: string; en: string };

export interface DraftedAbout {
  principles: { title: Text; body: Text }[];
  principlesTodo?: string | undefined;
  manifesto: Text;
  manifestoTodo?: string | undefined;
  now: {
    studying: Text[];
    building: Text[];
    reading: Text[];
    todo?: string | undefined;
  };
}

export function draftTexts(about: DraftedAbout): string[] {
  const texts: Text[] = [];
  if (about.principlesTodo) {
    texts.push(...about.principles.flatMap((p) => [p.title, p.body]));
  }
  if (about.manifestoTodo) texts.push(about.manifesto);
  const { now } = about;
  if (now.todo) {
    texts.push(...now.studying, ...now.building, ...now.reading);
  }
  return texts.flatMap(({ pt, en }) => [pt, en]);
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&#38;": "&",
  "&quot;": '"',
  "&#34;": '"',
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
};

const decode = (text: string) =>
  text.replace(/&(?:amp|quot|lt|gt|#3[489]);/g, (e) => ENTITIES[e] ?? e);

// Procura no arquivo como está e no texto sem as tags (o manifesto sai uma palavra por
// <span>).
export function findDraftLeaks(content: string, drafts: string[]): string[] {
  const raw = decode(content);
  const text = decode(content.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ");
  return ["TODO(gustavo)", ...drafts].filter(
    (draft) => raw.includes(draft) || text.includes(draft),
  );
}

// Atributo que a página põe no número com `todo`: "XX" é curto demais para procurar.
export const DRAFT_METRIC_MARK = "data-draft-metric";

// Pendência que o modo estático tolera: está num campo de rascunho, cujo texto não é
// renderizado. TODO em qualquer outro lugar apareceria no site.
export function isHideableTodo(path: string, line: string): boolean {
  if (path.endsWith("content/about.json")) {
    return /"(principlesTodo|manifestoTodo|todo)"\s*:/.test(line);
  }
  // Nos projetos, só o `todo` de um item de `metrics` (recuo de 4 espaços).
  return /content\/projects\/.+\.mdx$/.test(path) && /^ {4}todo:/.test(line);
}
