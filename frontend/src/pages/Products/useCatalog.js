import { useEffect, useState } from "react";
import api from "../../services/api";
import urls from "../../../apiUrl.json";

export default function useCatalog(enabled) {
  const [products,setProducts] = useState(null);
  const [error,setError] = useState(false);
  const [attempt,retry] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      setError(false);
      const items = [];
      for (let page = 1; ; page++) {
        const {data} = await api.get(urls.GetProducts,{params:{page,limit:48},signal:controller.signal});
        items.push(...data.items);
        if (page >= data.pages) break;
      }
      if (!controller.signal.aborted) setProducts(items);
    }
    load().catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  },[enabled,attempt]);
  return {products,error,reload:()=>retry(n=>n+1)};
}
