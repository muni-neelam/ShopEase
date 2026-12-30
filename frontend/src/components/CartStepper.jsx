import { Check } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const steps = [
  ["Cart", "/cart"], ["Address", "/cart/address"],
  ["Payment", "/cart/payment"], ["Review", "/cart/review"],
];

export default function CartStepper() {
  const { pathname, search } = useLocation();
  const instant = new URLSearchParams(search).has("buy");
  const visible = instant ? steps.slice(1) : steps;
  const current = visible.findIndex(([, path]) => path === pathname);

  return (
    <nav aria-label="Checkout progress" className="max-w-xl mx-auto mb-7 sm:mb-10">
      <ol className="flex">
        {visible.map(([label, path], index) => {
          const done = index < current;
          const content = <>
            <span className={"relative grid size-8 place-items-center rounded-full ring-4 ring-white " +
              (done ? "bg-indigo-100" : index === current ? "bg-indigo-600 text-white" : "bg-slate-100")}>
              {done ? <Check size={17} aria-hidden /> : index + 1}
            </span>
            {label}
          </>;
          return (
            <li key={path} className="relative flex-1 text-center text-xs sm:text-sm font-semibold">
              {index > 0 && <span className={"absolute w-full right-1/2 top-4 h-px " + (index <= current ? "bg-indigo-400" : "bg-slate-200")} />}
              {done ? <Link to={path + search} className="relative z-10 flex flex-col items-center gap-2 text-indigo-700 hover:underline">{content}</Link> :
                <span aria-current={index === current ? "step" : undefined}
                  className={"relative z-10 flex flex-col items-center gap-2 " + (index === current ? "text-indigo-700" : "text-slate-500")}>{content}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
