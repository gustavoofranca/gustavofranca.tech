// Variáveis públicas lidas no build (src/lib/env.ts). Segredo nunca entra aqui.
interface ImportMetaEnv {
  readonly PUBLIC_CONTACT_FORM?: string;
  readonly PUBLIC_HIDE_DRAFTS?: string;
  readonly PUBLIC_TURNSTILE_SITEKEY?: string;
  readonly PUBLIC_WHATSAPP?: string;
}

// Diretiva de hidratação própria (astro.config.mjs, src/directives/afterLoad.ts).
// Arquivo global (sem import/export): estende o namespace global Astro, não o módulo.
declare namespace Astro {
  interface ClientDirectives {
    "client:afterload"?: boolean;
  }
}

// Motor de movimento (src/scripts/motion/engine.ts). Só existe depois que o chunk carrega
// e nunca com movimento reduzido: quem usa precisa tratar a ausência.
interface Window {
  // Marcado por boot.ts quando o visitante mexe antes de o motor chegar.
  __moved?: boolean;
  __motion?: {
    lenis: import("lenis").default | null;
    refresh(): void;
    destroy(): void;
  };
}
