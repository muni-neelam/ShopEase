import { ChevronDown, SlidersHorizontal } from "lucide-react";

export default function ProductFilter({ params, change, reset, categories, ceiling }) {
  const selected = params.getAll("category");
  const low = Number(params.get("min") || 0);
  const high = Number(params.get("max") || ceiling);
  const percent = value => (100 * value / (ceiling || 1)) + "%";

  return (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="flex gap-3 items-center font-bold text-lg"><SlidersHorizontal className="text-indigo-600" />Filters</h2>
        <button className="font-semibold text-indigo-600 hover:underline" onClick={reset}>Reset</button>
      </div>
      <details open className="group border-t border-gray-200 pt-5">
        <summary className="flex items-center justify-between cursor-pointer font-semibold text-base">
          Categories <ChevronDown size={18} className="group-open:rotate-180" />
        </summary>
        {categories.map(name => (
          <label key={name} className="flex gap-3 items-center capitalize cursor-pointer mt-3">
            <input type="checkbox" checked={selected.includes(name)}
              onChange={e => change({ category: e.target.checked ? [...selected, name] : selected.filter(value => value !== name) })} />
            {name.replaceAll("-", " ")}
          </label>
        ))}
      </details>
      <section className="border-t border-gray-200 pt-5">
        <h3 className="font-semibold text-base">Price range</h3>
        <div className="relative h-6 my-5">
          <div className="absolute inset-x-2 top-2.5 h-1 bg-gray-200 rounded">
            <div className="absolute h-full bg-indigo-600" style={{ left: percent(low), right: percent(ceiling - high) }} />
          </div>
          <input type="range" className="price-thumb" aria-label="Minimum price slider" min="0" max={ceiling}
            style={{ zIndex: low >= ceiling ? 2 : 1 }} value={low} step="any"
            onChange={e => change({ min: Math.min(+e.target.value, high) })} />
          <input type="range" className="price-thumb" aria-label="Maximum price slider" min="0" max={ceiling} value={high} step="any"
            onChange={e => change({ max: Math.max(+e.target.value, low) })} />
        </div>
        <div className="flex gap-2 items-center">
          {["min", "max"].map((key, i) => (
            <label key={key} className="flex items-center min-w-0 border border-gray-300 rounded-lg p-2 focus-within:border-indigo-600">
              ₹<input type="number" min="0" step="0.01" aria-label={i ? "Maximum price" : "Minimum price"}
                className="min-w-0 w-full outline-none placeholder:text-gray-800" placeholder={i ? ceiling.toLocaleString("en-IN") : "0"}
                value={params.get(key) || ""} onChange={e => change({ [key]: e.target.value })} />
            </label>
          ))}
        </div>
        {low > high && <p className="text-sm text-red-700 mt-2">Minimum exceeds maximum.</p>}
      </section>
      <section className="border-t border-gray-200 pt-5">
        <h3 className="font-semibold text-base mb-3">Availability</h3>
        <label className="flex gap-3 items-center cursor-pointer">
          <input type="checkbox" checked={params.get("stock") === "1"} onChange={e => change({ stock: e.target.checked ? "1" : "" })} />
          In stock
        </label>
      </section>
    </div>
  );
}
