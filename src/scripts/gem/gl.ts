// O que o rubi e o boneco dividem para falar com a placa de vídeo.

export interface Program {
  use(): void;
  at(name: string): WebGLUniformLocation | null;
}
interface Pending extends Program {
  made: WebGLProgram;
}

// Compila todos de uma vez e, quando o navegador deixa, espera sem travar a página.
export async function programs<Name extends string>(
  gl: WebGL2RenderingContext,
  sources: Record<Name, readonly [vertex: string, fragment: string]>,
  // Quanto já compilou, de 0 a 1.
  progress: (part: number) => void = () => undefined,
): Promise<Record<Name, Program>> {
  const names = Object.keys(sources) as Name[];
  const pending = names.map((name): Pending => {
    const made = gl.createProgram();
    sources[name].forEach((source, i) => {
      const shader = gl.createShader(
        i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER,
      )!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    });
    gl.linkProgram(made);
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      made,
      use: () => gl.useProgram(made),
      at(uniform) {
        if (!places.has(uniform)) {
          places.set(uniform, gl.getUniformLocation(made, uniform));
        }
        return places.get(uniform)!;
      },
    };
  });
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) {
    const done = () =>
      pending.filter(({ made }) =>
        gl.getProgramParameter(made, parallel.COMPLETION_STATUS_KHR),
      ).length;
    let ready = done();
    while (!gl.isContextLost() && ready < pending.length) {
      progress(ready / pending.length);
      await new Promise((next) => setTimeout(next, 16));
      ready = done();
    }
  }
  for (const { made } of pending) {
    if (gl.getProgramParameter(made, gl.LINK_STATUS)) continue;
    const logs = gl
      .getAttachedShaders(made)
      ?.map((shader) => gl.getShaderInfoLog(shader))
      .join("\n");
    throw new Error(`Shader não compilou: ${logs}`);
  }
  return Object.fromEntries(
    names.map((name, i) => [name, pending[i]!]),
  ) as unknown as Record<Name, Program>;
}

// Sem repetir nas bordas e sem reduções prontas.
export function plain(gl: WebGL2RenderingContext, filter: number = gl.LINEAR) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
