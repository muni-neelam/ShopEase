import Loader from "../components/Loader";
import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, Mail, MapPin, Phone, Send } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { emailRegex } from "../utils/emailRegex";
import api from "../services/api";
import apiUrl from "../../apiUrl.json";

const topics = ["Order help", "Returns", "Product question", "Other"];
const fields = [
  { key: "name", label: "Full name", placeholder: "Your name" },
  { key: "email", label: "Email address", placeholder: "you@example.com" },
  { key: "message", label: "Message", placeholder: "How can we help? Include your order ID if you have one." },
];

function ContactInfo() {
  return (
    <aside className="relative min-w-0 overflow-hidden rounded-3xl bg-indigo-50 p-6 sm:p-9 lg:p-10">
      <svg aria-hidden="true" viewBox="0 0 320 110" className="hidden md:block w-full max-w-80 mb-5">
        <path d="M-6 76 C70 140 155 5 105 19 C58 31 123 139 236 47" fill="none" stroke="#818cf8" strokeWidth="2" strokeDasharray="6 6" />
        <path d="M211 32 302 6 260 87 245 55Z" fill="#5038ef" />
        <path d="M245 55 302 6 236 48 233 76Z" fill="#a5b4fc" />
        <path d="m233 76 12-21 6 13Z" fill="#312e81" />
        <path d="m175 9 3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="#8072f8" />
      </svg>
      <h1 className="text-2xl xl:text-[28px] font-bold tracking-tight">Get in touch</h1>
      <p className="mt-2 text-slate-600 leading-6">Questions about a product or an order? Send us a message or contact ShopEase directly.</p>
      <div className="my-5 space-y-4 md:my-7 md:space-y-6">
        {[
          [<Mail size={19} />, "Email", "support@shopease.com", "mailto:support@shopease.com"],
          [<Phone size={19} />, "Phone", "+91 98765 43210", "tel:+919876543210"],
          [<MapPin size={19} />, "Address", "ShopEase Pvt Ltd, KPHB Phase-1, Hyderabad, Telangana, India"],
        ].map(([icon, title, value, href]) => (
          <div key={title} className="flex gap-4 items-start">
            <span className="bg-white text-indigo-600 rounded-xl size-10 shrink-0 grid place-items-center">{icon}</span>
            <div>
              <h2 className="font-semibold mb-1">{title}</h2>
              {href ? <a className="text-indigo-700 hover:underline break-all" href={href}>{value}</a> :
                <p className="leading-6 text-slate-600">{value}</p>}
            </div>
          </div>
        ))}
      </div>
      <Link to="/profile" className="border-t border-indigo-200 pt-5 flex justify-between font-semibold text-indigo-700">
        View your orders <ArrowUpRight size={18} />
      </Link>
    </aside>
  );
}

export default function Contact() {
  const { user } = useContext(AuthContext);
  const [form, setForm] = useState({ name: user?.name || "", email: user?.email || "", message: "" });
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState("idle");
  const [errors, setErrors] = useState({});
  const sending = status === "sending";

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();
    const issues = {};
    if (!name) issues.name = "Enter your name.";
    if (!emailRegex.test(email)) issues.email = "Enter a valid email address.";
    if (!message) issues.message = "Enter a message.";
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      event.currentTarget.elements.namedItem(first).focus();
      return;
    }

    setStatus("sending");
    try {
      await api.post(apiUrl.SendMessage, { name, email, message: topic ? topic + " — " + message : message });
      setForm({ name, email, message: "" });
      setTopic("");
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-7 py-6 lg:py-12 text-sm text-slate-950 grid md:grid-cols-[2fr_3fr] gap-8 lg:gap-16 items-center">
      <ContactInfo />
      {status === "sent" ? (
        <section role="status" className="py-12 text-center">
          <CheckCircle2 className="text-emerald-600 mx-auto mb-4" size={40} />
          <h2 className="font-bold text-xl">Message sent</h2>
          <p className="mt-2 text-slate-600 break-words">We’ll reply to {form.email}.</p>
          <button onClick={() => setStatus("idle")} className="mt-6 text-indigo-700 font-semibold cursor-pointer">Send another message</button>
        </section>
      ) : (
        <form noValidate onSubmit={submit} className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Send a message</h2>
          <fieldset disabled={sending} className="mt-6 space-y-5 min-w-0">
            <legend className="font-semibold mb-3">What’s this about? <span className="text-slate-500 font-normal">(optional)</span></legend>
            <div className="flex flex-wrap gap-2">
              {topics.map(value => <button key={value} type="button" aria-pressed={value === topic}
                onClick={() => setTopic(value === topic ? "" : value)}
                className="px-3 py-2 rounded-full border border-slate-200 hover:border-indigo-400 aria-pressed:border-indigo-600 aria-pressed:text-indigo-700 aria-pressed:bg-indigo-50 cursor-pointer">
                {value}
              </button>)}
            </div>
            {fields.map(({ key, label, placeholder }) => {
              const Control = key === "message" ? "textarea" : "input";
              return (
                <div key={key}>
                  <label className="block font-semibold mb-2" htmlFor={key}>{label}</label>
                  <Control id={key} name={key} required placeholder={placeholder} value={form[key]}
                    {...(key === "message" ? { rows: 5 } : { autoComplete: key, type: key === "email" ? "email" : "text" })}
                    aria-invalid={!!errors[key]} aria-describedby={errors[key] ? key + "-error" : undefined}
                    onChange={e => {
                      setForm({ ...form, [key]: e.target.value });
                      setErrors({ ...errors, [key]: "" });
                    }}
                    className="w-full border border-slate-300 rounded-xl p-3 text-base sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500 aria-invalid:border-red-500" />
                  {errors[key] && <p role="alert" id={key + "-error"} className="text-red-700 mt-1">{errors[key]}</p>}
                </div>
              );
            })}
            {status === "failed" && <p role="alert" className="text-red-700">We couldn’t send your message. Please try again or contact us by email.</p>}
            <button className="flex gap-2 justify-center items-center bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 h-11 rounded-xl cursor-pointer w-full sm:w-auto disabled:opacity-60">
              {sending ? <Loader inline label="Sending message"/> : <>Send message <Send size={16}/></>}
            </button>
          </fieldset>
        </form>
      )}
    </main>
  );
}
