import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Projetos lidos do conteúdo (não do código): a home e os testes seguem o que existe em
// src/content/projects, na ordem de `order`.
export function projectsOf(locale: "pt" | "en") {
  const dir = join(process.cwd(), "src", "content", "projects");
  return readdirSync(dir)
    .filter((file) => file.endsWith(`.${locale}.mdx`))
    .map((file) => {
      const source = readFileSync(join(dir, file), "utf8");
      const field = (name: string) =>
        new RegExp(`^${name}:\\s*(.+)$`, "m").exec(source)?.[1]?.trim() ?? "";
      return {
        slug: file.replace(`.${locale}.mdx`, ""),
        title: field("title").replace(/^"|"$/g, ""),
        order: Number(field("order")),
      };
    })
    .sort((a, b) => a.order - b.order);
}
