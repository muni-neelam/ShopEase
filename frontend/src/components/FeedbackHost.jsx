import { useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { CircleCheck, CircleAlert, Trash2, X, Plus, Minus, ShoppingBag } from "lucide-react";
import { CartContext } from "../context/CartContext";
import { money } from "../pages/Products/shopping";
import { cartAdded } from "./feedback";
import api from "../services/api";
import urls from "../../apiUrl.json";
import "./feedback.css";

function Panel({ drawer, dismiss, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className={"shop-panel " + (drawer ? "shop-drawer" : "shop-confirm")}
    aria-labelledby="shop-title" onCancel={e => { e.preventDefault(); dismiss(); }}
    onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
    <div className="p-6">{children}</div>
  </dialog>;
}

function MiniCart({ item, items, dismiss }) {
  const { product, qty, size, color } = item;
  const [related, setRelated] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new AbortController();
    api.get(urls.GetProducts + "/" + product._id + "/related", { signal: controller.signal })
      .then(({data}) => setRelated(data)).catch(() => {});
    return () => controller.abort();
  }, [product._id]);

  async function update(body) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(urls.AddToCart, body);
      cartAdded(data, body.productId, body.size, body.color);
    } catch (err) {
      if (err.response?.data?.orderId) navigate("/cart/review?order=" + err.response.data.orderId);
      else setError(err.response?.data?.message || "Unable to update cart. Try again.");
    } finally { setBusy(false); }
  }

  const adjust = qty => update({ productId: product._id, itemId: item._id, size, color, qty });
  const subtotal = items.reduce((sum, i) => sum + Math.round((i.product?.price || 0) * 100) * i.qty, 0) / 100;
  const count = items.reduce((sum, i) => sum + i.qty, 0);
  const inCart = items.filter(i => i.product?._id === product._id).reduce((n,i) => n+i.qty,0);
  const picks = related.filter(p => p.stock && !items.some(i => i.product?._id === p._id)).slice(0,2);
  return <Panel drawer dismiss={() => !busy && dismiss()}>
    <header className="flex items-center justify-between">
      <h2 id="shop-title" className="flex gap-2 items-center text-lg font-bold"><CircleCheck className="text-emerald-600"/>Added to cart</h2>
      <button disabled={busy} aria-label="Close cart preview" onClick={dismiss} className="p-2"><X size={20}/></button>
    </header>
    <div className="flex gap-4 my-5 p-4 rounded-2xl bg-slate-50">
      <img src={product.image} alt="" className="w-1/3 object-contain h-28 mix-blend-multiply"/>
      <div className="min-w-0"><strong>{product.title}</strong>
        <p className="text-slate-600">{[size,color].filter(Boolean).join(" · ")}</p>
        <p className="font-bold text-indigo-700 my-2">{money(product.price)}</p>
        <div className="inline-flex items-center border border-slate-200 bg-white rounded-lg">
          <button disabled={busy || qty <= 1} aria-label="Decrease quantity" onClick={() => adjust(qty-1)}><Minus size={15}/></button>
          <span className="px-2">{qty}</span>
          <button disabled={busy || inCart >= product.stock} aria-label="Increase quantity" onClick={() => adjust(qty+1)}><Plus size={15}/></button>
        </div>
      </div>
    </div>
    <div role="status" className="flex justify-between mb-5">Subtotal ({count} {count === 1 ? "item" : "items"}) <strong>{money(subtotal)}</strong></div>
    {error && <p role="alert" className="text-red-700 mb-3">{error}</p>}
    <button disabled={busy} onClick={() => { dismiss(); navigate("/cart"); }} className="w-full bg-indigo-600 rounded-xl text-white flex gap-2 items-center justify-center font-semibold py-3"><ShoppingBag size={17}/>View cart</button>
    <button disabled={busy} className="w-full mt-2 text-indigo-700 font-semibold" onClick={dismiss}>Continue shopping</button>
    {!!picks.length && <h3 className="mt-6 mb-4 pt-5 border-t border-slate-200 font-bold">You may also like</h3>}
    {picks.map(p => <div key={p._id} className="flex items-center gap-3 mb-4">
      <img src={p.image} alt="" className="size-14 object-contain"/>
      <div className="flex-1"><Link className="font-medium hover:underline" to={"/product/"+p._id}>{p.title}</Link><p>{money(p.price)}</p></div>
      <button disabled={busy} className="text-indigo-700 bg-indigo-50 rounded-full"
        aria-label={"Add " + p.title} onClick={() => p.sizes?.length || p.colors?.length ? navigate("/product/"+p._id) : update({ productId:p._id, qty:1 })}><Plus size={18}/></button>
    </div>)}
  </Panel>;
}

export default function FeedbackHost() {
  const location = useLocation();
  return <Feedback key={location.key}/>;
}

function Feedback() {
  const [notice, setNotice] = useState(null);
  const [panel, setPanel] = useState(null);
  const { setCartCount } = useContext(CartContext);

  useEffect(() => {
    let active;
    function show({detail}) { setNotice(detail); }
    function open({detail}) {
      active?.resolve?.(false);
      active = detail;
      if (detail.items) setCartCount(detail.items.length);
      setPanel(detail);
    }
    window.addEventListener("shop:notice", show);
    window.addEventListener("shop:cart", open);
    window.addEventListener("shop:confirm", open);
    return () => {
      active?.resolve?.(false);
      window.removeEventListener("shop:notice", show);
      window.removeEventListener("shop:cart", open);
      window.removeEventListener("shop:confirm", open);
    };
  }, [setCartCount]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 7000 : 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  function finish(answer) {
    panel.resolve?.(answer);
    setPanel(null);
  }
  return <>
    {notice && <div className="shop-notice" role={notice.error ? "alert" : "status"}>
      {notice.error ? <CircleAlert className="text-rose-300 shrink-0"/> : <CircleCheck className="text-emerald-300 shrink-0"/>}
      {notice.message}<button aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={17}/></button>
    </div>}
    {panel?.item && <MiniCart key={panel.item._id} {...panel} dismiss={() => finish(false)}/>}
    {panel?.resolve && <Panel dismiss={() => finish(false)}>
      {panel.danger && <Trash2 className="p-3 size-12 bg-rose-50 text-rose-600 rounded-full mb-4"/>}
      <h2 id="shop-title" className="font-bold text-xl">{panel.title}</h2>
      <p className="text-slate-600 my-3">{panel.description}</p>
      <div className="grid grid-cols-2 gap-3 mt-6 font-semibold">
        <button className="rounded-xl border border-slate-200" onClick={() => finish(false)}>{panel.cancel || "Cancel"}</button>
        <button className={"rounded-xl text-white " + (panel.danger ? "bg-rose-600" : "bg-indigo-600")} onClick={() => finish(true)}>{panel.action}</button>
      </div>
    </Panel>}
  </>;
}
