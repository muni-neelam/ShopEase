import { confirmAction } from "../components/feedback";
import Loader from "../components/Loader";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Status } from "./admin/Overview";
import api from "../services/api";
import { money } from "./Products/shopping";

const nextStep = { Pending:"Confirmed", Confirmed:"Shipped", Shipped:"Delivered" };
const primary = "rounded-lg px-4 py-2 font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50";
const secondary = "px-3 py-2 border border-slate-200 rounded-lg bg-white hover:border-indigo-400 disabled:opacity-40";
const fields = [
  ["title","Product name"],["category","Category"],["price","Price (₹)","number"],["stock","Stock","number"],
  ["image","Image URL","url"],["sizes","Sizes, separated by commas"],["colors","Colors, separated by commas"]
];

function Editor({product,close,saved}) {
  const dialog = useRef(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(() => { dialog.current.showModal(); },[]);
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    for (const field of ["sizes","colors"]) data[field] = data[field].split(",").map(x=>x.trim()).filter(Boolean);
    data.price = Number(data.price);
    data.stock = Number(data.stock);
    setBusy(true);
    try {
      if (product._id) await api.put("/admin/products/"+product._id,{...data,updatedAt:product.updatedAt});
      else await api.post("/admin/products",data);
      saved();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save changes.");
      setBusy(false);
    }
  }
  return <dialog ref={dialog} aria-labelledby="editor-title" onCancel={e=>busy ? e.preventDefault() : close()}
    className="m-auto w-[94vw] max-w-xl rounded-2xl p-5 backdrop:bg-slate-950/40">
    <div className="flex justify-between mb-4">
      <h2 id="editor-title" className="text-lg font-bold">{product._id ? "Edit product" : "New product"}</h2>
      <button disabled={busy} aria-label="Close editor" onClick={close}><X size={20}/></button>
    </div>
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-3 [&_input]:w-full [&_input]:border [&_input]:border-slate-300 [&_input]:p-2 [&_input]:rounded-lg [&_input]:mt-1">
        {fields.map(([key,label,type="text"]) => <label key={key} className={key==="image"?"sm:col-span-2":""}>
          {label}<input name={key} type={type} defaultValue={product[key]} required={["title","stock","price","category"].includes(key)}
            step={key==="price"?"0.01":undefined} min={key==="price"?0.01:0}/>
        </label>)}
        <label className="sm:col-span-2">Description<textarea name="description" defaultValue={product.description}
          className="mt-1 w-full rounded-lg border border-slate-300 p-2" rows={3}/></label>
        {error && <p role="alert" className="sm:col-span-2 text-red-700">{error}</p>}
        <button className={primary+" sm:col-span-2"}>{busy?<Loader inline label="Saving"/>:"Save product"}</button>
      </fieldset>
    </form>
  </dialog>;
}

export default function Records({tab,initial,threshold,changed}) {
  const [filter,setFilter] = useState(initial.q || "");
  const [status,setStatus] = useState("");
  const [low,setLow] = useState(!!initial.low);
  const [page,setPage] = useState(1);

  const [data,setData] = useState(null);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [editor,setEditor] = useState(null);
  const [revision,setRevision] = useState(0);
  function refresh(message="") {
    setNotice(message);
    changed();
    setRevision(n=>n+1);
  }
  useEffect(()=>{

    const controller = new AbortController();
    const opts = {signal:controller.signal};
    setData(null);
    setError("");
    const timer = setTimeout(async()=>{
      try {
        const list = await api.get("/admin/"+tab,{...opts,params:{page,low:low?1:0,threshold,status,q:filter,category:initial.category}});
        if (controller.signal.aborted) return;
        setData(list.data);
        if (page > Math.max(1,list.data.pages)) setPage(Math.max(1,list.data.pages));
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.response?.data?.message || "Dashboard unavailable. Try refreshing.");
        }
      }
    },200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[tab,filter,low,page,revision,status,threshold,initial.category]);

  async function advance(order) {
    const status = nextStep[order.status];
    if (!await confirmAction({title:"Update order?", description:"Change order " + order._id + " to " + status + "?", action:"Update"})) return;
    setBusy(true);
    try {
      await api.patch("/admin/orders/"+order._id,{status});
      refresh("Order updated to " + status + ".");
    } catch (err) {
      setError(err.response?.data?.message || "Could not update order.");
    } finally { setBusy(false); }
  }
  return <>
    <section className="ad-card overflow-hidden">
      <div className="p-4 flex items-center flex-wrap gap-3">
        {tab==="orders" && <select className={secondary} aria-label="Order status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>
          <option value="">All statuses</option>
          {["Awaiting payment","Pending","Confirmed","Shipped","Delivered","Cancelled"].map(s=><option key={s}>{s}</option>)}
        </select>} <input type="search" aria-label={"Search "+tab} placeholder={"Search "+tab} className={secondary+" min-w-0"}
          value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}/>
        {tab==="products" && <>
          <label><input type="checkbox" checked={low} onChange={e=>{setLow(e.target.checked);setPage(1);}}/> {threshold} or fewer left</label>
          <button className={primary+" ml-auto"} onClick={()=>setEditor({})}>Add product</button>
        </>}
      </div>
      {error ? <p role="alert" className="px-4 pb-4 text-red-700">{error}</p> :
        notice && <p role="status" className="px-4 pb-4 text-emerald-700">{notice}</p>}
      {!data && !error && <Loader/>}
      {data && !data.items.length && <p className="p-5">No matching records.</p>}
      {data?.items.map(item=><article key={item._id} className="border-t border-slate-100 flex flex-wrap items-center gap-3 p-4">
        {tab==="products" ? <>
          {item.image && <img src={item.image} alt="" className="size-12 object-contain"/>}
          <div className="flex-1 min-w-32"><strong>{item.title}</strong><p className="text-slate-500">{item.category}</p></div>
          <span>{money(item.price)}</span><span className={item.stock<=threshold?"text-amber-800 font-semibold":""}>{item.stock} left</span>
          <button className={secondary} onClick={()=>setEditor(item)}>Edit</button>
        </> : tab==="customers" ? <>
          <div className="flex-1 break-all"><strong>{item.name}</strong><p>{item.email}</p></div>
          <span>{item.emailVerified?"Verified":"Unverified"}</span>
          <span>Joined {new Date(item.createdAt).toLocaleDateString("en-IN")}</span>
        </> : <>
          <div className="flex-1 min-w-44 break-words"><strong>{item.user?.name || "Former customer"}</strong>
            <p className="text-xs text-slate-600">{new Date(item.createdAt).toLocaleDateString("en-IN")} · #{item._id}</p>
            <details><summary className="cursor-pointer text-indigo-700">Order items</summary>
              {item.items.map(i=><p key={i._id}>{i.qty} × {i.product?.title || "Unavailable"} {i.size} {i.color}</p>)}
            </details>
          </div>
          <strong>{money(item.total)}</strong><span>{item.paymentStatus}</span>
          <Status value={item.status}/>
          {nextStep[item.status] && (item.paymentStatus==="Paid" || (item.paymentMethod==="COD" && item.paymentStatus==="Due")) &&
            <button className={secondary} disabled={busy} onClick={()=>advance(item)}>Mark {nextStep[item.status]}</button>}
        </>}
      </article>)}
      {data && <footer className="flex justify-between items-center p-4 border-t border-slate-100">
        <button className={secondary} disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button>
        <span>{page} / {Math.max(1,data.pages)} · {data.total} records</span>
        <button className={secondary} disabled={page>=data.pages} onClick={()=>setPage(page+1)}>Next</button>
      </footer>}
    </section>
    {editor && <Editor product={editor} close={()=>setEditor(null)} saved={()=>{setEditor(null);refresh("Product saved.");}}/>}
  </>;
}
