// Sorteios da casca da pedra bruta, numa malha de 32³ que se repete. Cada ponto guarda o valor
// dele e o dos vizinhos em x, em y e nos dois: o shader lê uma face da célula de uma vez.

const SIDE = 32;

const fract = (n: number) => n - Math.floor(n);
function draw(x: number, y: number, z: number): number {
  // A malha é centrada no zero, que é o meio da pedra.
  const [a, b, c] = [x, y, z].map(
    (n) =>
      17 * fract((((n + SIDE / 2) & (SIDE - 1)) - SIDE / 2) * 0.3183099 + 0.1),
  ) as [number, number, number];
  return Math.floor(fract(a * b * c * (a + b + c)) * 256);
}

export function noiseTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const cells = new Uint8Array(SIDE ** 3 * 4);
  let at = 0;
  for (let z = 0; z < SIDE; z += 1) {
    for (let y = 0; y < SIDE; y += 1) {
      for (let x = 0; x < SIDE; x += 1) {
        cells[at] = draw(x, y, z);
        cells[at + 1] = draw(x + 1, y, z);
        cells[at + 2] = draw(x, y + 1, z);
        cells[at + 3] = draw(x + 1, y + 1, z);
        at += 4;
      }
    }
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, SIDE, SIDE, SIDE);
  gl.texSubImage3D(
    gl.TEXTURE_3D,
    0,
    0,
    0,
    0,
    SIDE,
    SIDE,
    SIDE,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    cells,
  );
  return texture;
}
