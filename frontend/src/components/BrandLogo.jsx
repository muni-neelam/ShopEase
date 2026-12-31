import logo from "../assets/shopease-hanging-logo.png";

export default function BrandLogo({ className = "" }) {
  // Trim the transparent side margins without cutting off the hanging items.
  return <span className={"block overflow-hidden " + className}>
    <img src={logo} alt="ShopEase" width="2172" height="724"
      className="block w-[125%] max-w-none -ml-[12.5%] h-auto" />
  </span>;
}
