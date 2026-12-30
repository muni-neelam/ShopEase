import { visualSearch } from "./visual.js";

const vectors = new Map();

export function similarity(a,b) {
  return a.reduce((sum,x,i) => sum + x*b[i],0);
}

export async function semanticSearch(file, products, signal, status) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 8000000)
    throw new Error("Choose a JPEG, PNG or WebP under 8 MB.");
  const items = products.filter(p => p.image && p.stock > 0);
  let worker;
  try {
    worker = new Worker(new URL("./clip.worker.js",import.meta.url),{type:"module"});
    function embed(blob) {
      signal.throwIfAborted();
      return new Promise((resolve,reject) => {
        const timeout = setTimeout(fail,90000);
        function cleanup() {
          clearTimeout(timeout);
          signal.removeEventListener("abort",fail);
        }
        function fail() {
          cleanup();
          reject(new Error("Encoder unavailable"));
        }
        signal.addEventListener("abort",fail,{once:true});
        worker.onerror = fail;
        worker.onmessage = ({data}) => {
          if (data.error) return fail();
          if (data.vector) {
            cleanup();
            resolve(data.vector);
          } else status(data.progress >= 100 ? "Starting CLIP…" : "Loading CLIP model… " + data.progress + "%");
        };
        worker.postMessage(blob);
      });
    }
    status("Preparing on-device image search…");
    const target = await embed(file);
    const matches = [];
    for (const [i,product] of items.entries()) {
      signal.throwIfAborted();
      status("Matching photo " + (i+1) + " of " + items.length + "…");
      const url = new URL(product.image,document.baseURI).href;
      if (!vectors.has(url)) {
        try {
          const response = await fetch(url,{credentials:"omit", signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
          if (!response.ok) continue;
          vectors.set(url,await embed(await response.blob()));
        } catch { continue; }
      }
      matches.push({product,score:similarity(target,vectors.get(url))});
    }
    if (!matches.length) throw new Error("No embeddings");
    return {items:matches.sort((a,b) => b.score-a.score).slice(0,6).map(m => m.product),
      note:"Semantic matches using CLIP across " + matches.length + " of " + items.length + " photos."};
  } catch {
    signal.throwIfAborted();
    status("CLIP unavailable. Comparing colors and shapes…");
    const result = await visualSearch(file,products,signal);
    return {...result,note:"CLIP unavailable. " + result.note};
  } finally {
    worker?.terminate();
  }
}
