import { describe, expect, it } from "vitest";
import { parseFlags } from "@/lib/flags";

describe("parseFlags", () => {
  it("sem variáveis (ou vazias): formulário ligado e rascunhos à mostra", () => {
    const defaults = { contactForm: true, hideDrafts: false };
    expect(parseFlags({})).toEqual(defaults);
    expect(
      parseFlags({ PUBLIC_CONTACT_FORM: "", PUBLIC_HIDE_DRAFTS: "" }),
    ).toEqual(defaults);
  });

  it('"false" desliga o formulário e "true" esconde os rascunhos', () => {
    expect(
      parseFlags({
        PUBLIC_CONTACT_FORM: "false",
        PUBLIC_HIDE_DRAFTS: "true",
      }),
    ).toEqual({ contactForm: false, hideDrafts: true });
  });

  it("valor que não é true nem false falha, com o nome da variável", () => {
    expect(() => parseFlags({ PUBLIC_CONTACT_FORM: "0" })).toThrow(
      /PUBLIC_CONTACT_FORM/,
    );
    expect(() => parseFlags({ PUBLIC_HIDE_DRAFTS: "sim" })).toThrow(
      /PUBLIC_HIDE_DRAFTS/,
    );
  });
});
