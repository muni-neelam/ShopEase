import FeedbackHost from "./components/FeedbackHost";
import "./index.css";
import { AuthProvider } from "./context/AuthProvider";
import { useLocation, BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import ShoppingAssistant from "./components/ShoppingAssistant";
import ProtectedRoute from "./utils/ProtectedRoute";
import Footer from "./components/Footer";
import { CartProvider } from "./context/CartContext";
import ErrorBoundary from "./utils/ErrorBoundary";
import ScrollToTop from "./utils/ScrollToTop";
import { lazy, Suspense, useEffect, useState } from "react";
import Loader from "./components/Loader";

const Home = lazy(() => import("./pages/Home"));
const Signin = lazy(() => import("./pages/Auth/Signin"));
const Signup = lazy(() => import("./pages/Auth/Signup"));
const AccountLink = lazy(() => import("./pages/Auth/AccountLink"));
const Admin = lazy(() => import("./pages/Admin"));
const Products = lazy(() => import("./pages/Products/Products"));
const Cart = lazy(() => import("./pages/Cart/Cart"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const ProductDetail = lazy(() => import("./pages/Products/ProductDetail"));
const Profile = lazy(() => import("./pages/Profile"));
const Checkout = lazy(() => import("./pages/Cart/Checkout"));
const CartAddress = lazy(() => import("./pages/Cart/CartAddress"));
const CartPayment = lazy(() => import("./pages/Cart/CartPayment"));
const CartReview = lazy(() => import("./pages/Cart/CartReview"));

function StoreOnly({children}) {
  const {pathname} = useLocation();
  return /^\/admin\/?$/i.test(pathname) ? null : children;
}

function PageRoutes() {
  const {pathname} = useLocation();
  return (
    <Suspense key={pathname} fallback={<Loader kind="page"/>}>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/wishlist" element={<ProtectedRoute><Products key="wishlist" wishlist /></ProtectedRoute>} />
        <Route path="/signin" element={<Signin />} />
        <Route path="/signup" element={<Signup />} />
        {["forgot-password","reset-password","verify-email","resend-verification"].map(path =>
          <Route key={path} path={"/" + path} element={<AccountLink key={path}/>}/>)}
        <Route path="/admin" element={<ProtectedRoute><Admin/></ProtectedRoute>} />
        <Route
          path="/products"
          element={
            <ErrorBoundary>
              <Products />
            </ErrorBoundary>
          }
        />
        <Route
          path="/product/:id"
          element={
            <ErrorBoundary>
              <ProductDetail />
            </ErrorBoundary>
          }
        />
        <Route
          path="/about"
          element={
            <ErrorBoundary>
              <About />
            </ErrorBoundary>
          }
        />
        <Route
          path="/contact"
          element={
            <ErrorBoundary>
              <Contact />
            </ErrorBoundary>
          }
        />
  
        {/* Protected Routes */}
        <Route
          path="/profile"
          element={
            <ErrorBoundary>
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path="/cart"
          element={
            <ErrorBoundary>
              <ProtectedRoute>
                <Cart />
              </ProtectedRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path="/cart/address"
          element={
            <ErrorBoundary>
              <ProtectedRoute>
                <CartAddress />
              </ProtectedRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path="/cart/payment"
          element={
            <ErrorBoundary>
              <ProtectedRoute>
                <CartPayment />
              </ProtectedRoute>
            </ErrorBoundary>
          }
        />
        <Route
          path="/cart/review"
          element={
            <ErrorBoundary>
              <ProtectedRoute>
                <CartReview />
              </ProtectedRoute>
            </ErrorBoundary>
          }
        />
      </Routes>
    </Suspense>
  );
}

function App() {
  const [appLoading, setAppLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setAppLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  return <>
    {appLoading && <Loader kind="startup"/>}
    <div inert={appLoading} hidden={appLoading}>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <StoreOnly><Navbar /></StoreOnly>
            <PageRoutes />
            <StoreOnly><Footer /></StoreOnly>
            <ShoppingAssistant />
            <FeedbackHost />
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </div>
  </>;
}

export default App;
