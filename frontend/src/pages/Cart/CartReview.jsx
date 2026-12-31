import { useContext, useEffect, useState } from "react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import CheckoutLayout, { CheckoutNotice, OrderItems } from "./CheckoutLayout";
import { CheckCircle2, Clock, CreditCard, MapPin, XCircle } from "lucide-react";
import Loader from "../../components/Loader";
import { showErrorToast } from "../../components/Toaster";
import { Link, useLocation } from "react-router-dom";
import { CartContext } from "../../context/CartContext";

const CartReview = () => {
  const { search } = useLocation();
  const [confirmed, setConfirmed] = useState(null);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null);
  const { fetchCartCount } = useContext(CartContext);
  const buy = new URLSearchParams(search).get("buy");
  const orderId = new URLSearchParams(search).get("order");

  useEffect(() => {
    setError("");
    setReview(null);
    setPending(null);
    let active = true;
    let timer;
    async function load() {
      try {
        if (orderId) {
          const { data } = await api.get(apiUrl.PaymentStatus + encodeURIComponent(orderId));
          if (!active) return;
          setPending(data);
          if (data.paymentStatus === "Awaiting") timer = setTimeout(load, 10000);
          return;
        }
        const [summary, delivery, preference] = await Promise.all([
          api.get(apiUrl.ReviewOrder, { params: { buy } }), api.get(apiUrl.GetUserAddress), api.get(apiUrl.GetPaymentMethod),
        ]);
        if (!delivery.data) throw new Error("Delivery address required");
        if (active) setReview({ ...summary.data, address: delivery.data, payment: preference.data.method });
      } catch (err) {
        if (active) setError(err.response?.data?.message || "Could not load checkout. Please try again.");
      }
    }
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [orderId, buy]);

  const paid = pending?.paymentStatus === "Paid";
  useEffect(() => {
    if (paid) fetchCartCount();
  }, [paid, fetchCartCount]);

  if (error) return <CheckoutNotice title={error}>
    <div className="flex justify-center gap-5 text-indigo-700 font-semibold">
      <a href={window.location.href}>Try again</a><Link to="/cart">Return to cart</Link>
    </div>
  </CheckoutNotice>;

  if (confirmed || paid) return (
    <CheckoutNotice icon={<CheckCircle2 size={32} />} title={paid ? "Payment received" : "Order placed"}>
      <p className="break-all">Order #{confirmed || orderId}</p>
      <p>{paid ? "Paid" : "Pay on delivery"} · ₹{(pending?.total ?? review.total).toFixed(2)}</p>
      <div className="flex flex-wrap items-center justify-center gap-5 font-semibold">
        <Link to="/profile" className="rounded-xl bg-indigo-600 text-white px-5 py-3">View orders</Link>
        <Link to="/products" className="text-indigo-700">Continue shopping</Link>
      </div>
    </CheckoutNotice>
  );

  if (pending) {
    const cancelled = pending.paymentStatus === "Cancelled";
    return (
      <CheckoutNotice icon={cancelled ? <XCircle size={30} /> : <Clock size={30} />}
        title={cancelled ? "Payment expired or cancelled" : "Waiting for payment confirmation"}>
        <p>Order total · ₹{pending.total.toFixed(2)}</p>
        {pending.checkoutUrl && <a className="inline-block bg-indigo-600 px-5 py-3 text-white rounded-xl" href={pending.checkoutUrl}>Resume Razorpay checkout</a>}
        <Link className="block text-indigo-700 font-semibold" to={cancelled ? "/cart" : "/profile"}>{cancelled ? "Return to cart" : "View orders"}</Link>
      </CheckoutNotice>
    );
  }
  if (busy) return <Loader kind="order"/>;
  if (!review) return <Loader />;
  const { payment, address, total, revision } = review;

  const confirmOrder = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(apiUrl.PlaceOrder, {
        buy, paymentMethod: payment, revision, expectedTotal: total,
      });
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      fetchCartCount();
      setConfirmed(data.orderId);
    } catch (err) {
      showErrorToast(err.response?.data?.message || "Check your cart before retrying");
      setBusy(false);
    }
  };

  return (
    <CheckoutLayout title="Review your order" summary={review} busy={busy} onContinue={confirmOrder}
      action={payment === "ONLINE" ? "Continue to Razorpay" : "Place order"}>
      <div className="grid sm:grid-cols-2 gap-4 mb-5">
        <section className="border border-slate-200 rounded-2xl p-5">
          <div className="flex justify-between items-center gap-2 mb-3">
            <h2 className="font-semibold flex gap-2"><MapPin size={18} className="text-indigo-600" />Delivery address</h2>
            <Link className="text-indigo-700 font-semibold" aria-label="Edit address" to={"/cart/address" + search}>Edit</Link>
          </div>
          <address className="not-italic text-slate-600 break-words leading-6">
            <strong className="text-slate-900">{address.name}</strong><br />
            {address.street}, {address.city}, {address.state} – {address.pincode}<br />
            {address.phone}
          </address>
        </section>
        <section className="border border-slate-200 rounded-2xl p-5">
          <div className="flex justify-between items-center gap-2 mb-3">
            <h2 className="font-semibold flex gap-2"><CreditCard size={18} className="text-indigo-600" />Payment</h2>
            <Link className="text-indigo-700 font-semibold" aria-label="Edit payment" to={"/cart/payment" + search}>Edit</Link>
          </div>
          <p className="text-slate-600">{payment === "ONLINE" ? "Online with Razorpay" : "Cash on delivery"}</p>
        </section>
      </div>
      <div className="border border-slate-200 rounded-2xl p-4 sm:p-6">
        <OrderItems items={review.items} />
      </div>
    </CheckoutLayout>
  );
};

export default CartReview;
