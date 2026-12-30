import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Funnel, Heart } from "lucide-react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";
import ProductFilter from "./ProductFilter";
import ProductCard from "./ProductCard";
import useWishlist from "./useWishlist";

const defaults = { page: 1, q: "", category: [], min: "", max: "", sort: "featured" };

export default function Products({ wishlist = false }) {
  const navigate = useNavigate();
  const { fetchCartCount } = useContext(CartContext);
  const { saved, busy, toggle, user } = useWishlist();
  const [filters, setFilters] = useState(defaults);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [result, setResult] = useState({ categories: [], items: [], total: 0, pages: 0 });
  const { page, q, category, min, max, sort } = filters;
  const savedCount = wishlist ? saved.length : 0;

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const params = new URLSearchParams({ page, q, sort });
      if (min !== "") params.set("min", min);
      if (max !== "") params.set("max", max);
      category.forEach(value => params.append("category", value));
      try {
        const url = apiUrl.GetProducts + (wishlist ? "/saved" : "");
        const { data } = await api.get(url, { params, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (page > Math.max(1, data.pages)) {
          setFilters(previous => ({ ...previous, page: Math.max(1, data.pages) }));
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
  }, [page, q, sort, category, min, max, wishlist, savedCount, filters]);

  function change(values) {
    setLoading(true);
    setFilters(previous => ({ ...previous, page: 1, ...values }));
  }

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

  return (
    <div className="min-h-screen bg-slate-50">
      {open && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 flex gap-8">
        <div className={(open ? "translate-x-0" : "-translate-x-full lg:translate-x-0") +
          " fixed lg:sticky top-20 lg:top-24 left-0 h-[calc(100vh-5rem)] w-80 lg:w-72 bg-white lg:bg-transparent z-40 transition-transform overflow-y-auto"}>
          <button className="lg:hidden p-4 font-medium" onClick={() => setOpen(false)}>Show results</button>
          <ProductFilter categories={result.categories} selectedCategories={category}
            handleCategoryChange={value => change({ category: category.includes(value)
              ? category.filter(item => item !== value) : [...category, value] })}
            minPrice={min} maxPrice={max} ceiling={result.maxPrice || 0}
            setMinPrice={value => change({ min: value })} setMaxPrice={value => change({ max: value })}
            total={result.total} sortBy={sort} setSortBy={value => change({ sort: value })}
            clearFilters={() => change(defaults)} />
        </div>
        <main className="flex-1 min-w-0">
          <label className="block mb-5 font-semibold text-gray-900">
            Smart search
            <input type="search" maxLength={160} value={q} onChange={e => change({ q: e.target.value })}
              placeholder="Try “perfume under ₹150”"
              className="mt-2 w-full rounded-xl border border-indigo-200 bg-white px-4 py-3 font-normal focus:ring-2 focus:ring-indigo-500" />
          </label>
          <header className="flex flex-wrap justify-between items-center gap-4 bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-8">
            <div>
              <h1 className="text-3xl font-bold">{wishlist ? "My wishlist" : "Our products"}</h1>
              <p aria-live="polite" className="text-gray-500 mt-1">{loading ? "Searching…" : result.total + " products"}</p>
            </div>
            <Link className="flex gap-2 items-center text-indigo-700 font-medium" to={wishlist ? "/products" : "/wishlist"}>
              <Heart size={18} /> {wishlist ? "All products" : "Wishlist (" + saved.length + ")"}
            </Link>
            <button onClick={() => setOpen(true)} className="lg:hidden flex gap-2 bg-indigo-600 text-white px-4 py-3 rounded-xl">
              <Funnel size={18} /> Filters
            </button>
          </header>
          {error ? <p role="alert">{error}</p> : !loading && !result.items.length ?
            <p className="bg-white rounded-2xl p-10 text-center">{wishlist && !savedCount
              ? "Your wishlist is empty. Select a heart to save a product." : "No matches. Try another search or clear your filters."}</p> :
            <div aria-busy={loading} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-8">
              {result.items.map(product => (
                <ProductCard key={product._id} product={product} liked={saved.includes(product._id)}
                  busy={busy} toggle={toggle} handleClick={id => navigate("/product/" + id)} addToCart={addToCart} />
              ))}
            </div>}
          {!error && result.pages > 1 && (
            <nav aria-label="Catalog pages" className="flex items-center justify-center gap-4 my-8">
              {[ -1, 0, 1 ].map(step => step === 0 ? <span key={0}>{page} / {result.pages}</span> :
                <button key={step} className="rounded-lg px-4 py-2 bg-indigo-600 text-white disabled:opacity-40"
                  disabled={loading || page + step < 1 || page + step > result.pages}
                  onClick={() => { change({ page: page + step }); window.scrollTo(0, 0); }}>
                  {step < 0 ? "Previous" : "Next"}
                </button>)}
            </nav>
          )}
        </main>
      </div>
    </div>
  );
}
