import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ShieldCheck,
  Truck,
  Zap,
} from "lucide-react";
import artwork from "../assets/shop-carousel.png";

const slides = [
  {
    tag: "Everyday favourites",
    title: "Welcome to",
    accent: "ShopEase",
    text: "Your one-stop destination for smart shopping.",
    link: "/products",
    action: "Shop now",
  },
  {
    tag: "Electronics",
    title: "Turn up",
    accent: "the sound",
    text: "Explore headphones, watches and everyday tech.",
    link: "/products?category=electronics",
    action: "Shop tech",
  },
  {
    tag: "Fashion",
    title: "Find your",
    accent: "own style",
    text: "From crisp shirts to easy weekend looks.",
    link: "/products?category=clothing",
    action: "Shop fashion",
  },
  {
    tag: "Home & living",
    title: "Make it",
    accent: "feel like home",
    text: "Bring comfort to your favourite corner.",
    link: "/products?category=furniture&category=home-decoration",
    action: "Shop home",
  },
];

export default function Banner() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hover, setHover] = useState(false);
  const start = useRef(null);
  const slide = slides[index];

  useEffect(() => {
    if (!playing || hover) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        setIndex((previous) => (previous + 1) % slides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [playing, hover]);

  function select(next) {
    setPlaying(false);
    setIndex((next + slides.length) % slides.length);
  }

  return (
    <section
      aria-label="Shop collections"
      aria-roledescription="carousel"
      className="store-hero relative isolate overflow-hidden rounded-3xl touch-pan-y"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) setPlaying(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") select(index - 1);
        if (event.key === "ArrowRight") select(index + 1);
      }}
      onTouchStart={(event) => {
        start.current = event.touches[0].clientX;
      }}
      onTouchEnd={(event) => {
        const delta = event.changedTouches[0].clientX - start.current;
        if (Math.abs(delta) > 50) select(index + (delta < 0 ? 1 : -1));
      }}
    >
      <div className="grid md:grid-cols-[54%_46%] items-center">
        <div
          className="text-center md:text-left pt-6 md:py-9 px-4 md:pl-14 lg:pl-20"
          aria-live={playing ? "off" : "polite"}
        >
          <span className="inline-block bg-white/75 rounded-full px-3 py-1 text-xs font-semibold">
            {slide.tag}
          </span>
          <h1 className="mt-3 text-[clamp(1.625rem,8vw,2rem)] md:text-[clamp(2.2rem,4vw,3.65rem)] font-extrabold tracking-tight leading-[1.04]">
            {slide.title}
            <br />
            <span className="bg-linear-to-r from-violet-700 to-fuchsia-600 text-transparent bg-clip-text">
              {slide.accent}
            </span>
          </h1>
          <p className="mt-3 min-h-10 lg:min-h-0 text-sm lg:text-base font-medium">
            {slide.text}
          </p>
          <div className="hidden lg:flex gap-6 my-5 text-xs font-semibold [&_svg]:text-violet-700">
            <span className="flex items-center gap-2">
              <Zap size={17} />
              Great deals
            </span>
            <span className="flex items-center gap-2">
              <Truck size={17} />
              Free delivery
            </span>
            <span className="flex items-center gap-2">
              <ShieldCheck size={17} />
              Secure payment
            </span>
          </div>
          <div className="mt-5 flex flex-wrap justify-center md:justify-start gap-2 sm:gap-4 font-semibold text-xs sm:text-sm">
            <Link
              to={slide.link}
              className="inline-flex items-center gap-2 bg-linear-to-r from-indigo-600 to-violet-700 rounded-xl text-white px-4 sm:px-6 py-3 hover:brightness-110"
            >
              {slide.action}
              <ArrowRight size={16} />
            </Link>
            <a
              href="#offers"
              className="rounded-xl border border-violet-600 px-4 sm:px-6 py-3 text-indigo-900 hover:bg-white/50"
            >
              Explore deals
            </a>
          </div>
        </div>
        <div
          key={index}
          aria-hidden="true"
          className="hero-art w-[77%] max-w-80 mx-auto md:max-w-none md:w-[96%] aspect-[1.51] my-2 mb-9 md:my-3 md:mr-[4%]"
          style={{
            backgroundImage: "url(" + artwork + ")",
            backgroundPosition:
              (index % 2 ? "100%" : "0%") + " " + (index < 2 ? "0%" : "100%"),
          }}
        />
      </div>
      {[-1, 1].map((step) => (
        <button
          key={step}
          aria-label={step < 0 ? "Previous slide" : "Next slide"}
          onClick={() => select(index + step)}
          className={
            "absolute top-[72%] md:top-1/2 -translate-y-1/2 size-9 bg-white/85 rounded-full grid place-items-center shadow-sm hover:bg-white " +
            (step < 0 ? "left-2 lg:left-4" : "right-2 lg:right-4")
          }
        >
          {step < 0 ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>
      ))}
      <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center">
        {slides.map(({ tag }, i) => (
          <button
            key={tag}
            aria-label={"Show " + tag}
            aria-pressed={index === i}
            onClick={() => select(i)}
            className="grid place-items-center size-6"
          >
            <span
              className={
                "size-2.5 rounded-full " +
                (i === index
                  ? "bg-indigo-700"
                  : "bg-white border border-indigo-300")
              }
            />
          </button>
        ))}
        <button
          className="grid place-items-center size-7 text-indigo-900"
          aria-label={playing ? "Pause carousel" : "Play carousel"}
          onClick={() => {
            setPlaying(!playing);
            setHover(false);
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>
      </div>
    </section>
  );
}
