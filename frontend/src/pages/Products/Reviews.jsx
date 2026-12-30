import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";

export default function Reviews({ product, setProduct, user }) {
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const url = apiUrl.GetProducts + "/" + product._id + "/reviews";

  useEffect(() => {
    const controller = new AbortController();
    api.get(url, { params: { page }, signal: controller.signal })
      .then(({ data }) => setReviews(data))
      .catch(() => { if (!controller.signal.aborted) showErrorToast("Reviews unavailable"); });
    return () => controller.abort();
  }, [url, page, refresh]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const { data } = await api.put(url, { rating: Number(fields.get("rating")), comment: fields.get("comment") });
      setProduct(current => current?._id === data._id ? data : current);
      setPage(1);
      setRefresh(value => value + 1);
      form.reset();
      showSuccessToast("Review saved");
    } catch (err) {
      showErrorToast(err.response?.data?.message || "Unable to save review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="reviews" className="max-w-6xl mx-auto mt-12 p-6 bg-white shadow-sm rounded-xl grid md:grid-cols-2 gap-8 scroll-mt-24">
      <div>
        <h2 className="text-xl font-bold mb-4">Customer reviews ({product.reviewCount})</h2>
        {!product.reviewCount && <p>Be the first to review this product.</p>}
        {reviews.map(review => (
          <article key={review.id} className="py-3 border-b border-gray-100">
            <strong>{review.author}</strong> <span className="text-amber-700">★ {review.rating}/5</span>
            <p className="mt-1 break-words text-gray-700">{review.comment}</p>
          </article>
        ))}
        <div className="flex gap-4 mt-3 text-indigo-700">
          {page > 1 && <button onClick={() => setPage(page - 1)}>Previous reviews</button>}
          {page * 5 < product.reviewCount && <button onClick={() => setPage(page + 1)}>More reviews</button>}
        </div>
      </div>
      {user ? <form onSubmit={submit} className="space-y-3">
        <h3 className="font-semibold">Write or update your review</h3>
        <select name="rating" required aria-label="Rating" className="border rounded-lg p-2">
          <option value="">Choose a rating</option>
          {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} / 5</option>)}
        </select>
        <textarea name="comment" aria-label="Review" required maxLength={1000} rows={3}
          className="block w-full border rounded-lg p-3" placeholder="What did you think of this product?" />
        <button disabled={busy} className="bg-indigo-600 text-white rounded-lg px-5 py-2">Save review</button>
      </form> : <Link className="text-indigo-700" to="/signin">Sign in to write a review</Link>}
    </section>
  );
}
