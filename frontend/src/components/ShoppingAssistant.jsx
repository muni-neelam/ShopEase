import { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sparkles, Send, X, RotateCcw, ShoppingCart } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { CartContext } from "../context/CartContext";
import api from "../services/api";
import urls from "../../apiUrl.json";
import { account, answer, money } from "../pages/Products/shopping";
import useCatalog from "../pages/Products/useCatalog";

function restore(key) {
  try {
    const turns = JSON.parse(sessionStorage.getItem(key));
    return Array.isArray(turns) ? turns.filter(t => typeof t?.text === "string" &&
      typeof t.reply === "string" && Array.isArray(t.ids)).slice(-6) : [];
  } catch { return []; }
}

function Suggestion({product,user,close}) {
  const {fetchCartCount} = useContext(CartContext);
  const [feedback,setFeedback] = useState("");
  const [busy,setBusy] = useState(false);
  const path = "/product/" + product._id;
  const options = product.sizes?.length || product.colors?.length;
  async function add() {
    setBusy(true);
    try {
      await api.post(urls.AddToCart,{productId:product._id,qty:1});
      fetchCartCount();
      setFeedback("Added to cart");
    } catch (err) { setFeedback(err.response?.data?.message || "Could not add item."); }
    finally { setBusy(false); }
  }
  return <div className="mt-2 rounded-xl border border-indigo-100 p-2 bg-white">
    <div className="flex items-center gap-2">
      <Link to={path} onClick={close} className="flex items-center gap-2 flex-1 min-w-0">
        <img src={product.image} alt="" className="size-12 object-contain"/>
        <div><strong className="line-clamp-2 text-xs hover:text-indigo-700">{product.title}</strong>
          <span className="text-indigo-700 font-semibold">{money(product.price)}</span></div>
      </Link>
      {!product.stock ? <span className="text-xs">Sold out</span> :
        options || !user ? <Link onClick={close} to={options ? path : "/signin"} state={options ? null : {from:{pathname:path}}}
          className="text-xs font-semibold text-indigo-700">{options ? "Options" : "Sign in"}</Link> :
        <button aria-label={"Add " + product.title + " to cart"} onClick={add} disabled={busy}
          className="p-2 rounded-lg bg-indigo-50 text-indigo-700 disabled:opacity-50"><ShoppingCart size={17}/></button>}
    </div>
    {feedback && <p role="status" className="mt-1 text-xs">{feedback}</p>}
  </div>;
}

function Chat({user}) {
  const key = "shopease.chat." + account(user);
  const [turns,setTurns] = useState(()=>restore(key));
  const [open,setOpen] = useState(false);
  const [input,setInput] = useState("");
  const [pending,setPending] = useState("");
  const {products,error,reload} = useCatalog(open);
  const dialog = useRef(null);
  const scroll = useRef(null);
  const request = useRef(null);
  const previous = turns.at(-1);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{
    if (open && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  },[open,turns,pending,products]);
  function close() {
    dialog.current?.close();
    setOpen(false);
  }
  function save(next) {
    setTurns(next);
    try {
      if (next.length) sessionStorage.setItem(key,JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch { /* Storage is optional in private browsing. */ }
  }
  async function ask(value) {
    const text = value.trim();
    if (!text || pending || !products) return;
    setInput("");
    setPending(text);
    const recent = turns.slice(-5);
    const local = answer(products,text,previous?.state);
    const controller = new AbortController();
    request.current = controller;
    let result;
    try {
      const {data} = await api.post(urls.GetProducts + "/assistant",{
        message:text,history:recent.map(({text,reply})=>({text,reply}))
      },{signal:controller.signal,timeout:18000});
      if (!Array.isArray(data.ids) || typeof data.reply !== "string") throw Error("Invalid response");
      result = {reply:data.reply,ids:data.ids};
    } catch {
      result = {reply:local.reply,ids:local.hits.map(p=>p._id),local:true};
    }
    if (!controller.signal.aborted) {
      save([...recent,{text,...result,state:local.state}]);
      setPending("");
    }
  }
  const prompts = previous ? ["Under ₹500","Cheapest first","Top rated"] :
    ["Perfume under ₹150","Show me furniture","Gift ideas"];
  return <>
    <button aria-haspopup="dialog" aria-expanded={open} aria-label="Ask ShopEase"
      onClick={()=>{dialog.current.showModal();setOpen(true);}}
      className="fixed right-4 bottom-5 sm:right-7 sm:bottom-7 z-40 flex gap-2 items-center p-3.5 sm:px-5 rounded-full text-white bg-linear-to-br from-indigo-600 to-purple-600 shadow-lg shadow-indigo-900/25 text-sm font-semibold cursor-pointer hover:brightness-110">
      <Sparkles size={21}/><span className="hidden sm:inline">Ask ShopEase</span>
    </button>
    <dialog ref={dialog} aria-label="Ask ShopEase" onClose={()=>setOpen(false)}
      onClick={e=>{if(e.target===e.currentTarget)close();}}
      className="fixed inset-auto bottom-3 right-3 sm:right-6 sm:bottom-6 m-0 w-[min(25rem,calc(100vw-1.5rem))] max-w-none h-[min(38rem,calc(100dvh-1.5rem))] max-h-none rounded-3xl shadow-2xl backdrop:bg-slate-950/20 text-sm text-slate-900 [&_button]:cursor-pointer">
      <div className="flex flex-col h-full">
        <header className="flex items-center gap-3 px-4 py-4 text-white bg-linear-to-r from-indigo-700 to-purple-600">
          <Sparkles size={20}/><h2 className="font-bold text-base flex-1">Ask ShopEase</h2>
          <button aria-label="Clear chat" disabled={!!pending} onClick={()=>{save([]);setInput("");}} className="p-2 disabled:opacity-50"><RotateCcw size={18}/></button>
          <button aria-label="Close chat" onClick={close} className="p-2"><X size={20}/></button>
        </header>
        <div ref={scroll} className="flex-1 overflow-y-auto overscroll-contain p-4 bg-slate-50 space-y-4 break-words" role="log">
          {!turns.length && <div className="rounded-2xl bg-white border border-slate-100 p-4">
            <p className="font-bold mb-1">What are you shopping for?</p>
            Tell me your budget, a style you like or who you’re buying for.
          </div>}
          {turns.map((turn,i)=><div key={i+"-"+turn.text}>
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm px-3 py-2 bg-indigo-600 text-white">{turn.text}</p>
            <p className="mt-3 whitespace-pre-line">{turn.reply}</p>
            {turn.local && <small className="text-slate-500">Groq unavailable · Local search</small>}
            {turn.ids.map(id=>{
              const item = products?.find(p=>p._id===id);
              return item && <Suggestion key={id} product={item} user={user} close={close}/>;
            })}
          </div>)}
          {pending && <p role="status">{pending}<br/>Checking the catalog…</p>}
          {error ? <button className="underline" onClick={reload}>Couldn’t load products. Retry</button> :
            !products && <p>Loading catalog…</p>}
        </div>
        <div className="p-3 border-t border-slate-100">
          <div className="flex flex-wrap gap-1.5 mb-3">{prompts.map(q=><button key={q} disabled={!!pending || !products}
            className="text-xs rounded-full px-2.5 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={()=>ask(q)}>{q}</button>)}</div>
          <form className="flex gap-2" onSubmit={e=>{e.preventDefault();ask(input);}}>
            <input aria-label="Ask about products" value={input} maxLength={160} onChange={e=>setInput(e.target.value)}
              placeholder="Ask about products…" className="min-w-0 flex-1 border border-slate-300 rounded-xl px-3 focus:outline-indigo-600"/>
            <button aria-label="Send message" disabled={!products || !!pending || !input.trim()} className="bg-indigo-600 text-white rounded-xl p-3 disabled:opacity-40"><Send size={18}/></button>
          </form>
          <p className="text-xs text-slate-500 mt-2">Chat is shared with Groq when enabled. Avoid personal details.</p>
        </div>
      </div>
    </dialog>
  </>;
}

export default function ShoppingAssistant() {
  const {pathname} = useLocation();
  const {user} = useContext(AuthContext);
  if (!["/","/products","/wishlist","/about","/contact","/profile","/cart"].includes(pathname) &&
      !pathname.startsWith("/product/")) return null;
  return <Chat key={account(user)} user={user}/>;
}
