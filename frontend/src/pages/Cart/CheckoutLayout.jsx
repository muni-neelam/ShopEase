import Loader from "../../components/Loader";
import { Link } from "react-router-dom";
import { ArrowRight, Minus, Package, Plus, Trash2, Truck } from "lucide-react";
import CartStepper from "../../components/CartStepper";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function CheckoutNotice({ icon, title, children }) {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10 min-h-[65vh] text-center">
      <div role="status" className="bg-indigo-50 rounded-3xl py-14 px-5 text-sm text-slate-600 space-y-4">
        {icon && <div className="grid place-items-center mx-auto size-16 rounded-full bg-white text-indigo-600">{icon}</div>}
        <h1 className="text-xl font-bold text-slate-950">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function OrderItems({ items, changeItem, busy }) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map(item => {
        const { product, size, color, qty } = item;
        const name = product?.title || "Unavailable product";
        return (
          <li key={item._id} className="flex items-start gap-3 sm:gap-5 py-5 first:pt-0 last:pb-0">
            <div className="size-16 sm:size-24 bg-slate-50 rounded-xl shrink-0 grid place-items-center p-1">
              {product?.image ? <img className="size-full object-contain mix-blend-multiply" src={product.image} alt="" /> :
                <Package className="text-slate-400" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <h2 className="font-semibold sm:text-base break-words">
                  {product ? <Link className="hover:text-indigo-700" to={"/product/" + product._id}>{name}</Link> : name}
                </h2>
                {product && <strong className="sm:text-base">{money.format(product.price * qty)}</strong>}
              </div>
              <p className="mt-1 text-slate-600 text-xs sm:text-sm capitalize">
                {[size, color, !changeItem && "Qty " + qty].filter(Boolean).join(" · ")}
              </p>
              {product && qty > product.stock && <p className="text-red-700 mt-1">{product.stock ? "Only " + product.stock + " available" : "Out of stock"}</p>}
              {changeItem && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
                  {product && <div className="inline-flex items-center border border-slate-200 rounded-lg">
                    <button disabled={busy || qty <= 1} aria-label={"Decrease quantity of " + name} onClick={() => changeItem(item, qty - 1)} className="grid place-items-center size-9 hover:text-indigo-600"><Minus size={15} /></button>
                    <span className="font-semibold min-w-6 text-center">{qty}</span>
                    <button disabled={busy || qty >= product.stock} aria-label={"Increase quantity of " + name} onClick={() => changeItem(item, qty + 1)} className="grid place-items-center size-9 hover:text-indigo-600"><Plus size={15} /></button>
                  </div>}
                  <button disabled={busy} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-red-700 py-2 text-xs sm:text-sm" onClick={() => changeItem(item, 0)}>
                    <Trash2 size={15} />Remove
                  </button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function CheckoutLayout({ title, children, summary, action, extra, busy, disabled, onContinue, form, preview }) {
  const { items, subtotal, discount, total, coupon } = summary;
  const units = items.reduce((sum, item) => sum + item.qty, 0);
  return (
    <main className="max-w-6xl mx-auto min-h-[70vh] px-4 sm:px-7 py-6 sm:py-9 text-sm text-slate-950 [&_button:enabled]:cursor-pointer [&_button:disabled]:opacity-50">
      <CartStepper />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_350px] items-start gap-6 lg:gap-9">
        <section className="min-w-0">
          <h1 className="text-2xl xl:text-[28px] font-bold tracking-tight mb-5">{title}</h1>
          {children}
        </section>
        <aside className="min-w-0 border border-slate-200 bg-white rounded-2xl p-5 sm:p-6 lg:sticky lg:top-20 space-y-5">
          <h2 className="font-bold text-lg">Order summary</h2>
          {preview && <ul className="space-y-3 max-h-56 overflow-auto">
            {items.map(({ _id, product, qty, color, size }) => (
              <li key={_id} className="flex items-center gap-3">
                <div className="size-12 rounded-lg shrink-0 bg-slate-50">
                  {product.image && <img alt="" src={product.image} className="size-full object-contain mix-blend-multiply" />}
                </div>
                <div className="min-w-0"><p className="font-medium truncate">{product.title}</p>
                  <p className="text-xs text-slate-600 capitalize">{["Qty " + qty, size, color].filter(Boolean).join(" · ")}</p>
                </div>
              </li>
            ))}
          </ul>}
          {extra}
          <dl className="space-y-3 text-slate-600 [&>div]:flex [&>div]:justify-between">
            <div><dt>Subtotal ({units} {units === 1 ? "item" : "items"})</dt><dd>{money.format(subtotal)}</dd></div>
            <div><dt className="flex items-center gap-2"><Truck size={16} />Delivery</dt><dd className="text-emerald-700">Free</dd></div>
            {discount > 0 && <div className="text-emerald-700"><dt>{coupon || "Discount"}</dt><dd>−{money.format(discount)}</dd></div>}
            <div className="border-t border-slate-200 pt-4 text-base text-slate-950 font-bold"><dt>Total</dt><dd>{money.format(total)}</dd></div>
          </dl>
          <button type={form ? "submit" : "button"} form={form} onClick={onContinue} disabled={busy || disabled}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl flex justify-center items-center gap-2 py-3">
            {busy ? <Loader inline label="Updating"/> : <>{action} <ArrowRight size={17}/></>}
          </button>
        </aside>
      </div>
    </main>
  );
}
