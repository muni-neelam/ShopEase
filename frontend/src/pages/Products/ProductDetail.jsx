import React, { useEffect, useState, useContext } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import { showErrorToast, showSuccessToast } from "../../components/Toaster";
import apiUrl from "../../../apiUrl.json";
import { CartContext } from "../../context/CartContext";
import Reviews from "./Reviews";
import useWishlist from "./useWishlist";
import Loader from "../../components/Loader";
import { indexCatalog } from "./discovery";

const ProductDetail = () => {
  const { id } = useParams();
  const { user, saved, toggle, busy } = useWishlist();
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const { fetchCartCount } = useContext(CartContext);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [similar, setSimilar] = useState([]);
  const [selectedImage, setSelectedImage] = useState("");
  const [selectedSize, setSelectedSize] = useState("M");
  const [selectedColor, setSelectedColor] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setLoading(true);
    setSimilar([]);
    api.get(`${apiUrl.GetProducts}/${id}`, options).then(({ data }) => {
      if (controller.signal.aborted) return;
      setProduct(data);
      setSelectedSize(data.sizes[0]);
      setSelectedColor(data.colors[0]);
      setSelectedImage(data.image);
      setLoading(false);
      api.get(apiUrl.GetProducts + "/" + id + "/related", options).then(all => {
        if (!controller.signal.aborted) setSimilar(indexCatalog(all.data).similar(data));
      }).catch(error => { if (!controller.signal.aborted) console.warn('Recommendations unavailable', error.message); });
    }).catch(() => {
      if (controller.signal.aborted) return;
      setProduct(null);
      setLoading(false);
    });
    return () => controller.abort();
  }, [id]);


  // Function to add product to cart
  const addToCart = async (instant) => {
    if (!user) {
      showErrorToast("Please login to add items to your cart");
      return;
    }
    try {
      setAdding(true);
      const { data } = await api.post(instant ? apiUrl.BuyNow : apiUrl.AddToCart, {
        productId: product._id, qty: 1, size: selectedSize, color: selectedColor,
      });
      if (instant) return navigate("/cart/address?buy=" + data.buy);
      showSuccessToast("Product added to cart");
      fetchCartCount();
    } catch (err) {
      if (err.response?.data?.orderId) return navigate("/cart/review?order=" + err.response.data.orderId);
      showErrorToast(err.response?.data?.message || "Failed to add product to cart");
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <Loader />;

  if (!product) {
    return (
      <div className="min-h-screen flex justify-center items-center text-gray-600 text-xl">
        Product not found
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 md:px-10">
      {/* GRID */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* LEFT — IMAGES */}
        <div>
          <div className="w-full bg-white rounded-xl shadow p-4 flex items-center justify-center">
            <img
              src={selectedImage}
              alt={product.title}
              className="w-full max-h-[450px] object-contain rounded-lg transition-transform duration-300 hover:scale-105"
            />
          </div>

          {/* Thumbnails */}
          <div className="flex gap-4 mt-4">
            {[product.image, product.image2, product.image3]
              .filter(Boolean)
              .map((img, index) => (
                <img
                  key={index}
                  src={img}
                  onClick={() => setSelectedImage(img)}
                  className={`w-20 h-20 object-cover rounded-md cursor-pointer border 
                                    ${
                                      selectedImage === img
                                        ? "border-indigo-600"
                                        : "border-gray-300"
                                    }`}
                />
              ))}
          </div>
        </div>

        {/* RIGHT — DETAILS */}
        <div className="sticky top-20 space-y-4">
          <h1 className="text-3xl font-semibold text-gray-900 leading-tight">
            {product.title}
          </h1>

          <a href="#reviews" className="block text-indigo-700">
            {product.reviewCount ? "★ " + product.rating.toFixed(1) + " / 5 (" + product.reviewCount + " reviews)" : "No reviews yet · Write a review"}
          </a>
          <p className="text-3xl font-bold text-indigo-600">₹{product.price}</p>
          <p className="text-gray-600">{product.description}</p>
          {[
            ["Size", product.sizes, selectedSize, setSelectedSize],
            ["Color", product.colors, selectedColor, setSelectedColor],
          ].map(([label, options, selected, select]) => options.length > 0 && (
            <fieldset key={label}>
              <legend className="font-semibold mb-2">{label}</legend>
              <div className="flex flex-wrap gap-2">
                {options.map(option => (
                  <button key={option} onClick={() => select(option)} aria-pressed={selected === option}
                    className="px-4 py-2 rounded-lg border capitalize aria-pressed:bg-indigo-600 aria-pressed:text-white">
                    {option}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <button disabled={busy} aria-pressed={saved.includes(id)} onClick={() => toggle(id)}
            className="text-indigo-700 font-medium">
            {saved.includes(id) ? "♥ Remove from wishlist" : "♡ Save to wishlist"}
          </button>

          {/* Stock */}
          <p
            className={`font-medium ${
              product.stock > 0 ? "text-green-600" : "text-red-600"
            }`}
          >
            {product.stock > 0 ? `${product.stock} in stock` : "Out of Stock"}
          </p>

          {/* BUTTONS */}
          <button
            onClick={() => addToCart(false)}
            disabled={adding || !product.stock}
            className="w-full bg-black text-white py-4 rounded-lg font-medium text-lg
                        hover:bg-gray-900 transition disabled:bg-gray-400 cursor-pointer"
          >
            {product.stock === 0 ? "Out of Stock" : "ADD TO CART"}
          </button>

          <button disabled={adding || !product.stock} onClick={() => addToCart(true)} className="disabled:opacity-40 w-full py-4 rounded-lg border border-black text-black font-medium text-lg cursor-pointer">
            BUY NOW
          </button>

          {/* Shipping Info */}
          <ul className="text-gray-700 space-y-1 mt-3">
            <li>✔ Free Shipping</li>
            <li>✔ 30-day return policy</li>
            <li>✔ Secured checkout</li>
          </ul>
        </div>
      </div>

      <Reviews key={id} product={product} setProduct={setProduct} user={user} />

      {/* SIMILAR PRODUCTS */}
      {similar.length > 0 && (
        <div className="max-w-6xl mx-auto mt-16">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">
            Similar Products
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
            {similar.map((item) => (
              <div
                key={item._id}
                onClick={() => navigate(`/product/${item._id}`)}
                className="bg-white rounded-lg shadow hover:shadow-lg transition p-4 cursor-pointer"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-48 object-contain rounded-md"
                />
                <h3 className="text-lg font-semibold text-gray-900 mt-3">
                  {item.title}
                </h3>
                <p className="text-indigo-600 font-bold mt-2">₹{item.price}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductDetail;
