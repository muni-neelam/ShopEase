import { useContext, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Heart, Menu, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { CartContext } from "../context/CartContext";

const links = [["/", "Home"], ["/products", "Products"], ["/about", "About"], ["/contact", "Contact"]];

function CatalogSearch() {
  const [params, setParams] = useSearchParams();
  function search(value) {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    next.delete("page");
    setParams(next, { replace: true });
    window.scrollTo(0, 0);
  }
  return (
    <label className="order-last lg:order-none w-full lg:w-auto lg:flex-1 lg:max-w-[540px] flex items-center gap-3 rounded-xl bg-gray-100 border border-gray-200 px-3 h-11 focus-within:ring-2 focus-within:ring-indigo-500">
      <Search size={20} className="text-gray-600" />
      <input type="search" aria-label="Smart search" maxLength={160} placeholder="Try ‘perfume under ₹150’"
        value={params.get("q") || ""} onChange={e => search(e.target.value)}
        className="min-w-0 flex-1 outline-none placeholder:text-gray-500" />
      <Sparkles size={18} className="text-indigo-600" />
    </label>
  );
}

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { cartCount } = useContext(CartContext);
  const [menu, setMenu] = useState("");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const catalog = pathname === "/products" || pathname === "/wishlist";
  const close = () => setMenu("");
  const toggle = name => setMenu(menu === name ? "" : name);

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 bg-white border-b border-gray-200 text-gray-950"
      onKeyDown={e => { if (e.key === "Escape") close(); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <div className="max-w-[1600px] mx-auto px-4 sm:px-7 xl:px-10 flex flex-wrap items-center justify-between gap-y-3 gap-x-5 xl:gap-x-12 py-3 lg:py-0 lg:min-h-[74px]">
        <Link to="/" onClick={close} className="flex items-center gap-2 text-2xl xl:text-[32px] font-bold tracking-tight">
          <ShoppingBag className="text-indigo-600 w-7 h-7 xl:w-8 xl:h-8" strokeWidth={2.4} />ShopEase
        </Link>
        <div className="hidden lg:flex gap-6 xl:gap-9 font-semibold xl:text-lg">
          {links.map(([to, label]) => <NavLink key={to} to={to} onClick={close}
            className="py-4 border-b-[3px] border-transparent aria-[current=page]:border-indigo-600 aria-[current=page]:text-indigo-600 hover:text-indigo-600">{label}</NavLink>)}
        </div>
        {catalog && <CatalogSearch />}
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to="/wishlist" aria-label="Wishlist" onClick={close} className="hover:text-indigo-600">
            <Heart className={pathname === "/wishlist" ? "fill-indigo-600 text-indigo-600" : ""} />
          </Link>
          <Link to="/cart" aria-label={"Cart, " + cartCount + " items"} onClick={close} className="relative hover:text-indigo-600">
            <ShoppingBag />
            {cartCount > 0 && <span className="absolute -top-2 -right-2 bg-indigo-600 text-white text-xs rounded-full px-1.5">{cartCount}</span>}
          </Link>
          {user ? <button aria-label="Account" aria-expanded={menu === "profile"} onClick={() => toggle("profile")}
            className="rounded-full size-9 overflow-hidden bg-indigo-100 text-indigo-800 font-bold cursor-pointer">
            {user.image ? <img src={user.image} alt="" className="size-full object-cover" /> : user.name?.[0]?.toUpperCase() || "U"}
          </button> : <Link to="/signin" onClick={close} className="text-indigo-600 font-semibold">Login</Link>}
          <button className="lg:hidden" aria-label="Navigation" aria-expanded={menu === "nav"} onClick={() => toggle("nav")}>
            {menu === "nav" ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {menu && <div className="absolute right-4 top-full grid w-52 rounded-xl shadow-xl bg-white border border-gray-100 p-3 [&>*]:p-3 [&>*]:text-left [&>*]:hover:bg-gray-50">
        {menu === "nav" && links.map(([to, label]) => <Link key={to} to={to} onClick={close}>{label}</Link>)}
        {user && <>
          <Link to="/profile" onClick={close}>Profile</Link>
          <button onClick={async () => { close(); await logout(); navigate("/signin"); }}>Logout</button>
        </>}
      </div>}
    </nav>
  );
}
