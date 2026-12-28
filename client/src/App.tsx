import React, { Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { HomePage } from "@/pages/HomePage";
import { ModuleRoutePlaceholder } from "@/pages/NotFoundPage";

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="p-8 text-xs font-mono text-neutral-400">Loading...</div>}>
        <Routes>
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ModuleRoutePlaceholder title="Shop Catalog" phase="Phase 4–5" />} />
            <Route path="/collections/:slug" element={<ModuleRoutePlaceholder title="Collections" phase="Phase 4–5" />} />
            <Route path="/product/:slug" element={<ModuleRoutePlaceholder title="Product Details" phase="Phase 4–5" />} />
            <Route path="/design/:productId" element={<ModuleRoutePlaceholder title="Fabric.js Design Studio" phase="Phase 6" />} />
            <Route path="/cart" element={<ModuleRoutePlaceholder title="Shopping Bag" phase="Phase 7" />} />
            <Route path="/checkout" element={<ModuleRoutePlaceholder title="Razorpay Checkout" phase="Phase 7–8" />} />
            <Route path="/login" element={<ModuleRoutePlaceholder title="Customer Login" phase="Phase 3–4" />} />
            <Route path="/register" element={<ModuleRoutePlaceholder title="Create Account" phase="Phase 3–4" />} />
            <Route path="/forgot-password" element={<ModuleRoutePlaceholder title="Reset Password" phase="Phase 3–4" />} />
            <Route path="/account" element={<ModuleRoutePlaceholder title="My Account" phase="Phase 4" />} />
            <Route path="/account/profile" element={<ModuleRoutePlaceholder title="Profile" phase="Phase 4" />} />
            <Route path="/account/addresses" element={<ModuleRoutePlaceholder title="Addresses" phase="Phase 4" />} />
            <Route path="/account/orders" element={<ModuleRoutePlaceholder title="Order History" phase="Phase 4" />} />
            <Route path="/account/orders/:orderId" element={<ModuleRoutePlaceholder title="Order Details" phase="Phase 4" />} />
            <Route path="/account/designs" element={<ModuleRoutePlaceholder title="Saved Designs" phase="Phase 6" />} />
            <Route path="/wishlist" element={<ModuleRoutePlaceholder title="Wishlist" phase="Phase 4" />} />
            <Route path="/contact" element={<ModuleRoutePlaceholder title="Contact District19" phase="Phase 4" />} />
            <Route path="/about" element={<ModuleRoutePlaceholder title="About District19" phase="Phase 4" />} />
            <Route path="/privacy-policy" element={<ModuleRoutePlaceholder title="Privacy Policy" phase="Phase 4" />} />
            <Route path="/terms" element={<ModuleRoutePlaceholder title="Terms & Conditions" phase="Phase 4" />} />
            <Route path="/refund-policy" element={<ModuleRoutePlaceholder title="Refund Policy" phase="Phase 4" />} />
            <Route path="/shipping-policy" element={<ModuleRoutePlaceholder title="Shipping Policy" phase="Phase 4" />} />
            <Route path="/admin/*" element={<ModuleRoutePlaceholder title="Admin & Manufacturing Console" phase="Phase 9–10" />} />
            <Route path="*" element={<ModuleRoutePlaceholder title="Page Not Found" phase="404" />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
