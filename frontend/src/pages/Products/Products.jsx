import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Heart, LayoutGrid, List, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";
import ProductFilter from "./ProductFilter";
import ProductCard from "./ProductCard";
import ShoppingTools from "./ShoppingTools";
import { account } from "./shopping";
import useWishlist from "./useWishlist";

import "./catalog.css";

export default function Products({ wishlist = false }) {
  const navigate = useNavigate();
  const { fetchCartCount } = useContext(CartContext);
  const { saved, busy, toggle, user } = useWishlist();
  const [params, setParams] = useSearchParams();
  const drawer = useRef(null);
  const list = params.get("view") === "list";
  const page = Number(params.get("page") || 1);
  const [removed, setRemoved] = useState(null);
  const [selected, setSelected] = useState([]);
  function compare(id) {
    setSelected(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids,id].slice(0,4));
  }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState({ categories: [], items: [], total: 0, pages: 0 });
  const savedCount = wishlist ? saved.length : 0;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      const query = new URLSearchParams();
      for (const key of ["q", "category", "min", "max", "stock", "sort", "page"]) {
        for (const value of params.getAll(key)) query.append(key, value);
      }
      try {
        const url = apiUrl.GetProducts + (wishlist ? "/saved" : "");
        const { data } = await api.get(url, { params: query, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (page > Math.max(1, data.pages)) {
          const next = new URLSearchParams(params);
          next.set("page", Math.max(1, data.pages));
          setParams(next, { replace: true });
          return;
        }
        setResult(data);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("Could not load products. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [params, page, wishlist, savedCount, setParams]);

  function change(values) {
    const next = new URLSearchParams(params);
    if (!values.view) next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      next.delete(key);
      for (const entry of [value].flat()) if (entry !== "") next.append(key, entry);
    }
    setParams(next, { replace: !values.page });
    if (!drawer.current?.open) window.scrollTo(0, 0);
  }

  const reset = () => setParams(list ? { view: "list" } : {}, { replace: true });

  async function addToCart(product) {
    if (product.sizes.length || product.colors.length) return navigate("/product/" + product._id);
    if (!user) return showErrorToast("Sign in to add items to your cart");
    try {
      await api.post(apiUrl.AddToCart, { productId: product._id, qty: 1 });
      showSuccessToast("Item added to cart");
      fetchCartCount();
    } catch (err) {
      showErrorToast(err.response?.data?.message || "Failed to add to cart");
    }
  }

  async function toggleSaved(product) {
    const updated = await toggle(product._id);
    if (updated && wishlist) setRemoved(updated.saved ? null : product);
  }

  const filtered = ["q", "category", "min", "max", "stock"].some(key => params.has(key));
  const emptyWishlist = wishlist && !error && !loading && !result.total && !filtered;
  const filters = <ProductFilter params={params} change={change} reset={reset}
    categories={result.categories} ceiling={result.maxPrice || 0} />;
  const count = result.total + (result.total === 1 ? " item" : " items");

  return (
    <main className={"catalog mx-auto px-4 sm:px-7 xl:px-10 text-gray-950 pb-14 " +
      (wishlist ? "max-w-7xl min-h-[70vh]" : "max-w-[1600px] min-h-screen")}>
      {wishlist && (
        <header className="flex flex-wrap gap-4 justify-between items-center pt-7 pb-2">
          <div className="flex items-center gap-3">
            <span className="size-11 grid place-items-center bg-indigo-50 rounded-xl">
              <Heart size={22} className="text-indigo-600 fill-indigo-600" />
            </span>
            <div>
              <h1 className="font-bold tracking-tight text-2xl xl:text-[28px] leading-tight">My wishlist</h1>
              <p aria-live="polite" className="text-sm text-slate-600 mt-1">
                {loading ? "Updating…" : filtered ? count + " matching your filters" : count + " saved"}
              </p>
            </div>
          </div>
          {!emptyWishlist && <Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline">
            Continue shopping <ArrowRight size={16} />
          </Link>}
        </header>
      )}
      {wishlist && removed && (
        <div role="status" className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 flex items-center gap-3 text-sm">
          <span className="flex-1 min-w-0 truncate">Removed {removed.title}</span>
          <button disabled={busy} className="font-semibold text-indigo-700" onClick={() => toggleSaved(removed)}>Undo</button>
          <button aria-label="Dismiss" onClick={() => setRemoved(null)}><X size={17} /></button>
        </div>
      )}
      {emptyWishlist ? (
        <section className="text-center mt-7 rounded-3xl bg-indigo-50 px-5 py-16 sm:py-24">
          <div className="mx-auto relative grid place-items-center size-20 bg-white rounded-full">
            <Heart size={36} className="text-indigo-600 fill-indigo-100" />
            <Sparkles className="absolute top-0 right-0 text-indigo-500" size={22} />
          </div>
          <h2 className="mt-5 text-xl font-bold">Your wishlist is empty</h2>
          <p className="max-w-xs mx-auto text-sm text-slate-600 leading-6 mt-2">Tap the heart on a product to save it here for later.</p>
          <Link to="/products" className="inline-flex gap-2 items-center mt-6 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-5 py-3 rounded-xl">
            Browse products <ArrowRight size={16} />
          </Link>
        </section>
      ) : (
        <>
          <div className="py-5 mb-6 border-b border-gray-200">
            <div className="flex flex-col lg:flex-row gap-3 lg:gap-6 lg:items-center justify-between">
              {!wishlist && <div className="flex items-baseline gap-3">
                <h1 className="font-bold tracking-tight text-2xl xl:text-[28px] leading-tight">All products</h1>
                <span aria-live="polite" className="text-sm text-gray-600">{loading ? "Searching…" : count}</span>
              </div>}
              <label className="flex items-center gap-3 lg:flex-1 lg:max-w-xl min-w-0 rounded-xl bg-gray-50 border border-gray-200 px-3 h-11 focus-within:ring-2 focus-within:ring-indigo-500">
                <Search size={18} className="text-gray-600" />
                <input type="search" aria-label={wishlist ? "Search wishlist" : "Smart search"} maxLength={160}
                  placeholder={wishlist ? "Search saved products" : "Try ‘perfume under ₹150’"}
                  value={params.get("q") || ""} onChange={e => change({ q: e.target.value })}
                  className="min-w-0 flex-1 sm:text-sm outline-none placeholder:text-gray-500" />
                <Sparkles size={17} className="text-indigo-600" />
              </label>
              <div className="flex gap-2 sm:gap-3 items-center text-sm sm:self-end lg:self-auto">
                <button onClick={() => drawer.current.showModal()} className={(wishlist ? "" : "lg:hidden ") + "flex items-center gap-1 h-10 px-2 border border-gray-300 rounded-lg"}>
                  <SlidersHorizontal size={16} />Filters
                </button>
                <label className="flex items-center gap-1 border border-gray-300 rounded-lg px-2 sm:px-3 h-10 min-w-0 flex-1 focus-within:border-indigo-600">
                  <span className="hidden md:inline whitespace-nowrap">Sort by:</span>
                  <select aria-label="Sort by" value={params.get("sort") || "featured"} className="min-w-0 w-full cursor-pointer font-medium"
                    onChange={e => change({ sort: e.target.value })}>
                    <option value="featured">Featured</option>
                    <option value="low">Price ↑</option><option value="high">Price ↓</option>
                    <option value="az">Name A–Z</option><option value="za">Name Z–A</option>
                  </select>
                </label>
                <div className="flex rounded-lg border border-gray-300">
                  <button aria-label="Grid view" aria-pressed={!list} onClick={() => change({ view: "grid" })}
                    className="rounded-lg grid place-items-center size-10 aria-pressed:bg-indigo-600 aria-pressed:text-white">
                    <LayoutGrid size={20} />
                  </button>
                  <button aria-label="List view" aria-pressed={list} onClick={() => change({ view: "list" })}
                    className="rounded-lg grid place-items-center size-10 aria-pressed:bg-indigo-600 aria-pressed:text-white">
                    <List size={22} />
                  </button>
                </div>
              </div>
            </div>
            {!wishlist && <ShoppingTools key={account(user)} user={user} selected={selected} toggle={compare}/>}
          </div>
          <div className="flex gap-6">
            {!wishlist && <aside className="hidden lg:block w-56 xl:w-[19%] shrink-0 sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto self-start border-r border-gray-200 pr-6">
              {filters}
            </aside>}
            <dialog ref={drawer} aria-label="Product filters" className="w-80 p-5 backdrop:bg-black/40"
              onClick={e => { if (e.clientX > e.currentTarget.offsetWidth) drawer.current.close(); }}>
              <button className="ml-auto block mb-3" aria-label="Close filters" onClick={() => drawer.current.close()}><X /></button>
              {filters}
              <button className="mt-6 bg-indigo-600 text-white rounded-lg w-full py-3" onClick={() => drawer.current.close()}>
                {loading ? "Searching…" : "Show " + count}
              </button>
            </dialog>
            <section aria-label="Products" aria-busy={loading} className="flex-1 min-w-0">
              {error ? <p role="alert">{error} <button className="underline" onClick={reset}>Reset filters</button></p> :
                !loading && !result.items.length ? (
                  <div className="text-center py-16">
                    <h2 className="font-semibold mb-3">No matching products</h2>
                    <button className="text-indigo-600" onClick={reset}>Clear search and filters</button>
                  </div>
                ) : (
                  <div className={list ? "grid gap-5" : "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 sm:gap-x-5 gap-y-7 sm:gap-y-9"}>
                    {loading && !result.items.length && Array.from({ length: 8 }, (_, i) =>
                      <div key={i} className="rounded-2xl bg-gray-100 animate-pulse aspect-square" />)}
                    {result.items.map((product, index) => (
                      <ProductCard key={product._id} product={product} index={index} list={list}
                        compare={!wishlist && compare} selected={selected}
                        liked={saved.includes(product._id)} busy={busy || (wishlist && loading)} toggle={() => toggleSaved(product)} addToCart={addToCart} />
                    ))}
                  </div>
                )}
              {!error && result.pages > 1 && (
                <nav aria-label="Catalog pages" className="flex items-center justify-center gap-5 mt-12">
                  {[-1, 0, 1].map(step => step === 0 ? <span key={0}>{page} / {result.pages}</span> :
                    <button key={step} className="rounded-lg px-4 py-2 bg-indigo-600 text-white disabled:opacity-40"
                      disabled={loading || page + step < 1 || page + step > result.pages}
                      onClick={() => change({ page: page + step })}>
                      {step < 0 ? "Previous" : "Next"}
                    </button>)}
                </nav>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
