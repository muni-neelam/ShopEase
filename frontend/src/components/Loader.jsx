import { useId } from "react";
import { Headphones, Shirt, ShoppingCart, Smartphone, Sparkles, Truck } from "lucide-react";
import logo from "../assets/shopease-hanging-logo.png";
import "./loaders.css";

// Outline each ornament and its suspension point in the original 2172 × 724 logo.
const ornaments = [
  ["phone", "M410 487H440V525H500V687H370V523H410Z", "424px 487px", "1.04s", "-.33s"],
  ["shirt", "M682 51H716V66L798 112L782 158L758 148V216H634V151L605 124V104L682 65Z", "697px 51px", "1.28s", "-1.2s"],
  ["headphones", "M1055 488H1080V526H1152V670H998V526H1055Z", "1069px 488px", "1.16s", "-.9s"],
  ["shoe", "M1506 69H1538V94H1609V205H1452V150L1506 101Z", "1523px 69px", ".95s", "-1.4s"],
  ["bag", "M1748 497H1772V535H1855V709H1676V540H1748Z", "1762px 497px", "1.42s", "-.24s"],
];

function SwingLogo() {
  const id = useId().replaceAll(":","");
  return <svg viewBox="220 0 1740 724" className="se-logo" role="img" aria-label="ShopEase">
    <defs>
      <image id={id+"-art"} href={logo} width="2172" height="724"/>
      <clipPath id={id+"-fixed"}>
        <path clipRule="evenodd" d={"M0 0H2172V724H0Z"+ornaments.map(item=>item[1]).join("")}/>
      </clipPath>
      {ornaments.map(([name,path])=><clipPath key={name} id={id+name}><path d={path}/></clipPath>)}
    </defs>
    <use href={"#"+id+"-art"} clipPath={"url(#"+id+"-fixed)"}/>
    {ornaments.map(([name,,origin,duration,delay])=>
      <g key={name} className="se-swing" style={{transformOrigin:origin,animationDuration:duration,animationDelay:delay}}>
        <use href={"#"+id+"-art"} clipPath={"url(#"+id+name+")"}/>
      </g>)}
  </svg>;
}

function Wave() {
  return <span className="se-wave" aria-hidden="true">
    {Array.from("ShopEase",(letter,i)=><span key={i} style={{animationDelay:i*0.08+"s"}}>{letter}</span>)}
  </span>;
}

function Motion({kind}) {
  switch (kind) {
    case "page": return <Wave/>;
    case "cart": return <span className="se-cart">
      <Shirt/><Smartphone/><ShoppingCart/>
    </span>;
    case "products": return <span className="se-orbit">
      <b>S</b>
      <span><Shirt/><Headphones/><Smartphone/><ShoppingCart/></span>
    </span>;
    case "order": return <span className="se-road"><Truck size={54} strokeWidth={1.8}/></span>;
    default: return <span className="se-bag"><b><span>S</span></b><Sparkles/></span>;
  }
}

export default function Loader({kind="api",label,inline=false}) {
  const startup = kind==="startup";
  const message = label || ({
    startup:"Getting your shopping experience ready...",
    cart:"Adding to cart…", products:"Finding products…", page:"Loading page…",
    order:"Processing your order…", api:"Loading…"
  })[kind];
  return <span role="status" className={"se-loader se-"+kind+"-loader"+(inline?" se-inline":"")}>
    {startup ? <SwingLogo/> : <span aria-hidden="true"><Motion kind={kind}/></span>}
    {(startup || kind==="page") && <span className="se-progress" aria-hidden="true"/>}
    <span className={inline || kind==="page" ? "sr-only" : "se-message"}>{message}</span>
  </span>;
}
