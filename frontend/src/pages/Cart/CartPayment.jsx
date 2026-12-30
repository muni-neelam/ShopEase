import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Banknote, CreditCard } from "lucide-react";
import CheckoutLayout, { CheckoutNotice } from "./CheckoutLayout";
import useCheckout from "./useCheckout";
import { showErrorToast } from "../../components/Toaster";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import Loader from "../../components/Loader";

export default function CartPayment() {
  const navigate = useNavigate();
  const { summary, saved, error, search } = useCheckout(apiUrl.GetPaymentMethod);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  if (error) return <CheckoutNotice title={error}><Link className="underline" to="/cart">Return to cart</Link></CheckoutNotice>;
  if (!summary) return <Loader />;
  const method = selected || saved.method;

  async function review() {
    setBusy(true);
    try {
      await api.post(apiUrl.SavePaymentMethod, { method });
      navigate("/cart/review" + search);
    } catch {
      showErrorToast("Couldn’t save your payment method. Please try again.");
      setBusy(false);
    }
  }

  return (
    <CheckoutLayout title="Payment method" preview summary={summary} action="Review order" busy={busy} onContinue={review}>
      <fieldset disabled={busy} className="space-y-4">
        <legend className="sr-only">Choose a payment method</legend>
        {[
          ["COD", <Banknote key="cod" />, "Cash on delivery", "Pay when you receive your order."],
          ["ONLINE", <CreditCard key="online" />, "Pay online with Razorpay", saved.online
            ? "After review, you’ll have 20 minutes to pay on Razorpay." : "Online payments are currently unavailable."],
        ].map(([key, icon, label, description]) => (
          <label key={key} className="flex items-center gap-3 sm:gap-5 p-4 sm:p-6 border rounded-2xl border-slate-200 has-checked:bg-indigo-50 has-checked:border-indigo-600 cursor-pointer has-disabled:cursor-default">
            <span className="grid place-items-center size-11 shrink-0 rounded-xl text-indigo-600 bg-white border border-slate-100">{icon}</span>
            <span className="flex-1">
              <span className="font-semibold sm:text-base">{label}</span>
              <span className="block text-slate-600 mt-1 leading-5">{description}</span>
            </span>
            <input type="radio" name="method" className="size-5 accent-indigo-600" checked={method === key}
              disabled={key === "ONLINE" && !saved.online} onChange={() => setSelected(key)} />
          </label>
        ))}
      </fieldset>
      <Link className="inline-block mt-5 font-semibold text-indigo-700" to={"/cart/address" + search}>Edit delivery address</Link>
    </CheckoutLayout>
  );
}
