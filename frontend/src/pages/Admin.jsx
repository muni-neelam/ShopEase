import Loader from "../components/Loader";
import { createElement, useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LayoutDashboard, Box, ShoppingCart, Users, Tags, Ticket, Sparkles, Settings, Store, Bell, Search, Download, Menu, X, CalendarDays, RefreshCw, PanelLeft, LogOut } from "lucide-react";
import BrandLogo from "../components/BrandLogo";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";
import Records from "./AdminRecords";
import Overview from "./admin/Overview";
import Tools from "./admin/Tools";
import "./admin/admin.css";

const nav = [
  ["dashboard","Dashboard",LayoutDashboard],["products","Products",Box],["orders","Orders",ShoppingCart],
  ["customers","Customers",Users],["categories","Categories",Tags],["coupons","Coupons",Ticket],
  ["insights","AI Insights",Sparkles],["settings","Settings",Settings]
];

function download(data) {
  const rows = ["Date (IST),Paid sales (INR),Orders,New customers,New products"];
  for (const r of data.current) rows.push([r.date,r.sales.toFixed(2),r.orders,r.customers,r.products].join(","));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.join("\r\n")],{type:"text/csv;charset=utf-8"}));
  link.download = "ShopEase-"+data.current[0].date+"-to-"+data.current.at(-1).date+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export default function Admin() {
  const {user,logout} = useContext(AuthContext);
  const [params,setParams] = useSearchParams();
  const [tab,label] = nav.find(([key])=>key===params.get("section")) || nav[0];
  const [drawer,setDrawer] = useState(false);
  const [compact,setCompact] = useState(false);
  const [menu,setMenu] = useState("");
  const [query,setQuery] = useState("");
  const storage = "admin.threshold."+user?.id;
  const [threshold,setThreshold] = useState(()=>Number(localStorage.getItem(storage)??5));
  const [days,setDays] = useState(30);
  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [revision,setRevision] = useState(0);
  const [reload,setReload] = useState(0);
  const refresh = ()=>setRevision(n=>n+1);
  useEffect(()=>{
    if (!user?.admin) return;
    const controller = new AbortController();
    setError("");
    setData(null);
    api.get("/admin/overview",{params:{days,threshold},signal:controller.signal})
      .then(res=>setData(res.data))
      .catch(err=>{if(!controller.signal.aborted) setError(err.response?.data?.message || "Dashboard unavailable. Try refreshing.");});
    return ()=>controller.abort();
  },[days,threshold,revision,user?.admin]);
  useEffect(()=>{
    function escape(event) {
      if (event.key==="Escape") { setMenu(""); setDrawer(false); }
    }
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[]);
  function go(section,options={}) {
    setParams({section,...options});
    setMenu(""); setQuery(""); setDrawer(false);
    window.scrollTo(0,0);
  }
  if (!user?.admin) return <main className="p-10 text-center">Administrator access required. <Link className="text-indigo-700" to="/">Back to shop</Link></main>;
  const toggle = key=>setMenu(menu===key?"":key);
  const navigation = ([value,title,icon])=><button key={value} title={title} aria-label={title}
    aria-current={tab===value?"page":undefined} className="ad-nav" onClick={()=>go(value)}>
    {createElement(icon,{size:19})}<span>{title}</span></button>;
  return <div className={"admin min-h-screen bg-[#f5f6fb] text-[#131733] text-sm "+(compact?"compact ":"")+(drawer?"drawer":"")}>
    {drawer && <button className="fixed inset-0 bg-black/30 z-40 lg:hidden" aria-label="Close navigation" onClick={()=>setDrawer(false)}/>}
    <aside className="ad-side">
      <button className="flex flex-col items-center mx-2 mb-5" aria-label="ShopEase dashboard" onClick={()=>go("dashboard")}>
        <BrandLogo className="w-40"/>
        <small className="text-xs tracking-widest font-semibold text-slate-500">ADMIN</small>
        <img className="ad-mark" src="/shopease.svg" alt="" width="32" height="32"/>
      </button>
      <nav aria-label="Store management" className="space-y-1">{nav.slice(0,-1).map(navigation)}</nav>
      <div className="mt-auto pt-6"><hr className="border-slate-200 mb-2"/>{navigation(nav.at(-1))}
        <Link to="/" className="ad-nav" title="View store" aria-label="View store"><Store size={19}/><span>View store ↗</span></Link>
      </div>
    </aside>
    <div className="ad-body">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-6 h-16 flex items-center gap-2 sm:gap-4">
        <button className="lg:hidden" aria-label="Open navigation" onClick={()=>setDrawer(true)}><Menu size={21}/></button>
        <button className="hidden lg:block" aria-label="Toggle sidebar" onClick={()=>setCompact(!compact)}><PanelLeft size={19}/></button>
        <form className="flex flex-1 min-w-0 max-w-md bg-slate-50 border border-slate-200 rounded-xl items-center gap-2 px-3"
          onSubmit={e=>{e.preventDefault();if(query.trim())go(query.startsWith("#")?"orders":"products",{q:query.trim()});}}>
          <Search size={18} className="text-slate-500 shrink-0"/>
          <input type="search" maxLength={80} aria-label="Search orders or products" placeholder="Search orders, products…"
            className="flex-1 min-w-0 py-2.5 outline-none" value={query} onChange={e=>setQuery(e.target.value)} onFocus={()=>setMenu("")}/>
          {query && <button type="button" aria-label="Clear search" onClick={()=>setQuery("")}><X size={15}/></button>}
          {query.trim() && <div className="ad-pop left-3 sm:left-14 w-64">
            {["products","orders","customers"].map(k=><button key={k} type="button" onClick={()=>go(k,{q:query.trim()})}>Search {k}</button>)}
          </div>}
        </form>
        <button className="ml-auto relative p-2" aria-label="Stock alerts" onClick={()=>toggle("notifications")}>
          <Bell size={20}/>{!!data?.lowCount && <span className="absolute top-1 right-1 size-2.5 bg-indigo-600 rounded-full border border-white"/>}
        </button>
        <button className="flex items-center gap-2 sm:border-l border-slate-200 sm:pl-4" aria-label="Admin account" onClick={()=>toggle("account")}>
          <span className="size-9 rounded-full bg-indigo-100 text-indigo-700 grid place-items-center font-bold">{user.name?.[0]?.toUpperCase()}</span>
          <span className="hidden sm:inline font-semibold">Store Admin ⌄</span>
        </button>
        {menu && <div className="ad-pop right-4 w-56">
          {menu==="notifications" ? <button onClick={()=>go("products",{low:true})}>{data?.lowCount ?? "—"} products low in stock</button> :
            <><Link to="/profile">{user.name} · Profile</Link><button onClick={logout}><LogOut size={16}/>Sign out</button></>}
        </div>}
      </header>
      <main className="p-3 sm:p-6 max-w-[1600px] mx-auto space-y-5" onClick={()=>{setMenu("");setQuery("");}}>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-3xl tracking-tight font-bold mr-auto">{label}</h1>
          <button aria-label="Refresh dashboard" className="ad-btn" onClick={()=>{refresh();setReload(n=>n+1);}}><RefreshCw size={15}/></button>
          {["dashboard","insights"].includes(tab) && <label className="ad-btn"><CalendarDays size={16}/>
            <select aria-label="Date range" value={days} onChange={e=>setDays(+e.target.value)}>
              {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}
            </select>
          </label>}
          {tab==="dashboard" && <button className="ad-btn primary" disabled={!data} onClick={()=>download(data)}><Download size={17}/>Download report</button>}
        </div>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {tab==="dashboard" ? data ? <Overview data={data} go={go}/> : !error && <Loader label="Loading dashboard..."/> :
          ["products","orders","customers"].includes(tab) ?
            <Records key={params.toString()+reload} tab={tab} initial={Object.fromEntries(params)} threshold={threshold} changed={refresh}/> :
            <Tools key={tab+days+"-"+reload} tab={tab} go={go} days={days} threshold={threshold}
              save={n=>{localStorage.setItem(storage,String(n));setThreshold(n);}}/>}
      </main>
    </div>
  </div>;
}
