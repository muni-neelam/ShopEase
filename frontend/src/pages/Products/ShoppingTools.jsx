import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Heart, X } from "lucide-react";
import api from "../../services/api";
import urls from "../../../apiUrl.json";
import { historyFor, money, recommend } from "./shopping";

import useCatalog from "./useCatalog";

function Results({items}) {
  return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 mt-3">
    {items.map(p => <div key={p._id} className="flex items-center gap-2 rounded-xl bg-white p-2 border border-indigo-100">
      <Link to={"/product/" + p._id} className="flex gap-2 items-center flex-1 min-w-0">
        <img src={p.image} alt="" className="size-14 object-contain" />
        <div><strong className="line-clamp-2 hover:text-indigo-700">{p.title}</strong>
          {money(p.price)} {p.rating ? " · ★ " + p.rating.toFixed(1) : ""}</div>
      </Link>
    </div>)}
  </div>;
}

function Picks({products,user}) {
  const [views,setViews] = useState(() => historyFor(user));
  const [orders,setOrders] = useState([]);
  const [status,setStatus] = useState(user ? "Checking past orders…" : "Sign in to include your orders.");
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    api.get(urls.GetOrders,{signal:controller.signal}).then(({data}) => {
      setOrders(data);
      setStatus("");
    }).catch(() => { if (!controller.signal.aborted) setStatus("Orders unavailable. Using browsing history only."); });
    return () => controller.abort();
  },[user]);
  const picks = recommend(products,views,orders);
  return <>
    <p>{picks.length ? "Similar to products you viewed or ordered." : "Explore these in-stock items while we learn your preferences."} {status}
      {!!views.length && <button className="underline ml-2" onClick={() => setViews(historyFor(user,null))}>Clear browsing history</button>}</p>
    <Results items={(picks.length ? picks : products.filter(p => p.stock).sort((a,b) => b.rating-a.rating)).slice(0,4)}/>
  </>;
}

export default function ShoppingTools({user}) {
  const [open,setOpen] = useState(false);
  const {products,error,reload} = useCatalog(open);
  return <section aria-label="Shopping tools" className="mt-4 text-sm">
    <button aria-expanded={open} onClick={()=>setOpen(!open)}
      className="inline-flex gap-2 items-center rounded-full px-3 py-2 font-semibold text-indigo-700 bg-indigo-50 aria-expanded:bg-indigo-600 aria-expanded:text-white">
      <Heart size={16}/>For you {open && <X size={16}/>}
    </button>
    {open && <div className="bg-indigo-50/70 rounded-2xl p-4 mt-3">
      {error ? <button onClick={reload}>Catalog unavailable. Retry</button> :
        !products ? <p role="status">Loading catalog…</p> : <Picks products={products} user={user}/>}
    </div>}
  </section>;
}