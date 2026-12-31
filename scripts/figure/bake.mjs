// Prepara o boneco para o site: abre o GLB que sai do Blender, deixa a malha leve e grava um
// arquivo só (src/assets/figure/figure.bin, um gzip), lido por src/scripts/gem/figure/load.ts.
// As texturas saem em WebP ao lado.
//
//   node scripts/figure/bake.mjs <boneco.glb> [triângulos]
//
// O GLB não está no Git: tem 2,5 MB e só o resultado vai para o site.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from "meshoptimizer";
import sharp from "sharp";

const [source, triangles = "36000"] = process.argv.slice(2);
if (!source) throw new Error("Diga onde está o GLB do boneco.");
const OUT = path.resolve("src/assets/figure");
const TEXTURE = 1024;
// Quadros por segundo guardados; no meio deles o site interpola.
const FPS = 15;
// Pedaço de cada movimento que a história usa, em segundos.
const CLIPS = {
  idle: [0, 15.33],
  football_catch: [0, 3.45],
  walk: [0, 2.3333],
  walk_box: [0, 2.3333],
  place_box: [0, 3.04],
  chop: [0, 5.5],
  cheer: [0, 12.08],
};

await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const file = fs.readFileSync(source);
const head = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + head).toString());
const body = file.subarray(28 + head);
const views = gltf.bufferViews.map((view) => {
  const packed = view.extensions?.EXT_meshopt_compression;
  const { byteOffset = 0, byteLength } = packed ?? view;
  const bytes = body.subarray(byteOffset, byteOffset + byteLength);
  if (!packed) return Uint8Array.from(bytes);
  const { count, byteStride, mode, filter } = packed;
  const open = new Uint8Array(count * byteStride);
  MeshoptDecoder.decodeGltfBuffer(open, count, byteStride, bytes, mode, filter);
  return open;
});
function read(index) {
  const {
    bufferView,
    byteOffset = 0,
    count,
    type,
    componentType,
  } = gltf.accessors[index];
  return new TYPES[componentType](
    views[bufferView].buffer,
    byteOffset,
    count * SIZES[type],
  );
}

// Malha: menos triângulos, sem abrir as emendas da textura nem misturar os ossos.
const { attributes, indices } = gltf.meshes[0].primitives[0];
const position = read(attributes.POSITION);
const normal = read(attributes.NORMAL);
const uv = read(attributes.TEXCOORD_0);
const joints = read(attributes.JOINTS_0);
const weights = read(attributes.WEIGHTS_0);
const total = position.length / 3;
const extra = new Float32Array(total * 5);
for (let i = 0; i < total; i += 1) {
  extra.set(normal.subarray(i * 3, i * 3 + 3), i * 5);
  extra.set(uv.subarray(i * 2, i * 2 + 2), i * 5 + 3);
}
const [light, error] = MeshoptSimplifier.simplifyWithAttributes(
  Uint32Array.from(read(indices)),
  position,
  3,
  extra,
  5,
  [0.4, 0.4, 0.4, 0.6, 0.6],
  null,
  Number(triangles) * 3,
  0.02,
);
const index = Uint32Array.from(light);
const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
if (count > 65535) throw new Error(`Vértices demais: ${count}.`);
const moved = (from, stride, Type) => {
  const made = new Type(count * stride);
  for (let i = 0; i < total; i += 1) {
    if (remap[i] === 0xffffffff) continue;
    for (let k = 0; k < stride; k += 1) {
      made[remap[i] * stride + k] = from[i * stride + k];
    }
  }
  return made;
};

const place = moved(position, 3, Float32Array);
const low = [Infinity, Infinity, Infinity];
const high = [-Infinity, -Infinity, -Infinity];
place.forEach((v, i) => {
  low[i % 3] = Math.min(low[i % 3], v);
  high[i % 3] = Math.max(high[i % 3], v);
});
const span = Math.max(...high.map((v, k) => v - low[k]));
const places = Uint16Array.from(place, (v, i) =>
  Math.round(((v - low[i % 3]) / span) * 65535),
);

// Normal em duas contas (octaedro).
const facing = moved(normal, 3, Float32Array);
const normals = new Int8Array(count * 2);
for (let i = 0; i < count; i += 1) {
  const [x, y, z] = facing.subarray(i * 3, i * 3 + 3);
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let [a, b] = [x / sum, y / sum];
  if (z < 0) {
    [a, b] = [
      (1 - Math.abs(b)) * (a < 0 ? -1 : 1),
      (1 - Math.abs(a)) * (b < 0 ? -1 : 1),
    ];
  }
  normals.set([Math.round(a * 127), Math.round(b * 127)], i * 2);
}
const uvs = Uint16Array.from(moved(uv, 2, Float32Array), (v) =>
  Math.round(Math.max(0, Math.min(1, v)) * 65535),
);
const bones = moved(joints, 4, Uint8Array);
const parts = new Uint8Array(count * 4);
const exact = moved(weights, 4, Float32Array);
for (let i = 0; i < count; i += 1) {
  const four = [...exact.subarray(i * 4, i * 4 + 4)];
  const sum = four.reduce((a, b) => a + b, 0) || 1;
  const bytes = four.map((v) => Math.round((v / sum) * 255));
  bytes[0] += 255 - bytes.reduce((a, b) => a + b, 0);
  parts.set(bytes, i * 4);
  // Osso sem peso vira zero, que comprime melhor.
  bytes.forEach((v, k) => v === 0 && (bones[i * 4 + k] = 0));
}

// Esqueleto: pai antes do filho, na ordem em que o site soma as poses.
const { joints: skeleton, inverseBindMatrices } = gltf.skins[0];
const parentOf = new Map();
gltf.nodes.forEach((node, i) =>
  node.children?.forEach((child) => parentOf.set(child, i)),
);
const order = [];
const visit = (node) => {
  order.push(node);
  gltf.nodes[node].children?.forEach((child) => visit(child));
};
visit(skeleton.find((node) => !skeleton.includes(parentOf.get(node))));
const slot = skeleton.map((node) => order.indexOf(node));
for (let i = 0; i < bones.length; i += 1) {
  if (parts[i] > 0) bones[i] = slot[bones[i]];
}
const inverse = read(inverseBindMatrices);
const skeletonOut = order.map((node) => {
  const {
    name,
    translation = [0, 0, 0],
    rotation = [0, 0, 0, 1],
  } = gltf.nodes[node];
  const at = skeleton.indexOf(node) * 16;
  return {
    name,
    parent: order.indexOf(parentOf.get(node)),
    move: translation.map((v) => +v.toFixed(6)),
    turn: rotation.map((v) => +v.toFixed(6)),
    // As três primeiras linhas da matriz que leva a malha ao osso.
    inverse: [0, 1, 2].flatMap((row) =>
      [0, 1, 2, 3].map((col) => +inverse[at + col * 4 + row].toFixed(6)),
    ),
  };
});

// Movimentos: a rotação de cada osso que mexe e o passeio do quadril.
function sample(sampler, stride, time) {
  const times = read(sampler.input);
  const values = read(sampler.output);
  let i = 0;
  while (i < times.length - 2 && times[i + 1] <= time) i += 1;
  const next = Math.min(i + 1, times.length - 1);
  const k =
    sampler.interpolation === "STEP" || next === i
      ? 0
      : Math.max(0, Math.min(1, (time - times[i]) / (times[next] - times[i])));
  const a = values.subarray(i * stride, (i + 1) * stride);
  const b = values.subarray(next * stride, (next + 1) * stride);
  const near = stride === 4 && a.reduce((s, v, n) => s + v * b[n], 0) < 0;
  const mixed = [...a].map((v, n) => v + ((near ? -b[n] : b[n]) - v) * k);
  if (stride === 3) return mixed;
  const size = Math.hypot(...mixed);
  return mixed.map((v) => v / size);
}
const turns = [];
const strolls = [];
const clips = Object.entries(CLIPS).map(([name, [from, to]]) => {
  const clip = gltf.animations.find((one) => one.name === name);
  const frames = Math.max(2, Math.round((to - from) * FPS) + 1);
  const time = (f) => from + ((to - from) * f) / (frames - 1);
  const moving = [];
  const track = (node, kind) =>
    clip.channels.find((c) => c.target.node === node && c.target.path === kind);
  order.forEach((node, bone) => {
    const found = track(node, "rotation");
    if (!found) return;
    let last = null;
    const line = [];
    for (let f = 0; f < frames; f += 1) {
      let q = sample(clip.samplers[found.sampler], 4, time(f));
      // Sempre do mesmo lado do quadro anterior: a interpolação vai pelo caminho curto.
      const side = last ?? gltf.nodes[node].rotation ?? [0, 0, 0, 1];
      if (q.reduce((s, v, n) => s + v * side[n], 0) < 0) q = q.map((v) => -v);
      last = q;
      line.push(q);
    }
    moving.push(bone);
    turns.push(line);
  });
  const hip = order.findIndex((node) => gltf.nodes[node].name === "Hip");
  const walk = track(order[hip], "translation");
  for (let f = 0; f < frames; f += 1) {
    strolls.push(
      ...(walk
        ? sample(clip.samplers[walk.sampler], 3, time(f))
        : gltf.nodes[order[hip]].translation),
    );
  }
  return { name, frames, seconds: +(to - from).toFixed(4), moving };
});

// Cada fluxo em diferenças, um eixo depois do outro e byte a byte: comprime melhor.
const chunks = [];
function stream(values, stride) {
  const delta = values.slice();
  for (let i = values.length - 1; i >= stride; i -= 1) {
    delta[i] = values[i] - values[i - stride];
  }
  const raw = new Uint8Array(delta.buffer);
  const wide = values.BYTES_PER_ELEMENT;
  const each = values.length / stride;
  const out = new Uint8Array(raw.length);
  let at = 0;
  for (let k = 0; k < stride; k += 1) {
    for (let b = 0; b < wide; b += 1) {
      for (let i = 0; i < each; i += 1) {
        out[at] = raw[(i * stride + k) * wide + b];
        at += 1;
      }
    }
  }
  chunks.push(out);
}
stream(places, 3);
stream(normals, 2);
stream(uvs, 2);
stream(bones, 4);
stream(parts, 4);
stream(Uint16Array.from(index), 3);
for (const line of turns) {
  stream(
    Int16Array.from(line.flat(), (v) => Math.round(v * 32767)),
    4,
  );
}
stream(
  Int16Array.from(strolls, (v) => Math.round(v * 16384)),
  3,
);

const about = Buffer.from(
  JSON.stringify({
    count,
    corners: index.length,
    low: low.map((v) => +v.toFixed(6)),
    span: +span.toFixed(6),
    bones: skeletonOut,
    clips,
  }),
);
const size = Buffer.alloc(4);
size.writeUInt32LE(about.length);
fs.mkdirSync(OUT, { recursive: true });
const packed = zlib.gzipSync(Buffer.concat([size, about, ...chunks]), {
  level: 9,
});
fs.writeFileSync(path.join(OUT, "figure.bin"), packed);

const material = gltf.materials[0];
const picture = (slotOf) =>
  views[gltf.images[gltf.textures[slotOf.index].source].bufferView];
const { baseColorTexture, metallicRoughnessTexture } =
  material.pbrMetallicRoughness;
// A aspereza vai no azul do relevo, que o shader refaz sozinho.
const rough = await sharp(picture(metallicRoughnessTexture))
  .resize(TEXTURE)
  .extractChannel("green")
  .raw()
  .toBuffer();
const relief = await sharp(picture(material.normalTexture))
  .resize(TEXTURE)
  .removeAlpha()
  .raw()
  .toBuffer();
for (let i = 0; i < rough.length; i += 1) relief[i * 3 + 2] = rough[i];
await sharp(picture(baseColorTexture))
  .resize(TEXTURE)
  .webp({ quality: 82, effort: 6 })
  .toFile(path.join(OUT, "color.webp"));
await sharp(relief, { raw: { width: TEXTURE, height: TEXTURE, channels: 3 } })
  .webp({ quality: 78, effort: 6, smartSubsample: true })
  .toFile(path.join(OUT, "relief.webp"));

const kb = (name) =>
  `${name} ${(fs.statSync(path.join(OUT, name)).size / 1024).toFixed(0)} KB`;
console.log(
  `${index.length / 3} triângulos, ${count} vértices, erro ${error.toFixed(4)}, ${order.length} ossos`,
);
console.log(["figure.bin", "color.webp", "relief.webp"].map(kb).join(", "));
