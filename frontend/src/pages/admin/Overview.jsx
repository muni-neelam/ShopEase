import { useState } from "react";
import { ArrowRight, Coins, ShoppingCart, Users, Box, TriangleAlert } from "lucide-react";
import { money } from "../Products/shopping";

const metrics = [
  ["sales","Total sales",Coins,"bg-violet-100 text-violet-700"],
  ["orders","Orders",ShoppingCart,"bg-indigo-100 text-indigo-600"],
  ["customers","Customers",Users,"bg-emerald-100 text-emerald-700"],
  ["products","Products",Box,"bg-rose-100 text-rose-600"]
];
const shortDate = date => new Date(date).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"Asia/Kolkata"});
const sum = (rows,key) => rows.reduce((n,r)=>n+r[key],0);
const line = (values,max,w,h) => values.map((v,i)=>(i?"L":"M")+i*w/(values.length-1)+" "+(h-h*v/max)).join(" ");

function Metric({data,metric}) {
  const [key,label,Icon,tone] = metric;
  const values = data.current.map(row=>row[key]);
  const total = sum(data.current,key);
  const previous = sum(data.previous,key);
  const delta = previous ? (total-previous)*100/previous : null;
  const count = key==="customers" ? data.customerCount : key==="products" ? data.productCount : null;
  return <div className="ad-card p-3 sm:p-4 min-w-0">
    <div className="flex sm:items-center gap-2 flex-col sm:flex-row">
      <span className={"size-9 grid place-items-center rounded-xl shrink-0 "+tone}><Icon size={20}/></span>
      <div className="min-w-0"><div className="text-slate-600 text-xs sm:text-sm">{label}</div>
        <strong className="text-lg sm:text-xl xl:text-2xl tracking-tight break-all">{count ?? (key==="sales"?money(total):total)}</strong></div>
    </div>
    <div className="mt-3 flex justify-between items-center gap-1 text-xs">
      {count!=null ? <span className="text-slate-600">{total} new in {data.days} days</span> :
        <span title="Compared with preceding period" className={delta<0?"text-rose-700":"text-emerald-700"}>
          {delta==null ? "No prior "+key : (delta>0?"+":"")+delta.toFixed(1)+"% vs prior"}
        </span>}
      <svg className="w-14 h-6 hidden sm:block" viewBox="0 -2 64 25" aria-hidden="true">
        <path d={line(values,Math.max(...values,1),64,20)} fill="none" stroke="#6236ee" strokeWidth="1.8"/>
      </svg>
    </div>
  </div>;
}

function SalesChart({data}) {
  const [index,setIndex] = useState(null);
  const values = data.current.map(r=>r.sales);
  const prior = data.previous.map(r=>r.sales);
  const max = Math.ceil(Math.max(4,...values,...prior)/4)*4;
  const path = line(values,max,600,212);
  const ticks = Array.from({length:6},(_,i)=>Math.round(i*(values.length-1)/5));
  return <section className="ad-card p-4 sm:p-5 min-w-0">
    <div className="flex flex-wrap gap-3 items-center justify-between">
      <h2>Sales overview</h2>
      <div className="text-xs flex gap-4 items-center"><span><b className="text-indigo-600">━━</b> Current</span><span><b className="text-slate-400">┄┄</b> Previous</span></div>
    </div>
    <div className="text-xs text-slate-500 mt-2 h-9" aria-live="polite">
      {index==null ? "Paid orders by order date · INR · IST" :
        shortDate(data.current[index].date)+" · "+money(values[index])+" vs "+shortDate(data.previous[index].date)+" · "+money(prior[index])}
    </div>
    <div className="flex h-52 gap-3 text-xs text-slate-500">
      <div className="flex flex-col justify-between text-right -my-2">
        {[4,3,2,1,0].map(n=><span key={n}>₹{(max*n/4).toLocaleString("en-IN",{notation:"compact"})}</span>)}
      </div>
      <div className="relative flex-1 min-w-0 mr-3" onPointerLeave={()=>setIndex(null)}
        onPointerMove={e=>{const rect=e.currentTarget.getBoundingClientRect();setIndex(Math.max(0,Math.min(values.length-1,Math.round((e.clientX-rect.left)/rect.width*(values.length-1)))));}}>
        <svg viewBox="0 0 600 212" preserveAspectRatio="none" className="size-full overflow-visible" role="img" aria-label="Daily paid sales against previous period">
          <defs><linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#7951ff" stopOpacity=".23"/><stop offset="1" stopColor="#7951ff" stopOpacity=".02"/></linearGradient></defs>
          {[0,53,106,159,212].map(y=><path key={y} d={"M0 "+y+"H600"} stroke="#e4e8f0"/>)}
          <path d={path+" L600 212 H0Z"} fill="url(#sales-fill)"/>
          <path d={line(prior,max,600,212)} stroke="#94a3b8" fill="none" strokeWidth="2" strokeDasharray="4 5"/>
          <path d={path} fill="none" stroke="#6335f6" strokeWidth="3" strokeLinejoin="round"/>
          {index!=null && <path d={"M"+600*index/(values.length-1)+" 0v212"} stroke="#7358ed" strokeDasharray="3 3"/>}
        </svg>
        <input type="range" aria-label="Inspect sales by day" className="absolute inset-0 opacity-0 w-full h-full cursor-crosshair"
          min={0} max={values.length-1} value={index??0} onChange={e=>setIndex(+e.target.value)} onFocus={()=>setIndex(0)} onBlur={()=>setIndex(null)}/>
        <div className="flex justify-between mt-2 -mx-3 text-[10px] sm:text-xs">
          {ticks.map(i=><span key={i}>{shortDate(data.current[i].date)}</span>)}
        </div>
      </div>
    </div>
    <div className="h-7"/>
  </section>;
}

const colors = {Delivered:"text-emerald-700 bg-emerald-50",Pending:"text-amber-800 bg-amber-50",Shipped:"text-blue-700 bg-blue-50",Cancelled:"text-red-700 bg-red-50"};
export function Status({value}) {
  return <span className={"inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold "+(colors[value]||"text-violet-700 bg-violet-50")}>
    <span className="size-1.5 rounded-full bg-current"/>{value}
  </span>;
}

export default function Overview({data,go}) {
  return <>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">{metrics.map(m=><Metric key={m[0]} data={data} metric={m}/>)}</div>
    <div className="grid lg:grid-cols-[1.85fr_1fr] gap-4">
      <SalesChart key={data.days} data={data}/>
      <section className="ad-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-2"><h2 className="flex items-center gap-2"><TriangleAlert className="text-amber-500" size={20}/>Low stock</h2>
          <button className="ad-link" onClick={()=>go("products",{low:true})}>View all ({data.lowCount})</button></div>
        {data.alerts.map(p=><button key={p._id} onClick={()=>go("products",{q:p.title})}
          className="flex text-left gap-3 items-center py-3 border-b last:border-0 border-slate-100 w-full hover:text-indigo-700">
          {p.image ? <img src={p.image} className="size-11 object-contain" alt=""/> : <Box size={28}/>}
          <div className="flex-1 min-w-0"><strong className="block truncate">{p.title}</strong><span className="capitalize text-slate-500 text-xs">{p.category}</span></div>
          <span className={"px-2 py-1 rounded-md font-semibold text-xs "+(p.stock<=2?"bg-red-50 text-red-700":"bg-amber-50 text-amber-800")}>{p.stock} left</span>
        </button>)}
        {!data.lowCount && <p className="py-8 text-slate-500">No products at or below {data.threshold} units.</p>}
      </section>
    </div>
    <section className="ad-card p-4 sm:p-5">
      <div className="flex justify-between mb-4"><h2>Recent orders</h2><button className="ad-link flex items-center gap-2" onClick={()=>go("orders")}>View all <ArrowRight size={16}/></button></div>
      <div className="overflow-auto"><table className="w-full whitespace-nowrap text-left [&_td]:px-3 [&_td]:py-3 [&_th]:p-3">
        <thead className="bg-slate-50 text-slate-600 text-xs"><tr>{["Order ID","Customer","Date","Amount","Status"].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{data.recent.map(o=><tr key={o._id} className="border-b border-slate-100">
          <td><button className="ad-link" onClick={()=>go("orders",{q:o._id})}>#{o._id.slice(-8).toUpperCase()}</button></td>
          <td>{o.user?.name||"Former customer"}</td><td>{new Date(o.createdAt).toLocaleDateString("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"})}</td>
          <td>{money(o.total)}</td><td><Status value={o.status}/></td>
        </tr>)}</tbody>
      </table></div>
      {!data.recent.length && <p className="py-5 text-slate-500">No orders in this period.</p>}
    </section>
  </>;
}
