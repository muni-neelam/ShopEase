import Loader from "../../components/Loader";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailCheck, KeyRound } from "lucide-react";
import api from "../../services/api";
import usePasswordStrength from "../../utils/usePasswordStrength";

const actions = {
  "forgot-password": ["Forgot your password?", "Enter your account email to get a 15-minute reset link.", "Send reset link"],
  "resend-verification": ["Verify your email", "Request a new verification link. It will be valid for one hour.", "Send verification link"],
  "verify-email": ["Confirm your email", "Finish verifying your ShopEase account.", "Verify email"],
  "reset-password": ["Choose a new password", "Use 8 or more characters with uppercase, lowercase, a number and a symbol such as ! or @.", "Change password"]
};

export default function AccountLink() {
  const {pathname,hash,state} = useLocation();
  const mode = pathname.slice(1);
  const [title,description,action] = actions[mode];
  const reset = mode === "reset-password";
  const verification = mode === "verify-email";
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  const [busy,setBusy] = useState(false);
  const {isValid} = usePasswordStrength(password);
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (reset && !isValid) return setError("Meet all the password requirements above.");
    if (reset && values.get("confirm") !== password) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const body = reset || verification ? {token:hash.slice(1), ...(reset && {password})} : {email:values.get("email")};
      const {data} = await api.post("/auth/" + mode,body);
      if (reset) {
        for (const key of ["accessToken","refreshToken","user"]) localStorage.removeItem(key);
        window.location.replace("/signin?reset=done");
        return;
      }
      setSuccess(data.message);
      if (verification) window.history.replaceState(null,"",pathname);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to connect. Please try again.");
    } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-md px-4 py-8 text-sm">
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="grid place-items-center size-12 rounded-2xl bg-indigo-50 text-indigo-700">
        {reset || mode === "forgot-password" ? <KeyRound/> : <MailCheck/>}
      </div>
      <h1 className="text-2xl tracking-tight font-bold mt-4">{title}</h1>
      {success ? <p role="status" className="my-4 text-emerald-800">{success}</p> :
        <form onSubmit={submit} className="space-y-4 my-4 [&_input]:block [&_input]:w-full [&_input]:border [&_input]:border-slate-300 [&_input]:p-3 [&_input]:rounded-xl [&_input]:mt-1">
          <p className="text-slate-600">{description}</p>
          {reset ? <>
            <label className="block">New password<input required type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
            <label className="block">Confirm password<input required name="confirm" type="password" autoComplete="new-password"/></label>
          </> : !verification && <label className="block">Email address<input required type="email" name="email" autoComplete="email" defaultValue={state?.email}/></label>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button disabled={busy} className="bg-indigo-600 text-white font-semibold w-full rounded-xl py-3 disabled:opacity-50">{busy ? <Loader inline/> : action}</button>
        </form>}
      <div className="flex justify-between text-indigo-700 font-medium">
        <Link to="/signin">Back to sign in</Link>
        {!success && (verification || reset) && <Link to={reset ? "/forgot-password" : "/resend-verification"}>Request a new link</Link>}
      </div>
    </section>
  </main>;
}
