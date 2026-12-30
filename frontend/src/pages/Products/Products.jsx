import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";
import ProductFilter from "./ProductFilter";
import ProductCard from "./ProductCard";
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

  const heading = wishlist ? "My wishlist" : "All products";
  const filters = <ProductFilter params={params} change={change} reset={reset}
    categories={result.categories} ceiling={result.maxPrice || 0} />;
  const count = result.total + (result.total === 1 ? " item" : " items");

  return (
    <main className="catalog max-w-[1600px] mx-auto px-4 sm:px-7 xl:px-10 text-gray-950 min-h-screen pb-14">
      <header className="pt-5 sm:pt-7 pb-5 sm:pb-7 mb-6 sm:mb-8 border-b border-gray-200">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-gray-600 mb-2">
          <Link to="/" className="hover:underline">Home</Link><ChevronRight size={15} />
          {wishlist ? <><Link to="/products">Products</Link><ChevronRight size={15} />Wishlist</> : "Products"}
        </nav>
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
          <div className="flex items-baseline gap-3 sm:gap-5">
            <h1 className="font-bold tracking-tight text-3xl xl:text-[42px] leading-tight">{heading}</h1>
            <span aria-live="polite" className="text-sm sm:text-base text-gray-600">{loading ? "Searching…" : count}</span>
          </div>
          <div className="flex gap-2 sm:gap-4 items-center text-sm sm:text-base">
            <button onClick={() => drawer.current.showModal()} className="lg:hidden flex items-center gap-1 h-10 px-2 border border-gray-300 rounded-lg">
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
      </header>
      <div className="flex gap-6">
        <aside className="hidden lg:block w-56 xl:w-[19%] shrink-0 sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto self-start border-r border-gray-200 pr-6">
          {filters}
        </aside>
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
                <h2 className="font-semibold mb-3">{wishlist && !savedCount ? "Your wishlist is empty" : "No matching products"}</h2>
                {wishlist && !savedCount ? <Link className="text-indigo-600" to="/products">Browse products</Link> :
                  <button className="text-indigo-600" onClick={reset}>Clear search and filters</button>}
              </div>
            ) : (
              <div className={list ? "grid gap-5" : "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 sm:gap-x-5 gap-y-7 sm:gap-y-9"}>
                {loading && !result.items.length && Array.from({ length: 8 }, (_, i) =>
                  <div key={i} className="rounded-2xl bg-gray-100 animate-pulse aspect-square" />)}
                {result.items.map((product, index) => (
                  <ProductCard key={product._id} product={product} index={index} list={list}
                    liked={saved.includes(product._id)} busy={busy} toggle={toggle} addToCart={addToCart} />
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
    </main>
  );
}
