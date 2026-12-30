import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } from "@huggingface/transformers";
import wasmUrl from "../../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url";

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = { wasm: new URL(wasmUrl,self.location.href).href };
env.backends.onnx.wasm.numThreads = 1;

const modelId = "Xenova/clip-vit-base-patch32";
let encoder;
self.onmessage = async ({data}) => {
  try {
    encoder ??= Promise.all([
      AutoProcessor.from_pretrained(modelId),
      CLIPVisionModelWithProjection.from_pretrained(modelId, {
        dtype: "q8", device: "wasm",
        progress_callback: event => {
          if (event.status === "progress" && event.file.endsWith(".onnx"))
            self.postMessage({progress: Math.round(event.progress)});
        }
      })
    ]);
    const [processor, model] = await encoder;
    const image = await RawImage.fromBlob(data);
    const {image_embeds} = await model(await processor(image));
    self.postMessage({vector: image_embeds.normalize(2,-1).tolist()[0]});
  } catch {
    self.postMessage({error:true});
  }
};
