import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin } from "lucide-react";
import CheckoutLayout, { CheckoutNotice } from "./CheckoutLayout";
import useCheckout from "./useCheckout";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import { showErrorToast } from "../../components/Toaster";
import Loader from "../../components/Loader";

const fields = [
  ["name", "Full name", "name"],
  ["phone", "Phone number", "tel"],
  ["street", "Street address", "street-address"],
  ["city", "City", "address-level2"],
  ["state", "State", "address-level1"],
  ["pincode", "PIN code", "postal-code"],
];

export default function CartAddress() {
  const navigate = useNavigate();
  const { summary, saved, error, search } = useCheckout(apiUrl.GetUserAddress);
  const [busy, setBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const address = Object.fromEntries(fields.map(([key]) => [key, form.get(key).trim()]));
    setBusy(true);
    try {
      await api.post(apiUrl.SaveUserAddress, address);
      navigate("/cart/payment" + search);
    } catch {
      showErrorToast("Couldn’t save your address. Please try again.");
      setBusy(false);
    }
  }

  if (error) return <CheckoutNotice title={error}><Link className="underline" to="/cart">Return to cart</Link></CheckoutNotice>;
  if (!summary) return <Loader />;
  return (
    <CheckoutLayout title="Delivery address" preview summary={summary} action="Save & Continue" form="address" busy={busy}>
      <form id="address" onSubmit={save} className="border border-slate-200 rounded-2xl p-5 sm:p-6">
        <p className="flex items-start gap-2 mb-6 text-slate-600"><MapPin size={18} className="text-indigo-600 shrink-0" />
          We’ll save this address for your next order.</p>
        <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-5 min-w-0">
          {fields.map(([key, label, autocomplete]) => (
            <label key={key} className={key === "street" ? "sm:col-span-2" : ""}>
              <span className="font-semibold">{label}</span>
              <input required pattern=".*\S.*" title="Enter a value" type={key === "phone" ? "tel" : "text"}
                inputMode={key === "pincode" ? "numeric" : undefined} autoComplete={autocomplete}
                name={key} defaultValue={saved?.[key] || ""}
                placeholder={key === "street" ? "House number, street and locality" : undefined}
                className="block w-full min-w-0 mt-2 border border-slate-300 p-3 rounded-xl text-base sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
            </label>
          ))}
        </fieldset>
      </form>
    </CheckoutLayout>
  );
}
