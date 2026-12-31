import { historyFor } from "./shopping";
import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight, Banknote, Check, Heart, ImageOff, Link2, Minus, Plus,
  ShoppingBag, Star, Truck, X, ZoomIn, ZoomOut,
} from "lucide-react";
import api from "../../services/api";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import Reviews from "./Reviews";
import useWishlist from "./useWishlist";
import Loader from "../../components/Loader";
import { indexCatalog } from "./discovery";

const price = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });

function ProductGallery({ product, wishlist }) {
  const dialog = useRef(null);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(0);
  const images = [...new Set([product.image, product.image2, product.image3].filter(Boolean))];
  const image = images[selected];
  const liked = wishlist.saved.includes(product._id);

  return (
    <div className="min-w-0">
      <div className="relative rounded-3xl overflow-hidden bg-linear-to-br from-indigo-50 via-slate-50 to-violet-100 aspect-[1.15] sm:aspect-square max-h-[540px] w-full">
        {image && !failed ? (
          <button aria-label="Enlarge product image" onClick={() => dialog.current.showModal()}
            className="group size-full p-[8%] cursor-zoom-in">
            <img src={image} alt={product.title} onError={() => setFailed(true)}
              className="size-full object-contain mix-blend-multiply motion-safe:transition-transform duration-300 group-hover:scale-105" />
            <span className="absolute bottom-4 right-4 rounded-full bg-white shadow-sm p-3"><ZoomIn size={18} /></span>
          </button>
        ) : <div className="size-full flex flex-col justify-center items-center gap-3 text-slate-500"><ImageOff />Image unavailable</div>}
        <button className="absolute top-4 right-4 p-3 rounded-full bg-white shadow-sm hover:text-indigo-600"
          disabled={wishlist.busy} aria-pressed={liked} aria-label={liked ? "Remove from wishlist" : "Save to wishlist"}
          onClick={() => wishlist.toggle(product._id)}>
          <Heart size={20} className={liked ? "fill-indigo-600 text-indigo-600" : ""} />
        </button>
      </div>
      {images.length > 1 && <div className="flex gap-3 mt-3">
        {images.map((src, index) => <button key={src} onClick={() => { setSelected(index); setFailed(false); }}
          className="size-16 p-1 border rounded-xl border-gray-200 aria-pressed:border-indigo-600"
          aria-label={"Show image " + (index + 1)} aria-pressed={index === selected}>
          <img src={src} alt="" className="size-full object-contain" />
        </button>)}
      </div>}
      <dialog ref={dialog} aria-label="Product image" onClose={() => setZoom(false)}
        className="m-auto w-[94vw] max-w-4xl rounded-2xl backdrop:bg-slate-950/65"
        onClick={e => { if (e.target === e.currentTarget) dialog.current.close(); }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <strong className="truncate">{product.title}</strong>
          <button aria-label="Close image" className="p-2" onClick={() => dialog.current.close()}><X size={20} /></button>
        </div>
        <div className="h-[70dvh] overflow-auto">
          <button aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={() => setZoom(!zoom)}
            className={zoom ? "block w-[200%] h-[200%]" : "block size-full"}>
            <img src={image} alt={product.title} className="size-full object-contain" />
            <span className="absolute bottom-4 right-4 rounded-full bg-indigo-600 p-3 text-white">{zoom ? <ZoomOut /> : <ZoomIn />}</span>
          </button>
        </div>
      </dialog>
    </div>
  );
}

function Options({ label, values, selected, choose }) {
  if (!values.length) return null;
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map(value => (
          <button key={value} onClick={() => choose(value)} aria-pressed={selected === value}
            className="flex gap-2 items-center justify-center min-w-12 h-10 rounded-xl border border-slate-200 px-3 font-medium capitalize hover:border-indigo-400 aria-pressed:border-indigo-600 aria-pressed:text-indigo-700 aria-pressed:bg-indigo-50">
            {label === "Color" && <span aria-hidden className="size-4 rounded-full border border-black/15" style={{ backgroundColor: value }} />}
            {value}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Purchase({ product, user }) {
  const navigate = useNavigate();
  const { fetchCartCount } = useContext(CartContext);
  const [size, setSize] = useState(product.sizes[0]);
  const [color, setColor] = useState(product.colors[0]);
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState("");
  const { _id, stock, title, reviewCount, rating, category } = product;
  const available = stock > 0;

  async function purchase(instant) {
    if (!user) return showErrorToast("Sign in to continue shopping");
    setPending(instant ? "buy" : "cart");
    try {
      const { data } = await api.post(instant ? apiUrl.BuyNow : apiUrl.AddToCart, { productId: _id, qty, size, color });
      if (instant) return navigate("/cart/address?buy=" + data.buy);
      fetchCartCount();
      showSuccessToast(<a href="/cart">Added to cart · <span className="underline">View cart</span></a>);
    } catch (err) {
      if (err.response?.data?.orderId) return navigate("/cart/review?order=" + err.response.data.orderId);
      showErrorToast(err.response?.data?.message || "Couldn’t add this product");
    } finally {
      setPending("");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/product/" + _id);
      showSuccessToast("Product link copied");
    } catch {
      showErrorToast("Copy the product URL from your browser.");
    }
  }

  return (
    <section className="min-w-0 self-center">
      <div className="flex items-center justify-between mb-2">
        <Link to={"/products?category=" + encodeURIComponent(category)} className="capitalize font-semibold text-indigo-700 hover:underline">{category?.replaceAll("-", " ")}</Link>
        <button className="flex items-center gap-2 py-2 text-slate-600 hover:text-indigo-700" onClick={copyLink}><Link2 size={17} />Copy link</button>
      </div>
      <h1 className="text-2xl xl:text-[28px] leading-tight font-bold tracking-tight break-words">{title}</h1>
      <a href="#reviews" className="inline-flex gap-2 items-center text-sm mt-3 text-slate-600 hover:text-indigo-700">
        <Star size={16} className={reviewCount ? "text-amber-500 fill-amber-400" : "text-slate-400"} />
        {reviewCount ? rating.toFixed(1) + " · " + reviewCount + (reviewCount === 1 ? " review" : " reviews") : "Be the first to review"}
      </a>
      <div className="flex flex-wrap items-center gap-4 mt-5">
        <strong className="text-2xl font-bold">{price.format(product.price)}</strong>
        <span className={available ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-800 px-3 py-1 text-xs font-semibold" : "text-red-700"}>
          {available ? <><Check size={14} />{stock} in stock</> : "Out of stock"}
        </span>
      </div>
      <p className="mt-3 text-slate-600 leading-6">{product.description}</p>
      <fieldset disabled={!!pending} className="mt-5 pt-5 border-t border-slate-200 space-y-5">
        <Options label="Size" values={product.sizes} selected={size} choose={setSize} />
        <Options label="Color" values={product.colors} selected={color} choose={setColor} />
        {available && <div className="flex items-center gap-3 flex-wrap">
          <span className="font-semibold">Quantity</span>
          <div className="inline-flex items-center rounded-xl border border-slate-200">
            <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="p-3"><Minus size={15} /></button>
            <span className="min-w-6 font-semibold text-center">{qty}</span>
            <button aria-label="Increase quantity" disabled={qty >= stock} onClick={() => setQty(qty + 1)} className="p-3"><Plus size={15} /></button>
          </div>
          <span aria-live="polite" className="ml-auto font-semibold">{qty > 1 && "Total " + price.format(Math.round(product.price * 100) * qty / 100)}</span>
        </div>}
        <div className="grid grid-cols-2 gap-3 font-semibold">
          <button onClick={() => purchase(false)} disabled={!available}
            className="flex items-center justify-center gap-2 border border-indigo-600 text-indigo-700 rounded-xl h-12 hover:bg-indigo-50">
            {pending === "cart" ? <Loader inline kind="cart"/> : <><ShoppingBag size={17}/>Add to cart</>}
          </button>
          <button disabled={!available} onClick={() => purchase(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-12">{pending === "buy" ? <Loader inline label="Opening checkout"/> : "Buy now"}</button>
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-600">
        <span className="flex gap-2 items-center"><Truck size={18} />Free delivery</span>
        <span className="flex gap-2 items-center"><Banknote size={18} />Cash on delivery</span>
      </div>
    </section>
  );
}

function ProductPage({ id }) {
  const wishlist = useWishlist();
  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  useEffect(() => {
    if (product?._id) historyFor(wishlist.user, product._id);
  }, [product?._id, wishlist.user]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const url = apiUrl.GetProducts + "/" + id;
    api.get(url, options).then(({ data }) => {
      if (controller.signal.aborted) return;
      setProduct(data);
      api.get(url + "/related", options).then(all => {
        if (!controller.signal.aborted) setSimilar(indexCatalog(all.data).similar(data));
      }).catch(() => { if (!controller.signal.aborted) setSimilar([]); });
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.response?.status === 404 ? "Product not found" : "Couldn’t load this product");
    });
    return () => controller.abort();
  }, [id]);

  if (error) return <main className="text-center py-24"><h1 className="mb-4 font-bold text-xl">{error}</h1><Link to="/products" className="text-indigo-700">Browse products</Link></main>;
  if (!product) return <Loader kind="products"/>;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-7 xl:px-10 py-6 lg:py-10 text-sm text-slate-950 [&_button:enabled]:cursor-pointer [&_button:disabled]:opacity-40">
      <div className="grid md:grid-cols-2 gap-6 md:gap-9 lg:gap-16 items-center">
        <ProductGallery product={product} wishlist={wishlist} />
        <Purchase product={product} user={wishlist.user} />
      </div>
      <Reviews product={product} setProduct={setProduct} user={wishlist.user} />
      {similar.length > 0 && <section className="mt-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold tracking-tight">You may also like</h2>
          <Link to={"/products?category=" + encodeURIComponent(product.category)} className="inline-flex items-center gap-1 font-semibold text-indigo-700">View all <ArrowRight size={16} /></Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {similar.map(item => (
            <Link key={item._id} to={"/product/" + item._id} className="group min-w-0">
              <div className="aspect-[1.4] bg-slate-50 rounded-2xl p-4 overflow-hidden">
                <img alt="" src={item.image} loading="lazy" className="size-full object-contain mix-blend-multiply motion-safe:transition-transform group-hover:scale-105" />
              </div>
              <h3 className="font-semibold mt-3 mb-1 group-hover:text-indigo-700">{item.title}</h3>
              <strong>{price.format(item.price)}</strong>
            </Link>
          ))}
        </div>
      </section>}
    </main>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  return <ProductPage key={id} id={id} />;
}
