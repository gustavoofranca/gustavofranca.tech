// Quantos pontos o rubi desenha: menos quando a placa não dá conta, mais de novo quando
// sobra folga. Só muda a nitidez; luz, cor e tamanho são os mesmos em todos os degraus.

export const STEPS = [1.5, 1.2, 0.95, 0.75, 0.6, 0.5] as const;
const MODEST_START = 2;

// Acima disto (ms) o quadro atrasou; abaixo daquilo, saiu no tempo.
const LATE = 26;
const ON_TIME = 19;
// Aba escondida ou computador que dormiu não contam como lentidão.
const ASLEEP = 400;
const LATE_FRAMES = 10;
const CALM = 6_000;
const BAN = 90_000;

export class Pace {
  step: number;
  #late = 0;
  #calm = 0;
  // Degrau que falhou não volta por um tempo, que dobra a cada nova falha.
  #best = 0;
  #banned = 0;
  #ban = BAN;

  constructor(modest: boolean) {
    this.step = modest ? MODEST_START : 0;
  }

  // Recebe o intervalo de cada quadro e diz se o degrau mudou.
  frame(ms: number): boolean {
    if (ms > ASLEEP) return false;
    this.#banned = Math.max(0, this.#banned - ms);
    if (this.#banned === 0) this.#best = 0;

    this.#late = ms > LATE ? this.#late + 1 : Math.max(0, this.#late - 0.4);
    if (ms > LATE) this.#calm = 0;
    else if (ms <= ON_TIME) this.#calm += ms;

    if (this.#late >= LATE_FRAMES && this.step < STEPS.length - 1) {
      this.step += 1;
      this.#late = 0;
      this.#best = this.step;
      this.#banned = this.#ban;
      this.#ban *= 2;
      return true;
    }
    if (this.#calm >= CALM && this.step > this.#best) {
      this.step -= 1;
      this.#calm = 0;
      return true;
    }
    return false;
  }
}

// Sem placa de vídeo o processador desenha tudo, a 2 quadros por segundo.
export function isSoftware(name: string): boolean {
  return /SwiftShader|Basic Render|llvmpipe|softpipe|Software Renderer/i.test(
    name,
  );
}

// Placa integrada ou de celular simples, pelo nome que o navegador informa.
export function isModest(name: string): boolean {
  if (/\bArc\b/.test(name)) return false;
  return /Intel|Radeon\(TM\)( Vega \d+)? Graphics|Mali|Adreno \(TM\) [1-6]\d\d|PowerVR/i.test(
    name,
  );
}
