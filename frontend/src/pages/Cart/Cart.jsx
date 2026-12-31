import { useContext, useEffect, useState } from "react";
import api from "../../services/api";
import { notifyError, confirmAction } from "../../components/feedback";
import { money } from "../Products/shopping";
import { Link, useNavigate } from "react-router-dom";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import CheckoutLayout, { CheckoutNotice, OrderItems } from "./CheckoutLayout";
import { ArrowLeft, ShoppingBag, TicketPercent } from "lucide-react";
import Loader from "../../components/Loader";

const Cart = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const { fetchCartCount } = useContext(CartContext);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchCart() {
      try {
        const res = await api.get(apiUrl.GetCart);
        if (res.data.pendingOrder) {
          navigate("/cart/review?order=" + res.data.pendingOrder, { replace: true });
          return;
        }
        setItems(res.data.items);
        if (res.data.coupon) {
          const review = await api.get(apiUrl.ReviewOrder);
          setDiscount(review.data.discount);
          setAppliedCoupon(true);
          setCouponCode(res.data.coupon);
        }
        setLoading(false);
      } catch (err) {
        if (!err.response || err.response.status !== 409) setError("Unable to load cart");
        else notifyError(err.response.data.message);
        setLoading(false);
      }
    }
    function refresh({detail}) {
      setItems(detail.items);
      setDiscount(0);
      setCouponCode("");
      setCouponError("");
      setAppliedCoupon(false);
    }
    window.addEventListener("shop:cart", refresh);
    fetchCart();
    return () => window.removeEventListener("shop:cart", refresh);
  }, [navigate]);

  async function changeItem(item, qty) {
    if (!qty && !await confirmAction({
      title: "Remove item?", description: "Remove " + (item.product?.title || "this item") + " from your cart?",
      action: "Remove", cancel: "Keep item", danger: true,
    })) return;
    setCouponError("");
    setBusy(true);
    const { _id: itemId, size, color } = item;
    try {
      const response = qty > 0
        ? await api.post(apiUrl.AddToCart, { productId: item.product._id, itemId, size, color, qty })
        : await api.post(apiUrl.RemoveFromCart, { itemId });
      setItems(response.data.items);
      setDiscount(0);
      setCouponCode("");
      setAppliedCoupon(false);
      fetchCartCount();
    } catch (err) {
      notifyError(err.response?.data?.message || "Unable to update cart");
    } finally {
      setBusy(false);
    }
  }

  async function removeCoupon() {
    setBusy(true);
    setCouponError("");
    try {
      await api.delete(apiUrl.RemoveCoupon);
      setAppliedCoupon(false);
      setCouponCode("");
      setDiscount(0);
    } catch (err) {
      setCouponError(err.response?.data?.message || "Unable to remove coupon");
    } finally { setBusy(false); }
  }

  const applyCoupon = async event => {
    event.preventDefault();
    if (busy || appliedCoupon || !couponCode.trim()) return;
    setBusy(true);
    try {
      const res = await api.post(apiUrl.ApplyCoupon, {
        coupon: couponCode,
      });
      setDiscount(res.data.discount);
      setAppliedCoupon(true);
      setCouponError("");
    } catch (err) {
      setCouponError(err.response?.data?.message || "Failed to apply coupon");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loader />;

  if (error) return <CheckoutNotice title={error}><a className="text-indigo-700 underline" href="/cart">Try again</a></CheckoutNotice>;
  if (!items.length) return (
    <CheckoutNotice icon={<ShoppingBag size={30} />} title="Your cart is empty">
      <p>Browse the store or revisit your saved favourites.</p>
      <div className="flex flex-wrap items-center justify-center gap-5 font-semibold">
        <Link className="bg-indigo-600 text-white rounded-xl px-5 py-3" to="/products">Browse products</Link>
        <Link className="text-indigo-700" to="/wishlist">My wishlist</Link>
      </div>
    </CheckoutNotice>
  );

  const subtotal = items.reduce((sum, item) => sum + Math.round((item.product?.price || 0) * 100) * item.qty, 0) / 100;
  const unavailable = items.some(item => !item.product || item.qty > item.product.stock);
  const coupon = appliedCoupon ? couponCode.toUpperCase().trim() : "";
  return (
    <CheckoutLayout title="Shopping cart" summary={{ items, subtotal, discount, total: subtotal - discount, coupon }}
      action="Continue to address" busy={busy} disabled={unavailable} onContinue={() => navigate("/cart/address")}
      extra={<>{appliedCoupon ? <div className="text-emerald-800 rounded-xl p-3 bg-emerald-50">
        <div className="flex gap-2 justify-between"><strong role="status">{coupon} applied · You saved {money(discount)}</strong>
          <button disabled={busy} onClick={removeCoupon} className="underline">Remove</button></div>
        Changing items clears this coupon.</div> :
        <form onSubmit={applyCoupon}>
          <label className="flex gap-2 items-center font-medium mb-2" htmlFor="coupon"><TicketPercent size={16} />Coupon code</label>
          <div className="flex gap-2">
            <input id="coupon" value={couponCode} onChange={e => { setCouponCode(e.target.value); setCouponError(""); }}
              aria-invalid={!!couponError} aria-describedby="coupon-error" disabled={busy}
              className="min-w-0 flex-1 border border-slate-300 rounded-lg p-2.5 text-base sm:text-sm focus:outline-indigo-600" placeholder="Enter code" />
            <button disabled={busy || !couponCode.trim()} className="px-4 rounded-lg text-indigo-700 font-semibold bg-indigo-50 hover:bg-indigo-100">Apply</button>
          </div>
        </form>}
        <p id="coupon-error" role="alert" className="text-rose-700 mt-2">{couponError}</p></>}>
      <div className="rounded-2xl border border-slate-200 p-4 sm:p-6">
        <OrderItems items={items} changeItem={changeItem} busy={busy} />
      </div>
      {unavailable && <p role="alert" className="mt-3 text-red-700">Adjust quantities or remove unavailable items to continue.</p>}
      <Link to="/products" className="mt-5 inline-flex gap-2 items-center text-indigo-700 font-semibold"><ArrowLeft size={16} />Continue shopping</Link>
    </CheckoutLayout>
  );
};

export default Cart;
