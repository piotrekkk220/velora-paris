import {
  CubeUVReflectionMapping,
  LinearFilter,
  DataTexture,
  EquirectangularReflectionMapping,
  HalfFloatType,
  RGBAFormat,
  DataUtils,
  Vector3,
} from 'three';

import studioUrl from './studio.bin?url';

// Pre-filtered from the same studio below. RGB logarithmic bytes, delta-coded and gzipped.
let baked: Uint16Array | undefined;
export async function prepareStudio() {
  if (baked || typeof DecompressionStream === 'undefined') return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(studioUrl, { signal: controller.signal });
    if (!response.ok || !response.body) return;
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    if (bytes.length !== 384 * 512 * 3) return;
    const table = Uint16Array.from({ length: 256 }, (_, i) =>
      DataUtils.toHalfFloat((2 ** (i / 32) - 1) / 32),
    );
    const pixels = new Uint16Array(384 * 512 * 4);
    let r = 0,
      g = 0,
      b = 0;
    for (let i = 0, j = 0; i < bytes.length; i += 3, j += 4) {
      r = (r + bytes[i]) & 255;
      g = (g + bytes[i + 1]) & 255;
      b = (b + bytes[i + 2]) & 255;
      pixels[j] = table[r];
      pixels[j + 1] = table[g];
      pixels[j + 2] = table[b];
      pixels[j + 3] = 0x3c00;
    }
    baked = pixels;
  } catch {
    // Fall back to the original procedural lighting if the asset cannot be decoded.
  } finally {
    clearTimeout(timeout);
  }
}

// Linear HDR radiance from a photographic studio with two stripboxes and a silk overhead.
export function studioReflectionMap() {
  if (baked) {
    const map = new DataTexture(baked, 384, 512, RGBAFormat, HalfFloatType);
    map.mapping = CubeUVReflectionMapping;
    map.minFilter = map.magFilter = LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  const width = 512,
    height = 256;
  const pixels = new Uint16Array(width * height * 4);
  const panels = [
    { center: [-0.75, 0.26, 0.62], width: 0.19, height: 0.85, light: [5.4, 4.9, 4.3] },
    { center: [0.86, 0.16, -0.25], width: 0.12, height: 0.72, light: [5.1, 3.8, 2.4] },
    { center: [0.1, 0.93, 0.32], width: 0.63, height: 0.31, light: [2.65, 2.55, 2.4] },
    { center: [-0.3, -0.08, -0.95], width: 0.51, height: 0.47, light: [2.4, 1.65, 0.83] },
  ].map((p) => {
    const normal = new Vector3(...p.center).normalize();
    const right = new Vector3().crossVectors(new Vector3(0, 1, 0), normal).normalize();
    return { ...p, normal, right, up: new Vector3().crossVectors(normal, right) };
  });
  const dir = new Vector3();
  for (let y = 0; y < height; y++) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    for (let x = 0; x < width; x++) {
      const longitude = ((x + 0.5) / width - 0.5) * Math.PI * 2;
      dir.set(
        Math.cos(latitude) * Math.cos(longitude),
        Math.sin(latitude),
        Math.cos(latitude) * Math.sin(longitude),
      );
      let red = 0.044,
        green = 0.033,
        blue = 0.029;
      for (const p of panels) {
        const facing = dir.dot(p.normal);
        if (facing < 0.35) continue;
        const u = dir.dot(p.right) / (p.width * facing);
        const v = dir.dot(p.up) / (p.height * facing);
        const radiance = Math.exp(-1.25 * (u ** 4 + v ** 4));
        red += radiance * p.light[0];
        green += radiance * p.light[1];
        blue += radiance * p.light[2];
      }
      const i = (y * width + x) * 4;
      pixels[i] = DataUtils.toHalfFloat(red);
      pixels[i + 1] = DataUtils.toHalfFloat(green);
      pixels[i + 2] = DataUtils.toHalfFloat(blue);
      pixels[i + 3] = 0x3c00;
    }
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat, HalfFloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}
