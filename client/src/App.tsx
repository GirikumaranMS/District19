import React, { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { StorefrontLayout } from "@/components/layout/StorefrontLayout";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "@/pages/AuthPages";
import {
  AccountOverviewPage,
  AddressesPage,
  ProfilePage,
  WishlistPage,
} from "@/pages/AccountPages";
import { ContactPage, InfoPage } from "@/pages/InfoPages";
import { ModuleRoutePlaceholder } from "@/pages/NotFoundPage";

const HomePage = lazy(() => import("@/pages/HomePage"));
const ShopPage = lazy(() => import("@/pages/ShopPage"));
const ProductDetailPage = lazy(() => import("@/pages/ProductDetailPage"));
const DesignStudioPage = lazy(() => import("@/pages/DesignStudioPage"));
const SavedDesignsPage = lazy(() => import("@/pages/SavedDesignsPage"));

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="d19-container py-16 text-xs font-mono text-neutral-400">Loading...</div>}>
        <Routes>
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/collections/:slug" element={<ShopPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/design/:productId" element={<DesignStudioPage />} />
            <Route path="/cart" element={<ModuleRoutePlaceholder title="Shopping Bag" phase="Phase 7" />} />
            <Route path="/checkout" element={<ModuleRoutePlaceholder title="Razorpay Checkout" phase="Phase 7–8" />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/account" element={<AccountOverviewPage />} />
            <Route path="/account/profile" element={<ProfilePage />} />
            <Route path="/account/addresses" element={<AddressesPage />} />
            <Route path="/account/orders" element={<ModuleRoutePlaceholder title="Order History" phase="Phase 7–8" />} />
            <Route path="/account/orders/:orderId" element={<ModuleRoutePlaceholder title="Order Details" phase="Phase 7–8" />} />
            <Route path="/account/designs" element={<SavedDesignsPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route
              path="/about"
              element={
                <InfoPage
                  eyebrow="OUR STORY"
                  title="About District19"
                  sections={[
                    {
                      heading: "In-House Streetwear & Printing",
                      body: "District19 crafts heavyweight oversized cotton garments and runs in-house direct-to-garment production for original capsules and customer designs.",
                    },
                  ]}
                />
              }
            />
            <Route
              path="/privacy-policy"
              element={
                <InfoPage
                  eyebrow="LEGAL"
                  title="Privacy Policy"
                  sections={[
                    {
                      heading: "Customer Data & Payment Security",
                      body: "District19 collects only order fulfillment, shipping, and design preferences. Card/UPI credentials are handled directly by Razorpay.",
                    },
                  ]}
                />
              }
            />
            <Route
              path="/terms"
              element={
                <InfoPage
                  eyebrow="LEGAL"
                  title="Terms & Conditions"
                  sections={[
                    {
                      heading: "Custom Made-to-Order Goods",
                      body: "Custom printed garments are produced specifically to your submitted artwork and specifications once payment is verified.",
                    },
                  ]}
                />
              }
            />
            <Route
              path="/refund-policy"
              element={
                <InfoPage
                  eyebrow="LEGAL"
                  title="Refund Policy"
                  sections={[
                    {
                      heading: "Defective or Damaged Deliveries",
                      body: "Orders with manufacturing defects or transit damage qualify for replacement or refund review upon verification.",
                    },
                  ]}
                />
              }
            />
            <Route
              path="/shipping-policy"
              element={
                <InfoPage
                  eyebrow="LOGISTICS"
                  title="Shipping Policy"
                  sections={[
                    {
                      heading: "Pan-India Dispatch",
                      body: "Printed and ready-made orders ship across India in 7–10 business days with tracking details shared upon dispatch.",
                    },
                  ]}
                />
              }
            />
            <Route path="/admin/*" element={<ModuleRoutePlaceholder title="Admin & Manufacturing Console" phase="Phase 9–10" />} />
            <Route path="*" element={<ModuleRoutePlaceholder title="Page Not Found" phase="404" />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
