import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import Loader from "./Loader";

export default function CartLabel({ id, pending, children }) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    let timer;
    function handle({ detail }) {
      if (detail.item?.product._id !== id) return;
      setAdded(true);
      clearTimeout(timer);
      timer = setTimeout(() => setAdded(false), 2200);
    }
    window.addEventListener("shop:cart", handle);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("shop:cart", handle);
    };
  }, [id]);
  if (pending) return <Loader inline kind="cart" label="Adding to cart" />;
  return added ? <span className="cart-added inline-flex items-center gap-1" role="status"><Check size={16} />Added</span> : children;
}
