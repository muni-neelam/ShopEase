const ignored = new Set("a an the with for and of to in show me find please".split(" "));

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) || [])
    .filter(word => !ignored.has(word));
}

function describe({ title, category = "", description = "" }) {
  return words([title, title, category, description].join(" "));
}

// Fit TF-IDF weights to this catalog and normalize for cosine similarity.
export function indexCatalog(products) {
  const documents = products.map(describe);
  const frequencies = new Map();
  for (const doc of documents) {
    for (const term of new Set(doc)) {
      frequencies.set(term, (frequencies.get(term) || 0) + 1);
    }
  }

  function vector(tokens) {
    const weights = new Map();
    for (const term of tokens) {
      const count = frequencies.get(term) || 0;
      const idf = 1 + Math.log((products.length + 1) / (count + 1));
      weights.set(term, (weights.get(term) || 0) + idf);
    }
    const norm = Math.hypot(...weights.values());
    for (const [term, weight] of weights) weights.set(term, weight / norm);
    return weights;
  }

  const vectors = documents.map(vector);
  function rank(tokens, candidates) {
    const query = vector(tokens);
    return products.flatMap((product, i) => {
      if (!candidates(product)) return [];
      let score = 0;
      for (const [term, weight] of query) {
        score += weight * (vectors[i].get(term) || 0);
      }
      return score > 0 ? [{ product, score }] : [];
    }).sort((a, b) => b.score - a.score).map(entry => entry.product);
  }

  return {
    search(input) {
      let ceiling = Infinity;
      let inclusive = true;
      const text = input.replace(/\b(under|below|up to)\s*₹?\s*(\d[\d,]*(?:\.\d+)?)/i,
        (_, operator, amount) => {
          ceiling = Number(amount.replaceAll(",", ""));
          inclusive = operator.toLowerCase() === "up to";
          return "";
        });
      const tokens = words(text);
      const affordable = product => inclusive ? product.price <= ceiling : product.price < ceiling;
      return tokens.length ? rank(tokens, affordable) : products.filter(affordable);
    },
    similar(item) {
      return rank(describe(item), product =>
        product._id !== item._id && product.stock > 0 && product.category === item.category
      ).slice(0, 4);
    },
  };
}
