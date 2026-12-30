import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import CartStepper from "../../components/CartStepper";
import { showErrorToast } from "../../components/Toaster";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";

export default function CartPayment() {
  const navigate = useNavigate();
  const [method, setMethod] = useState("COD");
  const [online, setOnline] = useState(false);

  useEffect(() => {
    api.get(apiUrl.GetPaymentMethod).then(({ data }) => setOnline(data.online))
      .catch(() => showErrorToast("Unable to load online payment options"));
  }, []);

  async function review() {
    try {
      await api.post(apiUrl.SavePaymentMethod, { method });
      navigate("/cart/review" + window.location.search);
    } catch {
      showErrorToast("Unable to save payment method");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <CartStepper />
      <div className="max-w-xl mx-auto bg-white shadow rounded-lg p-6 space-y-5">
        <h2 className="text-xl font-semibold">Payment method</h2>
        <label className="flex gap-3">
          <input type="radio" name="method" checked={method === "COD"} onChange={() => setMethod("COD")} />
          Cash on delivery
        </label>
        <label className="flex gap-3">
          <input type="radio" name="method" disabled={!online} checked={method === "ONLINE"} onChange={() => setMethod("ONLINE")} />
          Pay online with Razorpay
        </label>
        <p className="text-sm text-gray-600">
          {online ? "After reviewing your order, enter payment details on Razorpay. Stock is reserved for 20 minutes." : "Online payments are currently unavailable."}
        </p>
        <button className="w-full bg-indigo-600 text-white py-3 rounded-lg" onClick={review}>Review order</button>
      </div>
    </div>
  );
}
