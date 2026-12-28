export function getOpenApiSpec(baseUrl = "/api/v1") {
  return {
    openapi: "3.1.0",
    info: {
      title: "District19 API",
      version: "1.0.0",
      description:
        "Modular monolith REST API for District19 e-commerce storefront, Fabric.js Design Studio, Razorpay payments, inventory & manufacturing.",
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/health": {
        get: {
          summary: "Service health & dependency readiness check",
          responses: {
            "200": {
              description: "Healthy status payload",
            },
          },
        },
      },
      "/docs.json": {
        get: {
          summary: "OpenAPI 3.1 specification document",
          responses: {
            "200": {
              description: "OpenAPI JSON",
            },
          },
        },
      },
      "/auth/register": { post: { summary: "Register a new customer account" } },
      "/auth/login": { post: { summary: "Authenticate customer or staff via Supabase Auth" } },
      "/auth/logout": { post: { summary: "Sign out current session" } },
      "/auth/forgot-password": { post: { summary: "Send password reset email" } },
      "/auth/me": {
        get: { summary: "Fetch current authenticated user profile" },
        patch: { summary: "Update allowed profile fields (fullName, phone, avatarUrl)" },
      },
      "/auth/addresses": {
        get: { summary: "List authenticated user's addresses" },
        post: { summary: "Create new address" },
      },
      "/auth/addresses/{addressId}": {
        patch: { summary: "Update own address" },
        delete: { summary: "Delete own address" },
      },
      "/auth/users/{userId}/role": {
        patch: { summary: "Admin-only role assignment (customer, admin, production_staff, order_staff)" },
      },
      "/categories": {
        get: { summary: "List active categories" },
        post: { summary: "Create category (Admin)" },
      },
      "/products": {
        get: { summary: "Paginated catalog listing with category, size, color, price, search & sort filters" },
        post: { summary: "Create product (Admin)" },
      },
      "/products/{slugOrId}": {
        get: { summary: "Get product detail, variants, images & related products" },
      },
      "/products/{id}/variants": {
        post: { summary: "Add variant and opening stock (Admin)" },
      },
      "/variants/{variantId}": {
        patch: { summary: "Update variant attributes or price override (Admin)" },
      },
      "/designs/upload": {
        post: { summary: "Upload & sanitize PNG, JPG, or SVG artwork into customer-uploads bucket" },
      },
      "/designs": {
        get: { summary: "List current user's saved designs" },
        post: { summary: "Create a new design with initial version v1" },
      },
      "/designs/{designId}": {
        get: { summary: "Get design + version history (owner or staff)" },
        patch: { summary: "Update design metadata (title, color, size, archive)" },
        delete: { summary: "Delete saved design (owner or admin)" },
      },
      "/designs/{designId}/versions": {
        post: { summary: "Append immutable Fabric.js canvas design version" },
      },
      "/designs/{designId}/export": {
        post: { summary: "Generate and store separate high-res transparent production print PNGs" },
      },
    },
  };
}
