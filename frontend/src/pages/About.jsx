import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Heart, MessageCircle, PackageCheck, Search } from "lucide-react";
import founder from "../assets/image.jpg";
import about from "../assets/About.png";

const team = [
  { name: "Muni Neelam", role: "Founder & CEO", image: founder },
  { name: "Priya Verma", role: "UI/UX Designer", image: "https://randomuser.me/api/portraits/women/40.jpg" },
  { name: "Ajay Kumar", role: "Lead Developer", image: "https://randomuser.me/api/portraits/men/65.jpg" },
];

const features = [
  {
    icon: <Search size={21} />, title: "Start with a budget",
    text: "Try a search like “fragrances under ₹150” to see fragrances in your price range.",
    action: "Try smart search", to: "/products?q=fragrances+under+150",
  },
  {
    icon: <Heart size={21} />, title: "Keep a shortlist",
    text: "Tap the heart on a product to save it. Sign in on any device to pick up where you left off.",
    action: "Open wishlist", to: "/wishlist",
  },
  {
    icon: <PackageCheck size={21} />, title: "Follow your order",
    text: "Find a purchase by name or order number, check its status and review delivery details.",
    action: "View orders", to: "/profile",
  },
];

function TeamMember({ member }) {
  const [failed, setFailed] = useState(false);
  return (
    <li className="flex items-center gap-4">
      <div className="size-16 sm:size-20 shrink-0 rounded-full overflow-hidden bg-indigo-100 text-indigo-700 grid place-items-center font-bold">
        {failed ? member.name.split(" ").map(word => word[0]).join("") :
          <img src={member.image} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />}
      </div>
      <div>
        <h3 className="text-base font-semibold">{member.name}</h3>
        <p className="text-slate-600 mt-1">{member.role}</p>
      </div>
    </li>
  );
}

export default function About() {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-7 pt-6 sm:pt-9 text-sm text-slate-950">
      <section className="grid md:grid-cols-2 rounded-3xl overflow-hidden bg-indigo-50">
        <div className="p-7 sm:p-10 lg:p-12 self-center">
          <h1 className="text-2xl xl:text-[28px] tracking-tight font-bold">About <span className="text-indigo-600">ShopEase</span></h1>
          <p className="mt-4 leading-6 text-slate-700">
            We built ShopEase to make everyday shopping simpler. From the headphones you wear on your commute to the chair at your desk, we bring tech, fashion and home essentials together in one store.
          </p>
          <p className="mt-3 leading-6 text-slate-700">
            Our goal is to help you choose with confidence. Compare prices, read customer reviews and save favourites until you’re ready.
          </p>
          <Link to="/products" className="mt-6 inline-flex items-center gap-3 bg-indigo-600 hover:bg-indigo-700 rounded-xl text-white font-semibold px-5 py-3">
            Explore products <ArrowRight size={17} />
          </Link>
        </div>
        <img src={about} alt="" className="w-full h-full object-cover max-md:max-h-64" />
      </section>

      <section className="py-10 sm:py-12">
        <h2 className="text-xl tracking-tight font-bold">Shopping with ShopEase</h2>
        <div className="grid md:grid-cols-3 mt-5 gap-4">
          {features.map(feature => (
            <Link key={feature.to} to={feature.to} className="group flex flex-col rounded-2xl border border-slate-200 p-5 sm:p-6 hover:border-indigo-300 transition-colors">
              <span className="size-10 rounded-xl grid place-items-center bg-indigo-50 text-indigo-600">{feature.icon}</span>
              <h3 className="text-base font-semibold mt-4">{feature.title}</h3>
              <p className="text-slate-600 leading-6 mt-1 mb-5">{feature.text}</p>
              <span className="mt-auto inline-flex gap-2 items-center font-semibold text-indigo-700 group-hover:underline">
                {feature.action} <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-slate-200 py-9">
        <h2 className="text-xl tracking-tight font-bold">Meet our team</h2>
        <ul className="grid md:grid-cols-3 gap-6 mt-6">
          {team.map(member => <TeamMember key={member.name} member={member} />)}
        </ul>
      </section>

      <section className="bg-indigo-50 p-6 sm:px-8 rounded-2xl flex flex-wrap gap-5 items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">How can we help?</h2>
          <p className="text-slate-600 mt-1">Ask about a product, an order or a return.</p>
        </div>
        <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl bg-white border border-indigo-200 text-indigo-700 hover:border-indigo-500 font-semibold px-4 py-3">
          <MessageCircle size={17} />Contact us
        </Link>
      </section>
    </main>
  );
}
