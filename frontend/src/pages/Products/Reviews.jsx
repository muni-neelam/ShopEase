import Loader from "../../components/Loader";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Star } from "lucide-react";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";

export default function Reviews({ product, setProduct, user }) {
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = apiUrl.GetProducts + "/" + product._id + "/reviews";

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    api.get(url, { params: { page }, signal: controller.signal })
      .then(({ data }) => setReviews(data))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [url, page, refresh]);

  const [message, setMessage] = useState(null);
  async function submit(event) {
    event.preventDefault();
    setMessage(null);
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (!fields.get("comment").trim()) return setMessage({error:true,text:"Enter a review."});
    setBusy(true);
    try {
      const { data } = await api.put(url, { rating: Number(fields.get("rating")), comment: fields.get("comment") });
      setProduct(current => current?._id === data._id ? data : current);
      setPage(1);
      setRefresh(value => value + 1);
      form.reset();
      setMessage({text:"Review saved"});
    } catch (err) {
      setMessage({error:true,text:err.response?.data?.message || "Unable to save review"});
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="reviews" className="mt-10 border-y border-slate-200 py-8 grid md:grid-cols-[1.2fr_1fr] gap-7 lg:gap-16 scroll-mt-20">
      <div className="min-w-0">
        <h2 className="text-xl font-bold tracking-tight mb-4">Customer reviews <span className="text-slate-500 font-normal text-sm">({product.reviewCount})</span></h2>
        {loading ? <Loader label="Loading reviews..."/> : failed ?
          <button onClick={() => setRefresh(value => value + 1)} className="text-indigo-700 underline">Reviews unavailable. Try again</button> :
          !reviews.length ? (
            <div className="flex gap-4 items-center py-4">
              <span className="rounded-xl bg-indigo-50 text-indigo-600 p-3"><MessageSquare size={22} /></span>
              <div><p className="font-semibold">No reviews yet</p>
                <p className="text-slate-600 mt-1">Share your experience to help other shoppers.</p>
              </div>
            </div>
          ) : reviews.map(review => (
            <article key={review.id} className="py-4 border-b last:border-none border-slate-100">
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <strong className="break-all">{review.author}</strong>
                <span className="inline-flex gap-0.5" aria-label={review.rating + " out of 5 stars"}>
                  {[1, 2, 3, 4, 5].map(n => <Star key={n} size={15} className={n <= review.rating ? "text-amber-500 fill-amber-400" : "text-slate-300"} />)}
                </span>
              </div>
              <p className="mt-2 break-words whitespace-pre-line text-slate-600 leading-6">{review.comment}</p>
            </article>
          ))}
        <div className="flex gap-4 mt-3 text-indigo-700 font-semibold">
          {page > 1 && <button disabled={loading} onClick={() => setPage(page - 1)}>Previous reviews</button>}
          {page * 5 < product.reviewCount && <button disabled={loading} onClick={() => setPage(page + 1)}>More reviews</button>}
        </div>
      </div>
      <div className="bg-slate-50 rounded-2xl p-5 sm:p-6 self-start">
        {user ? <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={busy}>
            <legend className="font-semibold mb-2">Rate this product</legend>
            <div className="inline-flex gap-1">
              {[1, 2, 3, 4, 5].map(n => (
                <label key={n} className="group cursor-pointer p-1 rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-indigo-600 text-slate-300 has-checked:text-amber-500 has-[~label_input:checked]:text-amber-500">
                  <input className="sr-only" type="radio" name="rating" value={n} aria-label={n + " out of 5"} required />
                  <Star size={24} className="fill-current group-hover:text-amber-500" />
                </label>
              ))}
            </div>
          </fieldset>
          <textarea name="comment" aria-label="Review" required maxLength={1000} rows={3} disabled={busy}
            className="block w-full rounded-xl bg-white border border-slate-200 text-base sm:text-sm p-3 focus:outline-indigo-600" placeholder="What did you like? What could be better?" />
          <div className="flex flex-wrap justify-between gap-3 items-center">
            <span className="text-xs text-slate-500">Saving updates your previous review.</span>
            <button disabled={busy} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl px-5 py-3">{busy ? "Saving…" : "Save review"}</button>
          </div>
        {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-rose-700" : "text-emerald-700"}>{message.text}</p>}
        </form> : <Link className="text-indigo-700 font-semibold" to="/signin">Sign in to write a review</Link>}
      </div>
    </section>
  );
}
