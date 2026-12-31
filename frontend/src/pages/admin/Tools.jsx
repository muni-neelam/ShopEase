import { confirmAction } from "../../components/feedback";
import Loader from "../../components/Loader";
import { useState,useEffect } from "react";
import { Sparkles } from "lucide-react";
import api from "../../services/api";
import { money } from "../Products/shopping";

export default function Tools({tab,go,days,threshold,save}) {
  const [rows,setRows] = useState([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [revision,setRevision] = useState(0);
  const endpoint = "/admin/"+tab;
  useEffect(()=>{
    if (!["categories","coupons"].includes(tab)) return;
    const controller = new AbortController();
    setBusy(true);
    setError("");
    api.get(endpoint,{signal:controller.signal}).then(({data})=>setRows(data))
      .catch(()=>{if(!controller.signal.aborted)setError("Could not load records. Refresh to try again.");})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[endpoint,tab,revision]);

  async function submit(method,body,suffix="",form) {
    setBusy(true); setError(""); setMessage("");
    try {
      const {data} = await api[method](endpoint+suffix,body);
      setMessage(data.text || "Changes saved.");
      form?.reset();
      setRevision(n=>n+1);
    } catch (err) {setError(err.response?.data?.message || "Request failed. Try again.");}
    finally {setBusy(false);}
  }

  return <section className="ad-card p-5 space-y-5">
    {tab==="settings" && <form className="max-w-sm space-y-4" onSubmit={e=>{
      e.preventDefault();save(+e.currentTarget.elements.units.value);setMessage("Settings saved on this device.");
    }}>
      <h2>Inventory alerts</h2>
      <label className="block">Low-stock threshold (units)
        <input className="ad-input" name="units" type="number" required min="0" max="1000" defaultValue={threshold}/>
      </label>
      <p className="text-slate-500">Applies to this account on this browser. Sales reports use Indian rupees and India Standard Time.</p>
      <button className="ad-btn primary">Save settings</button>
    </form>}
    {tab==="insights" && <>
      <h2>Store performance</h2>
      <p>Compare the last {days} days with the previous {days} days. Only aggregate sales, order, customer, product and stock counts are shared with Groq.</p>
      <button className="ad-btn primary" disabled={busy} onClick={()=>submit("post",{},"?days="+days+"&threshold="+threshold)}>
        <Sparkles size={16}/>{busy?"Analyzing…":"Generate insights"}
      </button>
    </>}
    {tab==="categories" && <>
      <h2>Product categories</h2>
      <p className="text-slate-600">Create a category by entering its name when adding or editing a product. Renaming updates every product in that category.</p>
      <button className="ad-btn" onClick={()=>go("products")}>Manage products</button>
    </>}
    {tab==="coupons" && <>
      <h2>Create a fixed discount</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{
        e.preventDefault();
        const {code,minimum,discount}=Object.fromEntries(new FormData(e.currentTarget));
        submit("post",{code:code.trim().toUpperCase(),minimum:+minimum,discount:+discount},"",e.currentTarget);
      }}>
        <label>Coupon code<input required className="ad-input uppercase" name="code" minLength={3} maxLength={24}/></label>
        <label>Minimum spend (₹)<input required className="ad-input" type="number" min="2" name="minimum"/></label>
        <label>Discount (₹)<input required className="ad-input" type="number" min="1" name="discount"/></label>
        <button disabled={busy} className="ad-btn primary">Create coupon</button>
      </form>
      <p className="text-slate-600">Whole rupees · Once per account · Built-in offers are fixed.</p>
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {message && <p role="status" className="whitespace-pre-line bg-indigo-50 p-4 rounded-xl leading-7">{message}</p>}
    {busy && tab!=="insights" && <Loader/>}
    {rows.map(row=>tab==="categories" ?
      <form key={row._id} className="flex gap-3 items-center flex-wrap border-t border-slate-200 pt-4" onSubmit={async e=>{
        e.preventDefault();
        const to = e.currentTarget.elements.category.value;
        if (await confirmAction({title:"Rename category?", description:"Rename "+row._id+" to "+to+" on "+row.products+" products?", action:"Rename"})) submit("patch",{from:row._id,to});
      }}>
        <div className="flex-1 min-w-32"><strong>{row._id || "Uncategorized"}</strong><p>{row.products} products · {row.units} units</p></div>
        {row._id && <>
          <button type="button" className="ad-link" onClick={()=>go("products",{category:row._id})}>View products</button>
          <label>New name<input required maxLength={60} name="category" className="ad-input" defaultValue={row._id}/></label>
          <button className="ad-btn" disabled={busy}>Rename</button>
        </>}
      </form> :
      <div key={row.code} className="flex gap-4 flex-wrap items-center border-t border-slate-200 pt-4">
        <div className="flex-1 min-w-36"><strong>{row.code}</strong><p>{money(row.discount)} off {money(row.minimum)}+</p></div>
        <span>{!row._id?"Built-in":row.active?"Active":"Paused"}</span>
        {row._id && <button className="ad-btn" disabled={busy} onClick={()=>submit("patch",{active:!row.active},"/"+row._id)}>{row.active?"Pause":"Activate"}</button>}
      </div>)}
  </section>;
}
