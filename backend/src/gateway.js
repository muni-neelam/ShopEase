const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret, STOREFRONT_URL: site } = process.env;

exports.configured = () => Boolean(key && secret && site);

async function request(path, body) {
  const response = await fetch("https://api.razorpay.com/v1/payment_links" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Gateway request failed");
  return response.json();
}

exports.create = order => request("", {
  reference_id: String(order._id),
  amount: Math.round(order.total * 100),
  currency: "INR",
  accept_partial: false,
  expire_by: Math.floor(Date.now() / 1000) + 1200,
  callback_url: new URL("/cart/review?order=" + order._id, site).href,
  callback_method: "get",
});

exports.lookup = id => request("/" + encodeURIComponent(id));

exports.outcome = (order, link) => {
  if (link.id !== order.linkId || link.reference_id !== String(order._id) ||
      link.currency !== "INR" || link.amount !== Math.round(order.total * 100))
    throw new Error("Payment link mismatch");
  if (link.status === "paid" && link.amount_paid === link.amount) return "Paid";
  if (["expired", "cancelled"].includes(link.status) && link.amount_paid === 0) return "Cancelled";
  return "Awaiting";
};
