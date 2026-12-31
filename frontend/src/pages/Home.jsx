import Loader from "../components/Loader";
import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, Check, Copy, CreditCard, Heart, Headphones, ImageOff, LayoutGrid,
  PackageCheck, Search, ShoppingCart, Star, TicketPercent, Truck,
} from "lucide-react";
import Banner from "../components/Banner";
import { showErrorToast, showSuccessToast } from "../components/Toaster";
import { CartContext } from "../context/CartContext";
import api from "../services/api";
import apiUrl from "../../apiUrl.json";
import useWishlist from "./Products/useWishlist";
import useCatalog from "./Products/useCatalog";
import { account, collections, historyFor } from "./Products/shopping";
import "./home.css";

const categories = [
  ["Mobiles", "category=electronics&q=smartphone", "bg-violet-100"],
  ["Electronics", "category=electronics", "bg-purple-100"],
  ["Fashion", "category=clothing", "bg-orange-50"],
  ["Furniture", "category=furniture", "bg-indigo-50"],
  ["Fragrances", "category=fragrances", "bg-pink-50"],
  ["Footwear", "category=footwear", "bg-blue-50"],
  ["Home decor", "category=home-decoration", "bg-amber-50"],
];
const tabs = [["All", ""], ...categories];
const money = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function ShopIcon({ index }) {
  return <span aria-hidden="true" className="shop-icon block size-full motion-safe:transition-transform group-hover:scale-105"
    style={{ backgroundPosition: (index % 4) * 100 / 3 + "% " + (index < 4 ? "0%" : "100%") }} />;
}

function CategoryLinks() {
  return (
    <section>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Shop by category</h2>
        <Link className="flex items-center gap-1 text-indigo-700 font-semibold hover:underline" to="/products">View all <ArrowRight size={16} /></Link>
      </div>
      <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-4 text-[11px] sm:text-sm font-semibold text-center">
        {categories.map(([name, query, color], i) => (
          <Link key={name} to={"/products?" + query} className={"group rounded-xl sm:rounded-2xl py-3 hover:ring-2 hover:ring-indigo-300 " + color}>
            <div className="size-12 sm:size-[76px] mx-auto mb-1"><ShopIcon index={i} /></div>
            {name}
          </Link>
        ))}
        <Link to="/products" className="rounded-xl sm:rounded-2xl py-3 bg-violet-100 hover:ring-2 hover:ring-indigo-300">
          <div className="size-12 sm:size-[76px] mx-auto mb-1 grid place-items-center">
            <LayoutGrid className="text-indigo-600 bg-white/70 rounded-xl p-2 size-10 sm:size-12" />
          </div>More
        </Link>
      </div>
    </section>
  );
}

function HomeCard({ product, wishlist, compact }) {
  const { saved, toggle, busy, user } = wishlist;
  const { fetchCartCount } = useContext(CartContext);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  const { _id, title, price, stock, image, description, rating, reviewCount, sizes, colors } = product;
  const liked = saved.includes(_id);
  const options = sizes.length || colors.length;
  const url = "/product/" + _id;

  async function purchase() {
    if (options) return navigate(url);
    if (!user && compact) return navigate("/signin");
    if (!user) return showErrorToast("Sign in to add items to your cart");
    setAdding(true);
    try {
      const result = await api.post(compact ? apiUrl.BuyNow : apiUrl.AddToCart, { productId: _id, qty: 1 });
      if (compact) return navigate("/cart/address?buy=" + result.data.buy);
      showSuccessToast("Added to cart");
      fetchCartCount();
    } catch (err) {
      if (err.response?.data?.orderId) return navigate("/cart/review?order=" + err.response.data.orderId);
      showErrorToast(err.response?.data?.message || "Couldn’t add this product");
    } finally {
      setAdding(false);
    }
  }

  return (
    <article className="relative flex flex-col rounded-2xl border border-slate-100 bg-white p-3 sm:p-4 shadow-sm hover:shadow-md transition-shadow">
      <button aria-label={liked ? "Remove from wishlist" : "Save to wishlist"} aria-pressed={liked} disabled={busy}
        onClick={() => toggle(_id)} className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 grid place-items-center bg-white size-9 shadow-sm rounded-full hover:text-indigo-700">
        <Heart size={18} className={liked ? "fill-indigo-600 text-indigo-600" : ""} />
      </button>
      <Link to={url} className="group">
        <div className={"grid place-items-center mb-3 " + (compact ? "h-28 sm:h-40" : "h-32 sm:h-44")}>
          {failed || !image ? <ImageOff className="text-slate-400" /> :
            <img alt="" src={image} loading="lazy" onError={() => setFailed(true)}
              className="size-full min-h-0 object-contain motion-safe:transition-transform group-hover:scale-105" />}
        </div>
        <h3 className="text-sm sm:text-base font-semibold group-hover:text-indigo-700 line-clamp-2">{title}</h3>
      </Link>
      {!compact && <p className="line-clamp-2 text-slate-600 text-xs sm:text-sm mt-1">{description}</p>}
      <div className="mt-auto pt-3">
        {reviewCount > 0 && <p className="flex items-center gap-1 text-xs mb-2"><Star size={14} className="fill-amber-400 text-amber-500" />{rating.toFixed(1)} ({reviewCount})</p>}
        <strong className="text-base sm:text-lg text-indigo-700">₹{money.format(price)}</strong>
        <button onClick={purchase} disabled={adding || !stock}
          className="mt-3 border border-indigo-600 text-indigo-700 rounded-xl w-full flex items-center justify-center gap-2 font-semibold text-xs sm:text-sm min-h-10 hover:bg-indigo-600 hover:text-white transition-colors">
          {!adding && !compact && !options && <ShoppingCart size={16} />}
          {!stock ? "Out of stock" : adding ? <Loader inline kind={compact ? "api" : "cart"}/> : options ? "Choose options" : compact ? "Buy now" : "Add to cart"}
        </button>
      </div>
    </article>
  );
}

function Offer() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText("SHOPEASE250");
      setCopied(true);
    } catch {
      showErrorToast("Copy the code SHOPEASE250 and apply it in your cart.");
    }
  }
  return (
    <section id="offers" className="store-offer scroll-mt-24 flex flex-wrap items-center justify-center sm:justify-between gap-5 text-white text-center sm:text-left rounded-3xl px-5 sm:px-10 py-6">
      <div className="flex items-center gap-6">
        <div className="hidden lg:block size-24"><ShopIcon index={7} /></div>
        <div>
          <p className="text-xs font-semibold text-violet-100">Cart offer · Once per account</p>
          <h2 className="text-xl sm:text-2xl font-bold mt-1">Save ₹250 on orders of ₹2,000+</h2>
          <p className="mt-1 text-violet-100">Apply the code in your cart.</p>
        </div>
      </div>
      <button onClick={copy} aria-label="Copy coupon code" className="inline-flex gap-3 items-center border border-dashed border-white/80 rounded-xl px-4 py-3 font-semibold">
        SHOPEASE250 {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <Link className="inline-flex items-center gap-2 bg-white text-indigo-700 rounded-xl font-semibold py-3 px-5" to="/products">Shop now <ArrowRight size={16} /></Link>
    </section>
  );
}

function Shelf({ query, wishlist, compact = false }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setItems(null);
    api.get(apiUrl.GetProducts + "?" + query, { signal: controller.signal })
      .then(({ data }) => setItems(data.items))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [query, retry]);

  if (error) return <button className="text-indigo-700 underline" onClick={() => setRetry(retry + 1)}>Couldn’t load products. Try again</button>;
  if (items && !items.length) return <p className="text-slate-600">No products available in this collection.</p>;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5" aria-busy={!items}>
      {items ? items.map(product =>
        <HomeCard key={product._id} product={product} wishlist={wishlist} compact={compact} />) :
        [1, 2, 3, 4].map(n => <div key={n} className="bg-slate-100 motion-safe:animate-pulse rounded-2xl aspect-[3/4]" />)}
    </div>
  );
}

function PersonalShelf({wishlist}) {
  const {user,saved} = wishlist;
  const [views,setViews] = useState(()=>historyFor(user));
  const [orders,setOrders] = useState([]);
  const [pairs,setPairs] = useState([]);
  const [active,setActive] = useState("");
  const {products} = useCatalog(Boolean(views.length || orders.length || saved.length));
  const seed = views[0];
  useEffect(()=>{
    if (!user) return;
    const controller = new AbortController();
    api.get(apiUrl.GetOrders,{signal:controller.signal})
      .then(({data})=>setOrders(data))
      .catch(()=>{ /* Browsing and wishlist suggestions remain available. */ });
    return ()=>controller.abort();
  },[user]);
  useEffect(()=>{
    if (!seed) return;
    const controller = new AbortController();
    api.get(apiUrl.GetProducts + "/" + encodeURIComponent(seed) + "/together",{signal:controller.signal})
      .then(({data})=>setPairs(data))
      .catch(()=>{ /* Omit unavailable pairings. */ });
    return ()=>controller.abort();
  },[seed]);
  if (!products) return null;
  const groups = collections(products,views,orders,saved,seed ? pairs : []);
  if (!groups.length) return null;
  const [label,items,caption] = groups.find(([name])=>name===active) || groups[0];
  return <section aria-label="Personalized collections" className="rounded-3xl bg-linear-to-br from-indigo-50 to-purple-50 p-3 sm:p-5">
    <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{user?.name ? "For " + user.name.split(" ")[0] : "For you"}</h2>
        <p className="text-slate-600 mt-1" aria-live="polite">{caption}</p>
      </div>
      {views.length > 0 && <button className="text-xs text-indigo-700 hover:underline"
        onClick={()=>{setViews(historyFor(user,null));setActive("");}}>Clear browsing history</button>}
    </div>
    <div className="flex flex-wrap gap-2 mb-4">
      {groups.map(([name])=><button key={name} aria-pressed={name===label} onClick={()=>setActive(name)}
        className="rounded-full px-3 py-2 bg-white text-xs font-semibold aria-pressed:bg-indigo-600 aria-pressed:text-white">{name}</button>)}
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
      {items.slice(0,4).map(product=><HomeCard key={product._id} product={product} wishlist={wishlist}/>)}
    </div>
  </section>;
}

export default function Home() {
  const wishlist = useWishlist();
  const [tab, setTab] = useState(0);
  const query = tabs[tab][1];
  return (
    <main className="storefront bg-[#faf9ff] text-[#141333] text-sm">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 pt-4 pb-8 space-y-8 sm:space-y-10">
        <div>
          <Banner />
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-y-4 rounded-2xl bg-white border border-slate-100 shadow-sm py-5">
            {[
              [<Truck size={21} />, "Free delivery", "No shipping charge", "/cart"],
              [<Search size={21} />, "Smart search", "Find items by budget", "/products"],
              [<CreditCard size={21} />, "Flexible payment", "Cash on delivery", "/cart"],
              [<Headphones size={21} />, "Customer support", "Contact our team", "/contact"],
            ].map(([icon, label, text, link]) => (
              <Link to={link} key={label} className="flex items-center gap-2 sm:gap-3 px-2 sm:px-6 lg:justify-center lg:border-r last:border-0 border-slate-100 hover:text-indigo-700">
                <span className="shrink-0 rounded-full bg-violet-50 text-indigo-600 size-8 sm:size-11 grid place-items-center">{icon}</span>
                <div><h3 className="font-semibold text-xs sm:text-sm">{label}</h3><p className="text-slate-600 text-xs mt-1 hidden sm:block">{text}</p></div>
              </Link>
            ))}
          </div>
        </div>
        <CategoryLinks />
        <PersonalShelf key={account(wishlist.user)} wishlist={wishlist}/>
        <section>
          <div className="flex flex-wrap gap-4 justify-between items-center mb-4">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Featured products</h2>
            <div className="order-last xl:order-none flex gap-2 overflow-x-auto max-w-full pb-1">
              {tabs.map(([name], i) => <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}
                className="shrink-0 rounded-full bg-violet-50 border border-violet-100 py-2 px-3 text-xs font-medium aria-pressed:bg-indigo-600 aria-pressed:text-white hover:border-indigo-400">{name}</button>)}
            </div>
            <Link className="flex items-center gap-1 text-indigo-700 font-semibold hover:underline" to={"/products" + (query ? "?" + query : "")}>View all <ArrowRight size={16} /></Link>
          </div>
          <Shelf query={query ? "limit=4&" + query : "limit=4"} wishlist={wishlist} />
        </section>
        <Offer />
        <section>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-4">More to explore</h2>
          <Shelf query="limit=4&page=2" wishlist={wishlist} compact />
        </section>
        <div className="rounded-2xl bg-linear-to-r from-violet-100 via-indigo-50 to-pink-50 grid grid-cols-2 lg:grid-cols-4 gap-5 p-5 sm:p-7">
          {[[<Heart />, "My wishlist", "/wishlist"], [<PackageCheck />, "Track orders", "/profile"], [<TicketPercent />, "Cart offers", "#offers"], [<Headphones />, "Get help", "/contact"]].map(([icon, title, link]) =>
            <Link key={title} to={link} onClick={link === "#offers" ? event => { event.preventDefault(); document.getElementById("offers")?.scrollIntoView(); } : undefined} className="inline-flex gap-3 items-center sm:justify-center font-semibold text-xs sm:text-sm hover:underline">
              <span className="text-indigo-600">{icon}</span>{title}
            </Link>)}
        </div>
      </div>
    </main>
  );
}
