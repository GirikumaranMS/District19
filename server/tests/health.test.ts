import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { parseEnv } from "../src/config/env.js";

describe("Phase 1: Backend Foundation", () => {
  const app = createApp();

  it("returns structured health status on GET /api/v1/health", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("healthy");
    expect(res.body.data.service).toBe("district19-api");
  });

  it("serves OpenAPI 3.1 documentation at GET /api/v1/docs.json", async () => {
    const res = await request(app).get("/api/v1/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.1.0");
    expect(res.body.paths["/health"]).toBeDefined();
  });

  it("returns structured 404 JSON for unknown routes", async () => {
    const res = await request(app).get("/api/v1/unknown-endpoint");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("validates required production environment variables strictly", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        PORT: "4000",
        FRONTEND_URL: "https://district19.in",
      })
    ).toThrow(/Missing required production environment variables/);
  });
});
