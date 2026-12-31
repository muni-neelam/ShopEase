import Loader from "../components/Loader";
import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ChevronDown, ChevronRight, Heart, LifeBuoy, Package, Search, ShoppingBag } from "lucide-react";
import api from "../services/api";
import apiUrl from "../../apiUrl.json";
import { AuthContext } from "../context/AuthContext";
import { showErrorToast, showSuccessToast } from "../components/Toaster";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const badges = {
  Delivered: "bg-emerald-50 text-emerald-800",
  Shipped: "bg-blue-50 text-blue-800",
  Confirmed: "bg-indigo-50 text-indigo-800",
  Cancelled: "bg-rose-50 text-rose-800",
};

function Account() {
  const { user, updateImage } = useContext(AuthContext);
  const [profile, setProfile] = useState(user);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get(apiUrl.GetProfile, { signal: controller.signal })
      .then(({ data }) => setProfile(data))
      .catch(() => {
        if (!controller.signal.aborted) showErrorToast("Couldn’t refresh your profile. Showing saved details.");
      });
    return () => controller.abort();
  }, [user]);

  async function changePhoto(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024)
      return showErrorToast("Choose a JPG, PNG or WebP image up to 2 MB.");
    const body = new FormData();
    body.append("uploadImage", file);
    setUploading(true);
    try {
      const { data } = await api.post(apiUrl.ChangePhoto, body);
      updateImage(data.updatedImage);
      setProfile(previous => ({ ...previous, image: data.updatedImage }));
      showSuccessToast("Profile photo updated");
    } catch {
      showErrorToast("Couldn’t update your photo. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <aside className="rounded-2xl border border-slate-200 overflow-hidden lg:sticky lg:top-20">
      <div className="bg-indigo-50 h-20 relative overflow-hidden" aria-hidden="true">
        <div className="absolute rounded-full size-64 -right-12 -top-28 border-[38px] border-indigo-200/70" />
        <div className="absolute rounded-full size-48 -left-12 -top-20 border-[28px] border-white/60" />
      </div>
      <div className="px-5 pb-6 text-center">
        <div className="relative mx-auto -mt-12 size-24 rounded-full border-4 border-white bg-indigo-600 text-white grid place-items-center text-3xl font-semibold overflow-hidden">
          {profile.image ? <img src={profile.image} alt="Profile" className="size-full object-cover" /> : profile.name?.[0]?.toUpperCase()}
        </div>
        <h2 className="font-bold text-lg mt-3 wrap-break-word">{profile.name}</h2>
        <p className="text-slate-600 break-all mt-1">{profile.email}</p>
        {profile.createdAt && <p className="mt-1 text-xs text-slate-500">Member since {date.format(new Date(profile.createdAt))}</p>}
        <label className="inline-flex items-center gap-2 border border-indigo-200 px-4 py-2 text-indigo-700 mt-5 rounded-lg cursor-pointer hover:bg-indigo-50 focus-within:ring-2 font-semibold">
          <Camera size={16} />{uploading ? "Uploading…" : "Change photo"}
          <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={changePhoto} />
        </label>
        <p className="mt-2 text-xs text-slate-500">JPG, PNG or WebP · Up to 2 MB</p>
      </div>
      <nav aria-label="Account links" className="border-t border-slate-200 p-2">
        {[[<Heart size={18} />, "My wishlist", "/wishlist"], [<LifeBuoy size={18} />, "Contact support", "/contact"]].map(([icon, text, to]) => (
          <Link key={to} to={to} className="flex items-center gap-3 p-3 rounded-lg hover:bg-indigo-50 font-medium">
            <span className="text-indigo-600">{icon}</span>{text}<ChevronRight size={16} className="ml-auto text-slate-500" />
          </Link>
        ))}
      </nav>
    </aside>
  );
}

function OrderCard({ order }) {
  const { address, items, status, paymentStatus, paymentMethod } = order;
  const delivery = [address?.street, address?.city, address?.state, address?.pincode].filter(Boolean).join(", ");
  return (
    <article className="border border-slate-200 rounded-2xl overflow-hidden">
      <header className="flex flex-wrap gap-2 items-center justify-between bg-slate-50 px-4 sm:px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h3 className="font-semibold">Order #{order._id.slice(-8).toUpperCase()}</h3>
          <span className="text-slate-600 text-xs">{date.format(new Date(order.createdAt))}</span>
        </div>
        <span className={"rounded-full text-xs font-semibold px-3 py-1 " + (badges[status] || "bg-amber-100 text-amber-900")}>{status}</span>
      </header>
      <div className="px-4 sm:px-5 divide-y divide-slate-100">
        {items.map(item => (
          <div key={item._id} className="flex items-center gap-3 sm:gap-4 py-4">
            <div className="rounded-xl size-14 sm:size-16 bg-slate-50 grid place-items-center shrink-0">
              {item.product?.image ? <img src={item.product.image} loading="lazy" alt="" className="size-14 object-contain mix-blend-multiply" /> :
                <Package className="text-slate-400" />}
            </div>
            <div className="flex-1 min-w-0 wrap-break-word">
              {item.product ? <Link className="font-semibold hover:text-indigo-700" to={"/product/" + item.product._id}>{item.product.title}</Link> : "Unavailable product"}
              <p className="text-xs mt-1 text-slate-600 capitalize">{["Qty " + item.qty, item.size, item.color].filter(Boolean).join(" · ")}</p>
            </div>
            <span className="font-medium">{rupees.format(item.price * item.qty)}</span>
          </div>
        ))}
        <details className="group py-4">
          <summary className="flex items-center justify-between cursor-pointer gap-2">
            <span className="flex items-center gap-1 text-indigo-700 font-medium">Details <ChevronDown size={16} className="group-open:rotate-180" /></span>
            <span>Total <strong className="ml-1 text-base">{rupees.format(order.total)}</strong></span>
          </summary>
          <div className="mt-4 text-slate-600 space-y-2 wrap-break-word">
            <p>Order ID · {order._id}</p>
            <p>Payment · {paymentMethod === "COD" ? "Cash on delivery" : paymentMethod === "ONLINE" ? "Online" : paymentMethod} {paymentStatus && " · " + paymentStatus}</p>
            {delivery && <p>Delivery · {delivery}</p>}
            {order.discount > 0 && <p className="text-emerald-700">Discount {order.coupon} · −{rupees.format(order.discount)}</p>}
          </div>
        </details>
        {paymentStatus === "Awaiting" && <div className="py-4">
          <Link className="inline-block bg-indigo-600 text-white rounded-lg px-4 py-2 font-semibold" to={"/cart/review?order=" + order._id}>Resume payment</Link>
        </div>}
      </div>
    </article>
  );
}

function OrderHistory() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get(apiUrl.GetOrders, { signal: controller.signal })
      .then(({ data }) => setOrders(data))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  const term = query.trim().replace(/^#/, "").toLowerCase();
  const results = orders?.filter(order => (!status || order.status === status) &&
    (order._id.includes(term) || order.items.some(item => item.product?.title.toLowerCase().includes(term))));

  return (
    <section aria-label="Order history" className="min-w-0">
      <h2 className="text-lg font-bold mb-4">Order history {orders && <span className="font-normal text-sm text-slate-500">({orders.length})</span>}</h2>
      {error ? <p role="alert">Couldn’t load orders. <button className="text-indigo-700 underline cursor-pointer" onClick={() => { setError(false); setAttempt(attempt + 1); }}>Try again</button></p>
        : !orders ? <Loader label="Loading orders..."/>
        : !orders.length ? (
          <div className="text-center border border-slate-200 rounded-2xl px-5 py-16">
            <ShoppingBag className="mx-auto text-indigo-600 mb-4" size={34} />
            <h3 className="text-base font-semibold">No orders yet</h3>
            <p className="text-slate-600 mt-2">Your purchases and payment details will appear here.</p>
            <Link className="inline-block rounded-lg bg-indigo-600 text-white px-5 py-3 mt-5 font-semibold" to="/products">Browse products</Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="flex items-center gap-2 px-3 h-11 border border-slate-300 rounded-xl sm:flex-1 min-w-0 focus-within:ring-2 focus-within:ring-indigo-500">
                <Search size={18} className="text-slate-500" />
                <input type="search" aria-label="Search orders" placeholder="Search by order ID or product" className="min-w-0 flex-1 outline-none text-base sm:text-sm"
                  value={query} onChange={e => setQuery(e.target.value)} />
              </label>
              <select aria-label="Order status" className="h-11 rounded-xl border border-slate-300 px-3 bg-white" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                {[...new Set(orders.map(order => order.status))].map(value => <option key={value}>{value}</option>)}
              </select>
            </div>
            {!results.length && <p role="status">No matching orders. <button className="text-indigo-700 cursor-pointer underline" onClick={() => { setQuery(""); setStatus(""); }}>Clear filters</button></p>}
            {results.map(order => <OrderCard key={order._id} order={order} />)}
          </div>
        )}
    </section>
  );
}

export default function Profile() {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-7 py-6 sm:py-9 text-sm text-slate-950 min-h-[70vh]">
      <h1 className="text-2xl xl:text-[28px] tracking-tight font-bold mb-6">My profile</h1>
      <div className="grid lg:grid-cols-[290px_1fr] gap-7 lg:gap-10 items-start">
        <Account />
        <OrderHistory />
      </div>
    </main>
  );
}
