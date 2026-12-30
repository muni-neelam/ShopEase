import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import { showErrorToast } from "../../components/Toaster";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";

export default function useWishlist() {
  const { user } = useContext(AuthContext);
  const [saved, setSaved] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setSaved([]);
    if (user) {
      setBusy(true);
      api.get(apiUrl.GetProducts + "/wishlist", { signal: controller.signal })
        .then(({ data }) => setSaved(data))
        .catch(() => { if (!controller.signal.aborted) showErrorToast("Wishlist unavailable"); })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    } else setBusy(false);
    return () => controller.abort();
  }, [user]);

  async function toggle(id) {
    if (!user) return showErrorToast("Sign in to save products");
    const url = apiUrl.GetProducts + "/" + id + "/wishlist";
    setBusy(true);
    try {
      const { data } = await (saved.includes(id) ? api.delete(url) : api.put(url));
      setSaved(previous => data.saved ? [...previous, id] : previous.filter(value => value !== id));
      return data;
    } catch {
      showErrorToast("Unable to update wishlist");
    } finally {
      setBusy(false);
    }
  }
  return { saved, busy, toggle, user };
}
