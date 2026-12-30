import { indexCatalog } from "./discovery.js";

export const account = user => user?.id || user?._id || user?.email || "guest";
export const money = price => "₹" + price.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function historyFor(user, id) {
  const key = "shopease.views." + account(user);
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(ids)) return [];
    if (id === null) localStorage.removeItem(key);
    else if (id) localStorage.setItem(key, JSON.stringify([id, ...ids.filter(x => x !== id)].slice(0, 20)));
    return id === null ? [] : ids;
  } catch { return []; }
}

function purchases(orders) {
  return new Set(orders.filter(o => !["Cancelled", "Awaiting payment"].includes(o.status)
    && o.paymentStatus !== "Cancelled")
    .flatMap(o => o.items.map(i => i.product?._id || i.product)));
}

export function recommend(products, views, orders) {
  const bought = purchases(orders);
  const index = indexCatalog(products);
  const scores = new Map();
  for (const seed of products) {
    const pos = views.indexOf(seed._id);
    const weight = bought.has(seed._id) ? 3 : pos >= 0 ? 2 / (1 + pos / 4) : 0;
    if (!weight) continue;
    index.similar(seed).forEach((item, i) => {
      if (!bought.has(item._id) && !views.includes(item._id))
        scores.set(item, (scores.get(item) || 0) + weight / (1 + i));
    });
  }
  return [...scores.keys()].sort((a,b) => scores.get(b) - scores.get(a));
}

export function collections(products, views, orders, saved, together) {
  const byId = new Map(products.map(p => [p._id,p]));
  const bought = purchases(orders);
  const available = p => p?.stock > 0 && !bought.has(p._id);
  const recent = views.map(id=>byId.get(id)).filter(Boolean);
  const picks = recommend(products,views,orders);
  const inspired = recommend(products,saved,[]).filter(available);
  const pairs = together.map(id=>byId.get(id)).filter(available);
  return [
    ["Recommended for you",picks,"Based on your browsing and order history."],
    ["Recently viewed",recent,"Pick up where you left off."],
    ["Inspired by your wishlist",inspired,"Similar to items you saved."],
    ["Frequently bought together",pairs,"Often ordered with " + recent[0]?.title + "."]
  ].filter(([,items])=>items.length);
}

const aliases = { perfume: "fragrances", perfumes: "fragrances", fragrance: "fragrances",
  shirts: "shirt", chairs: "chair", sofas: "sofa", dresses: "dress", phones: "phone", mobiles: "phone", mobile: "phone", smartphone: "phone",
  couch: "sofa", clothes: "clothing", fashion: "clothing", shoes: "footwear" };
function normalize(text) {
  return text.toLowerCase().replace(/\b[a-z]+\b/g, word => aliases[word] || word);
}

export function answer(products, message, previous = {}) {
  const text = normalize(message).replaceAll(",", "");
  const ceiling = text.match(/\b(under|below|up to|within|budget(?: of)?|less than)\s*(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)/);
  const floor = text.match(/\b(?:over|above|more than)\s*₹?\s*(\d+(?:\.\d+)?)/);
  const cheap = /\b(cheap|cheapest|cheaper|affordable|lowest)\b/.test(text);
  const rated = /\b(best|top|rated|rating)\b/.test(text);
  const terms = text.replace(ceiling?.[0] || "", "").replace(floor?.[0] || "", "")
    .replace(/\b(i|am|want|need|looking|can|you|suggest|recommend|some|any|please|show|me|find|for|a|an|the|in|with|and|only|ones?|products?|items?|what|about|how|which|is|are|do|have|them|sort|by|first|showing|give|something|than|one|price|cheap|cheapest|cheaper|affordable|lowest|best|top|rated|rating|all|more|options|instead|of|these|those)\b/g, " ")
    .replace(/[^\p{L}\d]+/gu, " ").trim();
  const query = terms || (text.includes("show all") ? "" : previous.query || "");
  const state = terms || text.includes("show all") ? {query} : {...previous, query};
  if (ceiling) {
    state.max = Number(ceiling[2]);
    state.strict = /under|below|less/.test(ceiling[1]);
  }
  if (floor) state.min = Number(floor[1]);
  if (cheap || rated) state.sort = cheap ? "price" : "rating";
  const available = products.filter(p => p.stock > 0 && p.price > (state.min ?? -1)
    && (state.max == null || (state.strict ? p.price < state.max : p.price <= state.max)));
  const docs = available.map(p => ({...p, title: normalize(p.title + " " + (p.colors || []).join(" ")),
    description: normalize(p.description || "")}));
  const byId = new Map(available.map(p => [p._id,p]));
  const hits = query ? indexCatalog(docs).search(query).map(p => byId.get(p._id)) : available;
  if (state.sort === "price") hits.sort((a,b) => a.price - b.price);
  if (state.sort === "rating") hits.sort((a,b) => b.rating - a.rating);
  const first = hits[0];
  const reply = !first ? "No in-stock matches. Try another product or a higher budget." :
    (hits.length === 1 ? "One match. " : hits.length + " matches. ") +
    (state.sort === "rating" && first.rating ? "Top rated" : state.sort === "price" ? "Lowest price" : "My pick") +
    " is " + first.title + " at " + money(first.price) + ".";
  return {state, reply, hits: hits.slice(0,4)};
}
