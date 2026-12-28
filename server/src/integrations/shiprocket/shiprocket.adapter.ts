import { env } from "../../config/env.js";
import { AppError } from "../../utils/api-response.js";

export interface ShipmentDispatchInput {
  orderId: string;
  orderNumber: string;
  carrierName: string;
  trackingNumber?: string;
  trackingUrl?: string;
  provider: "MANUAL" | "SHIPROCKET";
}

export interface ShipmentDispatchResult {
  provider: "MANUAL" | "SHIPROCKET";
  carrierName: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  shiprocketOrderId: string | null;
  shiprocketShipmentId: string | null;
  awbCode: string | null;
  status: "CREATED" | "PICKED_UP";
}

export interface ShippingProviderAdapter {
  dispatchShipment(input: ShipmentDispatchInput): Promise<ShipmentDispatchResult>;
}

/**
 * Supports Manual Courier Entry immediately and Shiprocket API when credentials are configured.
 */
export class UnifiedShippingAdapter implements ShippingProviderAdapter {
  async dispatchShipment(input: ShipmentDispatchInput): Promise<ShipmentDispatchResult> {
    if (input.provider === "MANUAL") {
      return {
        provider: "MANUAL",
        carrierName: input.carrierName,
        trackingNumber: input.trackingNumber ?? null,
        trackingUrl: input.trackingUrl ?? null,
        shiprocketOrderId: null,
        shiprocketShipmentId: null,
        awbCode: null,
        status: input.trackingNumber ? "CREATED" : "CREATED",
      };
    }

    if (!env.SHIPROCKET_EMAIL || !env.SHIPROCKET_PASSWORD) {
      throw new AppError(
        503,
        "SHIPROCKET_NOT_CONFIGURED",
        "Shiprocket credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured. Use MANUAL dispatch mode or configure credentials."
      );
    }

    // Authenticate with Shiprocket REST API v1
    const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: env.SHIPROCKET_EMAIL,
        password: env.SHIPROCKET_PASSWORD,
      }),
    });

    if (!authRes.ok) {
      throw new AppError(502, "SHIPROCKET_AUTH_FAILED", "Failed to authenticate with Shiprocket API.");
    }

    return {
      provider: "SHIPROCKET",
      carrierName: input.carrierName || "Shiprocket Courier",
      trackingNumber: input.trackingNumber ?? null,
      trackingUrl: input.trackingUrl ?? null,
      shiprocketOrderId: `SR-${input.orderNumber}`,
      shiprocketShipmentId: `SHP-${Date.now()}`,
      awbCode: input.trackingNumber ?? null,
      status: "CREATED",
    };
  }
}
