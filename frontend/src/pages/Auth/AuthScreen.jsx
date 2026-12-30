import { useContext, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Circle, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { emailRegex } from "../../utils/emailRegex";
import usePasswordStrength from "../../utils/usePasswordStrength";
import signInArt from "../../assets/Signin-banner.jpg";
import signUpArt from "../../assets/Signup-banner.jpg";

const requirements = [
  ["length", "8+ characters"],
  ["uppercase", "Uppercase"],
  ["lowercase", "Lowercase"],
  ["number", "Number"],
  ["special", "Symbol like ! or @"],
];

function PasswordGuide({ checks, score, strength }) {
  return (
    <div id="password-guide" className="mt-2 text-xs">
      <div className="flex items-center gap-3 mb-2">
        <div className="flex gap-1 flex-1" aria-hidden="true">
          {requirements.map(([key], i) => (
            <span key={key} className={"h-1 flex-1 rounded-full " +
              (score <= i ? "bg-slate-200" : score === 5 ? "bg-emerald-600" : "bg-indigo-500")} />
          ))}
        </div>
        <span className="text-slate-600" aria-live="polite">{score ? strength : "Password strength"}</span>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {requirements.map(([key, label]) => (
          <li key={key} className={"flex items-center gap-1 " + (checks[key] ? "text-emerald-700" : "text-slate-600")}>
            {checks[key] ? <Check size={14} /> : <Circle size={10} />}
            <span className="sr-only">{checks[key] ? "Met" : "Required"}</span>{label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ name, label, placeholder, type = "text", autoComplete, value, onChange, error, children }) {
  const [visible, setVisible] = useState(false);
  const secret = type === "password";
  const Icon = secret ? LockKeyhole : type === "email" ? Mail : UserRound;
  const describedBy = [children && "password-guide", error && name + "-error"].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={name} className="block mb-1 font-semibold">{label}</label>
      <div className="relative">
        <Icon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        <input id={name} name={name} type={visible ? "text" : type} autoComplete={autoComplete}
          required value={value} onChange={onChange} placeholder={placeholder}
          aria-invalid={!!error} aria-describedby={describedBy || undefined}
          className="w-full h-11 pl-11 pr-12 rounded-xl border border-slate-300 bg-white text-base sm:text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 aria-invalid:border-red-500 placeholder:text-slate-400" />
        {secret && <button type="button" aria-label={(visible ? "Hide " : "Show ") + (name === "password" ? "password" : "confirmation password")}
          onClick={() => setVisible(previous => !previous)}
          className="absolute right-0 inset-y-0 px-4 text-slate-500 hover:text-indigo-700 cursor-pointer">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>}
      </div>
      {children}
      {error && <p id={name + "-error"} role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}

export default function AuthScreen({ signup = false }) {
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const [form, setForm] = useState({ name: "", email: state?.email || "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const guide = usePasswordStrength(form.password);
  const mismatch = form.confirmPassword && form.confirmPassword !== form.password;
  const from = ["/admin", "/wishlist", "/profile", "/cart", "/cart/address", "/cart/payment", "/cart/review"]
    .includes(state?.from?.pathname) || /^\/product\/[a-f0-9]{24}$/i.test(state?.from?.pathname)
    ? state.from : null;

  function change(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: "", ...(name === "password" && { confirmPassword: "" }) }));
    setMessage("");
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const email = form.email.trim();
    const issues = {};
    if (signup && !form.name.trim()) issues.name = "Enter your full name.";
    if (!emailRegex.test(email)) issues.email = "Enter a valid email address.";
    if (!form.password) issues.password = "Enter your password.";
    else if (signup && !guide.isValid) issues.password = "Meet all five password requirements.";
    if (signup && !form.confirmPassword) issues.confirmPassword = "Confirm your password.";
    else if (signup && mismatch) issues.confirmPassword = "Passwords don’t match.";
    setErrors(issues);
    const first = Object.keys(issues)[0];
    if (first) {
      event.currentTarget.elements.namedItem(first).focus();
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (signup) {
        await register(form.name.trim(), email, form.password);
        navigate("/signin", { replace: true, state: { email, registered: true, from } });
      } else {
        await login(email, form.password);
        navigate(from || "/", { replace: true });
      }
    } catch (err) {
      if (!err.response) setMessage("Couldn’t reach ShopEase. Check your connection and try again.");
      else if (!signup && err.response.status === 400) setMessage("Check your email and password and try again.");
      else setMessage(err.response.data?.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-5 md:py-6 text-slate-950 text-sm">
      <div className="grid md:grid-cols-2 md:rounded-3xl md:border md:border-slate-200 md:overflow-hidden md:shadow-sm">
        <div className="w-full max-w-md mx-auto self-center md:py-6 md:px-6 lg:px-8">
          <h1 className="font-bold text-2xl xl:text-[28px] tracking-tight">{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="text-slate-600 mt-1 mb-4">{signup ? "Join ShopEase to save favourites and track orders." : "Sign in to pick up where you left off."}</p>
          {!signup && state?.registered && !message && <p role="status" className="flex items-center gap-2 text-emerald-800 bg-emerald-50 rounded-xl p-3 mb-3">
            <Check size={18} />Check your inbox and verify your email before signing in.
          </p>}
          {!signup && search === "?reset=done" && <p role="status" className="text-emerald-800 mb-3">Password changed. Sign in with your new password.</p>}
          <form noValidate onSubmit={submit} aria-busy={busy}>
            <fieldset disabled={busy} className="min-w-0 space-y-3">
              {signup && <Field name="name" label="Full name" autoComplete="name" placeholder="Your name"
                value={form.name} onChange={change} error={errors.name} />}
              <Field name="email" label="Email address" type="email" autoComplete="username" placeholder="you@example.com"
                value={form.email} onChange={change} error={errors.email} />
              <Field name="password" label="Password" type="password" autoComplete={signup ? "new-password" : "current-password"}
                placeholder={signup ? "Create a password" : "Enter your password"} value={form.password} onChange={change} error={errors.password}>
                {signup && <PasswordGuide {...guide} />}
              </Field>
              {signup && <Field name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password"
                placeholder="Repeat your password" value={form.confirmPassword} onChange={change}
                error={errors.confirmPassword || (mismatch ? "Passwords don’t match." : "")} />}
              {message && <p role="alert" className="bg-red-50 text-red-800 rounded-xl px-3 py-2">{message}</p>}
              {!signup && <div className="flex justify-between gap-2 text-xs font-medium text-indigo-700">
                <Link to="/resend-verification" state={{email:form.email}}>Resend verification</Link>
                <Link to="/forgot-password" state={{email:form.email}}>Forgot password?</Link>
              </div>}
              <button type="submit" className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {busy ? <><LoaderCircle className="animate-spin" size={18} />{signup ? "Creating account…" : "Signing in…"}</> :
                  <>{signup ? "Create account" : "Sign in"}<ArrowRight size={18} /></>}
              </button>
            </fieldset>
          </form>
          <p className="text-center text-slate-600 mt-4">
            {signup ? "Already have an account? " : "New to ShopEase? "}
            <Link to={signup ? "/signin" : "/signup"} state={{ from, email: form.email.trim() }}
              className="font-semibold text-indigo-700 hover:underline">{signup ? "Sign in" : "Create an account"}</Link>
          </p>
          {!signup && <p className="border-t border-slate-100 mt-3 pt-3 text-center text-slate-600">
            Need help signing in? <Link className="text-indigo-700 font-semibold hover:underline" to="/contact">Contact support</Link>
          </p>}
        </div>
        <aside className="hidden md:flex flex-col items-center text-center bg-[#eee3fc] pb-6">
          <img src={signup ? signUpArt : signInArt} alt="" loading="lazy"
            width="1254" height="1254" className="w-full h-0 flex-1 object-contain mb-3 [mask-image:linear-gradient(transparent,black_5%,black_96%,transparent)]" />
          <h2 className="font-bold text-xl tracking-tight">{signup ? "A wishlist that goes with you" : "Your shopping, in one place"}</h2>
          <p className="text-slate-600 mt-1 max-w-xs px-4 leading-5">{signup ? "Save products as you browse and find them again on any device." : "Revisit your favourites, check your cart and follow your latest orders."}</p>
        </aside>
      </div>
    </main>
  );
}
