import React, { useEffect, useState } from "react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import CartStepper from "../../components/CartStepper";
import { showSuccessToast, showErrorToast } from "../../components/Toaster";
import { useNavigate } from "react-router-dom";
import { useContext } from "react";
import { CartContext } from "../../context/CartContext";

const CartReview = () => {
  const navigate = useNavigate();
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null);
  const { fetchCartCount } = useContext(CartContext);
  const buy = new URLSearchParams(window.location.search).get("buy");
  const orderId = new URLSearchParams(window.location.search).get("order");

  useEffect(() => {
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

  if (error) return <div className="p-10 text-center">{error} <a href="/cart" className="underline">Return to cart</a></div>;
  if (pending) return (
    <div className="max-w-lg mx-auto my-16 p-6 rounded-xl shadow space-y-4" aria-live="polite">
      <h2 className="font-semibold text-xl">
        {paid ? "Payment received. Order confirmed." : pending.paymentStatus === "Cancelled"
          ? "Payment expired or cancelled. Your cart is available again." : "Waiting for payment confirmation"}
      </h2>
      <p>Order total ₹{pending.total.toFixed(2)}</p>
      {pending.checkoutUrl && <a href={pending.checkoutUrl} className="block text-indigo-700 underline">Resume Razorpay checkout</a>}
      {pending.paymentStatus === "Cancelled"
        ? <a className="block underline" href="/cart">Return to cart</a>
        : <a className="block underline" href="/products">Continue shopping</a>}
    </div>
  );
  if (!review) return <p className="p-10 text-center">Loading checkout…</p>;
  const { items: cart, payment, address, total, discount, revision } = review;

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
      showSuccessToast("Order placed successfully");
      navigate("/");
    } catch (err) {
      showErrorToast(err.response?.data?.message || "Check your cart before retrying");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 md:px-10">
      <CartStepper/>

      <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Cart Items */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Order Summary</h2>

          {cart.map((item) => (
            <div key={item._id} className="flex justify-between border-b py-3">
              <p>{item.product.title} {[item.size, item.color].filter(Boolean).join(" · ")} × {item.qty}</p>
              <span>₹{(item.product.price * item.qty).toFixed(2)}</span>
            </div>
          ))}

          {discount > 0 && <p className="text-green-700 mt-3">{review.coupon} · −₹{discount}</p>}
          <div className="flex justify-between font-bold text-lg mt-3">
            <span>Total</span>
            <span>₹{total.toFixed(2)}</span>
          </div>
        </div>

        {/* Address & Payment */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Delivery Address</h2>

          <p>{address.name}</p>
          <p>{address.street}</p>
          <p>
            {address.city}, {address.state} - {address.pincode}
          </p>
          <p>📞 {address.phone}</p>

          <h2 className="text-xl font-semibold mt-6 mb-2">Payment Method</h2>
          <p>{payment}</p>

          <button
            disabled={busy}
            onClick={confirmOrder}
            className="w-full mt-8 bg-indigo-600 text-white py-3 rounded-md text-lg cursor-pointer"
          >
            {busy ? "Processing…" : payment === "ONLINE" ? "Continue to Razorpay" : "Place order"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CartReview;
