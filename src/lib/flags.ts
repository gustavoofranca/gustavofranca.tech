// Chaves de build da publicação estática. Sem imports e só sintaxe "apagável": o Node 24
// roda este arquivo direto (scripts/), e o astro.config e o Vitest também.

export interface Flags {
  // PUBLIC_CONTACT_FORM=false tira o formulário (e o Turnstile): não há servidor.
  contactForm: boolean;
  // PUBLIC_HIDE_DRAFTS=true esconde os blocos que ainda têm TODO(gustavo).
  hideDrafts: boolean;
}

// Valor diferente de "true"/"false" falha o build: um "0" não pode passar por padrão.
function parseFlag(
  source: Record<string, string | undefined>,
  name: string,
  fallback: boolean,
): boolean {
  const value = source[name];
  if (value === undefined || value === "") return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`Variável ${name} inválida: use "true" ou "false".`);
}

export function parseFlags(source: Record<string, string | undefined>): Flags {
  return {
    contactForm: parseFlag(source, "PUBLIC_CONTACT_FORM", true),
    hideDrafts: parseFlag(source, "PUBLIC_HIDE_DRAFTS", false),
  };
}
