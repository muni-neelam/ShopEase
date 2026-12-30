export function descriptor(pixels) {
  // A foreground-weighted colour histogram and an 8x8 grid of local luminance.
  const bins = new Float32Array(64);
  const grid = new Float32Array(64);
  let total = 0;
  for (let i = 0; i < 64 * 64; i++) {
    const alpha = pixels[i*4+3] / 255;
    const channel = offset => Math.round(255 + alpha * (pixels[i*4+offset] - 255));
    const r = channel(0), g = channel(1), b = channel(2);
    const weight = Math.min(r,g,b) > 240 ? 0.025 : 1;
    bins[(r >> 6)*16 + (g >> 6)*4 + (b >> 6)] += weight;
    total += weight;
    grid[Math.floor(i/512)*8 + Math.floor(i%64/8)] += (r + g + b) / (765*64);
  }
  return { bins: bins.map(x => x / total), grid };
}

export function distance(a,b) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    score += Math.abs(a.bins[i]-b.bins[i]) / 2 + Math.abs(a.grid[i]-b.grid[i]) / 64;
  }
  return score;
}

async function read(blob) {
  const bitmap = await createImageBitmap(blob, {resizeWidth:64, resizeHeight:64});
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap,0,0,64,64);
  bitmap.close();
  return descriptor(ctx.getImageData(0,0,64,64).data);
}

const cache = new Map();
export async function visualSearch(file, products, signal) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 8000000)
    throw new Error("Choose a JPEG, PNG or WebP under 8 MB.");
  const target = await read(file).catch(() => { throw new Error("Cannot read this image. Try another photo."); });
  const queue = products.filter(p => p.image && p.stock > 0);
  const count = queue.length;
  const results = [];
  async function worker() {
    while (queue.length && !signal.aborted) {
      const product = queue.pop();
      const url = product.image;
      try {
        if (!cache.has(url)) {
          const response = await fetch(url, {signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), credentials:"omit"});
          if (!response.ok) continue;
          cache.set(url, await read(await response.blob()));
        }
        results.push({product, score:distance(target,cache.get(url))});
      } catch { /* Remote image hosts may block cross-origin reads. */ }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  if (!results.length) throw new Error("No catalog photos could be read. Check image availability and cross-origin access.");
  return { items: results.sort((a,b) => a.score-b.score).slice(0,6).map(r => r.product),
    note: "Closest by color and shape across " + results.length + " of " + count + " in-stock photos." };
}
