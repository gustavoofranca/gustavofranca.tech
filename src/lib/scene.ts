// O que a página precisa saber da cena 3D sem carregar o motor: a cor de cada capítulo de
// projeto e as imagens paradas das esculturas.

export type Ground = "paper" | "ink" | "ruby" | "surface";

// Cor do capítulo por projeto. Vizinhos na ordem da home nunca repetem a cor.
const PROJECT_GROUNDS: Readonly<Record<string, Ground>> = {
  lumina: "ink",
  "conexao-metodista": "paper",
  checkpoint: "ruby",
  "restaurant-management": "surface",
  "prime-edu": "paper",
};

// Projeto novo sem escultura ainda aparece: cai no capítulo branco, com a capa no palco.
export const projectGround = (slug: string): Ground =>
  PROJECT_GROUNDS[slug] ?? "paper";

export const hasSculpture = (slug: string): boolean => slug in PROJECT_GROUNDS;

// "letras" + "OI!" vira "letras-oi": nome do arquivo em src/assets/scene.
export function stillName(scene: string, word?: string): string {
  const suffix = word?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return suffix ? `${scene}-${suffix}` : scene;
}
