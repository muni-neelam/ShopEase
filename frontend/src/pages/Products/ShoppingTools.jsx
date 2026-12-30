import { createElement, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Camera, Heart, Scale, Sparkles, X } from "lucide-react";
import api from "../../services/api";
import urls from "../../../apiUrl.json";
import { answer, historyFor, money, recommend } from "./shopping";
import { semanticSearch } from "./semantic";

const tabs = [["Ask ShopEase", Sparkles], ["For you", Heart], ["Visual search", Camera], ["Compare", Scale]];
const primary = "bg-indigo-600 text-white font-semibold rounded-lg px-4 py-2 disabled:opacity-50";

function Results({items, selected, toggle}) {
  return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 mt-3">
    {items.map(p => <div key={p._id} className="flex items-center gap-2 rounded-xl bg-white p-2 border border-indigo-100">
      <Link to={"/product/" + p._id} className="flex gap-2 items-center flex-1 min-w-0">
        <img src={p.image} alt="" className="size-14 object-contain" />
        <div><strong className="line-clamp-2 hover:text-indigo-700">{p.title}</strong>
          {money(p.price)} {p.rating ? " · ★ " + p.rating.toFixed(1) : ""}</div>
      </Link>
      <button aria-label={"Compare " + p.title} aria-pressed={selected.includes(p._id)}
        disabled={selected.length >= 4 && !selected.includes(p._id)} onClick={() => toggle(p._id)}
        className="rounded-lg p-2 text-indigo-700 aria-pressed:bg-indigo-100 disabled:opacity-30"><Scale size={18}/></button>
    </div>)}
  </div>;
}

function Comparison({items, toggle}) {
  if (!items.length) return <p>Select Compare on two to four products. You can change pages while choosing.</p>;
  const low = Math.min(...items.map(p => p.price));
  const high = Math.max(...items.map(p => p.rating || 0));
  const rows = [
    ["Product", p => <Link className="text-indigo-700 font-semibold" to={"/product/" + p._id}>
      <img className="size-20 object-contain mb-2" src={p.image} alt="" />{p.title}</Link>],
    ["Price", p => <strong className={p.price === low ? "text-emerald-700" : ""}>{money(p.price)}
      {p.price > low && " (+" + money(p.price-low) + ")"}</strong>],
    ["Rating", p => p.rating ? p.rating.toFixed(1) + " ★ (" + p.reviewCount + ")" + (p.rating === high ? " · Highest" : "") : "No reviews"],
    ["Availability", p => p.stock ? "In stock" : "Sold out"],
    ["Category", p => p.category], ["Sizes", p => p.sizes?.join(", ")], ["Colors", p => p.colors?.join(", ")],
    ["Features", p => p.description],
    ["Selection", p => <button className="text-indigo-700" onClick={() => toggle(p._id)}>Remove</button>]
  ];
  return <>
    <p className="mb-3">{items.length < 2 ? "Select another product to compare." :
      "Prices start at " + money(low) + ". The price difference is " + money(Math.max(...items.map(p => p.price))-low) + "."}</p>
    <div className="overflow-auto rounded-xl"><table className="w-full bg-white text-left">
      <tbody>{rows.map(([name, render]) => <tr key={name} className="border-b border-slate-100 align-top">
        <th scope="row" className="p-3 sticky left-0 bg-slate-50">{name}</th>
        {items.map(p => <td key={p._id} className="p-3 min-w-40 max-w-64">{render(p) || "—"}</td>)}
      </tr>)}</tbody>
    </table></div>
  </>;
}

function Picks({products,user,...controls}) {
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
    <Results items={(picks.length ? picks : products.filter(p => p.stock).sort((a,b) => b.rating-a.rating)).slice(0,4)} {...controls}/>
  </>;
}

function Photo({products,...controls}) {
  const [result,setResult] = useState({});
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(),[]);
  async function search(file) {
    if (!file) return;
    controller.current?.abort();
    controller.current = new AbortController();
    const {signal} = controller.current;
    setResult({note:"Comparing catalog photos…"});
    try {
      const matches = await semanticSearch(file,products,signal,note => {
        if (!signal.aborted) setResult({note});
      });
      if (!signal.aborted) setResult(matches);
    } catch (err) { if (!signal.aborted) setResult({note:err.message}); }
  }
  return <>
    <p>Choose a clear photo of one item. Your image stays on this device.</p>
    <p className="text-xs text-slate-600">First use downloads the CLIP model (about 90 MB). Wi-Fi recommended.</p>
    <input aria-label="Choose product photo" type="file" accept="image/jpeg,image/png,image/webp"
      className="my-3 max-w-full file:bg-indigo-600 file:text-white file:px-4 file:py-2 file:rounded-lg file:mr-3"
      onChange={e => search(e.target.files[0])}/>
    <p role="status">{result.note}</p>
    {result.items && <Results items={result.items} {...controls}/>}
  </>;
}

export default function ShoppingTools({user,selected,toggle}) {
  const [tab,setTab] = useState(null);
  const [products,setProducts] = useState(null);
  const [error,setError] = useState(false);
  const [chat,setChat] = useState([]);
  const [input,setInput] = useState("");
  const [waiting,setWaiting] = useState(false);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(),[]);
  const open = tab !== null;
  useEffect(() => {
    if (!open || products || error) return;
    const controller = new AbortController();
    async function load() {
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
  },[open,products,error]);
  const controls = {selected,toggle};
  const last = chat.at(-1);
  async function ask(text) {
    if (waiting || !text.trim()) return;
    const local = answer(products,text,last?.state);
    const recent = chat.slice(-5);
    const controller = new AbortController();
    request.current = controller;
    setWaiting(true);
    setInput("");
    try {
      const {data} = await api.post(urls.GetProducts + "/assistant", {
        message:text, history:recent.map(({text,reply}) => ({text,reply}))
      },{signal:controller.signal,timeout:18000});
      const hits = data.ids.map(id => products.find(p => p._id === id)).filter(Boolean);
      setChat([...recent,{text,reply:data.reply,hits,state:local.state,source:"Groq"}]);
    } catch {
      if (!controller.signal.aborted)
        setChat([...recent,{text,...local,source:"Groq unavailable · Local search"}]);
    } finally {
      if (!controller.signal.aborted) setWaiting(false);
    }
  }
  return <section aria-label="Shopping tools" className="mt-4 text-sm">
    <div className="flex flex-wrap gap-2">
      {tabs.map(([label,icon],i) => <button key={label} aria-expanded={tab === i}
        onClick={() => setTab(tab === i ? null : i)}
        className="inline-flex gap-2 items-center rounded-full px-3 py-2 text-xs sm:text-sm font-semibold text-indigo-700 bg-indigo-50 aria-expanded:bg-indigo-600 aria-expanded:text-white">
        {createElement(icon,{size:16})}{label}{i === 3 && " (" + selected.length + "/4)"}</button>)}
    </div>
    {open && <div className="bg-indigo-50/70 rounded-2xl p-4 mt-3">
      <div className="flex justify-between mb-2"><h2 className="font-bold text-base">{tabs[tab][0]}</h2>
        <button aria-label="Close shopping tools" onClick={() => setTab(null)}><X size={20}/></button></div>
      {error ? <button onClick={() => setError(false)}>Catalog unavailable. Retry</button> :
        !products ? <p role="status">Loading catalog…</p> :
        tab === 3 ? <Comparison items={products.filter(p => selected.includes(p._id))} toggle={toggle}/> :
        tab === 2 ? <Photo products={products} {...controls}/> :
        tab === 1 ? <Picks products={products} user={user} {...controls}/> :
        <>
          {chat.length > 1 && <details><summary>Earlier messages</summary>
            {chat.slice(0,-1).map((m,i) => <p key={i}><b>{m.text}</b> · {m.reply}</p>)}</details>}
          <p className="text-xs text-slate-600 mb-2">Chat messages and recent replies are sent to Groq when enabled. Avoid personal details.</p>
          <div aria-live="polite">{last ? <><p className="font-semibold break-words">{last.text}</p><p className="whitespace-pre-line break-words">{last.reply}</p>
            <small className="text-slate-600">{last.source}</small>
            <Results items={last.hits} {...controls}/></> : "Tell me what you’re shopping for, then refine by price or rating."}</div>
          {waiting ? <p role="status" className="my-3">Checking the catalog…</p> : <div className="flex gap-3 flex-wrap my-3 text-indigo-700">
            {(last ? ["Under ₹500","Cheapest first","Top rated"] : ["Perfume under ₹150","Show me furniture","Clothing"]).map(q =>
              <button key={q} className="hover:underline" onClick={() => ask(q)}>{q}</button>)}
            {last && <button onClick={() => {setChat([]); setInput("");}}>Start over</button>}
          </div>}
          <form className="flex gap-2" onSubmit={e => {e.preventDefault();ask(input);}}>
            <input className="flex-1 min-w-0 bg-white border border-indigo-200 rounded-lg px-3 py-2" aria-label="Ask about products"
              placeholder="Ask about products…" maxLength={160} value={input} onChange={e => setInput(e.target.value)}/>
            <button className={primary} disabled={waiting || !input.trim()}>Send</button>
          </form>
        </>}
    </div>}
  </section>;
}
