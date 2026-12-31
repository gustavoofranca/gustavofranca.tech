// Aviso de que o 3D está a caminho (chapters.css). Baixar o motor vale o primeiro quinto;
// o resto é a placa de vídeo compilando, que em computador fraco leva segundos. A rolagem
// não espera por nada disto.

const DOWNLOAD = 0.2;

export interface Wait {
  progress(part: number): void;
  end(): void;
}

export function startWait(root: HTMLElement): Wait {
  const show = (lit: number) =>
    root.style.setProperty("--gem-lit", lit.toFixed(2));
  show(0);
  // Enfeite como o rubi: quem usa leitor de tela não precisa saber dele.
  const note = document.createElement("div");
  note.className = "gem-wait";
  note.setAttribute("aria-hidden", "true");
  note.textContent =
    document.querySelector<HTMLElement>("[data-wait]")?.dataset["wait"] ?? "";
  document.body.append(note);
  // Já na página antes da classe, senão entraria sem a transição e sem a espera.
  note.getBoundingClientRect();
  root.classList.add("gem-loading");
  return {
    progress: (part) => show(DOWNLOAD + (1 - DOWNLOAD) * part),
    end() {
      root.classList.remove("gem-loading");
      root.style.removeProperty("--gem-lit");
      setTimeout(() => note.remove(), 300);
    },
  };
}
