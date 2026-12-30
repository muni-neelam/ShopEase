import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ImageOff, Plus, Star } from "lucide-react";

const currency = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const tones = ["#eee2d4", "#e6e3ec", "#ebe7df", "#f5ded7", "#e3e9ed", "#efe3d6"];

export default function ProductCard({ product, liked, busy, toggle, addToCart, list, index, compare, selected }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { _id, title, price, image, category, stock, sizes, colors, rating, reviewCount } = product;
  const options = sizes.length || colors.length;
  const url = "/product/" + _id;

  async function add() {
    setPending(true);
    try { await addToCart(product); }
    finally { setPending(false); }
  }

  return (
    <article className={list ? "flex items-center gap-4 sm:gap-7 border-b border-gray-200 pb-5" : "flex flex-col min-w-0"}>
      <div className={"relative isolate rounded-2xl overflow-hidden " + (list ? "w-[36%] max-w-52 shrink-0" : "")}
        style={{ backgroundColor: tones[index % tones.length] }}>
        <Link to={url} className="studio block aspect-[1.05] focus-visible:outline-offset-[-4px]" aria-label={title}>
          {failed || !image ? <ImageOff className="absolute left-[45%] top-[45%] text-gray-500" /> :
            <img src={image} alt={title} onError={() => setFailed(true)} loading={index < 4 ? "eager" : "lazy"}
              className="size-full object-contain p-[4%] mix-blend-multiply drop-shadow-md motion-safe:transition-transform duration-300 hover:scale-105" />}
        </Link>
        <button type="button" onClick={() => toggle(_id)} disabled={busy} aria-pressed={liked}
          aria-label={liked ? "Remove from wishlist" : "Save to wishlist"}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 size-9 bg-white rounded-full grid place-items-center hover:text-indigo-600 shadow-sm">
          <Heart size={19} className={liked ? "fill-indigo-600 text-indigo-600" : ""} />
        </button>
      </div>
      <div className={"min-w-0 flex flex-col flex-1 " + (list ? "" : "pt-3 px-0.5")}>
        <div className="flex flex-wrap gap-1 justify-between text-xs sm:text-sm text-gray-600 font-medium">
          <span className="capitalize">{category?.replaceAll("-", " ")}</span>
          {reviewCount > 0 && <span className="flex items-center gap-1"><Star size={14} className="text-amber-500 fill-current" />{rating.toFixed(1)} ({reviewCount})</span>}
        </div>
        <h2 className="font-semibold text-sm sm:text-base leading-tight tracking-tight mt-1 mb-3">
          <Link to={url} className="hover:text-indigo-600 line-clamp-2">{title}</Link>
        </h2>
        {list && <p className="hidden sm:line-clamp-2 text-sm text-gray-600 mb-4">{product.description}</p>}
        <div className="flex flex-wrap items-center gap-2 justify-between mt-auto">
          <strong className="text-base sm:text-lg xl:text-xl tracking-tight">₹{currency.format(price)}</strong>
          <button onClick={add} disabled={!stock || pending}
            className="flex items-center justify-center gap-1 w-full sm:w-auto sm:min-w-20 min-h-9 px-3 text-sm font-semibold text-indigo-600 border border-indigo-600 rounded-lg hover:bg-indigo-600 hover:text-white disabled:opacity-50">
            {!stock ? "Out of stock" : pending ? "Adding…" : options ? "Options" : <><Plus size={16} /> Add</>}
          </button>
        </div>
        {compare && <label className="flex gap-2 items-center text-xs text-slate-600 mt-3 cursor-pointer">
          <input type="checkbox" checked={selected.includes(_id)} onChange={() => compare(_id)}
            disabled={selected.length >= 4 && !selected.includes(_id)} aria-label={"Compare " + title}/>
          Compare
        </label>}
      </div>
    </article>
  );
}
