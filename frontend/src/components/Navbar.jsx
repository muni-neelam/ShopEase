import { useContext, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Heart, Menu, ShoppingBag, X } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { CartContext } from "../context/CartContext";
import BrandLogo from "./BrandLogo";

const links = [["/", "Home"], ["/products", "Products"], ["/about", "About"], ["/contact", "Contact"]];
const iconButton = "relative grid size-9 sm:size-10 place-items-center rounded-full cursor-pointer transition-colors hover:bg-indigo-50 hover:text-indigo-700 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-700";
const navItem = "rounded-lg px-3 py-2 font-medium transition-colors hover:bg-slate-50 hover:text-indigo-700 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-700 aria-[current=page]:font-semibold";

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { cartCount } = useContext(CartContext);
  const [menu, setMenu] = useState("");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const close = () => setMenu("");
  const toggle = name => setMenu(menu === name ? "" : name);

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 bg-white border-b border-slate-200/80 shadow-sm shadow-indigo-950/[.03] text-slate-800 text-sm [&_:focus-visible]:outline-indigo-600"
      onKeyDown={e => { if (e.key === "Escape") close(); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
      <div className="max-w-[1440px] mx-auto pl-3 pr-2 sm:px-6 lg:px-10 flex items-center justify-between gap-1 h-14 sm:h-[60px] md:grid md:grid-cols-[1fr_auto_1fr]">
        <Link to="/" onClick={close} className="min-w-0 w-[120px] sm:w-[132px]">
          <BrandLogo />
        </Link>
        <div className="hidden md:flex items-center gap-1 lg:gap-2">
          {links.map(([to, label]) => <NavLink key={to} to={to} onClick={close}
            className={navItem}>{label}</NavLink>)}
        </div>
        <div className="relative flex shrink-0 items-center justify-self-end sm:gap-1">
          <NavLink to="/wishlist" aria-label="Wishlist" onClick={close} className={iconButton}>
            <Heart size={20} className={pathname === "/wishlist" ? "fill-current" : ""} />
          </NavLink>
          <NavLink to="/cart" aria-label={"Cart, " + cartCount + " items"} onClick={close} className={iconButton}>
            <ShoppingBag size={20} />
            {cartCount > 0 && <span className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-bold leading-4 min-w-4 rounded-full px-1 ring-2 ring-white">{cartCount > 99 ? "99+" : cartCount}</span>}
          </NavLink>
          <span className="hidden sm:block h-5 w-px bg-slate-200 mx-2" />
          {user ? <button aria-label="Account" aria-expanded={menu === "profile"} onClick={() => toggle("profile")}
            className="group flex items-center gap-1 p-1 cursor-pointer rounded-full hover:bg-indigo-50">
            <span className="grid place-items-center rounded-full size-8 overflow-hidden bg-indigo-100 text-indigo-800 font-bold">
              {user.image ? <img src={user.image} alt="" className="size-full object-cover" /> : user.name?.[0]?.toUpperCase() || "U"}
            </span>
            <ChevronDown size={15} className="hidden sm:block text-slate-500 group-aria-expanded:rotate-180"/>
          </button> : <Link to="/signin" onClick={close} className="mx-1 sm:mx-0 rounded-lg bg-indigo-600 px-3 sm:px-4 py-2 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700">Login</Link>}
          <button className={iconButton+" md:hidden"} aria-label="Navigation" aria-expanded={menu === "nav"} onClick={() => toggle("nav")}>
            {menu === "nav" ? <X size={21}/> : <Menu size={21}/>}
          </button>
          {menu && <div className={"absolute right-0 top-full mt-3 grid w-52 rounded-2xl shadow-lg bg-white border border-slate-100 p-1.5 [&>*]:p-2.5 [&>*]:rounded-xl [&>*]:text-left [&>*]:hover:bg-indigo-50 " + (menu === "nav" ? "md:hidden" : "")}>
            {menu === "nav" && links.map(([to, label]) => <NavLink key={to} to={to} className={navItem} onClick={close}>{label}</NavLink>)}
            {menu === "profile" && user && <>
              <Link to="/profile" onClick={close}>Profile</Link>
              {user.admin && <Link to="/admin" onClick={close}>Admin dashboard</Link>}
              {!user.emailVerified && <Link to="/resend-verification" state={{email:user.email}} onClick={close}>Verify email</Link>}
              <button className="cursor-pointer text-rose-700" onClick={async () => { close(); await logout(); navigate("/signin"); }}>Logout</button>
            </>}
          </div>}
        </div>
      </div>
    </nav>
  );
}
