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
    },
  };
}
