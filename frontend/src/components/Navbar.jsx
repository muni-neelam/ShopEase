import { useContext, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Heart, Menu, ShoppingBag, X } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { CartContext } from "../context/CartContext";

const links = [["/", "Home"], ["/products", "Products"], ["/about", "About"], ["/contact", "Contact"]];

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { cartCount } = useContext(CartContext);
  const [menu, setMenu] = useState("");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const close = () => setMenu("");
  const toggle = name => setMenu(menu === name ? "" : name);

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 bg-white border-b border-gray-200 text-gray-950 text-sm"
      onKeyDown={e => { if (e.key === "Escape") close(); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <div className="max-w-[1600px] mx-auto px-4 sm:px-7 xl:px-10 flex flex-wrap items-center justify-between gap-y-3 gap-x-5 xl:gap-x-12 py-3 lg:py-0 lg:min-h-16">
        <Link to="/" onClick={close} className="flex items-center gap-2 text-xl lg:text-2xl font-bold tracking-tight">
          <ShoppingBag className="text-indigo-600 size-6" strokeWidth={2.4} />ShopEase
        </Link>
        <div className="hidden lg:flex gap-6 xl:gap-9 font-semibold">
          {links.map(([to, label]) => <NavLink key={to} to={to} onClick={close}
            className="py-4 border-b-2 border-transparent aria-[current=page]:border-indigo-600 aria-[current=page]:text-indigo-600 hover:text-indigo-600">{label}</NavLink>)}
        </div>
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to="/wishlist" aria-label="Wishlist" onClick={close} className="hover:text-indigo-600">
            <Heart size={21} className={pathname === "/wishlist" ? "fill-indigo-600 text-indigo-600" : ""} />
          </Link>
          <Link to="/cart" aria-label={"Cart, " + cartCount + " items"} onClick={close} className="relative hover:text-indigo-600">
            <ShoppingBag size={21} />
            {cartCount > 0 && <span className="absolute -top-2 -right-2 bg-indigo-600 text-white text-xs rounded-full px-1.5">{cartCount}</span>}
          </Link>
          {user ? <button aria-label="Account" aria-expanded={menu === "profile"} onClick={() => toggle("profile")}
            className="rounded-full size-8 overflow-hidden bg-indigo-100 text-indigo-800 font-bold cursor-pointer">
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
          {user.admin && <Link to="/admin" onClick={close}>Admin dashboard</Link>}
          {!user.emailVerified && <Link to="/resend-verification" state={{email:user.email}} onClick={close}>Verify email</Link>}
          <button onClick={async () => { close(); await logout(); navigate("/signin"); }}>Logout</button>
        </>}
      </div>}
    </nav>
  );
}
